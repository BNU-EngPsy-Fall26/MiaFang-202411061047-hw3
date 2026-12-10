// 作业三 · ErgoMate 示意图自测
//
// 运行：node diagram_test.js
// 无第三方依赖：SVG 结构用简单的标签配对检查代替 DOM 解析，
// 这样助教 clone 下来直接就能跑（不需要 npm install）。
//
// 检查：8 张图都在、SVG 标签成对、viewBox 合法、无乱码字符、
//       未知图 id 不报错、关键词猜测正常。

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;

let fail = 0;
const ok = (c, m, extra) => { if (!c) fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (extra ? ' | ' + extra : '')); };

// 在 Node 里模拟浏览器 window，载入 diagrams.js
const win = { console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Boolean };
win.window = win; win.self = win; win.globalThis = win;
const ctx = vm.createContext(win);
win.eval = (c) => vm.runInContext(c, ctx, { filename: 'diagrams' });
win.eval(fs.readFileSync(path.join(ROOT, 'js/diagrams.js'), 'utf8'));

/** 粗略的标签配对检查：统计开闭标签数量是否一致。 */
function tagsBalanced(svg) {
  const opens = (svg.match(/<svg[\s>]/g) || []).length;
  const closes = (svg.match(/<\/svg>/g) || []).length;
  const gOpen = (svg.match(/<g[\s>]/g) || []).length;
  const gClose = (svg.match(/<\/g>/g) || []).length;
  const tOpen = (svg.match(/<text[\s>]/g) || []).length;
  const tClose = (svg.match(/<\/text>/g) || []).length;
  return opens === closes && gOpen === gClose && tOpen === tClose && opens === 1;
}

console.log('=== 课件原图（img/pdf）===');
const pdfIds = Object.keys(win.PDF_FIGS || {});
ok(pdfIds.length >= 15, '课件原图 ' + pdfIds.length + ' 张', pdfIds.join(','));

pdfIds.forEach((id) => {
  const f = win.PDF_FIGS[id];
  const p = path.join(ROOT, 'img', 'pdf', f.file);
  const exists = fs.existsSync(p);
  let valid = false, size = 0;
  if (exists) {
    const buf = fs.readFileSync(p);
    size = buf.length;
    // PNG 魔数
    valid = buf.length > 2000 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  const html = win.getDiagram(id);
  const hasImg = html.includes('img/pdf/' + f.file);
  const hasSrc = /p\.\d+/.test(f.src);
  const noJunk = !html.includes('\uFFFD');
  ok(exists && valid && hasImg && hasSrc && noJunk,
    id + ' 课件原图有效',
    (size / 1024).toFixed(0) + 'KB' + (hasSrc ? '' : ' 缺出处'));
});

console.log('\n=== 旧图 ID 指向课件原图 ===');
const ALIAS_IDS = ['confusion', 'criterion', 'roc', 'search', 'memory', 'mrt', 'encoding', 'sa'];
ALIAS_IDS.forEach((id) => {
  const html = win.getDiagram(id);
  const isPdf = html.includes('img/pdf/');
  ok(isPdf, id + ' → 课件原图', isPdf ? (html.match(/img\/pdf\/([\w.]+)/) || [])[1] : '仍是自绘 SVG');
});

console.log('\n=== 自绘 SVG（补位用）===');
const ids = Object.keys(win.DIAGRAMS || {});
ok(ids.length === 8, '自绘 SVG ' + ids.length + ' 张', ids.join(','));

ids.forEach((id) => {
  // 自绘的那张，直接调构造函数拿 SVG 源码（getDiagram 现在优先给课件图）
  const html = win.DIAGRAMS[id].fn();
  const hasSvg = html.includes('<svg');
  const hasClose = html.includes('</svg>');
  const vb = (html.match(/viewBox="([^"]+)"/) || [])[1] || '';
  const vbOk = /^\d+(\.\d+)?\s+\d+(\.\d+)?\s+\d+(\.\d+)?\s+\d+(\.\d+)?$/.test(vb.trim());
  const noJunk = !html.includes('\uFFFD');
  const texts = (html.match(/<text/g) || []).length;

  ok(hasSvg && hasClose && tagsBalanced(html) && vbOk && noJunk,
    id + ' SVG 结构合法',
    'viewBox=' + vb + ' 文本节点=' + texts + (noJunk ? '' : ' 含乱码'));
});

console.log('\n=== 容错 ===');
ok(win.getDiagram('不存在的图') === '', '未知 id 返回空串而不是报错');
ok(win.getDiagram('') === '', '空 id 返回空串');

console.log('\n=== 关键词猜测 ===');
const cases = [
  ['击中率和虚报率同时上升说明了什么', 'confusion'],
  ['什么是 d′ 和 β 的区别', 'criterion'],
  ['ROC 曲线怎么画', 'roc'],
  ['视觉搜索的特征搜索和联合搜索', 'search'],
  ['工作记忆容量是 7 还是 4', 'memory'],
  ['多资源理论四维冲突', 'mrt'],
  ['气泡图适合表示关键指标吗', 'encoding'],
  ['态势感知三层', 'sa'],
];
cases.forEach(([q, expect]) => {
  const got = win.guessDiagrams(q);
  ok(got.indexOf(expect) !== -1, '「' + q + '」→ ' + expect,
    '实际猜到: ' + (got.join(',') || '（无）'));
});
ok(win.guessDiagrams('随便聊聊今天天气').length === 0, '无关话题不猜图');

console.log('\n' + (fail === 0 ? '✅ 示意图自测全部通过' : ('❌ ' + fail + ' 项未通过')));
process.exit(fail ? 1 : 0);
