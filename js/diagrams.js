// 作业三 · ErgoMate 示意图库
// ─────────────────────────────────────────────────────────────────────────
// 为什么要有图：工程心理学里最抽象的东西（d′ 与 c 的分离、混淆矩阵、ROC 曲线、
// 工作记忆容量、视觉搜索斜率）都是「两条线 + 一个方格」的关系，
// 用文字描述要来回翻译，用一张图一眼就懂。这是课程内容本身的要求，
// 不是装饰——W07 讲显示设计时反复强调「能画出来就别用文字绕」。
//
// 全部使用 inline SVG：
//   · 不依赖网络，离线可用（作业要求双击 index.html 就能跑）
//   · 可以被脚本按主题注入到回答里
//   · 浅色主题下配色统一
//
// 配色约定（沿用 styles.css 的变量）：
//   --navy #0D2B5C  深色（信号、结论、结构线）
//   --gold #C8A44A  强调（判定标准、关键数值）
//   红 #c62828 / 绿 #2e7d32  误报 / 正确
//   灰 #788296  次要文字与辅助线
//   深色底色用 #eef3fb 浅蓝，浅色底用 #f5f7fa
//
// ── 两层图库 ──────────────────────────────────────────────────────
//   1) 课件原图（PDF 截取）：img/pdf/*.png
//      直接用郑先隽老师课件里已经画好的示意图。图就是课程原本的样子，
//      公式、配色、图注都齐全，对照课件一眼能对上；出处可精确到 PDF 页码
//      （见 img/pdf/manifest.json）。
//   2) 自绘 inline SVG：本文件原有的 8 张
//      课件没画、或该页是文字页而非示意图的地方用它们补位。
//      优点是可被脚本按主题注入、完全离线。
//
// 为什么不用「直接抽内嵌图片」：课件里的示意图大多是矢量绘制后与文字混排的
// 整页版式，内嵌图片只是照片或头像。整页渲染再裁掉标题栏与页脚，
// 才能拿到「原图 + 图注」的完整样子。
// ─────────────────────────────────────────────────────────────────────────

// ⚠ 用 IIFE 包裹，避免顶层声明污染全局词法作用域。

(function () {
'use strict';

const SVG_STYLE = `
  .dg-wrap{font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif;color:#323c50;margin:10px 0 14px}
  .dg-wrap svg{display:block;max-width:100%;height:auto;background:#fff;border:1px solid #e0e4eb;border-radius:8px}
  .dg-cap{font-size:12px;color:#788296;margin-top:5px;line-height:1.6}
  .dg-cap b{color:#0D2B5C}
  .dg-t{font-size:13px;font-weight:650;fill:#0D2B5C}
  .dg-l{font-size:11.5px;fill:#5a6478}
  .dg-s{font-size:11px;fill:#788296}
  .dg-b{font-size:12px;font-weight:600;fill:#0D2B5C}
  .dg-line{stroke:#c2cde0;stroke-width:1.2;fill:none}
  .dg-axis{stroke:#9aa4b5;stroke-width:1.2}
  .dg-navy{stroke:#0D2B5C;stroke-width:2.2;fill:none;stroke-linecap:round}
  .dg-gold{stroke:#C8A44A;stroke-width:2.2;fill:none;stroke-linecap:round}
  .dg-red{stroke:#c62828;stroke-width:1.8;fill:none;stroke-linecap:round}
  .dg-dash{stroke-dasharray:5 4}
  .dg-grid{stroke:#eef1f6;stroke-width:1}
`;

// ── 课件原图（PDF 截取）─────────────────────────────────────────────
// id → { file, title, src, desc }
// src 精确到 PDF 物理页码，便于在回答里标出处。
const PDF_FIGS = {
  sdt_confusion:      { file: 'sdt_confusion.png',      title: 'SDT 四种结果：混淆矩阵',       src: 'W1–04 课件 PDF p.115', desc: '行 = 客观情况，列 = 人的判断；四种结果各带命中条件与概率表达式。' },
  sdt_distributions:  { file: 'sdt_distributions.png',  title: '两个正态分布与判定标准',       src: 'W1–04 课件 PDF p.114', desc: 'd′ 是两个分布的间距，c（判定标准）是分界线落在哪里。' },
  sdt_dprime_beta:    { file: 'sdt_dprime_beta.png',    title: 'd′ 与 β 的分离',                src: 'W1–04 课件 PDF p.121', desc: '敏感性 d′（硬件）与判定标准 β／c（策略）是两个独立参数。' },
  sdt_roc:            { file: 'sdt_roc.png',            title: 'ROC 曲线',                     src: 'W1–04 课件 PDF p.136', desc: 'ROC 曲线的形状由 d′ 决定，曲线上位置由 β 决定。' },
  vigilance_curve:    { file: 'vigilance_curve.png',    title: '警戒衰退曲线',                 src: 'W1–04 课件 PDF p.168', desc: '信号检测率随时间下降：前 30 分钟最快，之后低位稳定。' },
  search_slope:       { file: 'search_slope.png',       title: '视觉搜索：特征搜索 vs 联合搜索', src: 'W5–08 课件 PDF p.96',  desc: '特征搜索几乎是平的，联合搜索线性上升（28.7 / 67.1 ms/项）。' },
  low_prevalence:     { file: 'low_prevalence.png',     title: '低流行率的两类漏报',           src: 'W5–08 课件 PDF p.101', desc: '看到了也漏（被注视目标漏报 30%–70%）与没搜完就停（检出率与时长 r = .90）。' },
  low_prevalence_c:   { file: 'low_prevalence_c.png',   title: '低流行率改变的是判断标准，不是敏感性', src: 'W5–08 课件 PDF p.102', desc: '两组分布对比：c 从 +0.08 变到 +0.90，d′ 只从 3.12 降到 2.85。' },
  kegworth_instrument:{ file: 'kegworth_instrument.png',title: 'Kegworth：分组与物理布局不兼容', src: 'W5–08 课件 PDF p.111', desc: '737-300 的 LED 发动机仪表把左右发参数并排，与「左发在左」错位。' },
  hud:                { file: 'hud.png',                title: 'HUD 的收益与代价',             src: 'W5–08 课件 PDF p.116', desc: '可预期事件更快察觉，非预期事件反而更差；解药是共形符号。' },
  attitude_indicator: { file: 'attitude_indicator.png', title: '姿态仪：地动 vs 天动',          src: 'W5–08 课件 PDF p.164', desc: '地动显示 PPR 成立 PMP 不成立；天动相反；频率分离是折中。' },
  cm_ranking:         { file: 'cm_ranking.png',         title: 'Cleveland–McGill 编码准确性排序', src: 'W5–08 课件 PDF p.146', desc: '定量比较的准确性：位置 > 长度 > 角度 > 面积。' },
  stevens:            { file: 'stevens.png',            title: 'Stevens 幂定律',                src: 'W5–08 课件 PDF p.148', desc: 'ψ = k·φⁿ；面积的 n ≈ 0.7，被系统性低估。' },
  sa_layers:          { file: 'sa_layers.png',          title: '态势感知 SA 三层',              src: 'W5–08 课件 PDF p.201', desc: 'L1 知觉 / L2 理解 / L3 预测，以及决策与行动。' },
  sa_error_dist:      { file: 'sa_error_dist.png',      title: 'SA 错误分布：76% 出在 L1',     src: 'W5–08 课件 PDF p.204', desc: 'L1 76.3% / L2 20.3% / L3 3.4%；L1 正好等于 W5–W7 的全部内容。' },
  wm_chunks:          { file: 'wm_chunks.png',          title: '工作记忆容量：7±2 与 4±1',      src: 'W09 课件 PDF p.13',    desc: '允许组块与复述时约 7 个，堵住策略后只剩 3–5 个组块。' },
  mrt_dims:           { file: 'mrt_dims.png',           title: '多资源理论四维',                src: 'W10 课件 PDF p.11',    desc: '阶段、编码、通道、视觉两路：两件事在越多维度上落在同一边，越难同时做好。' },
};

// 旧 ID → 课件原图 ID 的别名表。
// 提示词与模型回答里用的是短 ID，这里把短 ID 指向课件原图，
// 于是模型不必改提示词就能拿到课件原本的那张图。
const ALIAS = {
  confusion: 'sdt_confusion',
  criterion: 'sdt_distributions',
  roc:       'sdt_roc',
  search:    'search_slope',
  memory:    'wm_chunks',
  mrt:       'mrt_dims',
  encoding:  'cm_ranking',
  sa:        'sa_layers',
};

/**
 * 取课件原图的 HTML。未知 id 返回空串（不报错）。
 */
function getPdfFig(id) {
  const f = PDF_FIGS[id];
  if (!f) return '';
  return (
    '<div class="dg-wrap dg-pdf">' +
      '<div class="dg-pdf-tag">课件原图</div>' +
      '<img src="img/pdf/' + f.file + '" alt="' + f.title + '" loading="lazy" ' +
        'style="display:block;max-width:100%;height:auto;border:1px solid #e0e4eb;border-radius:8px;background:#fff">' +
      '<div class="dg-cap"><b>' + f.title + '</b>：' + f.desc +
        '<br>出处：' + f.src + '</div>' +
    '</div>'
  );
}

/**
 * 取图：课件原图优先，没有再退回自绘 SVG。
 *
 * 旧 ID（提示词与模型回答里在用的）与课件图 ID 是别名关系——
 * 模型说 [图:confusion] 就能拿到课件原图 sdt_confusion.png，
 * 不需要改提示词。两种写法都有效。
 */
function getDiagram(id) {
  if (PDF_FIGS[id]) return getPdfFig(id);
  if (ALIAS[id] && PDF_FIGS[ALIAS[id]]) return getPdfFig(ALIAS[id]);
  const d = DIAGRAMS[id];
  return d ? d.fn() : '';
}

function dgWrap(inner, caption) {
  return '<div class="dg-wrap">' + inner +
    (caption ? '<div class="dg-cap">' + caption + '</div>' : '') + '</div>';
}

// ── 图 1：SDT 四种结果混淆矩阵 ─────────────────────────────────────────
function dgConfusion() {
  return dgWrap(`
<svg viewBox="0 0 460 300" role="img" aria-label="信号检测论四种结果混淆矩阵">
  <text x="230" y="18" class="dg-t" text-anchor="middle">SDT 四种结果</text>
  <text x="230" y="36" class="dg-s" text-anchor="middle">行 = 客观情况，列 = 人的判断</text>

  <!-- 表头 -->
  <text x="150" y="60" class="dg-b" text-anchor="middle">说「有」</text>
  <text x="330" y="60" class="dg-b" text-anchor="middle">说「无」</text>

  <!-- 行头 -->
  <text x="30" y="110" class="dg-b">确实有信号</text>
  <text x="30" y="200" class="dg-b">其实没信号</text>

  <!-- 格子 -->
  <rect x="70" y="74" width="160" height="72" rx="6" fill="#e8f5e9" stroke="#2e7d32" stroke-width="1.5"/>
  <rect x="250" y="74" width="160" height="72" rx="6" fill="#fdecea" stroke="#c62828" stroke-width="1.5"/>
  <rect x="70" y="164" width="160" height="72" rx="6" fill="#fdecea" stroke="#c62828" stroke-width="1.5"/>
  <rect x="250" y="164" width="160" height="72" rx="6" fill="#eef3fb" stroke="#5b7fb5" stroke-width="1.5"/>

  <text x="150" y="104" class="dg-t" text-anchor="middle">击中 Hit</text>
  <text x="150" y="126" class="dg-s" text-anchor="middle">该报的报了 ✓</text>

  <text x="330" y="104" class="dg-t" text-anchor="middle">漏报 Miss</text>
  <text x="330" y="126" class="dg-s" text-anchor="middle">该报的没报 ✗</text>

  <text x="150" y="194" class="dg-t" text-anchor="middle">虚报 False Alarm</text>
  <text x="150" y="216" class="dg-s" text-anchor="middle">不该报却报了 ✗</text>

  <text x="330" y="194" class="dg-t" text-anchor="middle">正确拒斥 CR</text>
  <text x="330" y="216" class="dg-s" text-anchor="middle">不该报的没报 ✓</text>

  <!-- 侧边标注 -->
  <text x="425" y="104" class="dg-s" text-anchor="middle">d′ 看</text>
  <text x="425" y="120" class="dg-s" text-anchor="middle">这两格</text>
  <text x="30" y="256" class="dg-l" text-anchor="middle">虚报 + 漏报 = 两种错误，都由判定标准决定</text>
  <text x="230" y="278" class="dg-s" text-anchor="middle">击中率 H 与虚报率 FA 是原始数据，d′ 和 β 才是对它们的解释</text>
</svg>`,
    '<b>读法：</b>横看是「人怎么判断」，竖看是「客观发生了什么」。<b>敏感性 d′ 只管对角线</b>（能不能分清），' +
    '<b>判定标准 β 管错的那两个格子</b>（该不该报）。这张图是 SDT 全部内容的骨架。');
}

// ── 图 2：d′ 与 c 的分离（同一 d′，不同标准）────────────────────────────
function dgCriterion() {
  return dgWrap(`
<svg viewBox="0 0 460 290" role="img" aria-label="信号与噪音分布、判定标准移动示意">
  <text x="230" y="18" class="dg-t" text-anchor="middle">同一份分辨能力，判定标准挪一下</text>

  <!-- 噪音分布 -->
  <path d="M 90 200 Q 150 200 175 120 Q 195 60 215 118 Q 235 200 300 200 Z" fill="#f3f4f6" stroke="#9aa4b5" stroke-width="1.4"/>
  <text x="150" y="215" class="dg-l" text-anchor="middle">噪音分布 N</text>

  <!-- 信号分布 -->
  <path d="M 180 200 Q 240 200 265 120 Q 285 60 305 118 Q 325 200 390 200 Z" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.8"/>
  <text x="330" y="215" class="dg-l" text-anchor="middle">信号分布 S</text>

  <!-- 三条判定标准 -->
  <line x1="232" y1="76" x2="232" y2="206" stroke="#c62828" stroke-width="2" stroke-dasharray="5 4"/>
  <text x="238" y="70" class="dg-s" fill="#c62828">宽松 → 虚报多、漏报少</text>

  <line x1="272" y1="60" x2="272" y2="206" stroke="#C8A44A" stroke-width="2.4"/>
  <text x="278" y="52" class="dg-s" fill="#8a6d1f" font-weight="600">标准 β</text>

  <line x1="312" y1="76" x2="312" y2="206" stroke="#2e7d32" stroke-width="2" stroke-dasharray="5 4"/>
  <text x="318" y="70" class="dg-s" fill="#2e7d32">严格 → 漏报多、虚报少</text>

  <!-- 间距标注 d′ -->
  <line x1="232" y1="238" x2="312" y2="238" stroke="#0D2B5C" stroke-width="1.6"/>
  <line x1="232" y1="233" x2="232" y2="243" stroke="#0D2B5C" stroke-width="1.6"/>
  <line x1="312" y1="233" x2="312" y2="243" stroke="#0D2B5C" stroke-width="1.6"/>
  <text x="272" y="256" class="dg-b" text-anchor="middle">d′ = 两个分布的距离</text>
  <text x="272" y="274" class="dg-s" text-anchor="middle">挪判定线不改变 d′，只改变 β</text>
</svg>`,
    '<b>这是 d′ 和 c 分离的关键：</b>两条曲线（信号 / 噪音）的间距就是 d′，' +
    '金色竖线是判定标准。标准往左挪（更宽松）虚报变多，往右挪（更严格）漏报变多，' +
    '<b>但两个曲线的间距一点没变——d′ 不动</b>。');
}

// ── 图 3：ROC 曲线 ────────────────────────────────────────────────────
function dgRoc() {
  return dgWrap(`
<svg viewBox="0 0 420 300" role="img" aria-label="ROC 曲线示意">
  <text x="210" y="18" class="dg-t" text-anchor="middle">ROC 曲线</text>

  <!-- 坐标轴 -->
  <line x1="50" y1="250" x2="390" y2="250" class="dg-axis"/>
  <line x1="50" y1="250" x2="50" y2="45" class="dg-axis"/>
  <text x="220" y="278" class="dg-l" text-anchor="middle">虚报率 FA（越右越宽松）</text>
  <text x="20" y="150" class="dg-l" text-anchor="middle" transform="rotate(-90 20 150)">击中率 H</text>

  <!-- 参考线：随机猜测 -->
  <line x1="50" y1="250" x2="390" y2="45" class="dg-line dg-dash"/>
  <text x="300" y="225" class="dg-s">随机猜测</text>

  <!-- 三条 ROC -->
  <path d="M 50 250 Q 200 240 390 90" class="dg-navy" stroke-dasharray="4 3"/>
  <text x="300" y="88" class="dg-s" fill="#0D2B5C">d′ = 0.5（差）</text>

  <path d="M 50 250 Q 170 215 390 70" class="dg-navy"/>
  <text x="300" y="66" class="dg-s" fill="#0D2B5C">d′ = 1.0</text>

  <path d="M 50 250 Q 150 185 390 48" class="dg-gold"/>
  <text x="296" y="44" class="dg-s" fill="#8a6d1f" font-weight="600">d′ = 2.0（好）</text>

  <!-- 曲线上标出的判定点 -->
  <circle cx="150" cy="215" r="4.5" fill="#C8A44A"/>
  <circle cx="150" cy="215" r="8" fill="none" stroke="#C8A44A" stroke-width="1.2" opacity=".55"/>
  <text x="160" y="234" class="dg-s" fill="#8a6d1f">同一 d′ 上换标准 → 只是沿曲线滑动</text>

  <text x="210" y="296" class="dg-s" text-anchor="middle">曲线越靠左上角越好；AOC = 曲线下面积</text>
</svg>`,
    '<b>两个读法：</b>① 曲线形状由 <b>d′</b> 决定，越靠左上角越好（图的「好不好」）；' +
    '② 同一个 d′ 上选哪个点，由 <b>β</b> 决定（图的「严不严」）。<b>形状和位置是两个独立的问题。</b>');
}

// ── 图 4：视觉搜索（特征搜索 vs 联合搜索）─────────────────────────────
function dgSearch() {
  return dgWrap(`
<svg viewBox="0 0 460 250" role="img" aria-label="特征搜索与联合搜索的搜索时间斜率对比">
  <text x="230" y="18" class="dg-t" text-anchor="middle">搜索时间随项目数怎么涨</text>

  <!-- 坐标轴 -->
  <line x1="55" y1="200" x2="420" y2="200" class="dg-axis"/>
  <line x1="55" y1="200" x2="55" y2="45" class="dg-axis"/>
  <text x="235" y="226" class="dg-l" text-anchor="middle">干扰项数量 N</text>
  <text x="24" y="125" class="dg-l" text-anchor="middle" transform="rotate(-90 24 125)">搜索时间</text>

  <!-- 联合搜索：线性 -->
  <line x1="70" y1="185" x2="400" y2="65" class="dg-red"/>
  <text x="330" y="80" class="dg-s" fill="#c62828">联合搜索：目标靠「红 + 圆」两个特征找</text>
  <text x="330" y="96" class="dg-s" fill="#c62828">→ 必须逐个看，斜率大</text>

  <!-- 特征搜索：平的 -->
  <line x1="70" y1="185" x2="400" y2="172" class="dg-navy"/>
  <text x="240" y="168" class="dg-s" fill="#0D2B5C">特征搜索：目标就是「那个红的」</text>
  <text x="240" y="152" class="dg-s" fill="#0D2B5C">→ 一眼跳出来，几乎不涨</text>

  <!-- 示例小图 -->
  <g transform="translate(78,52)">
    <circle cx="0" cy="0" r="8" fill="#c62828"/><circle cx="30" cy="0" r="8" fill="#9aa4b5"/>
    <circle cx="60" cy="0" r="8" fill="#9aa4b5"/><circle cx="90" cy="0" r="8" fill="#9aa4b5"/>
    <text x="45" y="24" class="dg-s" text-anchor="middle">特征搜索</text>
  </g>
  <g transform="translate(268,52)">
    <circle cx="0" cy="0" r="8" fill="#c62828"/><circle cx="30" cy="0" r="8" fill="#9aa4b5"/>
    <circle cx="60" cy="0" r="8" fill="#9aa4b5"/><circle cx="90" cy="0" r="8" fill="#9aa4b5"/>
    <circle cx="120" cy="0" r="8" fill="#9aa4b5"/><circle cx="150" cy="0" r="8" fill="#9aa4b5"/>
    <circle cx="180" cy="0" r="8" fill="#9aa4b5"/><circle cx="210" cy="0" r="8" fill="#9aa4b5"/>
    <text x="105" y="24" class="dg-s" text-anchor="middle">联合搜索（目标 = 红且圆）</text>
  </g>
</svg>`,
    '<b>设计含义：</b>关键目标要能被<b>单一维度</b>认出来（首选颜色），' +
    '别让用户靠「颜色 × 形状」的组合去认——那是联合搜索，得一个个看。');
}

// ── 图 5：工作记忆容量（7 vs 4）────────────────────────────────────────
function dgMemory() {
  return dgWrap(`
<svg viewBox="0 0 460 260" role="img" aria-label="工作记忆容量 7 加 2 与 4 加 1 对比">
  <text x="230" y="18" class="dg-t" text-anchor="middle">同一个容量，两种测法</text>

  <!-- 上排：7±2 -->
  <text x="34" y="60" class="dg-b">带拐杖</text>
  <text x="34" y="78" class="dg-s">能复述、能组块</text>
  <g transform="translate(120,44)">
    <rect x="0" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="40" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="80" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="120" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="160" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="200" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <rect x="240" y="0" width="34" height="34" rx="5" fill="#dbe6f7" stroke="#0D2B5C" stroke-width="1.4"/>
    <text x="137" y="56" class="dg-b" text-anchor="middle">7 ± 2 个组块（Miller, 1956）</text>
  </g>

  <!-- 下排：4±1 -->
  <text x="34" y="140" class="dg-b">堵住</text>
  <text x="34" y="158" class="dg-s">不能复述</text>
  <g transform="translate(120,124)">
    <rect x="0" y="0" width="34" height="34" rx="5" fill="#fdf3dc" stroke="#C8A44A" stroke-width="1.6"/>
    <rect x="40" y="0" width="34" height="34" rx="5" fill="#fdf3dc" stroke="#C8A44A" stroke-width="1.6"/>
    <rect x="80" y="0" width="34" height="34" rx="5" fill="#fdf3dc" stroke="#C8A44A" stroke-width="1.6"/>
    <rect x="120" y="0" width="34" height="34" rx="5" fill="#fdf3dc" stroke="#C8A44A" stroke-width="1.6"/>
    <text x="77" y="56" class="dg-b" text-anchor="middle">4 ± 1 个组块（Cowan, 2001）</text>
  </g>

  <text x="230" y="220" class="dg-l" text-anchor="middle">两者不矛盾：测的是同一个容量的两种状态</text>
  <text x="230" y="240" class="dg-s" text-anchor="middle">所以 7±2 是提示，不是「菜单放 7 项」的规范</text>
</svg>`,
    '<b>怎么理解：</b>7±2 是「材料有意义、能复述、能分组」时测到的上限；' +
    '把策略堵住后只剩 3–5 个组块。<b>差别在测量条件，不在谁对谁错。</b>');
}

// ── 图 6：多资源理论四维 ───────────────────────────────────────────────
function dgMrt() {
  return dgWrap(`
<svg viewBox="0 0 460 280" role="img" aria-label="多资源理论四维冲突示意">
  <text x="230" y="18" class="dg-t" text-anchor="middle">两件事会不会打架？看这四维</text>

  <!-- 左任务 -->
  <rect x="20" y="40" width="170" height="150" rx="8" fill="#eef3fb" stroke="#c9dbf3"/>
  <text x="105" y="62" class="dg-b" text-anchor="middle">任务 A：开车</text>
  <text x="34" y="88" class="dg-s">阶段：知觉/认知</text>
  <text x="34" y="108" class="dg-s">编码：空间</text>
  <text x="34" y="128" class="dg-s">通道：视觉</text>
  <text x="34" y="148" class="dg-s">视觉两路：焦点</text>
  <text x="34" y="172" class="dg-s">反应：手动</text>

  <!-- 右任务 -->
  <rect x="270" y="40" width="170" height="150" rx="8" fill="#fdf3dc" stroke="#ecd9a8"/>
  <text x="355" y="62" class="dg-b" text-anchor="middle">任务 B：打电话</text>
  <text x="284" y="88" class="dg-s">阶段：知觉/认知 ✗ 同</text>
  <text x="284" y="108" class="dg-s">编码：言语</text>
  <text x="284" y="128" class="dg-s">通道：听觉</text>
  <text x="284" y="148" class="dg-s">视觉两路：—</text>
  <text x="284" y="172" class="dg-s">反应：口头</text>

  <!-- 中间的 ✗ 标记 -->
  <circle cx="230" cy="95" r="16" fill="#c62828"/>
  <text x="230" y="101" font-size="17" fill="#fff" text-anchor="middle" font-weight="700">✗</text>
  <text x="230" y="128" class="dg-s" text-anchor="middle">阶段撞了</text>

  <circle cx="230" cy="163" r="13" fill="#2e7d32"/>
  <text x="230" y="168" font-size="14" fill="#fff" text-anchor="middle" font-weight="700">✓</text>
  <text x="230" y="196" class="dg-s" text-anchor="middle">编码/通道不同</text>

  <text x="230" y="222" class="dg-l" text-anchor="middle">落在同边的维度越多 → 冲突越大 → 干扰越强</text>
  <text x="230" y="244" class="dg-s" text-anchor="middle">「免提电话也危险」正是撞在阶段这一维上</text>
  <text x="230" y="264" class="dg-s" text-anchor="middle">注意：MRT 是分路的账本，不是「还能再干一件」的许可</text>
</svg>`,
    '<b>用法：</b>把两件事各写出四维坐标，数「落在同一边」的维度有几个。' +
    '同边越多越打架。<b>所以「占的是不同感官」并不等于不冲突</b>——开车和打电话' +
    '感官通道不同，却都抢「知觉/认知」阶段的中央资源。');
}

// ── 图 7：显示编码的知觉准确性排序 ─────────────────────────────────────
function dgEncoding() {
  return dgWrap(`
<svg viewBox="0 0 460 220" role="img" aria-label="Cleveland McGill 编码准确性排序">
  <text x="230" y="18" class="dg-t" text-anchor="middle">定量比较，用哪种编码最准</text>

  <!-- 条形：位置 -->
  <text x="86" y="58" class="dg-b" text-anchor="middle">位置</text>
  <rect x="20" y="68" width="330" height="20" rx="4" fill="#0D2B5C"/>
  <text x="360" y="83" class="dg-s" fill="#0D2B5C">最准</text>

  <!-- 条形：长度 -->
  <text x="86" y="108" class="dg-b" text-anchor="middle">长度</text>
  <rect x="20" y="118" width="250" height="20" rx="4" fill="#2f5a99"/>
  <text x="280" y="133" class="dg-s" fill="#2f5a99">次之</text>

  <!-- 条形：角度 -->
  <text x="86" y="158" class="dg-b" text-anchor="middle">角度</text>
  <rect x="20" y="168" width="165" height="20" rx="4" fill="#7d97c0"/>
  <text x="195" y="183" class="dg-s" fill="#5b7fb5">再次</text>

  <!-- 条形：面积 -->
  <text x="86" y="200" class="dg-b" text-anchor="middle">面积</text>
  <rect x="20" y="208" width="90" height="10" rx="4" fill="#c9d3e3"/>
  <text x="120" y="218" class="dg-s" fill="#788296">最差（气泡图用的就是这个）</text>
</svg>`,
    '<b>所以：</b>要比较什么就直接画什么。关键指标用<b>共同基线上的位置</b>或<b>长度</b>，' +
    '别用面积、颜色深浅、球的小——那是知觉误差最大的维度。');
}

// ── 图 8：SA 三层 ─────────────────────────────────────────────────────
function dgSa() {
  return dgWrap(`
<svg viewBox="0 0 460 250" role="img" aria-label="态势感知三层与错误分布">
  <text x="230" y="18" class="dg-t" text-anchor="middle">态势感知三层，与错误都发生在哪一层</text>

  <!-- 三层 -->
  <rect x="24" y="44" width="230" height="52" rx="8" fill="#0D2B5C"/>
  <text x="139" y="70" class="dg-t" text-anchor="middle" fill="#fff">L1 知觉</text>
  <text x="139" y="88" class="dg-s" text-anchor="middle" fill="#c9dbf3">看到关键元素了吗</text>

  <rect x="24" y="104" width="230" height="52" rx="8" fill="#2f5a99"/>
  <text x="139" y="130" class="dg-t" text-anchor="middle" fill="#fff">L2 理解</text>
  <text x="139" y="148" class="dg-s" text-anchor="middle" fill="#dbe6f7">知道这意味着什么吗</text>

  <rect x="24" y="164" width="230" height="52" rx="8" fill="#7d97c0"/>
  <text x="139" y="190" class="dg-t" text-anchor="middle" fill="#fff">L3 预测</text>
  <text x="139" y="208" class="dg-s" text-anchor="middle" fill="#eef3fb">接下来会怎样</text>

  <!-- 右侧比例 -->
  <text x="300" y="42" class="dg-b">航空 SA 错误分布</text>
  <text x="300" y="66" class="dg-s">L1</text>
  <rect x="330" y="54" width="110" height="18" rx="4" fill="#0D2B5C"/>
  <text x="446" y="68" class="dg-s" text-anchor="end" fill="#0D2B5C">76.3%</text>

  <text x="300" y="106" class="dg-s">L2</text>
  <rect x="330" y="94" width="30" height="18" rx="4" fill="#2f5a99"/>
  <text x="366" y="108" class="dg-s">20.3%</text>

  <text x="300" y="146" class="dg-s">L3</text>
  <rect x="330" y="134" width="6" height="18" rx="3" fill="#7d97c0"/>
  <text x="342" y="148" class="dg-s">3.4%</text>

  <text x="300" y="186" class="dg-s" fill="#5b7fb5">L1 = W5 注意</text>
  <text x="300" y="204" class="dg-s" fill="#5b7fb5">L1 = W6 搜索</text>
  <text x="300" y="222" class="dg-s" fill="#5b7fb5">L1 = W7 显示</text>

  <text x="230" y="242" class="dg-s" text-anchor="middle">四分之三的错误卡在最底层——所以该把力气花在「看见」上</text>
</svg>`,
    '<b>学习上的含义：</b>L1 就是 W5–W7 的全部内容（看哪里、注意到变化吗、找得到吗、看得懂吗）。' +
    'L3 只占 3.4%，把时间都花在练预测上是资源错配。');
}

// 图库：id → 构造函数
const DIAGRAMS = {
  confusion: { fn: dgConfusion, title: 'SDT 四种结果混淆矩阵' },
  criterion: { fn: dgCriterion, title: 'd′ 与判定标准的分离' },
  roc: { fn: dgRoc, title: 'ROC 曲线' },
  search: { fn: dgSearch, title: '视觉搜索：特征搜索 vs 联合搜索' },
  memory: { fn: dgMemory, title: '工作记忆容量 7±2 与 4±1' },
  mrt: { fn: dgMrt, title: '多资源理论四维' },
  encoding: { fn: dgEncoding, title: '显示编码的知觉准确性排序' },
  sa: { fn: dgSa, title: '态势感知三层与错误分布' },
};

/**
 * 按关键词猜图：如果回答里出现了这些词，就把对应图附在后面。
 * 用于「回答里带一张图降低认知负荷」——但只在用户明确想要图时才自动附加，
 * 否则由提示词要求模型自己在回答里引用图 ID。
 */
function guessDiagrams(text) {
  const t = String(text || '').toLowerCase();
  const hits = [];
  const add = (id, keys) => {
    if (hits.indexOf(id) !== -1) return;
    if (keys.some((k) => t.indexOf(k) !== -1)) hits.push(id);
  };
  add('confusion', ['击中', '漏报', '虚报', '混淆矩阵', '四种结果']);
  add('criterion', ['判定标准', 'd′', "d'", 'β', '灵敏度']);
  add('roc', ['roc', 'auc', '曲线下面积']);
  add('search', ['视觉搜索', '特征搜索', '联合搜索', 'fit']);
  add('memory', ['工作记忆', '7±2', '4±1', '组块', 'miller', 'cowan']);
  add('mrt', ['多资源', 'mrt', '双任务', '干扰']);
  add('encoding', ['气泡', 'cleveland', '编码', '图表', '图示']);
  add('sa', ['态势感知', 'sa ', 'l1', 'endsley']);
  return hits;
}

window.DIAGRAMS = DIAGRAMS;
window.PDF_FIGS = PDF_FIGS;
window.DG_ALIAS = ALIAS;
window.getDiagram = getDiagram;
window.getPdfFig = getPdfFig;
window.guessDiagrams = guessDiagrams;
window.DG_SVG_STYLE = SVG_STYLE;
})();
