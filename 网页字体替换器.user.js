// ==UserScript==
// @name         网页字体替换器
// @namespace    https://github.com/font-switcher
// @version      1.1.0
// @description  自定义任意网页的字体：内置 14 款在线预设远程字体、支持先预览后应用；本地字体导入（离线可用）、远程字体、远程字体 CSS 一键引入；字体与配置可导出导入，适配电脑与手机
// @author       行简 / 腾讯元宝AI
// @match        *://*/*
// @icon         iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAABZElEQVR42mNkwAGsc779Z6AiODqFixGbOIagbTZ1LUYHh6eiOgSFY59FW8th4OA0hCPgDMdM+lgOA/unQxzByMDAwOCc8Z2ulsPA3hmcjCwMDAwMTANiPTQK3NPw+37HTA6KLPBI/4FXnoXpPyNNfUjIfBZaBz8h80cdwMJMRhoITvpFtFpmBhqkAWqG2mBwAOlRsHIBG175yPjftA0BaobQqANoUhSTYiZZIZAc9Qe/A4ZUNiSnJGSmYrQN/5JwyirmNwwMDAw5YX9FsJrF9B9iIC6MywHEYJjlMIdgVcf0n5EBH8aVzQjhSasRlsPApNXMb9DVsUxcy8xYGPQXZ6AWBf+jKJvhi77+dcyMTKQEKSm4JOgfRpyXBP0TQY9eeBiXBvyjSduoaz3jGwYGBoaywP8oDurewMSI0TUr9/9Hlx5C50YmRpyd00o/2jqifRMTI97eMQzU+P6nqkNaNjNitQsAmqyxXoUNI2IAAAAASUVORK5CYII=
// @icon64       iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAACUklEQVR42u2bz08TQRTH581ujOXc/0ZUIiHppchiMMYLCUlTob0gJSLhSBSDeOCHwpEjNLVqLyQEAgL/Tc+UIOx4gDbd0nWmu8O6b/a95B3a7W7n+53Pe7PTbIEFiEfFc8FiGGfrfdDrOcon9BfiKdovTjfUzJB+6DEy4Z1xIjHinwefTOEW34zfX/1N6HrgqSHCO+O4ixF33hiYNFN8M46+eU2wA3dFQ8Kj99mbhkiC6MPNFNwxYDAh4ptxcGtCqwRAsEQGMMbYUL6RSPn7Wymwkzz7rRII2/n3th7+l8Fn8hfhDcjkGoIhJSAsuZlcQ9iAeOXXMXYbc/3rGLuN+c5Px9iJACKACEg8AdFY4ExcxnQZRDRb93IrHFUPiGuvIQKIACIg8QREMzc72w8Cn/tq/A9+AuJKD4o7QTChB8SWAI6AAE4EUA+4TwIAAQFABKDvAROvr2JqAO0FaDdIBNBuMBICgAigHkAEEAHaY2PXqre/Lry8TieCgPWyV3inIcUxNSM43M5OmFQlQFf6ie80SOVaHASwsKm6o9ORawrim7FWtuqy6xm/Csi+l69WLABxU6NBU7UH6MggvccvVysWaHlOcPqFi5YA458UlWlrGfTWuUZjw8p3rtQIZ0Zd36XwS9UCxtp+cdZVo1FkyXGla3zJcdMqvcRTIqURF10xLFfBQ8OsI6TmfP7BwbdHzD53jX52fPknp/8MSfW+GzaTgk+/OPQ04XOGGLHURbgy8e+zuE34WOPB/zrbHvPIjPggER6q5y1kRSzNWKxBz3r+Ar90Iup1ND3/AAAAAElFTkSuQmCC
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  /* 不在 iframe 中运行，避免同一页面出现多个面板 */
  if (window.top !== window.self) return;
  if (document.__fontSwitcherRunning) return;
  document.__fontSwitcherRunning = true;

  /* ==================== 常量 ==================== */
  var NS = 'fs_';
  var K_SETTINGS = NS + 'settings_v1';
  var K_POS = NS + 'fabpos';
  var K_DATA = NS + 'data_';              // 字体二进制(dataURL)分片存储前缀
  var K_OPEN = NS + 'open';
  var CHUNK = 512 * 1024;                 // 分片大小，规避存储单值上限
  var STYLE_ID = '__font_switcher_style__';
  var PREVIEW_STYLE_ID = '__font_switcher_preview_style__';
  var ROOT_ID = '__font_switcher_root__';

  var DEFAULT_EXCLUDE = '[class*="icon" i],[class*="iconfont" i],[class*="glyph" i],[class*="emoji" i],' +
    '.fa,.fas,.far,.fab,.fal,.fad,.material-icons,.material-icons-outlined,' +
    '.material-symbols-outlined,.material-symbols-rounded';

  /* 在线字体预设（需要联网；可直接预览，再决定添加） */
  var PRESETS = [
    { group: '中文', name: '霞鹜文楷 LXGW WenKai', family: 'LXGW WenKai', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/style.css', note: '开源楷体 · jsDelivr CDN' },
    { group: '中文', name: '思源黑体 Noto Sans SC', family: 'Noto Sans SC', type: 'remote-css',
      url: 'https://fonts.googleapis.cn/css2?family=Noto+Sans+SC:wght@400;700&display=swap', note: '无衬线 · Google 镜像' },
    { group: '中文', name: '思源宋体 Noto Serif SC', family: 'Noto Serif SC', type: 'remote-css',
      url: 'https://fonts.googleapis.cn/css2?family=Noto+Serif+SC:wght@400;700&display=swap', note: '衬线 · Google 镜像' },
    { group: '中文', name: '站酷快乐体 ZCOOL KuaiLe', family: 'ZCOOL KuaiLe', type: 'remote-css',
      url: 'https://fonts.googleapis.cn/css2?family=ZCOOL+KuaiLe&display=swap', note: '圆润手写' },
    { group: '中文', name: '马善政楷体 Ma Shan Zheng', family: 'Ma Shan Zheng', type: 'remote-css',
      url: 'https://fonts.googleapis.cn/css2?family=Ma+Shan+Zheng&display=swap', note: '毛笔楷书' },
    { group: '中文', name: '钟齐志莽行书 Zhi Mang Xing', family: 'Zhi Mang Xing', type: 'remote-css',
      url: 'https://fonts.googleapis.cn/css2?family=Zhi+Mang+Xing&display=swap', note: '行书' },

    { group: '英文', name: 'Inter', family: 'Inter', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/inter@5/index.css', note: '现代界面字体' },
    { group: '英文', name: 'Roboto', family: 'Roboto', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/roboto@5/index.css', note: 'Android 默认' },
    { group: '英文', name: 'Open Sans', family: 'Open Sans', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/open-sans@5/index.css', note: '清晰易读' },
    { group: '英文', name: 'Lora', family: 'Lora', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/lora@5/index.css', note: '优雅衬线' },
    { group: '英文', name: 'Noto Serif', family: 'Noto Serif', type: 'remote-file',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/noto-serif@5/files/noto-serif-latin-400-normal.woff2', note: '衬线 · 字体直链' },

    { group: '等宽 / 代码', name: 'JetBrains Mono', family: 'JetBrains Mono', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/jetbrains-mono@5/index.css', note: '程序员首选' },
    { group: '等宽 / 代码', name: 'Fira Code', family: 'Fira Code', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/fira-code@5/index.css', note: '支持连字' },
    { group: '等宽 / 代码', name: 'Source Code Pro', family: 'Source Code Pro', type: 'remote-css',
      url: 'https://cdn.jsdelivr.net/npm/@fontsource/source-code-pro@5/index.css', note: 'Adobe 出品' }
  ];

  /* ==================== 通用工具 ==================== */
  function uid(p) { return (p || 'f') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[\\"]/g, function (m) { return '\\' + m; });
  }
  function escapeHTML(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtSize(n) {
    if (!n) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function mimeOf(file) {
    if (file.type && /font|octet|ttf|woff|otf/i.test(file.type)) return file.type;
    var m = /\.([a-z0-9]+)$/i.exec(file.name || '');
    var ext = m ? m[1].toLowerCase() : '';
    return { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', eot: 'application/vnd.ms-fontobject' }[ext] || 'application/octet-stream';
  }
  function hostOf() {
    try {
      if (location.hostname) return location.hostname;
      if (location.protocol === 'file:') return 'file';
      return location.origin || '';
    } catch (e) { return ''; }
  }

  /* ==================== 存储层 ==================== */
  function gv(k, d) {
    try {
      var v = GM_getValue(k, d);
      return (v && typeof v.then === 'function') ? v : Promise.resolve(v);
    } catch (e) { return Promise.resolve(d); }
  }
  function sv(k, v) {
    try {
      var r = GM_setValue(k, v);
      return (r && typeof r.then === 'function') ? r : Promise.resolve();
    } catch (e) { return Promise.resolve(); }
  }
  function dv(k) {
    try {
      var r = GM_deleteValue(k);
      return (r && typeof r.then === 'function') ? r : Promise.resolve();
    } catch (e) { return Promise.resolve(); }
  }

  /* 大字符串分片读写（存放字体 Base64） */
  function setBig(key, str) {
    return gv(key + '__n', 0).then(function (old) {
      var jobs = [];
      for (var i = 0; i < (old || 0); i++) jobs.push(dv(key + '__' + i));
      return Promise.all(jobs);
    }).then(function () {
      if (str == null) return sv(key + '__n', 0);
      var n = Math.max(1, Math.ceil(str.length / CHUNK));
      var jobs = [];
      for (var i = 0; i < n; i++) jobs.push(sv(key + '__' + i, str.substr(i * CHUNK, CHUNK)));
      jobs.push(sv(key + '__n', n));
      return Promise.all(jobs);
    });
  }
  function getBig(key) {
    return gv(key + '__n', 0).then(function (n) {
      n = n || 0;
      if (!n) return null;
      var jobs = [];
      for (var i = 0; i < n; i++) jobs.push(gv(key + '__' + i, ''));
      return Promise.all(jobs).then(function (parts) { return parts.join(''); });
    });
  }
  function delBig(key) {
    return gv(key + '__n', 0).then(function (n) {
      var jobs = [dv(key + '__n')];
      for (var i = 0; i < (n || 0); i++) jobs.push(dv(key + '__' + i));
      return Promise.all(jobs);
    });
  }

  function getSettings() {
    return gv(K_SETTINGS, null).then(function (s) {
      if (!s || typeof s !== 'object') s = {};
      s.enabled = s.enabled !== false;
      s.fonts = Array.isArray(s.fonts) ? s.fonts : [];
      s.rules = Array.isArray(s.rules) ? s.rules : [];
      return s;
    });
  }
  function saveSettings(s) {
    s.updatedAt = Date.now();
    return sv(K_SETTINGS, s).then(function () { return s; });
  }

  /* ==================== CSS 生成 ==================== */
  function patternToRegExp(pattern) {
    var p = String(pattern || '').trim().toLowerCase();
    if (!p || p === '*') return /^.*$/;
    var re = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp('^' + re + '$');
  }
  function matchHost(pattern, host) {
    if (!host) return false;
    try { return patternToRegExp(pattern).test(String(host).toLowerCase()); } catch (e) { return false; }
  }
  function splitSelectors(s) {
    var out = [], buf = '', depth = 0, quote = null;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (quote) { buf += c; if (c === quote && s[i - 1] !== '\\') quote = null; continue; }
      if (c === '"' || c === "'") { quote = c; buf += c; continue; }
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (c === ',' && depth === 0) { out.push(buf.trim()); buf = ''; continue; }
      buf += c;
    }
    if (buf.trim()) out.push(buf.trim());
    return out.filter(Boolean);
  }
  function withExclude(selector, exclude) {
    if (!exclude || !exclude.trim()) return selector;
    return splitSelectors(selector).map(function (sel) {
      return sel + ':not(:where(' + exclude + '))';
    }).join(',\n');
  }
  function formatOf(font) {
    var src = (font.url || '') + ' ' + (font.fileName || '') + ' ' + (font.mime || '');
    if (/woff2/i.test(src)) return "format('woff2')";
    if (/woff\b/i.test(src)) return "format('woff')";
    if (/\.otf|opentype/i.test(src)) return "format('opentype')";
    if (/\.ttf|truetype/i.test(src)) return "format('truetype')";
    if (/\.eot/i.test(src)) return "format('embedded-opentype')";
    return '';
  }

  /**
   * 生成注入 CSS：
   *  1) @font-face 声明字体（本地字体为 data: URL 内嵌 → 断网也能用）
   *  2) @layer + !important 覆盖网页原本的 font-family
   *  3) :not(:where(…)) 跳过图标字体，被排除的元素用 revert-layer 拿回原字体
   */
  function buildCSS(settings, host, getFontDataURL) {
    if (!settings || settings.enabled === false) return Promise.resolve('');
    var rules = (settings.rules || []).filter(function (r) {
      return r && r.enabled !== false && matchHost(r.pattern, host);
    });
    if (!rules.length) return Promise.resolve('');

    var fontMap = {};
    (settings.fonts || []).forEach(function (f) { if (f) fontMap[f.id] = f; });

    var imports = [], faces = [], body = [], loaded = {};
    var chain = Promise.resolve();

    rules.forEach(function (rule) {
      chain = chain.then(function () {
        var font = fontMap[rule.fontId];
        if (!font || loaded[font.id]) return null;
        loaded[font.id] = true;
        if (font.type === 'remote-css') {
          imports.push('@import url("' + esc(font.url) + '");');
          return null;
        }
        if (font.type === 'local') {
          return getFontDataURL(font.id).then(function (dataUrl) {
            if (!dataUrl) return null;
            faces.push(fontFaceCSS(font, 'url("' + dataUrl + '")'));
          });
        }
        faces.push(fontFaceCSS(font, 'url("' + esc(font.url) + '")'));
        return null;
      });
    });

    return chain.then(function () {
      // 具体域名规则排在通配规则之后，优先级更高
      var ordered = rules.slice().sort(function (a, b) {
        var pa = String(a.pattern || '').trim() === '*' ? 0 : 1;
        var pb = String(b.pattern || '').trim() === '*' ? 0 : 1;
        return pa - pb;
      });
      ordered.forEach(function (r) {
        var f = fontMap[r.fontId];
        if (!f) return;
        var selector = (r.selector && r.selector.trim()) ? r.selector.trim() : '*';
        var exclude = r.exclude == null ? DEFAULT_EXCLUDE : String(r.exclude).trim();
        var fallback = (r.fallback && r.fallback.trim()) ? r.fallback.trim() : 'sans-serif';
        body.push(withExclude(selector, exclude) + '{font-family:"' + esc(f.family || f.name) + '", ' + fallback + ' !important;}');
        if (exclude) body.push(exclude + '{font-family:revert-layer !important;}');
        if (r.extraCSS && r.extraCSS.trim()) body.push(r.extraCSS.trim());
      });

      if (!imports.length && !faces.length && !body.length) return '';
      var css = imports.length ? imports.join('\n') + '\n' : '';
      css += '@layer fontswitcher {\n' + faces.join('\n') + '\n' + body.join('\n') + '\n}\n';
      return css;
    });
  }

  function fontFaceCSS(font, srcValue) {
    var fmt = formatOf(font);
    return '@font-face{font-family:"' + esc(font.family || font.name) + '";' +
      'src:' + srcValue + (fmt ? ' ' + fmt : '') + ';' +
      'font-weight:' + esc(font.weight || '400') + ';' +
      'font-style:' + esc(font.style || 'normal') + ';' +
      'font-display:swap;}';
  }

  function getFontDataURL(id) { return getBig(K_DATA + id); }

  /* ==================== 注入 ==================== */
  var styleEl = null;
  function applyCSS(css) {
    var el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      el.type = 'text/css';
      var parent = document.head || document.documentElement;
      if (parent) parent.appendChild(el); else return;
    }
    styleEl = el;
    if (el.textContent !== css) el.textContent = css || '';
    if (!css && el.parentNode) el.remove();
  }

  function refresh() {
    var host = hostOf();
    return getSettings().then(function (s) {
      return buildCSS(s, host, getFontDataURL);
    }).then(function (css) { applyCSS(css); }).catch(function () {});
  }

  refresh();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refresh, { once: true });
  }

  /* ==================== 下载 / 导入 ==================== */
  function downloadBlob(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener';
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 2000);
      return true;
    } catch (e) { return false; }
  }
  function dataURLToBlob(dataUrl) {
    return fetch(dataUrl).then(function (r) { return r.blob(); });
  }
  function fileToDataURL(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error || new Error('读取失败')); };
      fr.readAsDataURL(file);
    });
  }
  function stamp() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  function exportBackup() {
    return getSettings().then(function (s) {
      var fonts = [];
      var chain = Promise.resolve();
      s.fonts.forEach(function (f) {
        chain = chain.then(function () {
          var copy = {};
          for (var k in f) copy[k] = f[k];
          if (f.type !== 'local') { fonts.push(copy); return null; }
          return getBig(K_DATA + f.id).then(function (dataUrl) {
            if (dataUrl) copy.data = dataUrl; else copy.missing = true;
            fonts.push(copy);
          });
        });
      });
      return chain.then(function () {
        var payload = {
          app: 'font-switcher', type: 'full-backup', v: 1,
          exportedAt: new Date().toISOString(),
          enabled: s.enabled !== false, fonts: fonts, rules: s.rules
        };
        var blob = new Blob([JSON.stringify(payload)], { type: 'application/json;charset=utf-8' });
        return downloadBlob(blob, 'font-switcher-backup-' + stamp() + '.json');
      });
    });
  }

  function importBackup(payload) {
    if (!payload || !Array.isArray(payload.fonts)) return Promise.reject(new Error('不是有效的备份文件'));
    var s = { enabled: payload.enabled !== false, fonts: [], rules: [] };
    var chain = Promise.resolve();
    (payload.fonts || []).forEach(function (f) {
      chain = chain.then(function () {
        var copy = {};
        for (var k in f) if (k !== 'data' && k !== 'missing') copy[k] = f[k];
        s.fonts.push(copy);
        if (f.type === 'local' && f.data) return setBig(K_DATA + copy.id, f.data).catch(function () {});
        return null;
      });
    });
    return chain.then(function () {
      s.rules = (payload.rules || []).filter(function (r) { return r && r.fontId; });
      return saveSettings(s);
    }).then(function () { return { fonts: s.fonts.length, rules: s.rules.length }; });
  }

  function exportFontFile(font) {
    return getBig(K_DATA + font.id).then(function (dataUrl) {
      if (!dataUrl) throw new Error('字体数据不存在');
      return dataURLToBlob(dataUrl);
    }).then(function (blob) {
      return downloadBlob(blob, font.fileName || (font.name + '.font'));
    });
  }

  /* ==================== 界面样式 ==================== */
  var UI_CSS = [
    ':host{all:initial}',
    '.fs-root{position:fixed;z-index:2147483000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif;font-size:13px;line-height:1.5;color:#1c1f23;}',
    '.fs-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}',

    /* 悬浮按钮 */
    '.fs-fab{position:fixed;width:46px;height:46px;border-radius:50%;border:0;cursor:pointer;padding:0;',
    'background:linear-gradient(135deg,#3b6cf6,#7b5bff);color:#fff;',
    'box-shadow:0 4px 14px rgba(59,108,246,.42),0 1px 3px rgba(0,0,0,.2);',
    'display:flex;align-items:center;justify-content:center;transition:transform .15s,box-shadow .15s;',
    'touch-action:none;user-select:none;}',
    '.fs-fab:hover{transform:scale(1.07)}',
    '.fs-fab:active{transform:scale(.94)}',
    '.fs-fab svg{width:24px;height:24px;display:block}',
    '.fs-fab.off{background:linear-gradient(135deg,#98a2b3,#b6bec9);box-shadow:0 3px 10px rgba(0,0,0,.22)}',
    '.fs-fab .fs-dot{position:absolute;top:-2px;right:-2px;width:12px;height:12px;border-radius:50%;background:#ff4d4f;border:2px solid #fff}',

    /* 面板 */
    '.fs-panel{position:fixed;background:#fff;border:1px solid #e6e8ec;border-radius:14px;',
    'box-shadow:0 12px 40px rgba(16,24,40,.22);display:none;flex-direction:column;overflow:hidden;',
    'width:360px;max-width:calc(100vw - 24px);max-height:min(560px,calc(100vh - 24px));}',
    '.fs-panel.open{display:flex}',

    '.fs-head{display:flex;align-items:center;gap:9px;padding:11px 12px;border-bottom:1px solid #eef0f3;background:#fbfcfe;flex:0 0 auto}',
    '.fs-logo{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#3b6cf6,#7b5bff);color:#fff;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}',
    '.fs-titles{min-width:0;flex:1 1 auto}',
    '.fs-title{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.fs-host{font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px}',
    '.fs-x{border:0;background:none;cursor:pointer;font-size:18px;line-height:1;color:#6b7280;padding:2px 4px;border-radius:6px;flex:0 0 auto}',
    '.fs-x:hover{background:#eef0f3;color:#1c1f23}',

    /* 开关 */
    '.fs-sw{position:relative;display:inline-block;width:40px;height:22px;flex:0 0 auto}',
    '.fs-sw input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}',
    '.fs-sw span{position:absolute;inset:0;background:#c9ccd3;border-radius:999px;transition:.18s;pointer-events:none}',
    '.fs-sw span::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;background:#fff;border-radius:50%;transition:.18s;box-shadow:0 1px 3px rgba(0,0,0,.25)}',
    '.fs-sw input:checked+span{background:#3b6cf6}',
    '.fs-sw input:checked+span::after{left:20px}',
    '.fs-sw.small{width:34px;height:19px}',
    '.fs-sw.small span::after{width:15px;height:15px}',
    '.fs-sw.small input:checked+span::after{left:17px}',

    /* Tabs */
    '.fs-tabs{display:flex;border-bottom:1px solid #eef0f3;flex:0 0 auto;background:#fff}',
    '.fs-tab{flex:1;padding:9px 0;border:0;background:none;cursor:pointer;font-size:13px;color:#6b7280;border-bottom:2px solid transparent;font-family:inherit}',
    '.fs-tab.active{color:#3b6cf6;border-bottom-color:#3b6cf6;font-weight:600}',

    '.fs-body{padding:12px;overflow-y:auto;overscroll-behavior:contain;flex:1 1 auto;-webkit-overflow-scrolling:touch}',
    '.fs-sec{display:none}.fs-sec.active{display:block}',

    '.fs-card{background:#f6f7f9;border:1px solid #e9ecf0;border-radius:10px;padding:11px;margin-bottom:11px}',
    '.fs-card-t{font-weight:600;font-size:12.5px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center}',
    '.fs-lt{margin:13px 0 8px;font-weight:600;font-size:12.5px;display:flex;align-items:center;gap:6px}',
    '.fs-count{font-size:11px;color:#6b7280;background:#f1f3f6;border-radius:999px;padding:0 7px;font-weight:400}',

    '.fs-row{margin-bottom:8px}',
    '.fs-row2{display:flex;gap:8px}',
    '.fs-row2>div{flex:1;min-width:0}',
    '.fs-lab{display:block;font-size:11px;color:#6b7280;margin-bottom:3px}',
    '.fs-root input[type=text],.fs-root select,.fs-root textarea{width:100%;padding:7px 8px;border:1px solid #dfe3e9;border-radius:8px;background:#fff;color:#1c1f23;font-size:13px;font-family:inherit}',
    '.fs-root input[type=text]:focus,.fs-root select:focus,.fs-root textarea:focus{outline:none;border-color:#3b6cf6;box-shadow:0 0 0 3px rgba(59,108,246,.14)}',
    '.fs-root input[type=file]{width:100%;font-size:11.5px;padding:5px 0}',

    '.fs-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.fs-btn{padding:7px 11px;border:1px solid #dfe3e9;border-radius:8px;background:#fff;color:#1c1f23;cursor:pointer;font-size:12.5px;font-family:inherit;white-space:nowrap}',
    '.fs-btn:hover{border-color:#3b6cf6;color:#3b6cf6}',
    '.fs-btn.pri{background:#3b6cf6;border-color:#3b6cf6;color:#fff}',
    '.fs-btn.pri:hover{opacity:.9;color:#fff}',
    '.fs-btn.danger{color:#e5484d;border-color:#f3c5c6}',
    '.fs-btn.block{width:100%;margin-bottom:8px}',
    '.fs-btn.mini{padding:4px 8px;font-size:11.5px}',

    '.fs-seg{display:flex;gap:4px;margin-bottom:10px}',
    '.fs-seg button{flex:1;padding:6px 0;font-size:12px;cursor:pointer;border:1px solid #dfe3e9;background:#fff;color:#6b7280;border-radius:8px;font-family:inherit}',
    '.fs-seg button.active{background:#eef3ff;color:#3b6cf6;border-color:#3b6cf6;font-weight:600}',

    '.fs-list{display:flex;flex-direction:column;gap:8px}',
    '.fs-item{border:1px solid #e6e8ec;border-radius:10px;padding:9px 10px;background:#fff}',
    '.fs-item-h{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.fs-nm{font-weight:600;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
    '.fs-meta{font-size:11px;color:#6b7280;margin-top:2px;word-break:break-all}',
    '.fs-acts{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}',
    '.fs-badge{font-size:10px;padding:1px 6px;border-radius:999px;background:#eef3ff;color:#3b6cf6;margin-left:5px;font-weight:400;white-space:nowrap}',
    '.fs-badge.local{background:#e6f7ef;color:#17a673}',
    '.fs-badge.off{background:#fdecec;color:#e5484d}',
    '.fs-adv{margin-top:8px;border-top:1px dashed #e6e8ec;padding-top:8px;display:none}',
    '.fs-adv.open{display:block}',
    '.fs-hint{font-size:11px;color:#6b7280;margin:7px 0 0;line-height:1.6}',
    '.fs-empty{font-size:12px;color:#8b9199;text-align:center;padding:14px 0}',
    '.fs-msg{font-size:11.5px;color:#17a673}',
    '.fs-msg.err{color:#e5484d}',
    '.fs-preview{margin-top:8px;padding:10px;border:1px dashed #dfe3e9;border-radius:8px;line-height:1.6;word-break:break-all;font-size:20px}',
    '.fs-pvorig{margin-top:6px;padding:8px 10px;border-radius:8px;background:#f6f7f9;line-height:1.6;word-break:break-all;font-size:14px;color:#6b7280}',
    '.fs-pvorig b{display:block;font-size:10.5px;font-weight:400;margin-bottom:3px;color:#9aa1ab}',
    '.fs-pvtext{width:100%;padding:6px 8px;border:1px solid #dfe3e9;border-radius:8px;font-size:12.5px;font-family:inherit;resize:vertical;min-height:36px;margin-top:6px}',
    '.fs-pvrow{display:flex;gap:8px;align-items:center;margin-top:7px}',
    '.fs-pvrow input[type=range]{flex:1;min-width:0;accent-color:#3b6cf6}',
    '.fs-pvsizev{font-size:11px;color:#6b7280;min-width:32px;text-align:right}',
    '.fs-pvstatus{font-size:10.5px;font-weight:400;padding:2px 8px;border-radius:999px;background:#f1f3f6;color:#6b7280;white-space:nowrap}',
    '.fs-pvstatus.ok{background:#e6f7ef;color:#17a673}',
    '.fs-pvstatus.err{background:#fdecec;color:#e5484d}',
    '.fs-pvstatus.load{background:#fff4e5;color:#d9822b}',
    '.fs-item.pving{border-color:#3b6cf6;box-shadow:0 0 0 3px rgba(59,108,246,.13)}',
    '.fs-preset.pving{border-color:#3b6cf6;box-shadow:0 0 0 3px rgba(59,108,246,.13)}',
    '.fs-group{font-size:11px;color:#8b9199;margin:10px 0 5px;font-weight:600}',
    '.fs-group:first-child{margin-top:0}',
    '.fs-preset{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border:1px solid #e6e8ec;border-radius:8px;background:#fff;margin-bottom:6px}',
    '.fs-preset .pn{font-size:12px;font-weight:600}',
    '.fs-preset .pd{font-size:10.5px;color:#6b7280}',
    '.fs-hide{display:none !important}',
    '.fs-kbd{display:inline-block;padding:0 4px;border:1px solid #dfe3e9;border-bottom-width:2px;border-radius:4px;font-size:10.5px;color:#6b7280;background:#fafbfc}',

    /* 手机 / 小屏：底部抽屉 */
    '@media (max-width:640px),(pointer:coarse) and (max-width:820px){',
    '.fs-fab{width:52px;height:52px}',
    '.fs-fab svg{width:27px;height:27px}',
    '.fs-panel{left:0 !important;right:0 !important;top:auto !important;bottom:0 !important;',
    'width:100% !important;max-width:100% !important;max-height:72vh !important;',
    'border-radius:16px 16px 0 0;border-left:0;border-right:0;border-bottom:0;',
    'padding-bottom:env(safe-area-inset-bottom);animation:fsUp .22s ease}',
    '.fs-body{max-height:none}',
    '.fs-host{max-width:120px}',
    '.fs-btn{padding:8px 12px}',
    '}',
    '@keyframes fsUp{from{transform:translateY(100%)}to{transform:translateY(0)}}',

    '@media (prefers-color-scheme:dark){',
    '.fs-panel{background:#1b1d21;border-color:#33373d;box-shadow:0 12px 40px rgba(0,0,0,.55)}',
    '.fs-head{background:#202226;border-bottom-color:#2e3238}',
    '.fs-title,.fs-root,.fs-item,.fs-preset{color:#eceef1}',
    '.fs-root{color:#eceef1}',
    '.fs-tabs{background:#1b1d21;border-bottom-color:#2e3238}',
    '.fs-card{background:#23262b;border-color:#33373d}',
    '.fs-item,.fs-preset{background:#23262b;border-color:#33373d}',
    '.fs-root input[type=text],.fs-root select,.fs-root textarea{background:#1b1d21;color:#eceef1;border-color:#3a3f46}',
    '.fs-btn{background:#23262b;color:#eceef1;border-color:#3a3f46}',
    '.fs-btn:hover{color:#7ea1ff;border-color:#7ea1ff}',
    '.fs-seg button{background:#23262b;color:#9aa1ab;border-color:#3a3f46}',
    '.fs-seg button.active{background:#26304a;color:#7ea1ff;border-color:#5b85ff}',
    '.fs-meta,.fs-hint,.fs-lab,.fs-host,.fs-x,.fs-tab{color:#9aa1ab}',
    '.fs-count{background:#2a2e34;color:#9aa1ab}',
    '.fs-adv,.fs-item{border-color:#33373d}',
    '.fs-preview{border-color:#3a3f46}',
    '.fs-pvorig{background:#23262b;color:#9aa1ab}',
    '.fs-pvtext{background:#1b1d21;color:#eceef1;border-color:#3a3f46}',
    '.fs-group{color:#9aa1ab}',
    '.fs-kbd{background:#2a2e34;border-color:#3a3f46;color:#9aa1ab}',
    '}'
  ].join('\n');

  var FAB_SVG = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M5 4h14M5 20h14M9 4v16" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M14.5 11.5l3.2-3.2a1.6 1.6 0 0 1 2.3 2.3l-3.2 3.2" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';

  /* ==================== 界面 ==================== */
  function buildUI() {
    var host = document.createElement('div');
    host.id = ROOT_ID;
    var root = host.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent = UI_CSS;
    root.appendChild(style);

    var wrap = document.createElement('div');
    wrap.className = 'fs-root';
    wrap.innerHTML =
      '<button class="fs-fab" type="button" title="网页字体替换器（Alt+Shift+F）">' + FAB_SVG + '</button>' +
      '<div class="fs-panel">' +
        '<div class="fs-head">' +
          '<div class="fs-logo">F</div>' +
          '<div class="fs-titles"><div class="fs-title">网页字体替换器</div><div class="fs-host"></div></div>' +
          '<label class="fs-sw" title="总开关"><input type="checkbox" class="fs-global"><span></span></label>' +
          '<button class="fs-x" type="button" title="关闭">×</button>' +
        '</div>' +
        '<div class="fs-tabs">' +
          '<button class="fs-tab active" data-tab="rules" type="button">应用规则</button>' +
          '<button class="fs-tab" data-tab="fonts" type="button">字体库</button>' +
          '<button class="fs-tab" data-tab="backup" type="button">备份导入</button>' +
        '</div>' +
        '<div class="fs-body">' +

          /* ---- 规则 ---- */
          '<div class="fs-sec active" data-sec="rules">' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">快速应用</div>' +
              '<div class="fs-row"><select class="fs-quick"></select></div>' +
              '<div class="fs-btns">' +
                '<button class="fs-btn pri fs-applysite" type="button">应用到本站</button>' +
                '<button class="fs-btn fs-applyall" type="button">应用到所有网站</button>' +
              '</div>' +
              '<div class="fs-hint">规则按域名匹配，支持通配符，例如 <b>*.zhihu.com</b>；<b>*</b> 表示所有网站。</div>' +
            '</div>' +
            '<div class="fs-lt">规则列表 <span class="fs-count fs-rulecount">0</span></div>' +
            '<div class="fs-list fs-rules"></div>' +
            '<div class="fs-empty fs-ruleempty">还没有规则，先在字体库里添加一个字体吧。</div>' +
          '</div>' +

          /* ---- 字体库 ---- */
          '<div class="fs-sec" data-sec="fonts">' +
            '<div class="fs-card fs-previewcard fs-hide">' +
              '<div class="fs-card-t">字体预览 <span class="fs-pvstatus">加载中…</span></div>' +
              '<div class="fs-meta fs-pvname"></div>' +
              '<textarea class="fs-pvtext" rows="2" spellcheck="false">永 · 字体预览 Font Preview 0123</textarea>' +
              '<div class="fs-pvrow">' +
                '<label class="fs-lab" style="margin:0;flex:0 0 auto">字号</label>' +
                '<input type="range" class="fs-pvsize" min="12" max="48" value="22">' +
                '<span class="fs-pvsizev">22px</span>' +
                '<button class="fs-btn mini fs-pvclose" type="button">收起</button>' +
              '</div>' +
              '<div class="fs-preview"></div>' +
              '<div class="fs-pvorig"><b>对比：网页原字体</b><span></span></div>' +
              '<div class="fs-hint fs-pvhint"></div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">添加字体</div>' +
              '<div class="fs-seg fs-typeseg">' +
                '<button class="active" data-type="local" type="button">本地文件</button>' +
                '<button data-type="remote-file" type="button">远程文件</button>' +
                '<button data-type="remote-css" type="button">远程 CSS</button>' +
              '</div>' +
              '<div class="fs-row"><label class="fs-lab">名称</label><input type="text" class="fs-fname" placeholder="例如：霞鹜文楷"></div>' +
              '<div class="fs-row"><label class="fs-lab">字体族名（CSS font-family）</label><input type="text" class="fs-ffamily" placeholder="留空则与名称相同"></div>' +
              '<div class="fs-row fs-only" data-only="local"><label class="fs-lab">字体文件</label><input type="file" class="fs-ffile" accept=".ttf,.otf,.woff,.woff2,.eot,font/*"></div>' +
              '<div class="fs-row fs-only fs-hide" data-only="remote-file"><label class="fs-lab">字体文件 URL</label><input type="text" class="fs-furl" placeholder="https://.../font.woff2"></div>' +
              '<div class="fs-row fs-only fs-hide" data-only="remote-css"><label class="fs-lab">字体 CSS URL</label><input type="text" class="fs-fcss" placeholder="https://fonts.googleapis.com/css2?family=..."></div>' +
              '<div class="fs-row2">' +
                '<div><label class="fs-lab">字重</label><select class="fs-fweight"><option>400</option><option>300</option><option>500</option><option>600</option><option>700</option><option>100 900</option></select></div>' +
                '<div><label class="fs-lab">样式</label><select class="fs-fstyle"><option value="normal">normal</option><option value="italic">italic</option></select></div>' +
              '</div>' +
              '<div class="fs-btns">' +
                '<button class="fs-btn pri fs-savefont" type="button">保存字体</button>' +
                '<button class="fs-btn fs-try fs-hide" type="button">先预览</button>' +
                '<label class="fs-lab" style="margin:0;display:flex;align-items:center;gap:5px;cursor:pointer">' +
                '<input type="checkbox" class="fs-applyafter" style="width:auto;margin:0">保存后应用到本站</label>' +
                '<span class="fs-msg fs-fontmsg"></span></div>' +
              '<div class="fs-hint fs-typehint"></div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t fs-preset-toggle" style="cursor:pointer">在线字体预设 <span>▾</span></div>' +
              '<div class="fs-presets fs-hide"></div>' +
            '</div>' +
            '<div class="fs-lt">我的字体 <span class="fs-count fs-fontcount">0</span></div>' +
            '<div class="fs-list fs-fonts"></div>' +
            '<div class="fs-empty fs-fontempty">字体库为空。本地字体离线可用；远程字体需要联网。</div>' +
          '</div>' +

          /* ---- 备份 ---- */
          '<div class="fs-sec" data-sec="backup">' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">导出</div>' +
              '<button class="fs-btn pri block fs-export" type="button">导出全部配置 + 字体文件（JSON）</button>' +
              '<div class="fs-hint">JSON 内含本地字体的 Base64 数据，换电脑导入即可完全还原。</div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">导入</div>' +
              '<button class="fs-btn block fs-importbtn" type="button">导入配置文件（JSON）</button>' +
              '<input type="file" class="fs-importfile fs-hide" accept=".json,application/json">' +
              '<button class="fs-btn block fs-importfontbtn" type="button">导入字体文件（可多选）</button>' +
              '<input type="file" class="fs-importfont fs-hide" accept=".ttf,.otf,.woff,.woff2" multiple>' +
              '<div class="fs-hint">支持一次选择多个 TTF/OTF/WOFF/WOFF2 批量导入。</div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">快捷键</div>' +
              '<div class="fs-hint"><span class="fs-kbd">Alt</span>+<span class="fs-kbd">Shift</span>+<span class="fs-kbd">F</span> 开关面板；拖动图标可移动位置。</div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">原理</div>' +
              '<div class="fs-hint">向页面注入 CSS：先用 <b>@font-face</b> 声明字体（本地字体转 Base64 内嵌，断网也能用），再用 <b>@layer + !important</b> 覆盖网页原本的 <b>font-family</b>，并用 <b>:not(:where(…))</b> 跳过图标字体。</div>' +
            '</div>' +
            '<div class="fs-card">' +
              '<div class="fs-card-t">危险操作</div>' +
              '<button class="fs-btn block fs-cleancache" type="button">清理无用字体数据</button>' +
              '<button class="fs-btn danger block fs-clearall" type="button">清空所有字体与规则</button>' +
            '</div>' +
          '</div>' +

        '</div>' +
      '</div>';
    root.appendChild(wrap);

    (document.body || document.documentElement).appendChild(host);
    return { host: host, root: root, wrap: wrap };
  }

  /* ==================== 主逻辑 ==================== */
  var S = { settings: null, type: 'local', previewId: null, previewFont: null, ui: null, dragging: false };

  function q(sel) { return S.ui.root.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(S.ui.root.querySelectorAll(sel)); }

  function toast(msg, isErr) {
    var el = q('.fs-fontmsg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'fs-msg' + (isErr ? ' err' : '');
    setTimeout(function () { if (el.textContent === msg) el.textContent = ''; }, 3500);
  }

  function fontById(id) {
    return S.settings.fonts.filter(function (f) { return f.id === id; })[0];
  }
  function uniqueFamily(name) {
    var base = String(name || 'MyFont').trim() || 'MyFont';
    var family = base, i = 2;
    while (S.settings.fonts.some(function (f) { return f.family === family; })) family = base + '_' + (i++);
    return family;
  }

  function fontOptions(selectedId) {
    var list = S.settings.fonts;
    if (!list.length) return '<option value="">（字体库为空）</option>';
    return list.map(function (f) {
      return '<option value="' + escapeHTML(f.id) + '"' + (f.id === selectedId ? ' selected' : '') + '>' + escapeHTML(f.name) + '</option>';
    }).join('');
  }

  function renderAll() {
    var keep = q('.fs-quick').value;
    q('.fs-quick').innerHTML = fontOptions(keep);
    q('.fs-global').checked = S.settings.enabled !== false;
    q('.fs-fab').classList.toggle('off', S.settings.enabled === false);
    q('.fs-host').textContent = hostOf() || '此页不可用';
    renderRules();
    renderFonts();
    renderPresets();
  }

  function renderRules() {
    var rules = S.settings.rules;
    q('.fs-rulecount').textContent = rules.length;
    q('.fs-ruleempty').classList.toggle('fs-hide', rules.length > 0);
    q('.fs-rules').innerHTML = rules.map(function (r) {
      var f = fontById(r.fontId);
      return '<div class="fs-item" data-id="' + escapeHTML(r.id) + '">' +
        '<div class="fs-item-h">' +
          '<div style="min-width:0;flex:1">' +
            '<div class="fs-nm">' + escapeHTML(r.pattern || '*') +
              '<span class="fs-badge' + (r.enabled === false ? ' off' : '') + '">' + escapeHTML(f ? f.name : '字体已删除') + '</span></div>' +
            '<div class="fs-meta">' + (r.enabled === false ? '已停用' : '已启用') + ' · 选择器 ' + escapeHTML((r.selector || '*').slice(0, 28)) + '</div>' +
          '</div>' +
          '<label class="fs-sw small"><input type="checkbox" class="fs-ruletoggle"' + (r.enabled === false ? '' : ' checked') + '><span></span></label>' +
        '</div>' +
        '<div class="fs-acts">' +
          '<button class="fs-btn mini" data-act="adv" type="button">高级设置</button>' +
          '<button class="fs-btn mini" data-act="del" type="button">删除</button>' +
        '</div>' +
        '<div class="fs-adv">' +
          '<div class="fs-row"><label class="fs-lab">匹配域名（支持 * 通配）</label><input type="text" data-field="pattern" value="' + escapeHTML(r.pattern) + '"></div>' +
          '<div class="fs-row"><label class="fs-lab">使用字体</label><select data-field="fontId">' + fontOptions(r.fontId) + '</select></div>' +
          '<div class="fs-row"><label class="fs-lab">生效选择器</label><input type="text" data-field="selector" value="' + escapeHTML(r.selector || '*') + '" placeholder="*"></div>' +
          '<div class="fs-row"><label class="fs-lab">排除选择器（图标字体等）</label><input type="text" data-field="exclude" value="' + escapeHTML(r.exclude == null ? DEFAULT_EXCLUDE : r.exclude) + '"></div>' +
          '<div class="fs-row"><label class="fs-lab">兜底字体</label><input type="text" data-field="fallback" value="' + escapeHTML(r.fallback || 'sans-serif') + '"></div>' +
          '<div class="fs-row"><label class="fs-lab">附加 CSS</label><input type="text" data-field="extraCSS" value="' + escapeHTML(r.extraCSS || '') + '" placeholder="例如 letter-spacing:.02em;"></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderFonts() {
    var fonts = S.settings.fonts;
    q('.fs-fontcount').textContent = fonts.length;
    q('.fs-fontempty').classList.toggle('fs-hide', fonts.length > 0);
    q('.fs-fonts').innerHTML = fonts.map(function (f) {
      var badge = f.type === 'local'
        ? '<span class="fs-badge local">本地·离线可用</span>'
        : (f.type === 'remote-css' ? '<span class="fs-badge">远程 CSS</span>' : '<span class="fs-badge">远程文件</span>');
      return '<div class="fs-item' + (S.previewId === f.id ? ' pving' : '') + '" data-id="' + escapeHTML(f.id) + '">' +
        '<div class="fs-item-h"><div style="min-width:0;flex:1">' +
          '<div class="fs-nm">' + escapeHTML(f.name) + badge + '</div>' +
          '<div class="fs-meta">' + escapeHTML(f.family) + ' · ' +
            (f.type === 'local' ? fmtSize(f.size) : escapeHTML(String(f.url || '').slice(0, 52))) + '</div>' +
        '</div></div>' +
        '<div class="fs-acts">' +
          '<button class="fs-btn mini" data-act="apply" type="button">应用到本站</button>' +
          '<button class="fs-btn mini" data-act="preview" type="button">预览</button>' +
          (f.type === 'local' ? '<button class="fs-btn mini" data-act="export" type="button">导出文件</button>' : '') +
          '<button class="fs-btn mini" data-act="del" type="button">删除</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderPresets() {
    var order = [];
    var groups = {};
    PRESETS.forEach(function (p, i) {
      var g = p.group || '其他';
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push({ p: p, i: i });
    });
    var html = '';
    order.forEach(function (g) {
      html += '<div class="fs-group">' + escapeHTML(g) + '</div>';
      html += groups[g].map(function (o) {
        var pv = S.previewId === ('preset_' + o.i);
        return '<div class="fs-preset' + (pv ? ' pving' : '') + '">' +
          '<div style="min-width:0"><div class="pn">' + escapeHTML(o.p.name) + '</div>' +
          '<div class="pd">' + escapeHTML(o.p.note) + '</div></div>' +
          '<div style="display:flex;gap:5px;flex:0 0 auto">' +
            '<button class="fs-btn mini" data-pv="' + o.i + '" type="button">预览</button>' +
            '<button class="fs-btn mini" data-preset="' + o.i + '" type="button">添加</button>' +
          '</div></div>';
      }).join('');
    });
    q('.fs-presets').innerHTML = html;
  }

  /* ---- 预览 ---- */
  var PV_LINK_ID = '__font_switcher_pv_link__';

  function clearPreviewStyle() {
    var old1 = document.getElementById(PREVIEW_STYLE_ID);
    if (old1) old1.remove();
    var old2 = document.getElementById(PV_LINK_ID);
    if (old2) old2.remove();
  }

  /* 用 canvas 量宽度判断字体是否真的生效（比 document.fonts.check 更可靠，
     因为目标字体未定义时 check 会拿系统字体顶替而误报成功） */
  function fontReallyWorks(family) {
    try {
      var c = document.createElement('canvas');
      var ctx = c.getContext && c.getContext('2d');
      if (!ctx) return true;
      var text = '永永永ABCDEFabcdefg0123';
      ctx.font = '48px monospace';
      var w1 = ctx.measureText(text).width;
      ctx.font = '48px "' + family.replace(/["\\]/g, '') + '", monospace';
      var w2 = ctx.measureText(text).width;
      return Math.abs(w1 - w2) > 0.5;
    } catch (e) { return true; }
  }

  function injectPreviewCSS(css) {
    var el = document.getElementById(PREVIEW_STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = PREVIEW_STYLE_ID;
      (document.head || document.documentElement).appendChild(el);
    }
    el.textContent = css;
  }

  /* 加载字体用于预览，返回 {ok, msg} */
  function loadForPreview(font) {
    clearPreviewStyle();
    var family = font.family || font.name;

    if (font.type === 'remote-css') {
      // 用 <link> 而非 @import，这样有 onload / onerror 可判断加载结果
      return new Promise(function (resolve) {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = font.url;
        link.id = PV_LINK_ID;
        var settled = false;
        function done(r) { if (!settled) { settled = true; resolve(r); } }
        link.onload = function () {
          // 等一拍让 @font-face 解析完
          setTimeout(function () {
            var ok = fontReallyWorks(family);
            done(ok ? { ok: true, msg: '字体已生效' }
                   : { ok: false, msg: '样式已加载，但字体族名可能不是「' + family + '」' });
          }, 350);
        };
        link.onerror = function () {
          done({ ok: false, msg: '加载失败：请检查网络，或该地址不允许跨域' });
        };
        setTimeout(function () { done({ ok: false, msg: '加载超时：网络较慢或地址不可达' }); }, 10000);
        (document.head || document.documentElement).appendChild(link);
      });
    }

    var src;
    if (font.type === 'local') {
      return getBig(K_DATA + font.id).then(function (dataUrl) {
        if (!dataUrl) return { ok: false, msg: '本地字体数据缺失，可能已被清理' };
        return loadFace(font, 'url("' + dataUrl + '")', family);
      });
    }
    src = 'url("' + esc(font.url) + '")';
    return loadFace(font, src, family);
  }

  function loadFace(font, src, family) {
    injectPreviewCSS(fontFaceCSS(font, src));
    var wait;
    if (document.fonts && document.fonts.load) {
      wait = document.fonts.load('16px "' + family.replace(/["\\]/g, '') + '"', '永A')
        .catch(function () {}).then(function () { return new Promise(function (r) { setTimeout(r, 150); }); });
    } else {
      wait = new Promise(function (r) { setTimeout(r, 400); });
    }
    return wait.then(function () {
      return fontReallyWorks(family)
        ? { ok: true, msg: '字体已生效' }
        : { ok: false, msg: '加载失败：请检查网络或跨域限制' };
    });
  }

  function setPvStatus(cls, text) {
    var el = q('.fs-pvstatus');
    if (!el) return;
    el.className = 'fs-pvstatus' + (cls ? ' ' + cls : '');
    el.textContent = text;
  }

  function renderPreviewBox() {
    var font = S.previewFont;
    if (!font) return;
    var text = q('.fs-pvtext').value || '永 · 字体预览 Font Preview 0123';
    var size = parseInt(q('.fs-pvsize').value, 10) || 22;
    var family = font.family || font.name;
    var box = q('.fs-preview');
    box.textContent = text;
    box.style.fontSize = size + 'px';
    box.style.fontFamily = '"' + family + '", sans-serif';
    var orig = q('.fs-pvorig').querySelector('span');
    orig.textContent = text;
    q('.fs-pvorig').style.fontSize = Math.round(size * 0.7) + 'px';
    q('.fs-pvsizev').textContent = size + 'px';
  }

  /*
   * 预览任意字体（字体库里的字体 / 在线预设 / 还没保存的临时字体）
   * target: {id?, name, family, type, url?}  fromEl: 触发元素，用于高亮
   */
  function previewFont(target, fromEl) {
    var card = q('.fs-previewcard');
    if (!card) return;
    if (!target) {
      card.classList.add('fs-hide');
      S.previewId = null;
      S.previewFont = null;
      clearPreviewStyle();
      qa('.fs-item.pving,.fs-preset.pving').forEach(function (x) { x.classList.remove('pving'); });
      renderPresets();
      return;
    }
    S.previewId = target.id || null;
    S.previewFont = target;

    qa('.fs-item.pving,.fs-preset.pving').forEach(function (x) { x.classList.remove('pving'); });
    if (fromEl) fromEl.classList.add('pving');

    card.classList.remove('fs-hide');
    q('.fs-pvname').textContent = target.name + ' · ' + (target.family || target.name) +
      (target.type === 'local' ? '（本地·离线可用）' : '（远程·需联网）');
    q('.fs-pvhint').textContent = target.type === 'remote-css'
      ? '远程 CSS：通过 <link> 加载字体样式表后预览。'
      : (target.type === 'local' ? '本地字体：以 Base64 内嵌方式预览，断网同样有效。' : '远程字体文件：直接按直链加载预览。');
    setPvStatus('load', '加载中…');
    renderPreviewBox();
    try { card.scrollIntoView({ block: 'nearest' }); } catch (e) {}

    loadForPreview(target).then(function (r) {
      // 用户可能已经切到别的字体
      if (S.previewFont !== target) return;
      setPvStatus(r.ok ? 'ok' : 'err', r.msg);
      renderPreviewBox();
    }).catch(function (err) {
      if (S.previewFont !== target) return;
      setPvStatus('err', '预览出错：' + ((err && err.message) || err));
    });
  }

  /* ---- 添加字体 ---- */
  function addFont(font, dataUrl) {
    var job = dataUrl ? setBig(K_DATA + font.id, dataUrl) : Promise.resolve();
    return job.then(function () {
      if (!dataUrl) return null;
      // 回读校验：存储配额不足时会静默截断，这里给出明确提示
      return getBig(K_DATA + font.id).then(function (back) {
        if (!back || back.length !== dataUrl.length) {
          return delBig(K_DATA + font.id).then(function () {
            throw new Error('存储空间不足，字体未保存（建议改用远程字体或先做子集化）');
          });
        }
      });
    }).then(function () {
      S.settings.fonts.push(font);
      return saveSettings(S.settings);
    }).then(function () { return refresh(); });
  }

  function applyFontToSite(fontId, pattern) {
    S.settings.enabled = true;
    var rules = S.settings.rules;
    var r = rules.filter(function (x) { return (x.pattern || '*') === pattern; })[0];
    // 精确规则没有时，复用已能命中该域名的通配规则（如 *.zhihu.com）
    if (!r && pattern !== '*') {
      r = rules.filter(function (x) { return x.pattern !== '*' && matchHost(x.pattern, pattern); })[0];
    }
    if (r) { r.fontId = fontId; r.enabled = true; }
    else {
      S.settings.rules.push({
        id: uid('r'), pattern: pattern, fontId: fontId,
        selector: '*', exclude: DEFAULT_EXCLUDE, fallback: 'sans-serif',
        extraCSS: '', enabled: true
      });
    }
    return saveSettings(S.settings).then(function () { return refresh(); });
  }

  /* ---- 面板定位 ---- */
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function mq(query) {
    try {
      if (window.matchMedia && typeof window.matchMedia === 'function') return !!window.matchMedia(query).matches;
    } catch (e) {}
    return false;
  }
  function isMobile() {
    if (window.innerWidth <= 640) return true;
    return mq('(max-width:640px)') || (mq('(pointer:coarse)') && window.innerWidth <= 820);
  }

  function placeFab(pos) {
    var fab = q('.fs-fab');
    if (!fab) return;
    var m = 14;
    var w = fab.offsetWidth || 46, h = fab.offsetHeight || 46;
    pos.x = clamp(pos.x, 4, Math.max(4, window.innerWidth - w - 4));
    pos.y = clamp(pos.y, 4, Math.max(4, window.innerHeight - h - 4));
    fab.style.left = pos.x + 'px';
    fab.style.top = pos.y + 'px';
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    placePanel(pos);
  }

  function placePanel(pos) {
    var panel = q('.fs-panel');
    var fab = q('.fs-fab');
    if (!panel || !fab) return;
    if (isMobile()) { panel.style.left = panel.style.top = panel.style.right = ''; return; }
    var vw = window.innerWidth, vh = window.innerHeight;
    var pw = panel.offsetWidth || 360, ph = panel.offsetHeight || 520;
    var m = 12;
    var fw = fab.offsetWidth || 46, fh = fab.offsetHeight || 46;
    var left, top;
    if (pos.x + fw / 2 > vw / 2) left = pos.x + fw - pw;              // 图标在右侧 → 面板向左展开
    else left = pos.x;
    top = pos.y + fh + 8;
    if (top + ph > vh - m) top = Math.max(m, pos.y - ph - 8);          // 下方放不下 → 向上展开
    left = clamp(left, m, Math.max(m, vw - pw - m));
    top = clamp(top, m, Math.max(m, vh - ph - m));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  }

  /* ---- 事件绑定 ---- */
  function bindEvents(pos) {
    var fab = q('.fs-fab');
    var panel = q('.fs-panel');

    /* 拖动 + 点击 */
    var startX = 0, startY = 0, originX = 0, originY = 0, moved = false;
    fab.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      moved = false;
      startX = e.clientX; startY = e.clientY;
      originX = pos.x; originY = pos.y;
      try { fab.setPointerCapture(e.pointerId); } catch (err) {}
    });
    fab.addEventListener('pointermove', function (e) {
      if (!startX && !startY) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 6) { moved = true; fab.style.cursor = 'grabbing'; }
      if (moved) {
        pos.x = originX + dx; pos.y = originY + dy;
        placeFab(pos);
        sv(K_POS, { x: pos.x, y: pos.y });
      }
    });
    fab.addEventListener('pointerup', function (e) {
      try { fab.releasePointerCapture(e.pointerId); } catch (err) {}
      fab.style.cursor = '';
      if (moved) { sv(K_POS, { x: pos.x, y: pos.y }); startX = startY = 0; return; }
      startX = startY = 0;
      togglePanel();
    });
    fab.addEventListener('click', function (e) { e.preventDefault(); });

    function togglePanel(force) {
      var open = force === undefined ? !panel.classList.contains('open') : force;
      panel.classList.toggle('open', open);
      if (open) {
        placePanel(pos);
        sv(K_OPEN, true);
        renderAll();
      } else {
        sv(K_OPEN, false);
      }
    }
    S.togglePanel = togglePanel;

    q('.fs-x').addEventListener('click', function () { togglePanel(false); });

    /* Tabs */
    q('.fs-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.fs-tab');
      if (!b) return;
      qa('.fs-tab').forEach(function (x) { x.classList.remove('active'); });
      qa('.fs-sec').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      q('.fs-sec[data-sec="' + b.dataset.tab + '"]').classList.add('active');
      placePanel(pos);
    });

    /* 总开关 */
    q('.fs-global').addEventListener('change', function (e) {
      S.settings.enabled = e.target.checked;
      saveSettings(S.settings).then(function () { refresh(); renderAll(); });
    });

    /* 快速应用 */
    q('.fs-applysite').addEventListener('click', function () {
      var id = q('.fs-quick').value;
      if (!id) { toast('请先添加字体', true); return; }
      if (!hostOf()) { toast('无法读取当前站点', true); return; }
      applyFontToSite(id, hostOf()).then(function () { renderAll(); toast('已应用到 ' + hostOf()); });
    });
    q('.fs-applyall').addEventListener('click', function () {
      var id = q('.fs-quick').value;
      if (!id) { toast('请先添加字体', true); return; }
      applyFontToSite(id, '*').then(function () { renderAll(); toast('已应用到所有网站'); });
    });

    /* 字体类型切换 */
    var HINTS = {
      'local': '本地：字体存进脚本存储并转成 Base64 内嵌，完全离线可用，适合中文等大字体（建议 &lt;10MB）。',
      'remote-file': '远程文件：直接引用 woff2/ttf 字体直链，必须联网，且该地址需允许跨域。',
      'remote-css': '远程 CSS：@import 引入字体样式表（Google Fonts、jsDelivr 等），不用自己找字体直链，但必须联网。'
    };
    q('.fs-typeseg').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      S.type = b.dataset.type;
      qa('.fs-typeseg button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      qa('.fs-only').forEach(function (row) { row.classList.toggle('fs-hide', row.dataset.only !== S.type); });
      q('.fs-typehint').innerHTML = HINTS[S.type];
      q('.fs-try').classList.toggle('fs-hide', S.type === 'local');
    });
    q('.fs-typehint').innerHTML = HINTS.local;

    /* 保存字体 */
    function afterAdd(font) {
      var apply = q('.fs-applyafter').checked && !!hostOf();
      var job = apply ? applyFontToSite(font.id, hostOf()) : Promise.resolve();
      return job.then(function () {
        toast('已添加：' + font.name + (apply ? '，已应用到 ' + hostOf() : ''));
        q('.fs-fname').value = ''; q('.fs-ffamily').value = '';
        renderAll();
      });
    }
    q('.fs-savefont').addEventListener('click', function () {
      var name = q('.fs-fname').value.trim();
      if (!name) { toast('请填写字体名称', true); return; }
      var type = S.type;
      var font = {
        id: uid(), name: name, family: uniqueFamily(q('.fs-ffamily').value.trim() || name),
        type: type, weight: q('.fs-fweight').value, style: q('.fs-fstyle').value, addedAt: Date.now()
      };
      if (type === 'local') {
        var file = q('.fs-ffile').files && q('.fs-ffile').files[0];
        if (!file) { toast('请选择字体文件', true); return; }
        if (file.size > 40 * 1024 * 1024) { toast('文件过大（>40MB），建议先子集化', true); return; }
        font.fileName = file.name; font.mime = mimeOf(file); font.size = file.size;
        fileToDataURL(file).then(function (dataUrl) {
          return addFont(font, dataUrl);
        }).then(function () {
          q('.fs-ffile').value = '';
          return afterAdd(font);
        }).catch(function (err) { toast('保存失败：' + ((err && err.message) || err), true); });
      } else {
        var url = (type === 'remote-css' ? q('.fs-fcss').value : q('.fs-furl').value).trim();
        if (!/^https?:\/\//i.test(url)) { toast('请填写 http(s) 开头的地址', true); return; }
        font.url = url;
        addFont(font, null).then(function () { return afterAdd(font); });
      }
    });

    /* 预设 */
    q('.fs-preset-toggle').addEventListener('click', function () {
      q('.fs-presets').classList.toggle('fs-hide');
      placePanel(pos);
    });
    q('.fs-presets').addEventListener('click', function (e) {
      var pvBtn = e.target.closest('[data-pv]');
      if (pvBtn) {
        var pi = +pvBtn.dataset.pv;
        var pp = PRESETS[pi];
        if (!pp) return;
        // 预设临时预览：不写入字体库
        S.previewId = 'preset_' + pi;
        previewFont({
          id: S.previewId, name: pp.name, family: pp.family || pp.name,
          type: pp.type, url: pp.url
        }, pvBtn.closest('.fs-preset'));
        renderPresets();
        placePanel(pos);
        return;
      }
      var b = e.target.closest('[data-preset]');
      if (!b) return;
      var p = PRESETS[+b.dataset.preset];
      var font = {
        id: uid(), name: p.name, family: uniqueFamily(p.family || p.name),
        type: p.type, url: p.url, weight: '400', style: 'normal', addedAt: Date.now()
      };
      S.settings.fonts.push(font);
      saveSettings(S.settings).then(function () { refresh(); renderAll(); toast('已添加预设：' + p.name); });
    });

    /* 预览卡片交互：改文字 / 调字号 / 收起 */
    q('.fs-pvtext').addEventListener('input', renderPreviewBox);
    q('.fs-pvsize').addEventListener('input', renderPreviewBox);
    q('.fs-pvclose').addEventListener('click', function () {
      previewFont(null);
      placePanel(pos);
    });

    /* 「先预览」：不保存，先看看远程字体长什么样 */
    q('.fs-try').addEventListener('click', function () {
      var type = S.type;
      if (type === 'local') { toast('本地文件请先保存后再预览', true); return; }
      var url = (type === 'remote-css' ? q('.fs-fcss').value : q('.fs-furl').value).trim();
      if (!/^https?:\/\//i.test(url)) { toast('请先填写 http(s) 字体地址', true); return; }
      var name = q('.fs-fname').value.trim() || '临时字体';
      var family = q('.fs-ffamily').value.trim() || name;
      S.previewId = null;
      previewFont({ name: name, family: family, type: type, url: url }, null);
      placePanel(pos);
    });

    /* 字体列表 */
    q('.fs-fonts').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var id = b.closest('.fs-item').dataset.id;
      var f = fontById(id);
      if (!f) return;
      var act = b.dataset.act;
      if (act === 'del') {
        if (!confirm('删除字体「' + f.name + '」？相关规则也会一并删除。')) return;
        delBig(K_DATA + id).then(function () {
          S.settings.fonts = S.settings.fonts.filter(function (x) { return x.id !== id; });
          S.settings.rules = S.settings.rules.filter(function (x) { return x.fontId !== id; });
          if (S.previewId === id) previewFont(null);
          return saveSettings(S.settings);
        }).then(function () { refresh(); renderAll(); });
      } else if (act === 'apply') {
        if (!hostOf()) { toast('无法读取当前站点', true); return; }
        applyFontToSite(id, hostOf()).then(function () { renderAll(); toast('已应用到 ' + hostOf()); });
      } else if (act === 'export') {
        exportFontFile(f).then(function (ok) {
          toast(ok ? '已导出字体文件' : '导出失败', !ok);
        }).catch(function (err) { toast(String((err && err.message) || err), true); });
      } else if (act === 'preview') {
        previewFont(f, b.closest('.fs-item'));
        placePanel(pos);
      }
    });

    /* 规则列表 */
    q('.fs-rules').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      var item = e.target.closest('.fs-item');
      if (!b || !item) return;
      var id = item.dataset.id;
      if (b.dataset.act === 'del') {
        S.settings.rules = S.settings.rules.filter(function (x) { return x.id !== id; });
        saveSettings(S.settings).then(function () { refresh(); renderRules(); });
      } else if (b.dataset.act === 'adv') {
        item.querySelector('.fs-adv').classList.toggle('open');
        placePanel(pos);
      }
    });
    q('.fs-rules').addEventListener('change', function (e) {
      var t = e.target;
      var item = t.closest('.fs-item');
      if (!item) return;
      var r = S.settings.rules.filter(function (x) { return x.id === item.dataset.id; })[0];
      if (!r) return;
      if (t.classList.contains('fs-ruletoggle')) {
        r.enabled = t.checked;
        saveSettings(S.settings).then(function () { refresh(); renderRules(); });
      } else if (t.dataset.field) {
        r[t.dataset.field] = t.value;
        saveSettings(S.settings).then(function () { refresh(); });
      }
    });
    q('.fs-rules').addEventListener('input', function (e) {
      var t = e.target;
      var item = t.closest('.fs-item');
      if (!item || !t.dataset.field || t.tagName === 'SELECT') return;
      var r = S.settings.rules.filter(function (x) { return x.id === item.dataset.id; })[0];
      if (!r) return;
      r[t.dataset.field] = t.value;
      saveSettings(S.settings).then(function () { refresh(); });
    });

    /* 备份 */
    q('.fs-export').addEventListener('click', function () {
      exportBackup().then(function (ok) { toast(ok ? '备份已导出到下载目录' : '导出失败', !ok); });
    });
    q('.fs-importbtn').addEventListener('click', function () { q('.fs-importfile').click(); });
    q('.fs-importfile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var fr = new FileReader();
      fr.onload = function () {
        var payload;
        try { payload = JSON.parse(fr.result); } catch (err) { toast('JSON 解析失败', true); return; }
        if (!confirm('导入将覆盖当前的字体与规则，确定继续？')) return;
        importBackup(payload).then(function (res) {
          return getSettings().then(function (s) {
            S.settings = s;
            previewFont(null);
            refresh(); renderAll();
            toast('导入成功：' + res.fonts + ' 个字体 / ' + res.rules + ' 条规则');
          });
        }).catch(function (err) { toast('导入失败：' + ((err && err.message) || err), true); });
      };
      fr.readAsText(file);
      e.target.value = '';
    });
    q('.fs-importfontbtn').addEventListener('click', function () { q('.fs-importfont').click(); });
    q('.fs-importfont').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      if (!files.length) return;
      var chain = Promise.resolve();
      var count = 0;
      files.forEach(function (file) {
        chain = chain.then(function () {
          var name = file.name.replace(/\.[^.]+$/, '');
          var font = {
            id: uid(), name: name, family: uniqueFamily(name), type: 'local',
            mime: mimeOf(file), fileName: file.name, size: file.size,
            weight: '400', style: 'normal', addedAt: Date.now()
          };
          return fileToDataURL(file).then(function (dataUrl) { return addFont(font, dataUrl); }).then(function () { count++; });
        });
      });
      chain.then(function () { renderAll(); toast('已导入 ' + count + ' 个字体文件'); })
        .catch(function (err) { toast('导入失败：' + ((err && err.message) || err), true); });
      e.target.value = '';
    });
    q('.fs-cleancache').addEventListener('click', function () {
      var values = [];
      try { values = GM_listValues() || []; } catch (err) {}
      var valid = {};
      S.settings.fonts.forEach(function (f) { if (f.type === 'local') valid[K_DATA + f.id] = true; });
      var jobs = [];
      values.forEach(function (k) {
        var m = /^fs_data_(.+)__\d+$/.exec(k) || /^fs_data_(.+)__n$/.exec(k);
        if (!m) return;
        if (!valid['fs_data_' + m[1]]) jobs.push(dv(k));
      });
      Promise.all(jobs).then(function () { toast(jobs.length ? ('已清理 ' + jobs.length + ' 条无用数据') : '没有可清理的数据'); });
    });
    q('.fs-clearall').addEventListener('click', function () {
      if (!confirm('确定清空所有字体、文件和规则？此操作不可撤销，建议先导出备份。')) return;
      var jobs = S.settings.fonts.map(function (f) { return delBig(K_DATA + f.id); });
      Promise.all(jobs).then(function () {
        S.settings = { enabled: true, fonts: [], rules: [], updatedAt: Date.now() };
        previewFont(null);
        return saveSettings(S.settings);
      }).then(function () { refresh(); renderAll(); });
    });
  }

  /* ---- 快捷键 ---- */
  function bindHotkey() {
    document.addEventListener('keydown', function (e) {
      if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        if (S.togglePanel) S.togglePanel();
      } else if (e.key === 'Escape' && S.ui) {
        var p = q('.fs-panel');
        if (p && p.classList.contains('open')) S.togglePanel(false);
      }
    }, true);
  }

  /* ---- 启动 ---- */
  function boot() {
    if (document.getElementById(ROOT_ID)) return;
    S.ui = buildUI();

    var pos = { x: Math.max(12, window.innerWidth - 60), y: Math.max(12, window.innerHeight - 120) };

    getSettings().then(function (s) {
      S.settings = s;
      return gv(K_POS, null).then(function (saved) {
        if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
          pos.x = saved.x; pos.y = saved.y;
        }
        return gv(K_OPEN, false);
      }).then(function (open) {
        placeFab(pos);
        bindEvents(pos);
        bindHotkey();
        renderAll();
        if (open) S.togglePanel(true);
      });
    });

    window.addEventListener('resize', function () {
      placeFab(pos);
    }, { passive: true });
    window.addEventListener('scroll', function () {}, { passive: true });

    try {
      GM_registerMenuCommand('打开字体面板', function () { S.togglePanel && S.togglePanel(true); });
      GM_registerMenuCommand('启用/停用字体替换', function () {
        S.settings.enabled = !S.settings.enabled;
        saveSettings(S.settings).then(function () { refresh(); renderAll(); });
      });
      GM_registerMenuCommand('导出备份（JSON）', function () { exportBackup(); });
    } catch (e) {}
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();
