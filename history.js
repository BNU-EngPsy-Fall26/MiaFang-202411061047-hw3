// 作业三 · ErgoMate 本地对话历史与学习进度
// ─────────────────────────────────────────────────────────────────────────
// 为什么要做这个：
//   作业硬性要求只规定了「新对话」重置，但加分项里明确提到「学习进度记忆」。
//   而且从使用者角度，一节课下来问过十几个问题，回头想找「我之前问的那个
//   显示设计的问题」时找不到，等于白问。本模块把对话存在浏览器 localStorage，
//   只存在本机、不上传服务器（课程服务器那边本来就有日志，那是给老师看的）。
//
// 三个能力：
//   1. 历史会话列表：可切换、可删除，内容与提问一起还原
//   2. 学习进度：记录问过哪些周次与关键词，形成「你在哪些内容上花过时间」
//   3. 复习提醒：上次问过的知识点，下次进来给个入口继续
//
// ⚠ 本文件用 IIFE 包裹，不向外抛任何顶层 const/let。
//   原因：普通 <script>（非 ES module）里的顶层 const 会进入全局词法作用域，
//   同名声明在第二次加载时会抛 "Identifier 'xxx' has already been declared"。
//   之前踩过这个坑：文件里不小心留了两份 HISTORY_KEY 声明，整个 history.js 直接挂掉。
// ─────────────────────────────────────────────────────────────────────────

(function () {
  'use strict';

  var HISTORY_KEY = 'ergomate_history_v1';
  var PROGRESS_KEY = 'ergomate_progress_v1';
  var MAX_SESSIONS = 30;       // 最多保留 30 个会话，避免存储无限增长

  // 内存兜底
  var memStore = {};

  // ── 存取 ──────────────────────────────────────────────────────────
  // ⚠ 重要：作业要求「双击 index.html 就能用」，也就是 file:// 协议。
  // Chrome/Edge 在 file:// 下会禁用 localStorage（抛 SecurityError: localStorage is not
  // available for opaque origins），Firefox 也会限制。
  // 所以必须做降级：localStorage 不可用时退回到内存存储，
  // 至少保证「当前这次打开网页」的会话切换与进度统计仍然可用，不会让对话功能被拖垮。
  function lsAvailable() {
    try {
      var t = '__ergomate_probe__';
      window.localStorage.setItem(t, '1');
      window.localStorage.removeItem(t);
      return true;
    } catch (e) {
      return false;
    }
  }
  var HAS_LS = lsAvailable();

  function readJSON(key, fallback) {
    try {
      if (HAS_LS) {
        var raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      }
      return Object.prototype.hasOwnProperty.call(memStore, key) ? JSON.parse(memStore[key]) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    var raw = JSON.stringify(value);
    try {
      if (HAS_LS) {
        window.localStorage.setItem(key, raw);
      } else {
        memStore[key] = raw;
      }
      return true;
    } catch (e) {
      // 配额满或被禁：退回内存，至少本次会话可用
      memStore[key] = raw;
      return false;
    }
  }

  /** 存储是否持久（false 表示只存在内存里，关掉页面就没了）。 */
  function isPersistent() {
    return HAS_LS;
  }

  // ── 会话 ──────────────────────────────────────────────────────────
  /**
   * 读全部会话（新的在前）。
   * @returns {Array} [{id, title, at, messages:[{role,content,refs,deep,meta}]}]
   */
  function getSessions() {
    var list = readJSON(HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveSessions(list) {
    return writeJSON(HISTORY_KEY, list.slice(0, MAX_SESSIONS));
  }

  /** 新建或更新一个会话。 */
  function upsertSession(s) {
    var list = getSessions();
    var i = -1;
    for (var k = 0; k < list.length; k++) { if (list[k].id === s.id) { i = k; break; } }
    if (i >= 0) list[i] = s; else list.unshift(s);
    saveSessions(list);
    return s;
  }

  function deleteSession(id) {
    saveSessions(getSessions().filter(function (x) { return x.id !== id; }));
  }

  function clearSessions() {
    saveSessions([]);
    writeJSON(PROGRESS_KEY, {});
  }

  /** 从会话里提取一个像样的标题：取第一个用户提问的前 24 个字。 */
  function titleFromMessages(messages) {
    var first = null;
    for (var i = 0; i < (messages || []).length; i++) {
      if (messages[i].role === 'user') { first = messages[i]; break; }
    }
    if (!first) return '空对话';
    var t = String(first.content || '').replace(/\s+/g, ' ').trim();
    return t.length > 24 ? t.slice(0, 24) + '…' : t;
  }

  // ── 学习进度 ───────────────────────────────────────────────────────
  /**
   * 记录一次提问涉及的周次与关键词。
   * @param {Array} refs 本次检索到的周次，如 ['W03','W04']
   * @param {string} query 用户这一句
   */
  function recordProgress(refs, query) {
    var p = readJSON(PROGRESS_KEY, {});
    if (!p.week) p.week = {};
    if (!p.keyword) p.keyword = {};

    (refs || []).forEach(function (w) {
      p.week[w] = (p.week[w] || 0) + 1;
    });

    // 关键词：取用户提问里的词片段，粗略统计
    String(query || '')
      .toLowerCase()
      .replace(/[，。？！、；：""''（）()《》\s]+/g, ' ')
      .split(' ')
      .filter(function (w) { return w.length >= 2 && w.length <= 12; })
      .forEach(function (w) {
        p.keyword[w] = (p.keyword[w] || 0) + 1;
      });

    p.total = (p.total || 0) + 1;
    p.lastAt = new Date().toISOString();
    writeJSON(PROGRESS_KEY, p);
    return p;
  }

  /** 读学习进度。 */
  function getProgress() {
    var p = readJSON(PROGRESS_KEY, {});
    return {
      total: p.total || 0,
      week: p.week || {},
      keyword: p.keyword || {},
      lastAt: p.lastAt || '',
    };
  }

  /**
   * 找出「问过但可能还没吃透」的知识点：按提问次数排序。
   * 用于在对话页提示「这些内容你问过几次了，要不要再看一遍」。
   */
  function suggestReview() {
    var p = getProgress();
    var cards = window.KNOWLEDGE_BY_WEEK || {};
    return Object.keys(p.week)
      .filter(function (w) { return cards[w]; })
      .sort(function (a, b) { return p.week[b] - p.week[a]; })
      .slice(0, 3)
      .map(function (w) {
        return { id: w, title: cards[w].title, count: p.week[w], href: 'knowledge.html#' + w };
      });
  }

  window.History = {
    getSessions: getSessions,
    saveSessions: saveSessions,
    upsertSession: upsertSession,
    deleteSession: deleteSession,
    clearSessions: clearSessions,
    titleFromMessages: titleFromMessages,
    recordProgress: recordProgress,
    getProgress: getProgress,
    suggestReview: suggestReview,
    isPersistent: isPersistent,
  };
})();
