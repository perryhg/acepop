# acepop

> 当前版本：`v0.0.2pre`
>
> 版本号带 `pre` 的为预发布版本，可能不稳定，API、行为与代码可能随时修改；生产环境请使用已打 tag 的正式版本（如 `v0.0.1`）。

一个零依赖、类 [layer](https://github.com/sentsin/layer) 调用方式的轻量级 Web 弹窗组件。提供 `acepop.message()`、`acepop.msg.success()/info()/warning()/error()`、`acepop.alert()`、`acepop.confirm()`、`acepop.prompt()`、`acepop.loading()` 与 `acepop.open()` 等函数式 API，用一行代码即可弹出消息或对话框。

## 特性

- 零 JavaScript 依赖，原生 ES6 编写，不依赖 jQuery / Bootstrap
- 函数式调用，类似 layer：`acepop.message('hello')`、`acepop.msg.success('保存成功')`、`acepop.alert('something wrong')`
- 支持消息提示、警示框、确认框、输入框、全屏加载层与通用自定义弹窗
- 支持 iframe、DOM 节点、自定义宽高、多按钮回调、自动关闭、遮罩点击控制、多弹窗叠加
- 按 `index` 精确关闭指定弹窗，或 `acepop.closeAll()` 一键关闭
- 默认对文本内容做 HTML 转义，对富文本默认执行 `sanitize()` 白名单消毒，避免 XSS
- 图标使用 Bootstrap Icons（可选；不引入图标样式时仅少图标显示）

## 引入

下载 `acepop.js` 与 `acepop.css`，在页面底部引入：

```html
<link rel="stylesheet" href="acepop.css">
<!-- 可选：弹窗内置图标使用 Bootstrap Icons -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">

<script src="acepop.js"></script>
```

引入后全局暴露 `window.acepop`。可直接打开 [demo.html](./demo.html) 预览所有示例。

## 快速开始

```js
acepop.message('hello');
acepop.msg.success('保存成功');
acepop.msg.error('提交失败');
acepop.alert('something wrong');

acepop.confirm('确定删除这条记录吗？', {
    yes: () => acepop.message('已删除', { icon: 'success' })
});

acepop.prompt('请输入项目名称', {
    value: '新项目',
    yes: value => acepop.message('你输入的是：' + value)
});

const loadIndex = acepop.loading('正在处理...');
acepop.close(loadIndex);
```

## API

所有打开类方法均返回整数 `index`，可用于 `acepop.close(index)`。

| 方法 | 说明 |
| --- | --- |
| `acepop.message(msg, opts)` | 视口正中消息弹窗，默认与 `alert` 等宽（380px）、3 行文字高度，窗口与遮罩半透明（窗口 85% 白、遮罩 `0.08`），文字清晰且隐约可见背后内容，2.5 秒自动消失 |
| `acepop.msg.success/info/warning/error(msg, opts)` | 语义化快捷消息对象，预置对应 `icon` 与 `type`，参数与 `message` 相同 |
| `acepop.alert(msg, opts)` | 单按钮提示弹窗，默认错误图标 `3` |
| `acepop.confirm(msg, opts)` | 确定 / 取消确认框，默认问号图标 `5` |
| `acepop.prompt(msg, opts)` | 带输入框的弹窗，`yes(value, index, dialog)` |
| `acepop.loading(msg, opts)` | 全屏加载层，配合 `acepop.close(index)` 关闭 |
| `acepop.open(opts)` | 通用弹窗，支持全部自定义配置 |
| `acepop.close(index)` | 关闭指定弹窗；省略 `index` 时关闭最上层 |
| `acepop.closeAll(type)` | 关闭全部，或仅关闭 `'dialog'` / `'message'` / `'loading'` |
| `acepop.closeTop()` | 关闭最上层弹窗 |
| `acepop.sanitize(html)` | 按白名单消毒富文本，返回安全 HTML 字符串 |

### 消息 / 提示类常用参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `title` | `'信息'` / `'提示'` / `'确认操作'` / `'请输入'` | 标题 |
| `icon` | 见各方法 | `1` info、`2` success、`3` error、`4` warning、`5` question，或同名字符串 |
| `time` | `0`（弹窗）/ `2500`（message） | 自动关闭毫秒数，`0` 表示不自动关闭 |
| `area` | `['420px', 'auto']`（message 为 `['380px', '3行高']`） | 宽高，如 `['600px', '400px']` |
| `shade` | `0.15` | 半透明遮罩透明度，范围 0.05~0.45；message 遮罩仅视觉压暗，不阻塞背后点击 |
| `btn` | `['确定']` | 按钮文字数组，最多按 `btn` / `btn2` / `btn3`... 绑定回调 |
| `yes` / `cancel` | `null` | 确定与取消回调；回调返回 `false` 可阻止关闭 |
| `end` | `null` | 弹窗关闭后回调 |
| `html` | `false` | 为 `true` 时允许 `msg` 中包含富文本（默认经过 `sanitize()` 消毒） |
| `sanitize` | `true` | 是否对富文本做白名单消毒；仅内容完全可信时设为 `false` |

### `acepop.open(opts)` 配置项

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `title` | `'信息'` | 标题栏文本 |
| `content` | `''` | HTML 字符串、DOM 节点；`type: 2` 时为 iframe 地址 |
| `type` | `0` | `0` 普通内容，`2` iframe |
| `area` | `['420px', 'auto']` | 宽高数组 |
| `btn` | `['确定']` | 按钮数组 |
| `btnAlign` | `'c'` | 按钮对齐：`'left'` / `'center'` / `'right'` |
| `shade` | `0.15`（message 为 `0.08`） | 遮罩透明度（0.05~0.45，默认轻微压暗背景，可透过遮罩看到背后内容；`0` 或 `false` 关闭遮罩） |
| `shadeClose` | `true` | 点击遮罩是否关闭 |
| `closeBtn` | `true` | 是否显示右上角关闭按钮 |
| `time` | `0` | 自动关闭毫秒数 |
| `anim` | `'scale'` | 进场动画：`'scale'` / `'fade'` |
| `id` | `''` | 给弹窗容器设置 id |
| `yes` / `btn2` / `btn3` ... | `null` | 按按钮顺序触发的回调，参数 `(index, dialog)` |
| `cancel` | `null` | 关闭按钮、遮罩或 Esc 触发；返回 `false` 阻止关闭 |
| `end` | `null` | 关闭后回调 |
| `sanitize` | `true` | 对字符串 `content` 默认执行富文本消毒；完全可信时设为 `false`，传入 DOM 节点不消毒 |

## 完整示例

```js
const index = acepop.open({
    title: '编辑资料',
    area: ['520px', 'auto'],
    content: '<p>弹窗内容，支持 HTML 或 DOM 节点。</p>',
    btn: ['保存', '校验', '取消'],
    yes: () => acepop.message('已保存', { icon: 'success' }),
    btn2: () => {
        acepop.message('校验未通过，弹窗保持打开', { icon: 'warning' });
        return false; // 返回 false 不关闭
    },
    btn3: () => acepop.message('已取消'),
    end: () => console.log('弹窗已关闭')
});

acepop.close(index); // 也可手动关闭
```

iframe 弹窗：

```js
acepop.open({
    title: '内嵌页面',
    type: 2,
    content: 'https://example.com',
    area: ['680px', '420px']
});
```

## 安全说明

- 纯文本：`message` / `alert` / `confirm` / `prompt` 的 `msg` 默认按纯文本处理（转义或 `textContent`），不解析 HTML。
- 富文本：传 `html: true` 或在 `open({ content })` 中传 HTML 字符串时，默认自动执行 `acepop.sanitize()`：
  - 使用 `DOMParser` 惰性解析 + `createElement` 重建 DOM，不执行脚本、不加载远程资源；
  - 仅保留普通排版标签（`strong` / `em` / `b` / `i` / `u` / `s` / `br` / `p` / `div` / `span` / `ul` / `ol` / `li` / `blockquote` / `pre` / `code` / `h1`~`h6` / `table` 等），**不保留任何属性**（含 `onclick`、`style`、`href`、`src`）；
  - `script` / `style` / `iframe` / `object` / `embed` / `svg` / `math` / `form` / `input` 等高危标签连同子节点直接丢弃；链接、图片等未知标签降级为纯文本。
- 如需展示完全可信的自定义 HTML（如表单控件、带 class 的片段），可显式传 `sanitize: false`，或直接传 DOM 节点。
- 也可单独调用 `acepop.sanitize(str)` 获取消毒后的 HTML 字符串。

## 版本维护

版本号统一维护在 `package.json` 的 `version` 字段。修改后运行：

```bash
npm run build
```

会自动同步到 `acepop.js`（头部注释与 `acepop.version`）、`acepop.css`、`README.md` 顶部与 `demo.html` 页脚。脚本使用 Node 内置模块，零依赖且可重复执行。

发版时在 `build` 之后提交改动并打附注标签（`<version>` 为 `package.json` 中的版本号，不含 `v`）：

```bash
git add package.json scripts/sync-version.mjs acepop.js acepop.css README.md demo.html
git commit -m "release v<version>"
git tag -a v<version> -m "v<version>"
git push origin <branch> --follow-tags
```

`--follow-tags` 只推送与本次提交关联的附注标签；打标签前请先确认 `npm run build` 的执行结果。

## 许可

[MIT](./LICENSE)
