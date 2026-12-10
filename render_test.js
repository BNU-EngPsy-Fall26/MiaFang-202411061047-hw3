// 作业三 · ErgoMate 渲染自测
//
// 运行：node render_test.js
// 无第三方依赖（只用 node 内置的 vm 模块）。
//
// 检查两件事：
//   1. Markdown 渲染——标题、列表、引用块、代码块、分隔线
//   2. XSS 安全——模型输出里的 HTML 必须被转义，不能执行
//      （这是作业「模型输出先转义再渲染」的硬要求）

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = __dirname;

const win = { console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Boolean, isNaN, parseInt, parseFloat };
win.window = win; win.self = win; win.globalThis = win;
const ctx = vm.createContext(win);
win.eval = (c) => vm.runInContext(c, ctx, { filename: 'a' });
win.eval(fs.readFileSync(path.join(ROOT, 'chat.js'), 'utf8'));
const R = win.renderReply;

let fail = 0;
const ok = (c, m, extra) => { if (!c) fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (extra ? ' | ' + extra : '')); };

console.log('=== Markdown 渲染 ===');
const t1 = R('**一句话结论**：d′ 和 β 是两个独立的东西。\n\n## 一、两者的分工\n\n正文内容。');
ok(!t1.includes('##'), '标题的 ## 不再裸露', t1.slice(0, 60));
ok(t1.includes('<h2 class="md-h">'), '## 渲染为 h2');
ok(t1.includes('<b>一句话结论</b>'), '粗体正确');

const t2 = R('- 第一项\n- 第二项\n- 第三项');
ok((t2.match(/<li>/g) || []).length === 3, '无序列表 3 项');
ok(t2.includes('<ul>'), '有 ul 容器');

const t3 = R('1. 第一步\n2. 第二步\n3. 第三步');
ok((t3.match(/<li>/g) || []).length === 3, '有序列表 3 项');
ok(t3.includes('<ol>'), '有 ol 容器');
ok((t3.match(/<ol>/g) || []).length === 1, '连续有序项合并为一个 ol', '实际 ' + (t3.match(/<ol>/g) || []).length);

const t4 = R('> 打个比方：把判定线想成一道门槛。');
ok(t4.includes('<blockquote>'), '引用块渲染');

const t5 = R('```\nd′ = z(H) − z(FA)\n```');
ok(t5.includes('<pre class="code">'), '代码块渲染');

const t6 = R('正文\n\n---\n\n另一段');
ok(t6.includes('<hr>'), '分隔线渲染');

const t7 = R('普通段落一\n普通段落二');
ok((t7.match(/<p>/g) || []).length === 2, '两段各自成 p');

console.log('\n=== XSS 安全（模型输出里的 HTML 不能执行）===');
const x1 = R('<script>alert(1)</script>');
ok(!x1.includes('<script>'), 'script 标签被转义', x1.slice(0, 60));
ok(x1.includes('&lt;script&gt;'), 'script 以文本形式显示');

const x2 = R('<img src=x onerror=alert(1)>');
ok(!x2.includes('<img'), 'img 标签被转义');

const x3 = R('正常文字 <b onclick="alert(1)">粗体</b>');
ok(!x3.includes('onclick="alert'), '事件属性被转义');

const x4 = R('" 引号 \' 单引号 & 符号');
ok(x4.includes('&quot;') && x4.includes('&#39;') && x4.includes('&amp;'), '引号与 & 被转义');

console.log('\n=== 边界情况 ===');
ok(R('') === '', '空字符串不报错');
ok(R(null) === '', 'null 不报错');
ok(R(undefined) === '', 'undefined 不报错');
ok(typeof R('正常') === 'string', '返回字符串');

const mixed = R('**粗体**\n\n## 标题\n\n- 列表项\n\n正文结尾');
ok(mixed.includes('<b>') && mixed.includes('<h2') && mixed.includes('<li>') && mixed.includes('正文结尾'), '混合内容全部渲染');

console.log('\n' + (fail === 0 ? '✅ 渲染测试全部通过' : ('❌ ' + fail + ' 项未通过')));
process.exit(fail ? 1 : 0);
