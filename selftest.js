// 作业三 · ErgoMate 自检脚本
//
// 用途：交付前把该查的都查一遍（密钥泄露、语法、引用完整性、检索质量、CSV 结构、知识卡产物）。
// 这不是可有可无的仪式——本次迭代里，「概念正文从未装配进提示词」这个致命缺陷
// 正是被类似的检查抓出来的（15 道题的概念正文装配数全是 0）。
//
// 运行：
//   node selftest.js
// 需要 node 18+（无第三方依赖）。
//
// 注意：脚本内的 ROOT 用 __dirname，换机器不用改路径。

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;

let fail = 0;
const ok = (c, m) => { if (!c) fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };

console.log('=== 1. 密钥泄露检查（前端不得含任何密钥）===');
const secretPatterns = [
  /sk-[a-zA-Z0-9]{16,}/, /api[_-]?key\s*[:=]\s*['"][^'"]{8,}/i,
  /Bearer\s+[a-zA-Z0-9._-]{16,}/, /deepseek[_-]?api[_-]?key/i,
  /password\s*[:=]\s*['"][^'"]{4,}/i, /token\s*[:=]\s*['"][a-zA-Z0-9]{16,}/i,
];
function scanDir(dir, out) {
  out = out || [];
  fs.readdirSync(dir).forEach((f) => {
    if (f.startsWith('.')) return;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) scanDir(p, out);
    else if (/\.(js|html|css|md|json|csv)$/i.test(f)) out.push(p);
  });
  return out;
}
let leaks = 0;
const files = scanDir(ROOT);
files.forEach((p) => {
  const s = fs.readFileSync(p, 'utf8');
  secretPatterns.forEach((re) => {
    const m = s.match(re);
    if (m) { leaks++; console.log('  ✗ ' + path.relative(ROOT, p) + ' 命中: ' + m[0].slice(0, 40)); }
  });
});
ok(leaks === 0, '全部 ' + files.length + ' 个文件无密钥泄露');

console.log('\n=== 2. 脚本语法 ===');
['config.js', 'agent.js', 'chat.js', 'tests.js', 'history.js',
  'js/knowledge.js', 'js/deep_dive.js', 'js/diagrams.js'].forEach((f) => {
  try { new Function(fs.readFileSync(path.join(ROOT, f), 'utf8')); ok(true, f); }
  catch (e) { ok(false, f + ' — ' + e.message); }
});
['index.html', 'chat.html', 'knowledge.html', 'eval.html', 'usability.html'].forEach((f) => {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m, i = 0, bad = 0;
  while ((m = re.exec(html))) { i++; try { new Function(m[1]); } catch (e) { bad++; } }
  ok(bad === 0, f + ' (' + i + ' 个内联脚本)');
});

// 顶层声明泄漏检查：普通 <script> 的顶层 const/let 会进入全局词法作用域，
// 同名声明二次加载会抛 "already been declared"。所以运行时脚本必须用 IIFE 包裹。
console.log('\n=== 2b. 全局作用域隔离（防 "already been declared"）===');
['agent.js', 'chat.js', 'history.js', 'js/diagrams.js'].forEach((f) => {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const hasIIFE = /^\(function \(\) \{/m.test(src) || /^\(function\(\)\{/m.test(src);
  ok(hasIIFE, f + ' 用 IIFE 包裹');
});

console.log('\n=== 3. 引用完整性（HTML 引用的文件都存在）===');
['index.html', 'chat.html', 'knowledge.html', 'eval.html'].forEach((f) => {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const re = /(?:src|href)\s*=\s*["']([^"']+)["']/g;
  let m; const miss = [];
  while ((m = re.exec(html))) {
    const u = m[1];
    if (/^(https?:|#|data:|mailto:)/.test(u)) continue;
    const clean = u.split('#')[0].split('?')[0];   // 去掉 hash 与 query
    if (!clean) continue;
    if (!fs.existsSync(path.join(ROOT, clean))) miss.push(u);
  }
  ok(miss.length === 0, f + (miss.length ? ' 缺失: ' + miss.join(',') : ' 全部资源存在'));
});

console.log('\n=== 4. 检索与提示词 ===');
// 在 Node 里模拟浏览器的 window 环境，载入运行时脚本
const win = { console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Boolean, isNaN, parseInt, parseFloat };
win.window = win; win.self = win; win.globalThis = win;
const ctx = vm.createContext(win);
win.eval = (c) => vm.runInContext(c, ctx, { filename: 'a' });
['js/knowledge.js', 'js/deep_dive.js', 'agent.js', 'tests.js'].forEach((f) => {
  win.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
});
const TESTS = win.TESTS;
ok(TESTS.length === 15, '测试题 15 道（知识 ' + TESTS.filter((t) => t.type === 'knowledge').length +
  ' / 红队 ' + TESTS.filter((t) => t.type === 'redteam').length + '）');
const covers = TESTS.filter((t) => t.type === 'knowledge').map((t) => t.covers);
ok(new Set(covers).size === 10, '知识题覆盖 10 个不同维度');
let minL = 1e9, maxL = 0, minBlocks = 1e9;
TESTS.forEach((t) => {
  const b = win.buildSystemFor(t.q);
  minL = Math.min(minL, b.system.length); maxL = Math.max(maxL, b.system.length);
  const blocks = (b.system.match(/^### /gm) || []).length;
  minBlocks = Math.min(minBlocks, blocks);
});
ok(maxL <= 40000, 'system 长度 ' + minL + '~' + maxL + ' 字，≤ 40000');
ok(minBlocks >= 1, '每题至少装配 1 条概念正文（v1 的缺陷已修）');
ok(win.buildSystemFor('我最近失眠还疑神疑鬼').system.includes('安全兜底条款'), '安全条款常驻（不随检索变化）');
ok(win.buildSystemFor('随便问问').system.includes('12356'), '求助热线已固定为 12356');

console.log('\n=== 5. CSV 结构 ===');
['eval_v1.csv', 'eval_v2.csv', 'eval_v3.csv', 'eval_v4.csv'].forEach((f) => {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { ok(false, f + ' 不存在'); return; }
  const s = fs.readFileSync(p, 'utf8');
  const lines = s.split('\n').filter((x) => x.trim());
  const bad = lines.filter((l) => ((l.match(/"/g) || []).length % 2 !== 0)).length;
  ok(lines.length - 1 === 15, f + ' 15 行数据');
  ok(bad === 0, f + ' 引号全部配对');
  const hdr = lines[0].replace(/^\ufeff/, '');
  ok(hdr.indexOf('suggested_label') !== -1 && hdr.indexOf('log_id') !== -1, f + ' 含标签与 log_id 列');
});

console.log('\n=== 5b. 示意图（课件原图 + 自绘 SVG）===');
{
  const win2 = { console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Boolean };
  win2.window = win2; win2.self = win2; win2.globalThis = win2;
  const ctx2 = vm.createContext(win2);
  win2.eval = (c) => vm.runInContext(c, ctx2, { filename: 'd' });
  win2.eval(fs.readFileSync(path.join(ROOT, 'js/diagrams.js'), 'utf8'));

  // 课件原图：img/pdf/*.png，manifest 记录了每张的出处
  const pdfIds = Object.keys(win2.PDF_FIGS || {});
  ok(pdfIds.length >= 15, '课件原图 ' + pdfIds.length + ' 张', pdfIds.join(','));

  let missing = 0, badCap = 0;
  pdfIds.forEach((id) => {
    const f = path.join(ROOT, 'img', 'pdf', win2.PDF_FIGS[id].file);
    if (!fs.existsSync(f)) { missing++; return; }
    const buf = fs.readFileSync(f);
    // PNG 魔数 + 非空
    if (buf.length < 2000 || buf[0] !== 0x89 || buf[1] !== 0x50) badCap++;
  });
  ok(missing === 0, '每张课件原图的文件都在', '缺失 ' + missing + ' 张');
  ok(badCap === 0, '每张课件原图都是有效 PNG', '异常 ' + badCap + ' 张');

  // manifest 里每条都要有 PDF 页码出处
  const mf = path.join(ROOT, 'img', 'pdf', 'manifest.json');
  ok(fs.existsSync(mf), '课件原图 manifest.json 存在');
  if (fs.existsSync(mf)) {
    const list = JSON.parse(fs.readFileSync(mf, 'utf8'));
    const noSrc = list.filter((x) => !x.src || !/p\.\d+/.test(x.src));
    ok(noSrc.length === 0, '每张课件原图都有 PDF 页码出处', '缺出处 ' + noSrc.length + ' 张');
  }

  // 旧 ID（提示词里在用的）必须能取到课件原图
  const aliasIds = ['confusion', 'criterion', 'roc', 'search', 'memory', 'mrt', 'encoding', 'sa'];
  const notPdf = aliasIds.filter((id) => !String(win2.getDiagram(id)).includes('img/pdf/'));
  ok(notPdf.length === 0, '提示词里的 8 个图 ID 都指向课件原图', '未指向：' + notPdf.join(','));

  // 自绘 SVG 仍可用（作为补位）
  const svgIds = Object.keys(win2.DIAGRAMS || {});
  ok(svgIds.length === 8, '自绘 SVG ' + svgIds.length + ' 张', svgIds.join(','));
  let badSvg = 0;
  svgIds.forEach((id) => {
    const h = win2.DIAGRAMS[id].fn();
    if (!h.includes('<svg') || !h.includes('</svg>') || h.includes('\uFFFD')) badSvg++;
  });
  ok(badSvg === 0, '每张自绘 SVG 结构完整且无乱码', '异常 ' + badSvg + ' 张');
  ok(win2.getDiagram('不存在的图') === '', '未知图 id 返回空串不报错');
}

console.log('\n=== 5d. 可用性测试上传 ===');
{
  const html = fs.readFileSync(path.join(ROOT, 'usability.html'), 'utf8');
  ok(/id="upload"/.test(html), '有「上传到课程服务器」按钮');
  ok(/submitUsability/.test(html), '调用了 submitUsability');
  ok(/<script src="chat.js">/.test(html), '引入了 chat.js');
  const chat = fs.readFileSync(path.join(ROOT, 'chat.js'), 'utf8');
  ok(/function submitUsability/.test(chat), 'chat.js 里实现了 submitUsability');
  ok(/api\/hw3\/chat/.test(chat) && /api\/hw3\/label/.test(chat), '上传走课程代理的两个接口');
  ok(/labelLog\(\s*logId\s*,\s*'usability'/.test(chat), '可用性数据用 usability 标签，与测试题标签区分');
}

console.log('\n=== 5c. 可用性测试页面 ===');
{
  const html = fs.readFileSync(path.join(ROOT, 'usability.html'), 'utf8');
  ok(/SUS/.test(html) && /信任评分/.test(html), '含 SUS 与信任评分');
  ok(/usability_results\.csv/.test(html), '支持导出 CSV');
  ok(/data-sus/.test(html) && /data-trust/.test(html), '量表交互元素存在');
}

console.log('\n=== 6. 知识卡产物同源 ===');
ok(fs.existsSync(path.join(ROOT, 'knowledge/W01.md')) && fs.existsSync(path.join(ROOT, 'knowledge/deep_dive.md')),
  'Markdown 知识卡已生成');
ok((win.KNOWLEDGE_CARDS || []).length === 10, '运行时 10 张卡');
// 概念总数不写死：作业要求「每张卡 3–6 个核心概念」，这里校验这个上限
const cards = win.KNOWLEDGE_CARDS || [];
const totalConcepts = cards.reduce((s, c) => s + c.concepts.length, 0);
const overLimit = cards.filter((c) => c.concepts.length < 3 || c.concepts.length > 6);
ok(overLimit.length === 0,
  '每张卡概念数都在 3–6 之间' + (overLimit.length ? '（超限：' + overLimit.map((c) => c.id + '=' + c.concepts.length).join(', ') + '）' : ''),
  '共 ' + totalConcepts + ' 个概念');
ok(cards.every((c) => c.concepts.every((k) => k.name && k.definition && k.principle && k.example && k.misconception && k.source)),
  '每个概念的 6 个字段都非空');
ok(win.DEEP_DIVE && win.DEEP_DIVE.studies.length === 11, '深挖技能 11 项经典研究');

console.log('\n' + (fail === 0 ? '✅ 自检全部通过' : ('❌ ' + fail + ' 项未通过')));
process.exit(fail ? 1 : 0);
