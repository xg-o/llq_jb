// ==UserScript==
// @name         Mobile DevTools — 手机端 F12 开发者工具
// @namespace    行简/腾讯元宝AI https://tampermonkey.net/
// @version      1.2.0
// @description  在手机浏览器里唤出类 Chrome DevTools 的面板：元素 / 控制台 / 源代码 / 网络 / 应用 / 信息。单文件、零依赖、不加载任何 CDN。参考：应用x浏览器 网站eruda.liriliri.io
// @author       You
// @match        *://*/*
// @exclude      *://*/*.pdf
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiMyMDIxMjQiLz48dGV4dCB4PSIzMiIgeT0iNDMiIGZvbnQtc2l6ZT0iMjYiIGZvbnQtZmFtaWx5PSJtb25vc3BhY2UiIGZpbGw9IiM4YWI0ZjgiIHRleHQtYW5jaG9yPSJtaWRkbGUiPiZsdDsvJmd0OzwvdGV4dD48L3N2Zz4=
// @grant        none
// @run-at       document-start
// @noframes
// @license      MIT
// ==/UserScript==

/* ==========================================================================
 * Mobile DevTools (MDT) —— 手机浏览器上的「F12 开发者工具」
 * 单文件 / 零依赖 / 不加载任何 CDN
 *
 * 用法（三选一）：
 *  1) 油猴(Tampermonkey / 用户脚本管理器)：新建脚本，把本文件整份粘贴进去保存即可。
 *     —— 头部的 // ==UserScript== 元数据块必须保留，否则脚本不会被识别/生效。
 *  2) 书签(Bookmarklet)：把本文件压缩成一行，前面加 javascript: 存为书签，
 *     打开任意网页后点击该书签即可唤出面板（再次点击可收起）。
 *  3) 临时调试：手机浏览器地址栏或任意控制台里粘贴执行。
 *
 * 实现能力：
 *   Elements  元素树 / 点选元素 / 样式+计算样式 / 属性编辑 / 盒模型 / DOM 搜索
 *   Console   日志捕获(log/warn/error/info/debug) + 未捕获异常 + 命令执行($0/$)
 *   Sources   网页源码、内联与外链 JS/CSS、图片资源，语法高亮 + 行号
 *   Network   XHR / fetch 抓包 + 请求响应头/体 + 瀑布图 + 过滤（注入前的请求
 *             由 Performance API 补齐）
 *   Storage   localStorage / sessionStorage / Cookie 增删改查
 *   Info      UA、视口、屏幕、性能计时、浏览器特性检测、帧率内存悬浮窗、触点可视化
 *
 * 受浏览器沙箱限制做不到：JS 断点调试、Performance 录制、跨域 iframe 内部查看。
 * ========================================================================== */
(function () {
  'use strict';

  if (window.__MDT__) { window.__MDT__.toggle(); return; }

  /* ============================ 基础工具 ============================ */
  var doc = document;
  var win = window;
  var perf = win.performance || {};
  var now = perf.now ? perf.now.bind(perf) : Date.now;

  function ce(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function resolveUrl(u) {
    try { return new URL(u, location.href).href; } catch (e) { return String(u); }
  }
  function shortName(u) {
    try {
      var url = new URL(u, location.href);
      var p = url.pathname.split('/').pop() || url.hostname || '/';
      return p + (url.search ? url.search.slice(0, 40) : '');
    } catch (e) { return String(u); }
  }
  function fmtSize(n) {
    if (n == null || isNaN(n)) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function fmtMs(n) { return n == null ? '—' : (n < 1000 ? Math.round(n) + ' ms' : (n / 1000).toFixed(2) + ' s'); }
  function fmtTime(t) {
    var d = new Date(t), p = function (x) { return x < 10 ? '0' + x : x; };
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '.' + String(d.getMilliseconds()).padStart(3, '0');
  }
  function stringify(v, depth, seen) {
    depth = depth || 0; seen = seen || [];
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    var t = typeof v;
    if (t === 'string') return depth === 0 ? v : '"' + v + '"';
    if (t === 'number' || t === 'boolean' || t === 'bigint') return String(v);
    if (t === 'symbol') return v.toString();
    if (t === 'function') return 'ƒ ' + (v.name || 'anonymous') + '()';
    if (v instanceof Error) return (v.stack || (v.name + ': ' + v.message));
    if (typeof Element !== 'undefined' && v instanceof Element) {
      var html = v.outerHTML || '';
      return html.length > 300 ? html.slice(0, 300) + '…' : html;
    }
    if (v instanceof win.Node) return '#' + (v.nodeName || 'node');
    if (seen.indexOf(v) >= 0) return '[Circular]';
    if (depth > 3) return Array.isArray(v) ? '[…]' : '{…}';
    seen = seen.concat([v]);
    try {
      if (Array.isArray(v)) {
        var items = v.slice(0, 100).map(function (x) { return stringify(x, depth + 1, seen); });
        if (v.length > 100) items.push('… 共 ' + v.length + ' 项');
        return '[' + items.join(', ') + ']';
      }
      if (v instanceof Map) return 'Map(' + v.size + ')';
      if (v instanceof Set) return 'Set(' + v.size + ')';
      var keys = Object.keys(v).slice(0, 60);
      var obj = keys.map(function (k) {
        var val;
        try { val = v[k]; } catch (e) { val = '[取值失败]'; }
        return k + ': ' + stringify(val, depth + 1, seen);
      });
      if (Object.keys(v).length > 60) obj.push('…');
      return '{' + obj.join(', ') + '}';
    } catch (e) { return '[无法序列化]'; }
  }
  function fmtArg(v) {
    var s = stringify(v);
    if (typeof s === 'string' && s.length > 4000) s = s.slice(0, 4000) + '…(已截断)';
    return s;
  }
  function debounce(fn, wait) {
    var t; return function () {
      var a = arguments, self = this;
      clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, wait);
    };
  }
  function parseHeaders(str) {
    var out = {};
    String(str || '').split(/[\r\n]+/).forEach(function (line) {
      var i = line.indexOf(':');
      if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    return out;
  }
  function headersObj(h) {
    var out = {};
    try {
      if (h && typeof h.forEach === 'function') h.forEach(function (v, k) { out[k] = v; });
      else if (h) Object.keys(h).forEach(function (k) { out[k] = h[k]; });
    } catch (e) { }
    return out;
  }

  /* ============================ 语法高亮 ============================ */
  var JS_KW = /^(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|this|typeof|instanceof|null|undefined|true|false|await|async|import|export|from|default|try|catch|finally|throw|delete|in|of|void|yield|extends|super|get|set|static|debugger|with)$/;
  function hlJS(code) {
    return esc(code).replace(
      /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_$][\w$]*)/g,
      function (m, cm, str, num, word) {
        if (cm) return '<i class="c">' + cm + '</i>';
        if (str) return '<i class="s">' + str + '</i>';
        if (num) return '<i class="n">' + num + '</i>';
        if (JS_KW.test(word)) return '<i class="k">' + word + '</i>';
        return word;
      });
  }
  function hlHTML(code) {
    return esc(code).replace(
      /(<!--[\s\S]*?-->)|(<\/?)([\w:-]+)|(\s)([\w:@.\-]+)(=)("[^"]*"|'[^']*')|(\/?>)/g,
      function (m, cm, open, tag, sp, attr, eq, val, close) {
        if (cm) return '<i class="c">' + cm + '</i>';
        if (tag) return '<i class="p">' + open + '</i><i class="t">' + tag + '</i>';
        if (attr) return sp + '<i class="a">' + attr + '</i>' + eq + '<i class="s">' + val + '</i>';
        if (close) return '<i class="p">' + close + '</i>';
        return m;
      });
  }
  function hlCSS(code) {
    return esc(code).replace(
      /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|([\w-]+)(\s*:\s*)([^;{}]*)|([#.][\w-]+|@[\w-]+)|(\d+[\w%]*)/g,
      function (m, cm, str, prop, colon, val, sel, num) {
        if (cm) return '<i class="c">' + cm + '</i>';
        if (str) return '<i class="s">' + str + '</i>';
        if (prop) return '<i class="a">' + prop + '</i>' + colon + '<i class="v">' + val + '</i>';
        if (sel) return '<i class="t">' + sel + '</i>';
        if (num) return '<i class="n">' + num + '</i>';
        return m;
      });
  }
  function highlight(code, type) {
    try {
      if (type === 'js') return hlJS(code);
      if (type === 'css') return hlCSS(code);
      if (type === 'html') return hlHTML(code);
      return esc(code);
    } catch (e) { return esc(code); }
  }

  /* ============================ 样式 ============================ */
  var CSS = [
    '.mdt{display:flex;flex-direction:column;height:100%;background:#202124;color:#e8eaed;',
    'font:12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;',
    'border-top:1px solid #3c4043;box-shadow:0 -8px 28px rgba(0,0,0,.45);user-select:none;}',
    '.mdt *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}',
    '.mdt ::-webkit-scrollbar{width:6px;height:6px}',
    '.mdt ::-webkit-scrollbar-thumb{background:#5f6368;border-radius:3px}',
    '.mono,.mdt pre,.mdt code{font-family:Menlo,Consolas,"Courier New","Droid Sans Mono",monospace;}',

    /* 顶部拖拽条 + 工具条 */
    '.mdt-resizer{height:8px;flex:0 0 auto;cursor:ns-resize;background:#202124;position:relative;}',
    '.mdt-resizer::after{content:"";position:absolute;left:50%;top:3px;width:44px;height:3px;margin-left:-22px;border-radius:2px;background:#5f6368;}',
    '.mdt-topbar{display:flex;align-items:center;height:34px;flex:0 0 auto;background:#292a2d;border-bottom:1px solid #3c4043;}',
    '.mdt-tabs{display:flex;flex:1;overflow-x:auto;scrollbar-width:none;}',
    '.mdt-tabs::-webkit-scrollbar{display:none}',
    '.mdt-tab{display:flex;align-items:center;gap:4px;height:34px;padding:0 9px;white-space:nowrap;color:#9aa0a6;',
    'border-bottom:2px solid transparent;cursor:pointer;font-size:11px;}',
    '.mdt-tab.active{color:#e8eaed;border-bottom-color:#8ab4f8;background:#202124;}',
    '.mdt-tab .ic{font-family:Menlo,Consolas,monospace;font-size:11px;opacity:.9}',
    '.mdt-btn{height:30px;min-width:30px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:4px;',
    'background:#35363a;border:1px solid #3c4043;border-radius:4px;color:#e8eaed;font-size:11px;cursor:pointer;white-space:nowrap;}',
    '.mdt-btn:active{background:#45474b}',
    '.mdt-btn.on{background:#394457;border-color:#8ab4f8;color:#8ab4f8}',
    '.mdt-btn.ghost{background:transparent;border-color:transparent;color:#9aa0a6}',
    '.mdt-icon{width:28px;height:28px;display:flex;align-items:center;justify-content:center;background:none;border:0;',
    'color:#9aa0a6;font-size:13px;cursor:pointer;flex:0 0 auto;}',
    '.mdt-icon.on{color:#8ab4f8}',
    '.mdt-input{flex:1;min-width:70px;height:26px;padding:0 7px;background:#292a2d;border:1px solid #3c4043;',
    'border-radius:4px;color:#e8eaed;font-size:11px;outline:none;font-family:Menlo,Consolas,monospace;}',
    '.mdt-input:focus{border-color:#8ab4f8}',

    /* 主体 */
    '.mdt-main{flex:1;position:relative;overflow:hidden;background:#202124;}',
    '.mdt-panel{position:absolute;left:0;right:0;top:0;bottom:0;display:none;flex-direction:column;}',
    '.mdt-panel.active{display:flex}',
    '.mdt-toolbar{display:flex;align-items:center;gap:6px;padding:4px 6px;flex:0 0 auto;background:#292a2d;',
    'border-bottom:1px solid #3c4043;overflow-x:auto;scrollbar-width:none;}',
    '.mdt-toolbar::-webkit-scrollbar{display:none}',
    '.mdt-body{flex:1;display:flex;overflow:hidden;}',
    '.mdt-col{display:flex;flex-direction:column;overflow:hidden}',
    '.mdt-scroll{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;}',
    '.mdt-empty{padding:16px;color:#9aa0a6;text-align:center;font-size:11px}',

    /* 通用列表行 */
    '.mdt-row{display:flex;align-items:center;gap:6px;padding:4px 8px;border-bottom:1px solid #292a2d;cursor:pointer;font-size:11px;}',
    '.mdt-row:hover{background:#292a2d}',
    '.mdt-row.sel{background:rgba(138,180,248,.16)}',
    '.mdt-row.hit{background:rgba(253,214,99,.18)}',
    '.mdt-row .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.mdt-row .dim{color:#9aa0a6}',
    '.badge{padding:0 4px;border-radius:3px;background:#3c4043;color:#9aa0a6;font-size:10px;font-family:Menlo,monospace}',

    /* DOM 树 */
    '.mdt-tree{font-family:Menlo,Consolas,monospace;font-size:11px;padding:2px 0;white-space:pre;}',
    '.mdt-node{display:flex;align-items:flex-start;padding:1px 6px 1px 0;line-height:16px;cursor:default;}',
    '.mdt-node:hover{background:#292a2d}',
    '.mdt-node.sel{background:rgba(138,180,248,.18)}',
    '.mdt-node.hit{background:rgba(253,214,99,.2)}',
    '.mdt-tw{width:12px;flex:0 0 12px;color:#9aa0a6;text-align:center;cursor:pointer;}',
    '.mdt-node .t{color:#5db0d7}.mdt-node .a{color:#9bbbdc}.mdt-node .s{color:#f29766}',
    '.mdt-node .c{color:#7f8c8d}.mdt-node .p{color:#808080}',
    '.mdt-node .txt{color:#e8eaed;white-space:pre-wrap;word-break:break-all}',

    /* 侧栏（样式/属性） */
    '.mdt-side{width:48%;flex:0 0 48%;border-left:1px solid #3c4043;background:#202124;display:flex;flex-direction:column;}',
    '.mdt-side.hidden{display:none}',
    '.mdt-sec{border-bottom:1px solid #3c4043}',
    '.mdt-sec>h4{margin:0;padding:5px 8px;background:#292a2d;font-size:11px;font-weight:600;color:#8ab4f8;',
    'display:flex;align-items:center;justify-content:space-between;cursor:pointer;}',
    '.mdt-sec>.bd{padding:4px 8px;max-height:44vh;overflow:auto;}',
    '.mdt-sec.fold>.bd{display:none}',
    '.kv{display:flex;gap:6px;font-size:11px;padding:1px 0;align-items:flex-start}',
    '.kv .k{color:#9bbbdc;flex:0 0 auto;max-width:46%;word-break:break-all}',
    '.kv .v{color:#f29766;word-break:break-all;flex:1}',
    '.kv .v.blue{color:#8ab4f8}',
    '.boxmodel{margin:6px auto;width:180px;font-size:10px;color:#9aa0a6;text-align:center}',
    '.bm{border:1px dashed #5f6368;padding:2px}',
    '.bm-in{border:1px solid #7f8c8d;padding:2px;background:#2d2f31;color:#e8eaed}',

    /* 控制台 */
    '.mdt-log{font-family:Menlo,Consolas,monospace;font-size:11px;padding:2px 0;}',
    '.mdt-line{display:flex;gap:6px;padding:2px 8px;border-bottom:1px solid #26282b;align-items:flex-start;}',
    '.mdt-line.error{background:rgba(242,139,130,.1)}',
    '.mdt-line.warn{background:rgba(253,214,99,.08)}',
    '.mdt-line .lv{flex:0 0 auto;width:12px;text-align:center;color:#9aa0a6}',
    '.mdt-line.error .lv{color:#f28b82}.mdt-line.warn .lv{color:#fdd663}.mdt-line.info .lv{color:#8ab4f8}',
    '.mdt-line .msg{flex:1;white-space:pre-wrap;word-break:break-all;color:#e8eaed}',
    '.mdt-line.error .msg{color:#f28b82}.mdt-line.warn .msg{color:#fdd663}',
    '.mdt-line .msg .obj{color:#8ab4f8;text-decoration:underline dotted;cursor:pointer}',
    '.mdt-line .sr{color:#9aa0a6;font-size:10px}',
    '.mdt-cmdbar{display:flex;gap:6px;padding:4px 6px;border-top:1px solid #3c4043;background:#292a2d;flex:0 0 auto;}',
    '.mdt-cmdbar .pfx{color:#81c995;font-family:Menlo,monospace;font-size:12px;align-self:center}',

    /* 网络 */
    '.mdt-net{font-size:11px}',
    '.mdt-net .u{color:#9aa0a6;font-size:10px;word-break:break-all;padding:0 8px 3px}',
    '.wf{position:relative;height:14px;flex:0 0 88px;background:#292a2d;border-radius:2px;overflow:hidden}',
    '.wf i{position:absolute;top:0;bottom:0;background:#8ab4f8;opacity:.85;min-width:2px}',
    '.st{font-family:Menlo,monospace;font-size:10px;padding:0 3px;border-radius:2px}',
    '.st.ok{color:#81c995}.st.rd{color:#8ab4f8}.st.er{color:#f28b82}.st.pd{color:#9aa0a6}',
    '.mdt-detail{position:absolute;inset:0;background:#202124;display:flex;flex-direction:column;z-index:5;}',
    '.mdt-detail .hd{display:flex;align-items:center;gap:6px;padding:5px 8px;background:#292a2d;border-bottom:1px solid #3c4043;}',
    '.mdt-detail .ct{flex:1;overflow:auto;padding:6px 8px;}',
    '.mdt-detail h5{margin:8px 0 3px;color:#8ab4f8;font-size:11px}',
    '.mdt-detail pre{margin:0;white-space:pre-wrap;word-break:break-all;font-size:11px;color:#e8eaed}',

    /* 源代码 */
    '.mdt-files{width:38%;flex:0 0 38%;border-right:1px solid #3c4043;overflow:auto;background:#202124}',
    '.mdt-filegroup{padding:3px 8px;color:#8ab4f8;font-size:10px;background:#292a2d;position:sticky;top:0}',
    '.mdt-codewrap{flex:1;display:flex;overflow:auto;background:#1e1e1e;font-family:Menlo,Consolas,monospace;font-size:11px;line-height:16px}',
    '.mdt-gutter{flex:0 0 auto;padding:6px 6px 6px 8px;color:#5f6368;text-align:right;user-select:none;background:#1e1e1e;position:sticky;left:0}',
    '.mdt-code{flex:1;padding:6px 10px;white-space:pre-wrap;word-break:break-all;color:#e8eaed}',
    '.mdt-code .c{color:#6a9955}.mdt-code .s{color:#ce9178}.mdt-code .k{color:#c586c0}',
    '.mdt-code .n{color:#b5cea8}.mdt-code .t{color:#5db0d7}.mdt-code .a{color:#9bbbdc}',
    '.mdt-code .v{color:#ce9178}.mdt-code .p{color:#808080}',

    /* 抽屉 & 状态栏 */
    '.mdt-drawerbar{display:flex;align-items:center;gap:8px;height:26px;flex:0 0 auto;padding:0 8px;',
    'background:#292a2d;border-top:1px solid #3c4043;font-size:11px;color:#9aa0a6;cursor:pointer;}',
    '.mdt-drawer{height:38%;flex:0 0 auto;display:none;flex-direction:column;border-top:1px solid #3c4043;background:#202124}',
    '.mdt-drawer.open{display:flex}',
    '.mdt-status{display:flex;align-items:center;gap:12px;height:22px;flex:0 0 auto;padding:0 8px;',
    'background:#292a2d;border-top:1px solid #3c4043;font-size:10px;color:#9aa0a6;}',
    '.mdt-status span{display:flex;align-items:center;gap:3px;cursor:pointer}',
    '.mdt-status .dot{width:6px;height:6px;border-radius:50%;background:#5f6368}',
    '.mdt-status .e{color:#f28b82}.mdt-status .w{color:#fdd663}',

    /* 启动球 */
    '.mdt-ball{position:fixed;width:46px;height:46px;border-radius:50%;background:rgba(32,33,36,.92);',
    'border:1px solid #5f6368;color:#8ab4f8;display:flex;align-items:center;justify-content:center;',
    'font:700 13px/1 Menlo,Consolas,monospace;z-index:2147483646;box-shadow:0 3px 12px rgba(0,0,0,.4);}'
  ].join('');

  /* ============================ 面板骨架 ============================ */
  var host = doc.createElement('div');
  host.setAttribute('data-mdt', '1');
  host.style.cssText = 'position:fixed;left:0;right:0;bottom:0;width:100%;height:62%;z-index:2147483647;display:none;';
  var sr = host.attachShadow({ mode: 'open' });
  var styleEl = ce('style'); styleEl.textContent = CSS;
  var root = ce('div', 'mdt');
  sr.appendChild(styleEl); sr.appendChild(root);

  root.innerHTML = [
    '<div class="mdt-resizer" id="resizer"></div>',
    '<div class="mdt-topbar">',
    ' <button class="mdt-icon" id="inspect" title="选择页面元素">⌖</button>',
    ' <div class="mdt-tabs" id="tabs"></div>',
    ' <button class="mdt-icon" id="close" title="收起">✕</button>',
    '</div>',
    '<div class="mdt-main" id="main"></div>',
    '<div class="mdt-drawerbar" id="drawerbar"><span>⌨ 控制台</span><span id="drawerCount"></span></div>',
    '<div class="mdt-drawer" id="drawer"></div>',
    '<div class="mdt-status" id="status">',
    ' <span id="stErr"><i class="dot" style="background:#f28b82"></i><b class="e">0</b> 错误</span>',
    ' <span id="stWarn"><i class="dot" style="background:#fdd663"></i><b class="w">0</b> 警告</span>',
    ' <span id="stNet">↕ 0 请求</span>',
    ' <span id="stUrl" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>',
    '</div>'
  ].join('');

  var $ = function (id) { return sr.getElementById(id); };
  var mainEl = $('main'), tabsEl = $('tabs'), drawerEl = $('drawer'), drawerBar = $('drawerbar');

  var TABS = [
    { id: 'elements', ic: '</>', label: '元素' },
    { id: 'console', ic: '›_', label: '控制台' },
    { id: 'sources', ic: '{ }', label: '源代码' },
    { id: 'network', ic: '⇅', label: '网络' },
    { id: 'application', ic: '▤', label: '应用' },
    { id: 'info', ic: 'i', label: '信息' }
  ];
  var panels = {}, activeTab = 'elements';

  TABS.forEach(function (t) {
    var b = ce('div', 'mdt-tab');
    b.innerHTML = '<span class="ic">' + t.ic + '</span><span>' + t.label + '</span>';
    b.onclick = function () { switchTab(t.id); };
    b.dataset.id = t.id;
    tabsEl.appendChild(b);
  });

  function switchTab(id) {
    if (id === activeTab && panels[id]) {
      // 再次点击已激活的网络/源代码面板可返回列表
      if (id === 'network') Net.closeDetail();
      return;
    }
    activeTab = id;
    Array.prototype.forEach.call(tabsEl.children, function (c) {
      c.classList.toggle('active', c.dataset.id === id);
    });
    Object.keys(panels).forEach(function (k) { panels[k].classList.toggle('active', k === id); });
    if (!panels[id]) {
      panels[id] = ce('div', 'mdt-panel active');
      mainEl.appendChild(panels[id]);
      ({ elements: Elements, console: ConsoleMod, sources: Sources, network: Net, application: App, info: Info })[id].build(panels[id]);
    } else {
      panels[id].classList.add('active');
    }
    if (id === 'console') { consoleView.appendChild(cmdBar); ConsoleMod.render(); }
    else { drawerEl.appendChild(consoleView); drawerEl.appendChild(cmdBar); ConsoleMod.render(); }
    refreshStatus();
  }

  function mkPanel(cls) { var p = ce('div', 'mdt-panel'); if (cls) p.classList.add(cls); return p; }
  function toolbar() { var t = ce('div', 'mdt-toolbar'); return t; }
  function btn(label, onclick, cls) {
    var b = ce('button', 'mdt-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button'; b.onclick = onclick; return b;
  }
  function input(placeholder, oninput) {
    var i = doc.createElement('input');
    i.className = 'mdt-input'; i.placeholder = placeholder; i.setAttribute('enterkeyhint', 'go');
    if (oninput) i.oninput = debounce(oninput, 160);
    return i;
  }
  function section(title, fold) {
    var s = ce('div', 'mdt-sec' + (fold ? ' fold' : ''));
    var h = ce('h4'); h.innerHTML = '<span>' + title + '</span><span class="dim">›</span>';
    var bd = ce('div', 'bd');
    h.onclick = function () { s.classList.toggle('fold'); };
    s.appendChild(h); s.appendChild(bd);
    return { el: s, body: bd };
  }
  function kv(k, v, blue) {
    var d = ce('div', 'kv');
    d.innerHTML = '<div class="k">' + esc(k) + '</div><div class="v' + (blue ? ' blue' : '') + '">' + esc(v) + '</div>';
    return d;
  }

  /* ============================ 控制台模块 ============================ */
  var ConsoleMod = (function () {
    var logs = [], maxLogs = 800, filter = '', errCount = 0, warnCount = 0;
    var view, listEl, autoScroll = true;

    function build(container) {
      view = ce('div', 'mdt-col'); view.style.cssText = 'flex:1;overflow:hidden';
      var bar = toolbar();
      var fi = input('过滤日志…', function () { filter = fi.value.trim().toLowerCase(); render(); });
      bar.appendChild(btn('清空', function () { logs = []; errCount = 0; warnCount = 0; render(); refreshStatus(); }));
      bar.appendChild(btn('全部', function () { filter = ''; fi.value = ''; render(); }));
      bar.appendChild(fi);
      bar.appendChild(btn('◢', function () {
        autoScroll = true; render();
      }, 'ghost'));
      view.appendChild(bar);
      listEl = ce('div', 'mdt-scroll');
      view.appendChild(listEl);
      container.appendChild(view);
      consoleView = view;
      render();
    }

    function push(level, args, source) {
      var parts = [];
      for (var i = 0; i < args.length; i++) {
        var a = args[i];
        parts.push({ text: fmtArg(a), full: (a && typeof a === 'object') || typeof a === 'function' ? stringify(a) : null });
      }
      var entry = {
        level: level, parts: parts, time: Date.now(),
        source: source || '', count: 1
      };
      var last = logs[logs.length - 1];
      if (last && last.level === level && last.parts.length === parts.length &&
        last.parts.every(function (p, i) { return p.text === parts[i].text; })) {
        last.count++; logs[logs.length - 1] = last;
      } else {
        logs.push(entry);
        if (logs.length > maxLogs) logs.shift();
      }
      if (level === 'error') errCount++;
      else if (level === 'warn') warnCount++;
      render(); refreshStatus();
    }

    function line(el) {
      var d = ce('div', 'mdt-line ' + el.level);
      var lv = el.level === 'error' ? '✕' : el.level === 'warn' ? '⚠' : el.level === 'info' ? 'i' : '›';
      d.innerHTML = '<div class="lv">' + lv + '</div>';
      var msg = ce('div', 'msg');
      el.parts.forEach(function (p, i) {
        if (i) msg.appendChild(doc.createTextNode(' '));
        if (p.full) {
          var s = ce('span', 'obj', p.text);
          (function (full) {
            s.onclick = function () {
              var pre = doc.createElement('pre');
              pre.style.cssText = 'margin:4px 0;padding:6px;background:#1e1e1e;border-radius:4px;white-space:pre-wrap;font-size:11px';
              pre.textContent = full;
              if (s.nextSibling && s.nextSibling.className === 'mdt-expand') s.parentNode.removeChild(s.nextSibling);
              else s.parentNode.insertBefore(pre, s.nextSibling);
            };
          })(p.full);
          msg.appendChild(s);
        } else {
          msg.appendChild(doc.createTextNode(p.text));
        }
      });
      if (el.source) msg.innerHTML += ' <span class="sr">' + esc(el.source) + '</span>';
      if (el.count > 1) {
        var b = ce('span', 'badge', '×' + el.count); b.style.marginLeft = '4px'; msg.appendChild(b);
      }
      d.appendChild(msg);
      return d;
    }

    function render() {
      if (!listEl) return;
      var frag = doc.createDocumentFragment();
      logs.forEach(function (el) {
        var txt = el.parts.map(function (p) { return p.text; }).join(' ');
        if (filter && txt.toLowerCase().indexOf(filter) < 0 && el.level.indexOf(filter) < 0) return;
        frag.appendChild(line(el));
      });
      listEl.innerHTML = '';
      listEl.appendChild(frag);
      if (!logs.length) {
        var e = ce('div', 'mdt-empty', '暂无日志。页面输出会被实时捕获，也可在下方输入命令执行。');
        listEl.appendChild(e);
      }
      if (autoScroll) listEl.scrollTop = listEl.scrollHeight;
      $('drawerCount').textContent = '错误 ' + errCount + ' · 警告 ' + warnCount;
    }

    return {
      build: build, push: push, render: render,
      counts: function () { return { e: errCount, w: warnCount }; },
      clear: function () { logs = []; errCount = warnCount = 0; render(); refreshStatus(); }
    };
  })();
  var consoleView = ce('div', 'mdt-col'); consoleView.style.cssText = 'flex:1;overflow:hidden';
  var cmdBar = ce('div', 'mdt-cmdbar');
  var cmdInput = input('输入 JS 表达式，回车执行（可用 $0 / $）');
  var history = [], hIdx = -1;
  cmdBar.innerHTML = '<span class="pfx">›</span>';
  cmdBar.appendChild(cmdInput);
  cmdBar.appendChild(btn('执行', runCmd));
  cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { runCmd(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { if (history.length) { hIdx = Math.min(hIdx + 1, history.length - 1); cmdInput.value = history[hIdx]; } }
    else if (e.key === 'ArrowDown') { hIdx = Math.max(hIdx - 1, -1); cmdInput.value = hIdx < 0 ? '' : history[hIdx]; }
  });
  function runCmd() {
    var code = cmdInput.value.trim();
    if (!code) return;
    history.unshift(code); hIdx = -1; cmdInput.value = '';
    ConsoleMod.push('input', ['› ' + code]);
    var t0 = now();
    try {
      var fn;
      try { fn = new Function('$0', '$', 'return (\n' + code + '\n)'); }
      catch (se) { if (se instanceof SyntaxError) fn = new Function('$0', '$', code); else throw se; }
      var res = fn(Elements.selected(), function (s) { return doc.querySelector(s); });
      ConsoleMod.push('output', [res], fmtMs(now() - t0));
    } catch (err) {
      ConsoleMod.push('error', [err]);
    }
  }

  /* ============================ 网络模块 ============================ */
  var Net = (function () {
    var entries = [], seq = 0, filterText = '', typeFilter = 'all', preserve = true, detailEl = null;
    var listEl, bar, stats;

    function add(info) {
      var e = {
        id: ++seq, type: info.type || 'xhr', method: (info.method || 'GET').toUpperCase(),
        url: resolveUrl(info.url || ''), name: shortName(info.url || ''),
        status: 0, statusText: 'pending', duration: null, size: null,
        start: now(), startTime: Date.now(),
        reqHeaders: info.requestHeaders || {}, reqBody: info.requestBody || '',
        resHeaders: {}, resText: '', error: null, fromPerf: !!info.fromPerf,
        mime: info.mime || ''
      };
      entries.push(e);
      if (entries.length > 500) entries.shift();
      render(); return e;
    }
    function finish(e, d) {
      if (!e) return;
      e.status = d.status != null ? d.status : 0;
      e.statusText = d.statusText || '';
      e.duration = d.duration != null ? d.duration : null;
      e.size = d.size != null ? d.size : null;
      e.resHeaders = d.responseHeaders || {};
      e.resText = d.responseText || '';
      e.error = d.error || null;
      e.mime = e.mime || (d.responseHeaders && d.responseHeaders['content-type']) || '';
      render(); refreshStatus();
    }
    function typeOf(e) {
      if (e.type === 'xhr' || e.type === 'fetch') return e.type;
      var m = (e.mime || ''), p = e.name.split('?')[0];
      if (/\.js$/.test(p) || /javascript/.test(m)) return 'js';
      if (/\.css$/.test(p) || /css/.test(m)) return 'css';
      if (/\.(png|jpe?g|gif|webp|svg|ico|avif)$/i.test(p) || /image/.test(m)) return 'img';
      if (/font|woff|ttf/.test(m)) return 'font';
      return 'other';
    }
    function match(e) {
      if (typeFilter !== 'all' && typeOf(e) !== typeFilter) return false;
      if (filterText && e.url.toLowerCase().indexOf(filterText.toLowerCase()) < 0) return false;
      return true;
    }
    function statusCls(e) {
      if (e.statusText === 'pending') return 'pd';
      if (e.error || e.status === 0) return 'er';
      if (e.status >= 400) return 'er';
      if (e.status >= 300) return 'rd';
      return 'ok';
    }
    function rowEl(e, min, span) {
      var r = ce('div', 'mdt-row');
      var left = e.start != null && min != null && span ? ((e.start - min) / span * 100) : 0;
      var w = e.duration != null && span ? Math.max(e.duration / span * 100, 1.5) : 0;
      r.innerHTML =
        '<span class="badge">' + (e.type === 'fetch' ? 'fetch' : e.type === 'xhr' ? 'xhr' : typeOf(e)) + '</span>' +
        '<span class="st ' + statusCls(e) + '">' + (e.status || (e.error ? '✕' : '···')) + '</span>' +
        '<span class="nm">' + esc(e.name) + '</span>' +
        '<span class="dim">' + fmtSize(e.size) + '</span>' +
        '<span class="dim">' + (e.duration != null ? Math.round(e.duration) + 'ms' : '—') + '</span>' +
        '<span class="wf"><i style="left:' + left.toFixed(2) + '%;width:' + Math.min(w, 100).toFixed(2) + '%"></i></span>';
      r.onclick = function () { openDetail(e); };
      return r;
    }
    function render() {
      if (!listEl) return;
      var vis = entries.filter(match);
      var min = Infinity, max = -Infinity;
      vis.forEach(function (e) {
        min = Math.min(min, e.start);
        max = Math.max(max, e.start + (e.duration || 0));
      });
      var span = (max - min) || 1;
      listEl.innerHTML = '';
      if (!vis.length) listEl.appendChild(ce('div', 'mdt-empty', '暂无请求记录。\n（脚本注入前发出的请求会从 Performance API 补齐）'));
      vis.forEach(function (e) { listEl.appendChild(rowEl(e, min, span)); });
      stats.textContent = '共 ' + entries.length + ' 条';
      if (detailEl && detailEl._e) fillDetail(detailEl._e);
    }
    function build(container) {
      var wrap = ce('div', 'mdt-col'); wrap.style.cssText = 'flex:1;overflow:hidden;position:relative';
      bar = toolbar();
      var fi = input('过滤 URL…', function () { filterText = fi.value.trim(); render(); });
      var sel = doc.createElement('select');
      sel.className = 'mdt-btn';
      sel.style.height = '26px';
      ['all', 'xhr', 'fetch', 'js', 'css', 'img', 'font', 'other'].forEach(function (t) {
        var o = doc.createElement('option'); o.value = t;
        o.textContent = { all: '全部类型', xhr: 'XHR', fetch: 'Fetch', js: 'JS', css: 'CSS', img: '图片', font: '字体', other: '其它' }[t];
        sel.appendChild(o);
      });
      sel.onchange = function () { typeFilter = sel.value; render(); };
      stats = ce('span', 'dim'); stats.style.fontSize = '10px';
      bar.appendChild(btn('清空', function () { entries = []; render(); refreshStatus(); }));
      bar.appendChild(sel); bar.appendChild(fi); bar.appendChild(stats);
      wrap.appendChild(bar);
      listEl = ce('div', 'mdt-scroll'); wrap.appendChild(listEl);
      container.appendChild(wrap);
      render();
    }
    function openDetail(e) {
      closeDetail();
      detailEl = ce('div', 'mdt-detail');
      detailEl._e = e;
      var hd = ce('div', 'hd');
      hd.appendChild(btn('‹ 返回', closeDetail, 'ghost'));
      hd.appendChild(btn('在新标签打开', function () { win.open(e.url, '_blank'); }));
      hd.appendChild(btn('复制 URL', function () { copy(e.url); }));
      detailEl.appendChild(hd);
      var ct = ce('div', 'ct'); detailEl.appendChild(ct);
      (panels.network || doc.body).appendChild(detailEl);
      fillDetail(e);
    }
    function fillDetail(e) {
      var ct = detailEl.querySelector('.ct');
      var h = [];
      h.push('<h5>概览</h5>');
      h.push('<div class="kv"><div class="k">URL</div><div class="v blue">' + esc(e.url) + '</div></div>');
      h.push('<div class="kv"><div class="k">方法</div><div class="v">' + esc(e.method) + '</div></div>');
      h.push('<div class="kv"><div class="k">状态</div><div class="v ' + (statusCls(e) === 'er' ? '' : 'blue') + '">' + (e.status || '—') + ' ' + esc(e.statusText || (e.error || '')) + '</div></div>');
      h.push('<div class="kv"><div class="k">类型</div><div class="v">' + esc(e.type + (e.fromPerf ? '（来自 Performance）' : '')) + '</div></div>');
      h.push('<div class="kv"><div class="k">耗时 / 大小</div><div class="v">' + fmtMs(e.duration) + ' · ' + fmtSize(e.size) + '</div></div>');
      h.push('<div class="kv"><div class="k">发起时间</div><div class="v">' + fmtTime(e.startTime) + '</div></div>');
      h.push('<h5>请求头</h5><pre>' + esc(objToStr(e.reqHeaders)) + '</pre>');
      if (e.reqBody) h.push('<h5>请求体</h5><pre>' + esc(prettyBody(e.reqHeaders, e.reqBody)) + '</pre>');
      h.push('<h5>响应头</h5><pre>' + esc(objToStr(e.resHeaders)) + '</pre>');
      h.push('<h5>响应体</h5><pre>' + esc(prettyBody(e.resHeaders, e.resText)) + '</pre>');
      ct.innerHTML = h.join('');
    }
    function objToStr(o) {
      var keys = Object.keys(o || {});
      if (!keys.length) return '（无）';
      return keys.map(function (k) { return k + ': ' + o[k]; }).join('\n');
    }
    function prettyBody(headers, body) {
      if (!body) return '（空）';
      var ct = (headers && (headers['content-type'] || headers['Content-Type'])) || '';
      if (/json/i.test(ct)) {
        try { return JSON.stringify(JSON.parse(body), null, 2); } catch (e) { }
      }
      if (body.length > 20000) return body.slice(0, 20000) + '\n…（已截断，共 ' + body.length + ' 字符）';
      return body;
    }
    function closeDetail() { if (detailEl && detailEl.parentNode) detailEl.parentNode.removeChild(detailEl); detailEl = null; }
    function loadFromPerf() {
      try {
        var seen = {};
        entries.forEach(function (e) { seen[e.url] = 1; });
        var list = (perf.getEntriesByType ? perf.getEntriesByType('resource') : []) || [];
        list.forEach(function (r) {
          if (seen[r.name]) return;   // 已被 XHR/fetch 钩子记录过，跳过
          seen[r.name] = 1;
          var e = add({
            type: r.initiatorType || 'resource', url: r.name, method: 'GET', fromPerf: true,
            startTime: Date.now() - r.duration
          });
          e.start = r.startTime;
          finish(e, {
            status: 200, statusText: 'OK', duration: r.duration,
            size: r.encodedBodySize || r.transferSize || 0, responseHeaders: {}
          });
        });
      } catch (e) { }
    }
    return { build: build, add: add, finish: finish, closeDetail: closeDetail, loadFromPerf: loadFromPerf, count: function () { return entries.length; } };
  })();

  function copy(text) {
    try {
      if (navigator.clipboard) { navigator.clipboard.writeText(text); toast('已复制'); return; }
      var ta = doc.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      doc.body.appendChild(ta); ta.select(); doc.execCommand('copy'); ta.remove();
      toast('已复制');
    } catch (e) { toast('复制失败'); }
  }
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = doc.createElement('div');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:2147483647;' +
        'background:rgba(32,33,36,.94);color:#e8eaed;border:1px solid #3c4043;border-radius:6px;padding:8px 14px;font-size:12px;';
      doc.documentElement.appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.style.display = 'none'; }, 1500);
  }

  /* ============================ 元素模块 ============================ */
  var Elements = (function () {
    var treeEl, sideEl, overlay, inspecting = false, sel = null;
    var expanded = {}, idMap = {}, idSeq = 0, hits = [];
    var searchInput, crumbEl;
    var onSelChange = [];

    function idOf(el) {
      if (!el || el.nodeType !== 1) return null;
      if (el.__mdtId == null) { el.__mdtId = ++idSeq; idMap[el.__mdtId] = el; }
      return el.__mdtId;
    }
    function build(container) {
      var wrap = ce('div', 'mdt-col'); wrap.style.cssText = 'flex:1;overflow:hidden';
      var bar = toolbar();
      searchInput = input('CSS 选择器搜索（如 .item）', function () { doSearch(searchInput.value.trim()); });
      bar.appendChild(btn('⌖ 选择', function () { toggleInspect(); }));
      bar.appendChild(btn('侧栏', function () { sideEl.classList.toggle('hidden'); }));
      bar.appendChild(searchInput);
      wrap.appendChild(bar);
      crumbEl = ce('div');
      crumbEl.style.cssText = 'padding:3px 8px;font-size:10px;color:#9aa0a6;background:#292a2d;border-bottom:1px solid #3c4043;font-family:Menlo,monospace;white-space:nowrap;overflow:auto';
      wrap.appendChild(crumbEl);
      var body = ce('div', 'mdt-body');
      var treeWrap = ce('div', 'mdt-col'); treeWrap.style.flex = '1';
      treeEl = ce('div', 'mdt-scroll mdt-tree'); treeWrap.appendChild(treeEl);
      sideEl = ce('div', 'mdt-side');
      body.appendChild(treeWrap); body.appendChild(sideEl);
      wrap.appendChild(body);
      container.appendChild(wrap);
      renderTree();
      observe();
    }
    var observer = null;
    function observe() {
      if (observer) return;
      var rerender = debounce(function () { renderTree(); if (sel) showSide(sel); }, 400);
      try {
        observer = new MutationObserver(rerender);
        observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true });
      } catch (e) { }
    }
    function attrsOf(el) {
      var out = [];
      for (var i = 0; i < el.attributes.length && i < 30; i++) {
        var a = el.attributes[i];
        out.push({ name: a.name, value: a.value });
      }
      return out;
    }
    function nodeRow(el, depth) {
      var row = ce('div', 'mdt-node');
      var id = idOf(el);
      row.dataset.id = id;
      row.style.paddingLeft = (depth * 12) + 'px';
      if (sel === el) row.classList.add('sel');
      if (hits.indexOf(el) >= 0) row.classList.add('hit');

      var kids = childElements(el);
      var tw = ce('span', 'mdt-tw', kids.length ? (expanded[id] ? '▾' : '▸') : '');
      tw.onclick = function (e) {
        e.stopPropagation();
        if (!kids.length) return;
        expanded[id] = !expanded[id];
        renderTree();
      };
      row.appendChild(tw);

      var open = ce('span');
      open.innerHTML = '<span class="p">&lt;</span><span class="t">' + esc(el.tagName.toLowerCase()) + '</span>';
      attrsOf(el).forEach(function (a) {
        var isId = a.name === 'id', isCls = a.name === 'class';
        open.innerHTML += ' <span class="a">' + esc(a.name) + '</span><span class="p">=</span>' +
          '<span class="s">"' + esc(isId || isCls ? a.value : a.value.slice(0, 60)) + '"</span>';
      });
      open.innerHTML += '<span class="p">&gt;</span>';
      row.appendChild(open);

      var txt = '';
      if (!kids.length) { txt = (el.textContent || '').trim().slice(0, 80); }
      else { txt = '…'; }
      if (txt) row.appendChild(ce('span', 'txt', txt));
      if (kids.length) row.appendChild(ce('span', 'p', '</' + el.tagName.toLowerCase() + '>'));

      row.addEventListener('click', function (e) {
        if (e.target === tw) return;
        select(el);
      });
      row.addEventListener('mouseover', function () { highlightBox(el, '#8ab4f8', false); });
      row.addEventListener('mouseout', function () { clearBox(); if (sel) highlightBox(sel, '#8ab4f8', false); });
      return row;
    }
    function childElements(el) {
      var out = [], nodes = el.children || [];
      for (var i = 0; i < nodes.length; i++) if (nodes[i].nodeType === 1) out.push(nodes[i]);
      return out;
    }
    function renderTree() {
      if (!treeEl) return;
      var frag = doc.createDocumentFragment();
      var root = doc.documentElement;
      if (!root) return;
      if (expanded[idOf(root)] === undefined) expanded[idOf(root)] = true;
      if (expanded[idOf(doc.body)] === undefined) expanded[idOf(doc.body)] = true;
      (function walk(el, depth) {
        frag.appendChild(nodeRow(el, depth));
        if (!expanded[idOf(el)]) return;
        var kids = childElements(el);
        for (var i = 0; i < kids.length && i < 300; i++) walk(kids[i], depth + 1);
        if (kids.length > 300) {
          var more = ce('div', 'mdt-node');
          more.style.cssText = 'padding-left:' + ((depth + 1) * 12) + 'px;color:#9aa0a6';
          more.textContent = '… 另有 ' + (kids.length - 300) + ' 个子节点未展开';
          frag.appendChild(more);
        }
      })(root, 0);
      treeEl.innerHTML = '';
      treeEl.appendChild(frag);
    }
    function pathOf(el) {
      var p = [];
      while (el && el.nodeType === 1 && p.length < 12) {
        var s = el.tagName.toLowerCase();
        if (el.id) s += '#' + el.id;
        else if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
        p.unshift(s); el = el.parentElement;
      }
      return p.join(' › ');
    }
    function select(el, silent) {
      sel = el;
      var id = idOf(el);
      // 展开祖先
      var p = el.parentElement;
      while (p) { expanded[idOf(p)] = true; p = p.parentElement; }
      renderTree();
      crumbEl.textContent = pathOf(el);
      showSide(el);
      if (!silent) highlightBox(el, '#8ab4f8', false);
      var row = treeEl.querySelector('[data-id="' + id + '"]');
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'center' });
    }
    function showSide(el) {
      sideEl.innerHTML = '';
      if (!el) return;
      var cs = win.getComputedStyle(el);
      var r = el.getBoundingClientRect();

      var s1 = section('盒模型');
      s1.body.innerHTML =
        '<div class="boxmodel"><div class="bm">margin ' + cs.margin + '<div class="bm">border ' + cs.borderWidth +
        '<div class="bm">padding ' + cs.padding + '<div class="bm-in">' +
        Math.round(r.width) + ' × ' + Math.round(r.height) + '</div></div></div></div></div>';
      sideEl.appendChild(s1.el);

      var s2 = section('属性');
      attrsOf(el).forEach(function (a) {
        var d = kv(a.name, a.value);
        d.style.cursor = 'pointer';
        d.title = '点击编辑';
        d.onclick = function () {
          var v = prompt('修改属性 ' + a.name, a.value);
          if (v != null) { try { el.setAttribute(a.name, v); showSide(el); renderTree(); } catch (e) { toast('修改失败'); } }
        };
        s2.body.appendChild(d);
      });
      s2.body.appendChild(btn('+ 添加属性', function () {
        var n = prompt('属性名'); if (!n) return;
        var v = prompt('属性值', ''); if (v == null) return;
        el.setAttribute(n, v); showSide(el); renderTree();
      }));
      sideEl.appendChild(s2.el);

      var s3 = section('计算样式（常用）', true);
      ['display', 'position', 'color', 'background-color', 'font-size', 'font-family', 'font-weight', 'line-height',
        'width', 'height', 'margin', 'padding', 'border', 'flex', 'z-index', 'opacity', 'overflow', 'transform',
        'text-align', 'white-space', 'visibility'].forEach(function (p) {
          var v = cs.getPropertyValue(p);
          if (v) s3.body.appendChild(kv(p, v));
        });
      sideEl.appendChild(s3.el);

      var s4 = section('全部计算样式', true);
      var fi = input('过滤样式…');
      var box = ce('div');
      function fill() {
        box.innerHTML = '';
        var f = fi.value.toLowerCase();
        for (var i = 0; i < cs.length; i++) {
          var p = cs[i], v = cs.getPropertyValue(p);
          if (f && (p.toLowerCase().indexOf(f) < 0 && String(v).toLowerCase().indexOf(f) < 0)) continue;
          box.appendChild(kv(p, v));
        }
      }
      fi.oninput = debounce(fill, 200);
      s4.body.appendChild(fi); s4.body.appendChild(box); fill();
      sideEl.appendChild(s4.el);

      var s5 = section('节点信息', true);
      s5.body.appendChild(kv('outerHTML 长度', (el.outerHTML || '').length));
      s5.body.appendChild(kv('子节点数', el.childNodes.length));
      s5.body.appendChild(kv('$0', '已在控制台可用', true));
      s5.body.appendChild(btn('在源代码中查看 HTML', function () { Sources.showHtml(); }));
      sideEl.appendChild(s5.el);
    }
    function ensureOverlay() {
      if (overlay) return overlay;
      overlay = doc.createElement('div');
      overlay.style.cssText = 'position:absolute;z-index:2147483645;pointer-events:none;display:none;' +
        'box-shadow:0 0 0 1px #8ab4f8 inset;background:rgba(138,180,248,.18);';
      doc.documentElement.appendChild(overlay);
      var tip = ce('div');
      tip.style.cssText = 'position:absolute;left:0;top:-16px;background:#8ab4f8;color:#202124;font:10px/14px Menlo,monospace;padding:0 4px;border-radius:2px;white-space:nowrap';
      overlay.appendChild(tip);
      overlay.__tip = tip;
      return overlay;
    }
    function highlightBox(el, color, withTip) {
      var o = ensureOverlay();
      var r = el.getBoundingClientRect();
      if (!r.width && !r.height) { o.style.display = 'none'; return; }
      o.style.display = 'block';
      o.style.left = (r.left + win.scrollX) + 'px';
      o.style.top = (r.top + win.scrollY) + 'px';
      o.style.width = r.width + 'px';
      o.style.height = r.height + 'px';
      o.style.background = 'rgba(138,180,248,.18)';
      o.__tip.textContent = withTip ? (el.tagName.toLowerCase() + '  ' + Math.round(r.width) + '×' + Math.round(r.height)) : '';
      o.__tip.style.display = withTip ? 'block' : 'none';
    }
    function clearBox() { if (overlay) overlay.style.display = 'none'; }
    function toggleInspect() {
      inspecting = !inspecting;
      $('inspect').classList.toggle('on', inspecting);
      doc.body.style.cursor = inspecting ? 'crosshair' : '';
      if (!inspecting) { doc.removeEventListener('mousemove', onMove, true); doc.removeEventListener('click', onClick, true); clearBox(); }
      else {
        doc.addEventListener('mousemove', onMove, true);
        doc.addEventListener('click', onClick, true);
        toast('点击页面任意元素查看（再次点击 ⌖ 退出）');
      }
    }
    function onMove(e) {
      if (!inspecting) return;
      var el = doc.elementFromPoint(e.clientX, e.clientY);
      if (el) highlightBox(el, '#8ab4f8', true);
    }
    function onClick(e) {
      if (!inspecting) return;
      e.preventDefault(); e.stopPropagation();
      var el = doc.elementFromPoint(e.clientX, e.clientY);
      if (el) { select(el); toggleInspect(); switchTab('elements'); }
    }
    function doSearch(q) {
      hits = [];
      if (q) {
        try { hits = Array.prototype.slice.call(doc.querySelectorAll(q)); } catch (e) { }
      }
      renderTree();
      searchInput.title = hits.length ? '命中 ' + hits.length + ' 个' : '';
      if (hits.length) {
        var first = treeEl.querySelector('.hit');
        if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center' });
      }
    }
    return {
      build: build, select: select, selected: function () { return sel; },
      renderTree: renderTree, toggleInspect: toggleInspect
    };
  })();

  /* ============================ 源代码模块 ============================ */
  var Sources = (function () {
    var filesEl, codeEl, gutterEl, titleEl, cache = {}, current = null;
    function build(container) {
      var wrap = ce('div', 'mdt-col'); wrap.style.cssText = 'flex:1;overflow:hidden';
      var bar = toolbar();
      titleEl = ce('span', 'dim'); titleEl.style.cssText = 'font-size:10px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      bar.appendChild(btn('网页源码', function () { showHtml(); }));
      bar.appendChild(btn('刷新', function () { cache = {}; buildList(); }));
      bar.appendChild(btn('复制', function () { if (current) copy(current.code); }));
      bar.appendChild(titleEl);
      wrap.appendChild(bar);
      var body = ce('div', 'mdt-body');
      filesEl = ce('div', 'mdt-files');
      var codeWrap = ce('div', 'mdt-codewrap');
      gutterEl = ce('div', 'mdt-gutter');
      codeEl = ce('div', 'mdt-code');
      codeWrap.appendChild(gutterEl); codeWrap.appendChild(codeEl);
      body.appendChild(filesEl); body.appendChild(codeWrap);
      wrap.appendChild(body);
      container.appendChild(wrap);
      buildList();
      showHtml();
    }
    function group(t) { var g = ce('div', 'mdt-filegroup', t); filesEl.appendChild(g); }
    function fileItem(name, loader, type) {
      var r = ce('div', 'mdt-row');
      r.innerHTML = '<span class="nm">' + esc(name) + '</span>';
      r.onclick = function () {
        Array.prototype.forEach.call(filesEl.querySelectorAll('.mdt-row'), function (x) { x.classList.remove('sel'); });
        r.classList.add('sel');
        loader(function (code, t) { showCode(name, code, t || type); });
      };
      filesEl.appendChild(r);
      return r;
    }
    function buildList() {
      if (!filesEl) return;
      filesEl.innerHTML = '';
      group('页面');
      fileItem('DOM（实时）', function (cb) { cb(doc.documentElement.outerHTML, 'html'); });
      fileItem('原始 HTML', function (cb) {
        fetch(location.href, { credentials: 'same-origin' }).then(function (r) { return r.text(); })
          .then(function (t) { cb(t, 'html'); }).catch(function (e) { cb('获取失败：' + e); });
      });
      group('脚本 (' + doc.scripts.length + ')');
      Array.prototype.forEach.call(doc.scripts, function (s, i) {
        if (s.src) {
          fileItem(shortName(s.src), function (cb) { loadText(s.src, cb); }, 'js');
        } else {
          fileItem('inline #' + (i + 1), function (cb) { cb(s.textContent, 'js'); }, 'js');
        }
      });
      var links = doc.querySelectorAll('link[rel*="stylesheet"]');
      group('样式 (' + (links.length + doc.querySelectorAll('style').length) + ')');
      Array.prototype.forEach.call(links, function (l) {
        fileItem(shortName(l.href), function (cb) { loadText(l.href, cb); }, 'css');
      });
      Array.prototype.forEach.call(doc.querySelectorAll('style'), function (s, i) {
        fileItem('inline <style> #' + (i + 1), function (cb) { cb(s.textContent, 'css'); }, 'css');
      });
      group('图片 (' + doc.images.length + ')');
      Array.prototype.forEach.call(doc.images, function (img) {
        var r = ce('div', 'mdt-row');
        r.innerHTML = '<span class="badge">' + (img.naturalWidth || '?') + '×' + (img.naturalHeight || '?') + '</span><span class="nm">' + esc(shortName(img.src)) + '</span>';
        r.onclick = function () { win.open(img.src, '_blank'); };
        filesEl.appendChild(r);
      });
    }
    function loadText(url, cb) {
      if (cache[url]) return cb(cache[url], guessType(url));
      fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.text(); })
        .then(function (t) { cache[url] = t; cb(t, guessType(url)); })
        .catch(function (e) {
          // 跨域时退回 <link>/<script> 方式无法取文本，提示即可
          cb('无法读取：' + e + '\n（跨域资源受 CORS 限制，可长按在新标签打开查看）', guessType(url));
        });
    }
    function guessType(url) {
      if (/\.js$/.test(url)) return 'js';
      if (/\.css$/.test(url)) return 'css';
      if (/\.html?$/.test(url)) return 'html';
      return 'text';
    }
    function showCode(name, code, type) {
      current = { name: name, code: code };
      titleEl.textContent = name;
      var lines = String(code).split('\n');
      var max = 4000, cut = false;
      if (lines.length > max) { lines = lines.slice(0, max); cut = true; }
      gutterEl.textContent = lines.map(function (_, i) { return i + 1; }).join('\n');
      var shown = lines.join('\n');
      var html = shown.length > 150000 ? esc(shown) : highlight(shown, type); // 超大文件跳过高亮，避免卡顿
      codeEl.innerHTML = html + (cut ? '\n\n… 仅显示前 ' + max + ' 行' : '');
      codeEl.parentNode.scrollTop = 0;
    }
    function showHtml() {
      if (!filesEl) { switchTab('sources'); }
      showCode('DOM（实时）', doc.documentElement.outerHTML, 'html');
    }
    return { build: build, showHtml: showHtml, showCode: showCode };
  })();

  /* ============================ 应用（存储）模块 ============================ */
  var App = (function () {
    var body, cur = 'local';
    function store() {
      try { return cur === 'local' ? win.localStorage : cur === 'session' ? win.sessionStorage : null; }
      catch (e) { return null; }
    }
    function build(container) {
      var wrap = ce('div', 'mdt-col'); wrap.style.cssText = 'flex:1;overflow:hidden';
      var bar = toolbar();
      [['local', 'Local Storage'], ['session', 'Session'], ['cookie', 'Cookies']].forEach(function (t) {
        var b = btn(t[1], function () {
          cur = t[0];
          Array.prototype.forEach.call(bar.querySelectorAll('.mdt-btn'), function (x) { x.classList.remove('on'); });
          b.classList.add('on'); render();
        });
        if (t[0] === 'local') b.classList.add('on');
        bar.appendChild(b);
      });
      bar.appendChild(btn('+ 新增', addItem));
      bar.appendChild(btn('清空', function () {
        if (!confirm('确定清空当前存储？')) return;
        try { cur === 'cookie' ? clearCookies() : store().clear(); } catch (e) { }
        render();
      }));
      wrap.appendChild(bar);
      body = ce('div', 'mdt-scroll'); wrap.appendChild(body);
      container.appendChild(wrap);
      render();
    }
    function clearCookies() {
      (doc.cookie ? doc.cookie.split(';') : []).forEach(function (c) {
        var n = c.split('=')[0].trim();
        doc.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        doc.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + location.hostname;
      });
    }
    function cookieList() {
      return (doc.cookie ? doc.cookie.split(';') : []).map(function (c) {
        var i = c.indexOf('=');
        return { k: c.slice(0, i).trim(), v: c.slice(i + 1) };
      }).filter(function (x) { return x.k; });
    }
    function addItem() {
      var k = prompt('键名'); if (!k) return;
      var v = prompt('值', ''); if (v == null) return;
      try {
        if (cur === 'cookie') doc.cookie = k + '=' + v + '; path=/';
        else store().setItem(k, v);
      } catch (e) { toast('写入失败'); }
      render();
    }
    function editItem(k, v) {
      var nv = prompt('修改 ' + k, v);
      if (nv == null) return;
      try {
        if (cur === 'cookie') doc.cookie = k + '=' + nv + '; path=/';
        else store().setItem(k, nv);
      } catch (e) { toast('写入失败'); }
      render();
    }
    function delItem(k) {
      if (!confirm('删除 ' + k + ' ?')) return;
      try {
        if (cur === 'cookie') { doc.cookie = k + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'; }
        else store().removeItem(k);
      } catch (e) { }
      render();
    }
    function render() {
      if (!body) return;
      body.innerHTML = '';
      var items = [];
      try {
        if (cur === 'cookie') items = cookieList();
        else {
          var s = store();
          for (var i = 0; i < s.length; i++) { var k = s.key(i); items.push({ k: k, v: s.getItem(k) }); }
        }
      } catch (e) { body.appendChild(ce('div', 'mdt-empty', '读取失败（可能被禁用）')); return; }
      if (!items.length) body.appendChild(ce('div', 'mdt-empty', '（空）'));
      items.forEach(function (it) {
        var r = ce('div');
        r.style.cssText = 'padding:5px 8px;border-bottom:1px solid #292a2d';
        var kd = ce('div', 'kv'); kd.innerHTML = '<div class="k">' + esc(it.k) + '</div>';
        var vd = ce('div', 'v', it.v); vd.style.cssText = 'word-break:break-all;color:#f29766;font-family:Menlo,monospace;font-size:11px';
        var line = ce('div'); line.style.cssText = 'display:flex;gap:6px;align-items:flex-start';
        line.appendChild(kd); line.appendChild(vd);
        r.appendChild(line);
        var ops = ce('div'); ops.style.cssText = 'display:flex;gap:6px;margin-top:4px';
        ops.appendChild(btn('编辑', function () { editItem(it.k, it.v); }, 'ghost'));
        ops.appendChild(btn('复制', function () { copy(it.v); }, 'ghost'));
        ops.appendChild(btn('删除', function () { delItem(it.k); }, 'ghost'));
        r.appendChild(ops);
        body.appendChild(r);
      });
    }
    return { build: build, render: render };
  })();

  /* ============================ 信息 / 工具模块 ============================ */
  var Info = (function () {
    var fpsOn = false, touchOn = false, fpsEl, rafId = null, frames = 0, lastT = 0;
    function build(container) {
      var scroll = ce('div', 'mdt-scroll'); container.appendChild(scroll);
      var add = function (title, pairs, fold) {
        var s = section(title, fold);
        pairs.forEach(function (p) { s.body.appendChild(kv(p[0], p[1], p[2])); });
        scroll.appendChild(s.el);
      };
      var nav = navigator, scr = screen;
      var t = perf.timing || {};
      var nav2 = (perf.getEntriesByType && perf.getEntriesByType('navigation')[0]) || {};
      add('设备与浏览器', [
        ['User Agent', nav.userAgent],
        ['平台', nav.platform || '—'],
        ['语言', nav.language],
        ['在线', nav.onLine ? '是' : '否'],
        ['视口', win.innerWidth + ' × ' + win.innerHeight],
        ['屏幕', scr.width + ' × ' + scr.height + ' @' + (win.devicePixelRatio || 1) + 'x'],
        ['像素比 DPR', String(win.devicePixelRatio || 1)],
        ['触摸支持', 'ontouchstart' in win ? '是' : '否'],
        ['最大触点', String(nav.maxTouchPoints || 0)]
      ]);
      add('页面与性能', [
        ['URL', location.href],
        ['标题', doc.title],
        ['Referrer', doc.referrer || '—'],
        ['DOM 节点数', String(doc.getElementsByTagName('*').length)],
        ['加载完成', t.loadEventEnd && t.navigationStart ? (t.loadEventEnd - t.navigationStart) + ' ms' : '—'],
        ['DOMContentLoaded', t.domContentLoadedEventEnd && t.navigationStart ? (t.domContentLoadedEventEnd - t.navigationStart) + ' ms' : '—'],
        ['传输大小', nav2.transferSize != null ? fmtSize(nav2.transferSize) : '—'],
        ['JS 堆', (perf.memory ? fmtSize(perf.memory.usedJSHeapSize) + ' / ' + fmtSize(perf.memory.totalJSHeapSize) : '不支持')]
      ]);
      add('特性检测', features().map(function (f) { return [f[0], f[1] ? '✔ 支持' : '✘ 不支持', f[1]]; }));
      add('工具', [], false);
      var toolSec = scroll.lastChild.querySelector('.bd');
      toolSec.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
      toolSec.appendChild(btn('帧率 / 内存悬浮窗', function () {
        fpsOn = !fpsOn; this.classList.toggle('on', fpsOn); toggleFps();
      }));
      toolSec.appendChild(btn('可视化屏幕点击', function () {
        touchOn = !touchOn; this.classList.toggle('on', touchOn); toggleTouch();
      }));
      toolSec.appendChild(btn('查看网页源码', function () { Sources.showHtml(); }));
      toolSec.appendChild(btn('重新加载页面', function () { location.reload(); }));
      toolSec.appendChild(btn('复制 UA', function () { copy(nav.userAgent); }));
    }
    function features() {
      var c = doc.createElement('canvas');
      return [
        ['Canvas 2D', !!(c.getContext && c.getContext('2d'))],
        ['WebGL', !!(function () { try { return c.getContext('webgl') || c.getContext('experimental-webgl'); } catch (e) { return false; } })()],
        ['WebAssembly', typeof WebAssembly === 'object'],
        ['Service Worker', 'serviceWorker' in navigator],
        ['WebRTC', !!(win.RTCPeerConnection)],
        ['WebSocket', 'WebSocket' in win],
        ['IndexedDB', 'indexedDB' in win],
        ['localStorage', (function () { try { return !!win.localStorage; } catch (e) { return false; } })()],
        ['地理定位', 'geolocation' in navigator],
        ['陀螺仪 / 方向', 'DeviceOrientationEvent' in win],
        ['振动', 'vibrate' in navigator],
        ['通知', 'Notification' in win],
        ['getUserMedia', !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)],
        ['Web 支付', 'PaymentRequest' in win],
        ['剪贴板', !!(navigator.clipboard)],
        ['电池状态', 'getBattery' in navigator]
      ];
    }
    function toggleFps() {
      if (fpsOn) {
        if (!fpsEl) {
          fpsEl = doc.createElement('div');
          fpsEl.style.cssText = 'position:fixed;top:6px;right:6px;z-index:2147483644;background:rgba(32,33,36,.85);' +
            'color:#81c995;font:11px/1.5 Menlo,monospace;padding:3px 7px;border-radius:4px;pointer-events:none;';
          doc.documentElement.appendChild(fpsEl);
        }
        fpsEl.style.display = 'block';
        var loop = function (t) {
          frames++;
          if (!lastT) lastT = t;
          if (t - lastT >= 1000) {
            var fps = Math.round(frames * 1000 / (t - lastT));
            var mem = perf.memory ? fmtSize(perf.memory.usedJSHeapSize) : '—';
            fpsEl.textContent = fps + ' FPS · ' + mem;
            frames = 0; lastT = t;
          }
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      } else {
        if (rafId) cancelAnimationFrame(rafId);
        if (fpsEl) fpsEl.style.display = 'none';
      }
    }
    function toggleTouch() {
      if (touchOn) {
        doc.addEventListener('touchstart', ripple, true);
        doc.addEventListener('mousedown', ripple, true);
      } else {
        doc.removeEventListener('touchstart', ripple, true);
        doc.removeEventListener('mousedown', ripple, true);
      }
    }
    function ripple(e) {
      var p = e.touches ? e.touches[0] : e;
      if (!p) return;
      var d = doc.createElement('div');
      d.style.cssText = 'position:absolute;z-index:2147483643;pointer-events:none;width:28px;height:28px;margin:-14px 0 0 -14px;' +
        'border-radius:50%;border:2px solid rgba(138,180,248,.9);left:' + (p.clientX + win.scrollX) + 'px;top:' + (p.clientY + win.scrollY) + 'px;';
      doc.documentElement.appendChild(d);
      if (d.animate) d.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.8)', opacity: 0 }], { duration: 500 });
      setTimeout(function () { d.remove(); }, 520);
    }
    return { build: build };
  })();

  /* ============================ 状态栏 / 抽屉 ============================ */
  function refreshStatus() {
    var c = ConsoleMod.counts();
    $('stErr').querySelector('b').textContent = c.e;
    $('stWarn').querySelector('b').textContent = c.w;
    $('stNet').textContent = '↕ ' + Net.count() + ' 请求';
    $('stUrl').textContent = location.host || location.href;
  }
  $('stErr').onclick = function () { switchTab('console'); };
  $('stWarn').onclick = function () { switchTab('console'); };
  $('stNet').onclick = function () { switchTab('network'); };
  drawerBar.onclick = function () {
    drawerEl.classList.toggle('open');
    if (drawerEl.classList.contains('open') && activeTab !== 'console') { ConsoleMod.render(); }
  };
  $('inspect').onclick = function () { switchTab('elements'); Elements.toggleInspect(); };
  $('close').onclick = function () { close(); };

  /* 顶部拖拽调整高度 */
  (function () {
    var rz = $('resizer'), startY = 0, startH = 0, dragging = false;
    rz.addEventListener('pointerdown', function (e) {
      dragging = true; startY = e.clientY; startH = host.getBoundingClientRect().height;
      rz.setPointerCapture && rz.setPointerCapture(e.pointerId);
    });
    rz.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dy = startY - e.clientY;
      var h = Math.min(Math.max(startH + dy, win.innerHeight * 0.25), win.innerHeight * 0.95);
      host.style.height = h + 'px';
      saveState();
    });
    rz.addEventListener('pointerup', function () { dragging = false; });
    rz.addEventListener('pointercancel', function () { dragging = false; });
  })();

  /* ============================ 启动球 ============================ */
  // 注意：悬浮球挂在页面主 DOM 上（不在 shadowRoot 内），拿不到面板里的样式表，
  // 所以这里必须用行内样式把它整套写死，否则它会退化成普通块元素掉到页面底部。
  var BALL_CSS = [
    'position:fixed', 'width:46px', 'height:46px', 'border-radius:50%',
    'background:rgba(32,33,36,.94)', 'border:1px solid #5f6368', 'color:#8ab4f8',
    'display:flex', 'align-items:center', 'justify-content:center',
    'font:700 13px/1 Menlo,Consolas,monospace', 'z-index:2147483646',
    'box-shadow:0 3px 12px rgba(0,0,0,.45)', 'user-select:none', 'cursor:pointer',
    '-webkit-tap-highlight-color:transparent', 'touch-action:none', 'pointer-events:auto'
  ].join(';');
  var ball = doc.createElement('div');
  ball.setAttribute('data-mdt-ball', '1');
  ball.textContent = '</>';
  ball.title = '打开开发者工具（可拖动）';
  ball.style.cssText = BALL_CSS;
  ball.style.display = 'none';
  ball.style.left = Math.max(win.innerWidth - 62, 0) + 'px';
  ball.style.top = Math.round(win.innerHeight * 0.62) + 'px';
  ball.addEventListener('click', function () { if (!ballMoved) open(); });
  var ballMoved = false, bx = 0, by = 0, bpx = 0, bpy = 0;
  ball.addEventListener('pointerdown', function (e) {
    ballMoved = false; bpx = e.clientX; bpy = e.clientY;
    bx = parseFloat(ball.style.left) || 0; by = parseFloat(ball.style.top) || 0;
    ball.setPointerCapture && ball.setPointerCapture(e.pointerId);
  });
  ball.addEventListener('pointermove', function (e) {
    if (!bpx) return;
    var dx = e.clientX - bpx, dy = e.clientY - bpy;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) ballMoved = true;
    if (ballMoved) {
      ball.style.left = Math.min(Math.max(bx + dx, 0), win.innerWidth - 50) + 'px';
      ball.style.top = Math.min(Math.max(by + dy, 0), win.innerHeight - 50) + 'px';
      saveState();
    }
  });
  ball.addEventListener('pointerup', function (e) {
    if (!ballMoved) { bpx = 0; return; }
    // 松手后吸附到最近的左右边缘，避免挡住页面内容
    var x = parseFloat(ball.style.left) || 0;
    var toRight = (x + 23) > win.innerWidth / 2;
    ball.style.left = (toRight ? win.innerWidth - 54 : 8) + 'px';
    bpx = 0;
    saveState();
  });
  ball.addEventListener('pointercancel', function () { bpx = 0; });

  function clampBall() {
    var w = win.innerWidth, h = win.innerHeight;
    var x = parseFloat(ball.style.left), y = parseFloat(ball.style.top);
    if (isNaN(x)) x = Math.max(w - 62, 0);
    if (isNaN(y)) y = Math.round(h * 0.62);
    ball.style.left = Math.min(Math.max(x, 0), Math.max(w - 50, 0)) + 'px';
    ball.style.top = Math.min(Math.max(y, 0), Math.max(h - 50, 0)) + 'px';
  }
  win.addEventListener('resize', debounce(function () { clampBall(); saveState(); }, 300));
  win.addEventListener('orientationchange', function () { setTimeout(function () { clampBall(); saveState(); }, 400); });

  /* ============================ 打开 / 关闭 ============================ */
  var opened = false;
  function open() {
    if (opened) return;
    opened = true;
    host.style.display = 'block';
    ball.style.display = 'none';
    if (!panels[activeTab]) switchTab(activeTab);
    else {
      Array.prototype.forEach.call(tabsEl.children, function (c) { c.classList.toggle('active', c.dataset.id === activeTab); });
      Object.keys(panels).forEach(function (k) { panels[k].classList.toggle('active', k === activeTab); });
      if (activeTab === 'console') consoleView.appendChild(cmdBar);
    }
    refreshStatus();
    saveState();
  }
  function close() {
    opened = false;
    host.style.display = 'none';
    ball.style.display = 'flex';
    saveState();
  }
  function toggle() { opened ? close() : open(); }
  function saveState() {
    try {
      localStorage.setItem('__mdt_state__', JSON.stringify({
        open: opened, h: host.style.height,
        bx: ball.style.left, by: ball.style.top
      }));
    } catch (e) { }
  }
  function loadState() {
    try {
      var s = JSON.parse(localStorage.getItem('__mdt_state__') || '{}');
      if (s.h) host.style.height = s.h;
      if (s.bx) ball.style.left = s.bx;
      if (s.by) ball.style.top = s.by;
      clampBall();
      return !!s.open;
    } catch (e) { return false; }
  }

  /* ============================ 注入钩子 ============================ */
  function hookConsole() {
    ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
      var orig = console[level] ? console[level].bind(console) : function () { };
      console[level] = function () {
        try { ConsoleMod.push(level === 'debug' ? 'log' : level, arguments); } catch (e) { }
        return orig.apply(console, arguments);
      };
    });
    win.addEventListener('error', function (e) {
      ConsoleMod.push('error', [e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno + ')']);
      if (e.error) ConsoleMod.push('error', [e.error]);
    });
    win.addEventListener('unhandledrejection', function (e) {
      ConsoleMod.push('error', ['Unhandled rejection: ' + fmtArg(e.reason)]);
    });
  }
  function hookXHR() {
    var Orig = win.XMLHttpRequest;
    if (!Orig) return;
    var proto = Orig.prototype;
    var oOpen = proto.open, oSend = proto.send, oSet = proto.setRequestHeader;
    proto.open = function (method, url) {
      this.__mdt = { method: method, url: url, headers: {}, start: 0 };
      return oOpen.apply(this, arguments);
    };
    proto.setRequestHeader = function (k, v) {
      if (this.__mdt) this.__mdt.headers[k] = v;
      return oSet.apply(this, arguments);
    };
    proto.send = function (body) {
      var self = this, rec = this.__mdt || {};
      var payload = '';
      try {
        if (typeof body === 'string') payload = body;
        else if (body && typeof body === 'object') payload = stringify(body);
      } catch (e) { }
      rec.start = now();
      var entry = Net.add({
        type: 'xhr', method: rec.method, url: rec.url,
        requestHeaders: rec.headers, requestBody: payload
      });
      var done = function () {
        var txt = '';
        try { txt = (self.responseType === '' || self.responseType === 'text') ? (self.responseText || '') : '[非文本响应]'; } catch (e) { txt = '[无法读取]'; }
        var hs = '';
        try { hs = self.getAllResponseHeaders() || ''; } catch (e) { }
        var size = 0;
        try { size = self.response && self.response.size ? self.response.size : (txt ? txt.length : 0); } catch (e) { }
        Net.finish(entry, {
          status: self.status, statusText: self.statusText, duration: now() - rec.start,
          size: size, responseHeaders: parseHeaders(hs), responseText: txt
        });
      };
      this.addEventListener('loadend', done);
      this.addEventListener('error', function () {
        Net.finish(entry, { status: 0, statusText: 'failed', duration: now() - rec.start, error: '请求失败（可能是网络错误或跨域被拦截）', responseHeaders: {}, responseText: '' });
      });
      this.addEventListener('abort', function () {
        Net.finish(entry, { status: 0, statusText: 'aborted', duration: now() - rec.start, error: '已取消', responseHeaders: {}, responseText: '' });
      });
      return oSend.apply(this, arguments);
    };
  }
  function hookFetch() {
    if (typeof win.fetch !== 'function') return;
    var orig = win.fetch;
    win.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var method = (init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET';
      var headers = {};
      try {
        var hs = (init && init.headers) || (typeof input !== 'string' && input && input.headers);
        if (hs) headers = headersObj(hs);
      } catch (e) { }
      var payload = '';
      try {
        if (init && init.body != null) payload = typeof init.body === 'string' ? init.body : stringify(init.body);
      } catch (e) { }
      var t0 = now();
      var entry = Net.add({ type: 'fetch', method: method, url: url, requestHeaders: headers, requestBody: payload });
      var p = orig.apply(this, arguments);
      return p.then(function (res) {
        var clone = null;
        try { clone = res.clone(); } catch (e) { }
        if (clone) {
          clone.text().catch(function () { return ''; }).then(function (txt) {
            Net.finish(entry, {
              status: res.status, statusText: res.statusText, duration: now() - t0,
              size: txt ? txt.length : 0, responseHeaders: headersObj(res.headers), responseText: txt
            });
          });
        } else {
          Net.finish(entry, { status: res.status, statusText: res.statusText, duration: now() - t0, responseHeaders: headersObj(res.headers), responseText: '' });
        }
        return res;
      }, function (err) {
        Net.finish(entry, { status: 0, statusText: 'failed', duration: now() - t0, error: String(err), responseHeaders: {}, responseText: '' });
        throw err;
      });
    };
  }

  /* ============================ 启动 ============================ */
  // 1) 埋钩子：越早越好（@run-at document-start 时 document.body 尚不存在，
  //    但 window / XHR / fetch 已可用，此时挂钩才能抓到页面最初的请求）
  hookConsole(); hookXHR(); hookFetch();

  // 2) 挂 UI：等 DOM 就绪
  function mount() {
    if (opened || host.parentNode) return;
    (doc.body || doc.documentElement).appendChild(host);
    (doc.body || doc.documentElement).appendChild(ball);
    Net.loadFromPerf();
    ConsoleMod.push('info', ['Mobile DevTools 已就绪 · 元素/控制台/源代码/网络/应用/信息 六大面板']);
    switchTab('elements');
    if (loadState()) open(); else { ball.style.display = 'flex'; }
    win.addEventListener('pagehide', saveState);
    win.addEventListener('load', Net.loadFromPerf);
    win.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && opened) close();
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I')) { e.preventDefault(); toggle(); }
    });
  }

  win.__MDT__ = {
    open: open, close: close, toggle: toggle,
    panel: function (id) { open(); switchTab(id); },
    version: '1.2.0'
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
