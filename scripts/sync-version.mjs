import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const version = pkg.version;
if (!version) throw new Error('package.json 缺少 version 字段');

const targets = [
    ['acepop.js', [
        [/^\/\* acepop v\S+ /m, `/* acepop v${version} `],
        [/version: '[^']*'/, `version: '${version}'`]
    ]],
    ['acepop.css', [
        [/^\/\* acepop v\S+ /m, `/* acepop v${version} `]
    ]],
    ['README.md', [
        [/^> 当前版本：`v[^`]*`/m, `> 当前版本：\`v${version}\``]
    ]],
    ['demo.html', [
        [/acepop 弹窗组件 v[^\s<·]+/, `acepop 弹窗组件 v${version}`]
    ]]
];

for (const [file, rules] of targets) {
    const path = join(root, file);
    const before = readFileSync(path, 'utf8');
    let text = before;
    for (const [pattern, replacement] of rules) {
        if (!pattern.test(text)) {
            throw new Error(`${file} 未匹配到 ${pattern}，请检查版本标记格式`);
        }
        text = text.replace(pattern, () => replacement);
    }
    if (text !== before) {
        writeFileSync(path, text, 'utf8');
        console.log(`已更新 ${file}`);
    }
}
console.log(`版本同步完成：v${version}`);
let tagExists = false;
try {
    execFileSync('git', ['rev-parse', '-q', '--verify', `refs/tags/v${version}`], { cwd: root, stdio: 'ignore' });
    tagExists = true;
} catch {
    // 仓库无 git 或标签不存在时忽略
}
if (tagExists) {
    console.log(`注意：标签 v${version} 已存在，发版请换一个版本号`);
} else {
    console.log(`如需发版，提交改动后执行：git tag -a v${version} -m "v${version}"`);
}
