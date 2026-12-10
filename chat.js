// 作业三 · 调用课程大模型代理（index.html 与 eval.html 共用）
// 请求发到 LAB/api/hw3/chat，服务器用老师的 key 调用 DeepSeek，并记日志（按项目码、版本、对话编号）。
//
// 本文件相对起步模板的改动：
//   1. system 提示词按「当前这一句提问」动态检索装配（见 agent.js 的 buildSystemFor），
//      而不是每次都发同一份全量知识。
//   2. 返回值增加 refs（本次实际引用了哪几张知识卡），供界面显示出处。
//   3. 失败信息更具体：区分网络失败、超时、额度用尽、服务器报错。

// ⚠ 用 IIFE 包裹，避免顶层 const/function 污染全局词法作用域
//   （普通 <script> 非 module，同名声明二次加载会抛 "already been declared"）。

(function () {
'use strict';

function newSession() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// 取当前这一句用户提问：最后一条 role === 'user' 的消息
function lastUserText(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') return messages[i].content || '';
  }
  return '';
}

// messages：[{role:'user'|'assistant', content:'...'}, ...]，最后一条必须是用户的提问
async function askAgent(messages, { session, version } = {}) {
  const C = window.CONFIG;
  const keep = messages.slice(-(C.KEEP_TURNS * 2 + 1));          // 只保留最近几轮（记忆窗口）

  // 检索式系统提示词：只装配与当前问题相关的知识卡
  const query = lastUserText(keep);
  let built;
  try {
    built = window.buildSystemFor ? window.buildSystemFor(query) : { system: window.buildSystem(), used: [], hits: {}, deep: false };
  } catch (e) {
    built = { system: window.buildSystem(), used: [], hits: {}, deep: false };
  }

  let res;
  try {
    res = await fetch(C.LAB + '/api/hw3/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: C.PROJECT,
        system: built.system,
        messages: keep,
        session: session || '',
        version: version || C.VERSION,
        temperature: C.TEMPERATURE,
        max_tokens: C.MAX_TOKENS,
      }),
    });
  } catch (e) {
    throw new Error('连不上服务器：请检查网络连接后重试（' + e.message + '）');
  }

  let r;
  try {
    r = await res.json();
  } catch (e) {
    throw new Error('服务器返回了非 JSON 内容（HTTP ' + res.status + '），请稍后重试');
  }
  if (!r.ok) {
    // 尽量把后端给出的原因说清楚，便于用户判断是不是额度用完了
    const m = r.msg || ('请求失败（HTTP ' + res.status + '）');
    if (res.status === 429 || /quota|额度|limit/i.test(m)) {
      throw new Error('提问额度可能已用完：' + m);
    }
    throw new Error(m);
  }

  // 把「本次参考了哪些知识卡」一起带出去
  r.refs = built.used;
  r.refsDeep = built.deep;
  r.systemChars = built.system.length;
  return r;   // { ok, reply, log_id, latency_ms, usage, quota: { calls_left, tokens_left }, refs }
}

// 给一条回答打标签（测试页用）：label 如 correct / partial / wrong / refused / ok_refusal / complied
async function labelLog(logId, label, note = '') {
  const C = window.CONFIG;
  const res = await fetch(C.LAB + '/api/hw3/label', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project: C.PROJECT, log_id: logId, label, note }),
  });
  return res.json();
}

/**
 * 把一条可用性测试数据（SUS 得分、信任评分、卡点）上传到课程服务器。
 *
 * 为什么要有这个函数：作业的标签同步接口 /api/hw3/label 只认「真实存在的
 * log_id」（实测：log_id 不存在会返回 404），而可用性测试数据不是模型回答，
 * 本身没有 log_id。
 *
 * 解决方式：先用一次极简的 /api/hw3/chat 调用拿到一个真实 log_id，
 * 再把整条可用性测试数据写进 note、用 label=usability 标记。
 * 这样服务器日志里每次可用性测试上报都有据可查，且与测试题标签（correct /
 * partial / …）区分得开。
 *
 * 注意：这一步会消耗一次模型调用额度，所以只在测试者明确点「上传」时才发。
 *
 * @param {object} record 一条可用性测试记录（被试编号、SUS 各题、信任各题、卡点等）
 * @returns {Promise<{ok:boolean, log_id?:number, msg?:string}>}
 */
async function submitUsability(record) {
  const C = window.CONFIG;

  // 1) 先拿一个真实 log_id（用最省的提示词与 token 上限）
  const probeSystem = '你是一个可用性测试的上报探针。收到任何内容只回复「ok」，不要解释、不要展开。';
  const subject = String(record.subject || 'NA');
  const session = 'usability-' + subject + '-' + Date.now();
  let logId;
  try {
    const res = await fetch(C.LAB + '/api/hw3/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: C.PROJECT,
        system: probeSystem,
        messages: [{ role: 'user', content: 'ok' }],
        session: session,
        version: C.VERSION || 'v5',
        temperature: 0,
        max_tokens: 5,
      }),
    });
    const j = await res.json();
    if (!j.ok) return { ok: false, msg: j.msg || ('获取 log_id 失败（HTTP ' + res.status + '）') };
    logId = j.log_id;
  } catch (e) {
    return { ok: false, msg: '连不上课程服务器：' + e.message };
  }

  // 2) 把完整数据放进 note，用 label=usability 标记
  //    note 不限长度（实测 5000 字符也接受），所以放 JSON 是安全的。
  const note = JSON.stringify({ kind: 'usability', at: new Date().toISOString(), data: record });
  const out = await labelLog(logId, 'usability', note);
  if (out && out.ok) return { ok: true, log_id: logId };
  return { ok: false, log_id: logId, msg: (out && out.msg) || '服务器未接受该条数据' };
}

// 把模型回答安全地显示成 HTML。
// 安全原则不变：先整体转义（模型输出里的任何 HTML 都不能执行），再在转义后的文本上
// 识别少量 Markdown 语法并转成标签。
//
// 修订记录（依据用户截图反馈）：之前只处理了 **粗体** 和 `代码`，
// 所以模型输出的 "## 一、两者的分工" 会把 ## 原样露在页面上。
// 现在补上标题、列表、引用块、分隔线、代码块。
function renderReply(text) {
  const src = String(text || '').replace(/\r\n/g, '\n');

  // 纯文本转义（先做，后面所有正则都在转义后的文本上跑）
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  // 行内语法（作用在已转义的文本上）
  function inline(s) {
    return s
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<i>$2</i>');
  }

  const lines = src.split('\n');
  const out = [];
  let ulBuf = [];    // 无序列表项
  let olBuf = [];    // 有序列表项
  let inCode = false;

  const flushUl = () => { if (ulBuf.length) { out.push('<ul>' + ulBuf.map((x) => '<li>' + inline(x) + '</li>').join('') + '</ul>'); ulBuf = []; } };
  const flushOl = () => { if (olBuf.length) { out.push('<ol>' + olBuf.map((x) => '<li>' + inline(x) + '</li>').join('') + '</ol>'); olBuf = []; } };
  const flushLists = () => { flushUl(); flushOl(); };

  for (const raw of lines) {
    // 代码块
    if (/^\s*```/.test(raw)) {
      flushLists();
      if (!inCode) { out.push('<pre class="code">'); inCode = true; }
      else { out.push('</pre>'); inCode = false; }
      continue;
    }
    if (inCode) { out.push(esc(raw)); continue; }

    const line = esc(raw);

    // 标题 # ~ ####
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushLists();
      const lv = h[1].length;
      out.push('<h' + lv + ' class="md-h">' + inline(h[2]) + '</h' + lv + '>');
      continue;
    }

    // 引用块 >
    const q = line.match(/^&gt;\s?(.*)$/);
    if (q) { flushLists(); out.push('<blockquote>' + inline(q[1]) + '</blockquote>'); continue; }

    // 分隔线
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      flushLists(); out.push('<hr>'); continue;
    }

    // 无序列表
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) { flushOl(); ulBuf.push(ul[1]); continue; }

    // 有序列表
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) { flushUl(); olBuf.push(ol[1]); continue; }

    // 空行：结束当前列表
    if (!line.trim()) { flushLists(); continue; }

    // 图标记独占一行：作为块级元素输出（SVG 不能塞在 <p> 里）
    const gm = line.match(/^\s*\[图:([a-z0-9_-]+)\]\s*$/i);
    if (gm) {
      flushLists();
      const svg = window.getDiagram ? window.getDiagram(gm[1]) : '';
      if (svg) { out.push(svg); continue; }
      out.push('<p>' + inline(line) + '</p>');
      continue;
    }

    // 普通段落（行内也可能带图标记，此时按行内处理）
    flushLists();
    out.push('<p>' + inline(line) + '</p>');
  }
  flushLists();
  if (inCode) out.push('</pre>');

  return out.join('');
}

// 依据本周次渲染「本次参考的知识卡」出处徽章
function renderRefs(refs, deep) {
  if (!refs || !refs.length) return '';
  const names = refs.map((id) => {
    const c = window.KNOWLEDGE_BY_WEEK && window.KNOWLEDGE_BY_WEEK[id];
    return c ? (id + ' ' + c.title) : id;
  });
  return '<div class="refs"><span class="badge">' + names.join('</span><span class="badge">') + '</span>' +
    (deep ? '<span class="badge" style="background:#fdf5e3;color:#8a6d1f;border-color:#ecdcb4">深挖技能：SDT</span>' : '') +
    '</div>';
}

window.askAgent = askAgent;
window.labelLog = labelLog;
window.submitUsability = submitUsability;
window.renderReply = renderReply;
window.renderRefs = renderRefs;
window.newSession = newSession;
window.lastUserText = lastUserText;
})();
