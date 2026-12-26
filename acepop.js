/* acepop v0.0.2pre 弹窗组件：类似 layer 的调用方式，零依赖（图标使用 Bootstrap Icons） */
(function (global) {
    'use strict';

    let seed = 0;
    const instances = new Map(); // index -> { type, el, shade, timer, cancel, end }
    const Z_BASE = 3000;

    // 支持 layer 风格数字图标与语义名称
    const ICONS = {
        1: ['info-circle-fill', 'info'],
        2: ['check-circle-fill', 'success'],
        3: ['x-circle-fill', 'error'],
        4: ['exclamation-triangle-fill', 'warning'],
        5: ['question-circle-fill', 'question'],
        info: ['info-circle-fill', 'info'],
        success: ['check-circle-fill', 'success'],
        error: ['x-circle-fill', 'error'],
        warning: ['exclamation-triangle-fill', 'warning'],
        question: ['question-circle-fill', 'question']
    };

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // 富文本白名单：仅保留普通排版标签，且重建 DOM 时不复制任何属性
    const ALLOWED_TAGS = new Set([
        'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'INS', 'MARK', 'SMALL', 'SUB', 'SUP',
        'BR', 'HR', 'P', 'DIV', 'SPAN', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD',
        'BLOCKQUOTE', 'PRE', 'CODE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
        'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'FIGURE', 'FIGCAPTION',
        'ABBR', 'CITE', 'Q', 'TIME'
    ]);
    // 高危 / 可执行 / 外部资源标签：整棵子树直接丢弃
    const DROP_CONTENT_TAGS = new Set([
        'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'APPLET', 'SVG', 'MATH',
        'TEMPLATE', 'NOSCRIPT', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION',
        'LINK', 'META', 'BASE', 'TITLE', 'AUDIO', 'VIDEO', 'SOURCE', 'TRACK',
        'CANVAS', 'FRAME', 'FRAMESET', 'PORTAL'
    ]);

    // 用惰性文档解析 + createElement 重建 DOM，不执行脚本、不加载远程资源、不保留属性
    function sanitizeNode(html) {
        const doc = new DOMParser().parseFromString(String(html), 'text/html');
        const out = document.createElement('div');
        function walk(node, parent) {
            if (node.nodeType === Node.TEXT_NODE) {
                parent.appendChild(document.createTextNode(node.nodeValue));
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            const tag = node.tagName;
            if (DROP_CONTENT_TAGS.has(tag)) return;
            if (!ALLOWED_TAGS.has(tag)) {
                node.childNodes.forEach(child => walk(child, parent)); // 未知标签降级为纯文本
                return;
            }
            const safe = document.createElement(tag.toLowerCase());
            node.childNodes.forEach(child => walk(child, safe));
            parent.appendChild(safe);
        }
        doc.body.childNodes.forEach(child => walk(child, out));
        return out;
    }

    function sanitize(html) {
        return sanitizeNode(html).innerHTML;
    }

    function root() {
        let el = document.getElementById('acepop-root');
        if (!el) {
            el = document.createElement('div');
            el.id = 'acepop-root';
            el.className = 'acepop-root';
            document.body.appendChild(el);
            const wrap = document.createElement('div');
            wrap.id = 'acepop-message-wrap';
            wrap.className = 'acepop-message-wrap';
            el.appendChild(wrap);
        }
        return el;
    }

    function messageWrap() {
        root();
        return document.getElementById('acepop-message-wrap');
    }

    function clampShade(value) {
        if (value === 0 || value === false) return 0;
        return Math.min(0.45, Math.max(0.05, Number(value) || 0.15));
    }

    // 消息弹窗共用的半透明遮罩：只做视觉压暗，不阻塞背后页面交互
    function syncMessageShade(shade) {
        const wrap = messageWrap();
        const el = root().querySelector('.acepop-shade--message');
        if (!wrap.querySelector('.acepop-message')) {
            if (el) el.remove();
            return;
        }
        if (shade !== undefined) {
            const value = clampShade(shade);
            if (el) {
                el.style.opacity = value;
            } else {
                const created = document.createElement('div');
                created.className = 'acepop-shade acepop-shade--message';
                created.style.opacity = '0';
                created.style.zIndex = Z_BASE;
                root().appendChild(created);
                void created.offsetWidth;
                created.style.opacity = value;
            }
        }
    }

    function iconHtml(icon) {
        if (!icon) return '';
        const item = ICONS[icon];
        return item ? `<i class="bi bi-${item[0]} acepop-icon acepop-icon--${item[1]}"></i>` : '';
    }

    function contentHtml(msg, icon, allowHtml, doSanitize = true) {
        const text = allowHtml
            ? (doSanitize ? sanitize(msg) : String(msg))
            : escapeHtml(msg).replace(/\n/g, '<br>');
        return iconHtml(icon) + text;
    }

    function close(index) {
        if (index === undefined) {
            const keys = [...instances.keys()];
            if (keys.length) close(keys[keys.length - 1]);
            return;
        }
        const inst = instances.get(index);
        if (!inst) return;
        instances.delete(index);
        clearTimeout(inst.timer);
        if (inst.shade) inst.shade.remove();
        if (inst.el) inst.el.remove();
        if (inst.type === 'message') syncMessageShade();
        if (typeof inst.end === 'function') inst.end();
    }

    function triggerCancel(index) {
        const inst = instances.get(index);
        if (!inst) return;
        const result = typeof inst.cancel === 'function' ? inst.cancel(index) : undefined;
        if (result !== false) close(index);
    }

    function closeAll(type) {
        [...instances.keys()].forEach(i => {
            if (!type || instances.get(i).type === type) close(i);
        });
        if (!type || type === 'message') {
            messageWrap().replaceChildren();
            syncMessageShade();
        }
    }

    // 居中消息弹窗：默认与 alert 等宽（380px）、3 行文字高度，半透明背景可看见背后内容
    function message(msg, opts = {}) {
        const { time = 2500, icon = 'info', type = '', area = null, shade = 0.08,
            html = false, sanitize: doSanitize = true } = opts;
        const index = ++seed;
        const el = document.createElement('div');
        el.className = 'acepop-message' + (type ? ' acepop-message--' + type : '');
        if (Array.isArray(area)) {
            if (area[0]) el.style.width = area[0];
            if (area[1] && area[1] !== 'auto') el.style.minHeight = area[1];
        } else if (area) {
            el.style.width = area;
        }
        el.insertAdjacentHTML('beforeend', iconHtml(icon || type || 'info'));
        if (html) {
            if (doSanitize) el.appendChild(sanitizeNode(String(msg)));
            else el.insertAdjacentHTML('beforeend', String(msg));
        } else {
            const span = document.createElement('span');
            span.textContent = String(msg);
            el.appendChild(span);
        }
        messageWrap().appendChild(el);
        syncMessageShade(shade);

        const inst = {
            type: 'message', el, shade: null, end: opts.end, timer: null,
            close: () => {
                el.remove();
                instances.delete(index);
                syncMessageShade();
                if (typeof inst.end === 'function') inst.end();
            }
        };
        instances.set(index, inst);
        if (time > 0) {
            inst.timer = setTimeout(() => {
                el.classList.add('is-leaving');
                setTimeout(() => {
                    el.remove();
                    instances.delete(index);
                    syncMessageShade();
                    if (typeof inst.end === 'function') inst.end();
                }, 200);
            }, time);
        }
        return index;
    }

    // 语义化快捷消息：acepop.msg.success/info/warning/error(msg, opts)
    const msg = {
        success: (text, opts = {}) => message(text, Object.assign({ icon: 'success', type: 'success' }, opts)),
        info: (text, opts = {}) => message(text, Object.assign({ icon: 'info', type: '' }, opts)),
        warning: (text, opts = {}) => message(text, Object.assign({ icon: 'warning', type: 'warning' }, opts)),
        error: (text, opts = {}) => message(text, Object.assign({ icon: 'error', type: 'error' }, opts))
    };

    // 通用弹窗：acepop.open({ title, content, area, btn, yes, cancel, end, ... })
    function open(opts = {}) {
        const index = ++seed;
        const z = Z_BASE + index * 2;
        const {
            title = '信息',
            content = '',
            area = ['420px', 'auto'],
            btn = ['确定'],
            btnAlign = 'c',
            shade = 0.15,
            shadeClose = true,
            closeBtn = true,
            time = 0,
            anim = 'scale',
            type = 0,
            id = '',
            end = null,
            cancel = null,
            sanitize: doSanitize = true
        } = opts;

        const container = root();
        const shadeEl = document.createElement('div');
        shadeEl.className = 'acepop-shade';
        shadeEl.style.opacity = '0';
        shadeEl.style.zIndex = z;
        container.appendChild(shadeEl);
        void shadeEl.offsetWidth; // 触发重排，使透明度平滑过渡到目标值而非动画到 1
        // 限制上限，保证任何配置下都能透过遮罩看到背后的页面内容
        shadeEl.style.opacity = clampShade(shade);

        const dialog = document.createElement('div');
        dialog.className = 'acepop-dialog acepop-anim-' + (anim === 'fade' ? 'fade' : 'scale');
        dialog.style.zIndex = z + 1;
        dialog.style.width = Array.isArray(area) ? area[0] : area;
        if (Array.isArray(area) && area[1] && area[1] !== 'auto') dialog.style.height = area[1];
        if (id) dialog.id = id;
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');

        const header = document.createElement('div');
        header.className = 'acepop-header';
        const titleEl = document.createElement('span');
        titleEl.className = 'acepop-title';
        titleEl.textContent = title;
        header.appendChild(titleEl);
        if (closeBtn) {
            const closeEl = document.createElement('button');
            closeEl.type = 'button';
            closeEl.className = 'acepop-close';
            closeEl.setAttribute('aria-label', '关闭');
            closeEl.innerHTML = '&times;';
            closeEl.addEventListener('click', () => triggerCancel(index));
            header.appendChild(closeEl);
        }
        dialog.appendChild(header);

        const body = document.createElement('div');
        body.className = 'acepop-body';
        if (type === 2) {
            const iframe = document.createElement('iframe');
            iframe.className = 'acepop-iframe';
            iframe.src = typeof content === 'string' ? content : '';
            body.appendChild(iframe);
        } else if (content instanceof Node) {
            body.appendChild(content);
        } else if (doSanitize) {
            body.appendChild(sanitizeNode(String(content)));
        } else {
            body.innerHTML = String(content);
        }
        dialog.appendChild(body);

        if (btn && btn.length) {
            const footer = document.createElement('div');
            footer.className = 'acepop-footer acepop-btn-' + (['left', 'center', 'right'].includes(btnAlign) ? btnAlign : 'c');
            btn.forEach((label, i) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'acepop-btn' + (i > 0 ? ' acepop-btn-secondary' : '');
                b.textContent = label;
                b.addEventListener('click', () => {
                    const cb = opts['btn' + (i + 1)] || (i === 0 ? opts.yes : null);
                    const result = typeof cb === 'function' ? cb(index, dialog) : undefined;
                    if (result !== false) close(index);
                });
                footer.appendChild(b);
            });
            dialog.appendChild(footer);
        }

        container.appendChild(dialog);

        const inst = { type: 'dialog', el: dialog, shade: shadeEl, timer: null, end, cancel, close: () => close(index) };
        instances.set(index, inst);
        if (shadeClose) shadeEl.addEventListener('click', () => triggerCancel(index));
        if (time > 0) inst.timer = setTimeout(() => close(index), time);
        return index;
    }

    function alert(msg, opts = {}) {
        return open({
            title: opts.title || '提示',
            content: contentHtml(msg, opts.icon === undefined ? 3 : opts.icon, opts.html, opts.sanitize),
            area: opts.area || ['380px', 'auto'],
            btn: opts.btn || ['确定'],
            yes: opts.yes,
            time: opts.time || 0,
            shade: opts.shade,
            shadeClose: opts.shadeClose,
            end: opts.end,
            sanitize: opts.sanitize
        });
    }

    function confirm(msg, opts = {}) {
        return open({
            title: opts.title || '确认操作',
            content: contentHtml(msg, opts.icon === undefined ? 5 : opts.icon, opts.html, opts.sanitize),
            area: opts.area || ['400px', 'auto'],
            btn: opts.btn || ['确定', '取消'],
            yes: i => { if (opts.yes) return opts.yes(i); close(i); },
            btn2: i => { if (opts.cancel) return opts.cancel(i); close(i); },
            cancel: i => { if (opts.cancel) return opts.cancel(i); close(i); },
            time: opts.time || 0,
            shade: opts.shade,
            shadeClose: opts.shadeClose,
            end: opts.end,
            sanitize: opts.sanitize
        });
    }

    function prompt(msg, opts = {}) {
        const input = `<input class="acepop-input" type="text" value="${escapeHtml(opts.value || '')}" placeholder="${escapeHtml(opts.placeholder || '')}">`;
        return open({
            title: opts.title || '请输入',
            content: contentHtml(msg, opts.icon, opts.html, opts.sanitize) + input,
            area: opts.area || ['400px', 'auto'],
            btn: opts.btn || ['确定', '取消'],
            yes: (i, dialog) => {
                const field = dialog.querySelector('.acepop-input');
                if (opts.yes) return opts.yes(field.value, i, dialog);
                close(i);
            },
            btn2: i => { if (opts.cancel) return opts.cancel(i); close(i); },
            cancel: i => { if (opts.cancel) return opts.cancel(i); close(i); },
            time: opts.time || 0,
            shade: opts.shade,
            shadeClose: opts.shadeClose,
            end: opts.end,
            sanitize: false // msg 已由 contentHtml 消毒，input 为组件自建标签
        });
    }

    // 全屏加载层：返回 index，可用 acepop.close(index) 关闭
    function loading(msg, opts = {}) {
        const index = ++seed;
        const el = document.createElement('div');
        el.className = 'acepop-loading';
        el.style.zIndex = Z_BASE + index * 2;
        const spin = document.createElement('div');
        spin.className = 'acepop-spinner';
        const text = document.createElement('div');
        text.textContent = String(msg || '加载中...');
        el.appendChild(spin);
        el.appendChild(text);
        root().appendChild(el);

        const inst = { type: 'loading', el, shade: null, timer: null, end: opts.end, close: () => close(index) };
        instances.set(index, inst);
        if (opts.time > 0) inst.timer = setTimeout(() => close(index), opts.time);
        return index;
    }

    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const list = [...instances.entries()].filter(([, inst]) => inst.type === 'dialog');
        if (list.length) triggerCancel(list[list.length - 1][0]);
    });

    global.acepop = {
        version: '0.0.2pre',
        open, alert, confirm, prompt, message, loading, sanitize,
        msg,
        close, closeAll,
        closeTop: () => close()
    };
})(window);
