// ==UserScript==
// @name         Storage Manager — 网页本地存储管理器
// @namespace    https://tampermonkey.net/
// @version      1.6.0
// @description  查看与管理当前网页的 localStorage / sessionStorage / IndexedDB / Cookies，支持增删改查、搜索、导入导出。含悬浮按钮，桌面与移动端通用。
// @author       行简 / 腾讯元宝AI
// @match        https://*/*
// @match        http://*/*
// @icon         data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2032%2032%22%3E%3Crect%20width%3D%2232%22%20height%3D%2232%22%20rx%3D%227%22%20fill%3D%22%233b6fe0%22%2F%3E%3Cg%20fill%3D%22%23fff%22%20stroke%3D%22%2320459c%22%20stroke-width%3D%221.2%22%3E%3Cellipse%20cx%3D%2216%22%20cy%3D%2210%22%20rx%3D%228%22%20ry%3D%223%22%2F%3E%3Cpath%20d%3D%22M8%2010v6c0%201.7%203.6%203%208%203s8-1.3%208-3v-6%22%20fill%3D%22%23e8eefc%22%20stroke%3D%22none%22%2F%3E%3Cellipse%20cx%3D%2216%22%20cy%3D%2216%22%20rx%3D%228%22%20ry%3D%223%22%20fill%3D%22%23e8eefc%22%2F%3E%3Cellipse%20cx%3D%2216%22%20cy%3D%2222%22%20rx%3D%228%22%20ry%3D%223%22%20fill%3D%22%23d6e0f5%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E
// @grant        none
// @run-at       document-idle
// @noframes
// @license      MIT
// ==/UserScript==

/*!
 * ─────────────────────────────────────────────────────────────
 *  Storage Manager · 单文件版 v1.3.1
 *  制作：行简 / 腾讯元宝AI
 *
 *  【一个文件，两种用法】
 *  ------------------------------------------------------------
 *  1) 油猴 / 暴力猴：新建脚本，用本文件内容覆盖模板，Ctrl+S 保存
 *     （顶部的 // ==UserScript== 元数据块会被油猴识别）
 *  2) 控制台执行：F12 → Console → 粘贴本文件全部内容 → 回车
 *     （元数据块是 // 注释，作为普通 JS 执行时会自然跳过，不影响运行）
 *
 *  【怎么用】
 *  ------------------------------------------------------------
 *  · 页面右下角有悬浮圆钮，点击打开 / 关闭面板（默认收起，不挡页面）
 *  · 圆钮可拖动、自动吸附边缘、位置记住；也可按 Alt + S 唤出
 *  · 控制台：window.__SM__.show() 唤出 · window.__SM__.destroy() 移除
 *  · 面板内：Ctrl/⌘+K 聚焦搜索 · Ctrl/⌘+Enter 保存 · Esc 关闭弹窗
 *  · 拖动：标题栏（含左侧抓手）按住即可移动面板，鼠标与触摸都支持；
 *          位置自动记住，双击标题栏复位；窄屏拖动会脱离底部吸附变浮窗
 *  · 移动端：面板底部升起（把手拖高度、下拖收起、双击切档），列表转卡片式
 *  · 桌面：右下角可拖改大小；标题栏 ▾ 可折叠成只剩一条
 *
 *  【按钮图标】
 *  ------------------------------------------------------------
 *  内置：db / close / layers / box / terminal / list / gear / search
 *  外部图标库（"库名:图标名"）：
 *      __SM__.setIcon('lucide:database')
 *      __SM__.setIcon('iconify:mdi:database')
 *      __SM__.setIcon('bootstrap:hdd-stack')
 *  支持 lucide / feather / bootstrap / heroicons / simple / tabler / iconify
 *  也支持直接给 SVG 字符串、图片 URL、data URI 或 emoji。
 *  外部图标会被内联并换成 currentColor 以跟随按钮配色；
 *  拉取失败（离线 / 被页面 CSP 拦截）自动回退，不会让按钮变空白。
 *
 *  【能力边界（浏览器安全限制，非 bug）】
 *  ------------------------------------------------------------
 *  · HttpOnly Cookie：页面脚本不可见也不可改（这正是它防 XSS 的意义）
 *  · chrome.storage.*：只有在暴露了 chrome API 的上下文（扩展页面等）才存在。
 *    脚本会真实探测：能用就启用 ext·local / ext·sync 两个数据源并可增删改查；
 *    普通网页探测不到则标灰并说明原因。需要任意页面都能访问请用 MV3 扩展版。
 *  · 浏览器内置页（chrome://、edge://、about: 等）无常规 origin，
 *    存储读写会被拒绝或返回空，面板顶部会明确提示。
 *
 *  @grant none 表示脚本运行在页面上下文，因此 Web Storage 与 IndexedDB
 *  可完整读写；若改为 GM_* 沙箱模式反而会失去这些能力。
 * ─────────────────────────────────────────────────────────────
 */
/*!
 * Storage Manager — 单文件版 (v1.0.0)
 * 自包含的网页本地存储管理器：localStorage / sessionStorage / IndexedDB / Cookies
 *
 * 用法（三选一）：
 *   1) 控制台粘贴执行：打开 F12 → Console → 粘贴本文件全部内容 → 回车
 *   2) 书签脚本：把本文件内容包成 javascript:(function(){...})() 存为书签，点击执行
 *   3) 油猴脚本：新建脚本，@match 填目标站点，正文粘贴本文件内容
 *
 * 说明：本文件运行在「页面上下文」，因此可以完整读写 Web Storage 与 IndexedDB；
 *       但受浏览器安全限制，HttpOnly Cookie 与 chrome.storage.* 无法访问（需扩展版）。
 *       面板内已对这两项做明确标注，不会静默失败。
 *
 * 重复执行 = 显示/隐藏面板；window.__SM__.destroy() 可完全移除。
 */
(function () {
  'use strict';

  if (window.__SM__) { window.__SM__.toggle(); return; }

  /* =========================================================================
   * 样式
   * ======================================================================= */
  var CSS = [
    ':host{all:initial}',
    /* 配色：中性石墨灰阶 + 单一低饱和强调色。
       刻意避开高饱和亮蓝/紫渐变与发光阴影，接近原生开发者工具的观感 */
    ':host{--c-bg:#17181a;--c-bar:#1b1d20;--c-bar2:#191b1e;--c-sunk:#111213;',
    '--c-card:#1e2023;--c-foot:#1a1c1f;--c-btn:#232528;--c-btn2:#242629;--c-btn-h:#2c2f34;',
    '--c-bd:#2f3237;--c-bd-h:#3a3e45;--c-sep:#232529;--c-head:#1f2124;--c-chip:#26282c;',
    '--c-sb:#34373d;--c-sb-h:#41454c;',
    '--c-tx:#d9dce1;--c-tx2:#8f949c;--c-tx3:#666b73;',
    '--c-ac:#7c93a8;--c-ac-s:#56687a;--c-ac-h:#6b8098;',
    '--c-key:#b6bcc4;--c-code:#c3c8ce;',
    '--c-ok:#7d9b7f;--c-ok2:#9bb89d;--c-warn:#b39257;--c-warn2:#c9a86c;',
    '--c-err:#b0706a;--c-err2:#c98d87;--c-err3:#d0a09a;--c-int:#a09a8c}',
    '.sm-app{position:fixed;right:16px;bottom:16px;width:min(900px,96vw);height:min(74vh,760px);',
    'z-index:2147483647;pointer-events:auto;display:flex;flex-direction:column;',
    'background:var(--c-bg);color:var(--c-tx);border:1px solid var(--c-bd);border-radius:5px;',
    'box-shadow:0 10px 30px rgba(0,0,0,.5);overflow:hidden;',
    'font:13px/1.5 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",Roboto,sans-serif;',
    'animation:sm-in .18s ease-out}',
    '@keyframes sm-in{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}',
    '.sm-app.max{right:8px;bottom:8px;top:8px;left:8px;width:auto;height:auto}',
    '.sm-app *{box-sizing:border-box}',
    '.spacer{flex:1 1 auto}.hidden{display:none!important}',

    '.topbar{display:flex;align-items:center;gap:8px;padding:9px 12px;cursor:move;',
    'background:var(--c-bar);border-bottom:1px solid var(--c-bd);user-select:none}',
    '.brand{font-size:13px;display:flex;align-items:center;gap:6px}',
    '.brand b{font-weight:700}',
    '.pill{font-size:10px;padding:1px 6px;border-radius:5px;background:rgba(124,147,168,.14);',
    'color:var(--c-ac);border:1px solid rgba(124,147,168,.32)}',

    '.btn{padding:5px 10px;font-size:12px;cursor:pointer;background:var(--c-btn);color:var(--c-tx);',
    'border:1px solid var(--c-bd);border-radius:3px;white-space:nowrap;transition:background .12s}',
    '.btn:hover{background:var(--c-btn-h);border-color:var(--c-bd-h)}',
    '.btn:active{transform:translateY(1px)}',
    '.btn.primary{background:var(--c-ac-s);border-color:var(--c-ac-s);color:#fff}',
    '.btn.primary:hover{background:var(--c-ac-h)}',
    '.btn.danger{background:rgba(176,112,106,.14);border-color:rgba(176,112,106,.4);color:var(--c-err2)}',
    '.btn.danger:hover{background:rgba(176,112,106,.2)}',
    '.btn.small{padding:3px 8px;font-size:11px}',
    '.btn.tiny{padding:2px 7px;font-size:11px}',
    '.btn:disabled{opacity:.5;cursor:not-allowed}',

    '.sitebar{display:flex;align-items:center;gap:6px;padding:6px 12px;font-size:12px;',
    'color:var(--c-tx2);background:var(--c-sunk);border-bottom:1px solid var(--c-bd)}',
    '.origin{font-family:ui-monospace,Menlo,Consolas,monospace;color:var(--c-tx)}',
    '.dot{width:8px;height:8px;border-radius:50%;background:var(--c-tx3);flex:0 0 auto}',
    '.dot.ok{background:var(--c-ok);box-shadow:0 0 0 1px rgba(0,0,0,.3)}',
    '.dot.bad{background:var(--c-err);box-shadow:0 0 0 1px rgba(0,0,0,.3)}',
    '.tip{color:var(--c-warn)}',

    '.diag{background:var(--c-sunk);border-bottom:1px solid var(--c-bd)}',
    '.diag-head{display:flex;align-items:center;gap:8px;padding:7px 12px;cursor:pointer;',
    'user-select:none;font-size:12px}',
    '.diag-title{font-weight:600}',
    '.diag-sum{color:var(--c-tx2);font-size:11px}',
    '.diag-caret{color:var(--c-tx3);transition:transform .15s}',
    '.diag.collapsed .diag-caret{transform:rotate(-90deg)}',
    '.diag.collapsed .diag-list{display:none}',
    '.diag-list{list-style:none;margin:0;padding:4px 12px 10px}',
    '.diag-list li{display:flex;align-items:flex-start;gap:8px;padding:4px 0;',
    'border-top:1px dashed var(--c-sep);font-size:12px}',
    '.diag-list li:first-child{border-top:0}',
    '.diag-ico{flex:0 0 16px;text-align:center}',
    '.diag-name{color:var(--c-tx2);flex:0 0 92px}',
    '.diag-detail{color:var(--c-tx);word-break:break-all;flex:1 1 auto}',
    '.diag-detail .sub{color:var(--c-tx3);font-size:11px}',
    '.st-ok{color:var(--c-ok)}.st-warn{color:var(--c-warn)}.st-err{color:var(--c-err)}',

    '.tabs{display:flex;gap:4px;padding:8px 12px 0;border-bottom:1px solid var(--c-bd);',
    'background:var(--c-bar2);flex-wrap:wrap;flex:0 0 auto}',
    '.tab{padding:6px 12px;font-size:12px;cursor:pointer;border-radius:3px 6px 0 0;',
    'background:transparent;color:var(--c-tx2);border:1px solid transparent;border-bottom:0}',
    '.tab:hover{color:var(--c-tx);background:var(--c-foot)}',
    '.tab.active{background:var(--c-card);color:#fff;border-color:var(--c-bd);box-shadow:inset 0 2px 0 var(--c-ac)}',
    '.tab.off{opacity:.45}',
    '.tab .cnt{margin-left:5px;font-size:10px;padding:0 5px;border-radius:2px;',
    'background:var(--c-btn-h);color:var(--c-tx2)}',

    '.toolbar{display:flex;align-items:center;gap:6px;padding:8px 12px;',
    'border-bottom:1px solid var(--c-bd);flex:0 0 auto}',
    '.search{flex:1 1 200px;min-width:150px;padding:6px 10px;background:var(--c-btn);',
    'border:1px solid var(--c-bd);border-radius:3px;color:var(--c-tx);font-size:12px;outline:none}',
    '.search:focus{border-color:var(--c-ac);box-shadow:0 0 0 2px rgba(124,147,168,.12)}',
    '.stat{font-size:11px;color:var(--c-tx3);white-space:nowrap}',

    'main{flex:1 1 auto;overflow:auto;padding:0 12px}',
    '.table-head,.row{display:flex;align-items:stretch;gap:8px}',
    '.table-head{padding:6px 8px;font-size:11px;color:var(--c-tx3);border-bottom:1px solid var(--c-bd);',
    'text-transform:uppercase;letter-spacing:.4px;position:sticky;top:0;background:var(--c-bg)}',
    '.col-key{flex:0 0 30%;min-width:140px;overflow:hidden}',
    '.col-val{flex:1 1 auto;min-width:0}',
    '.col-ops{flex:0 0 108px;text-align:right}',
    '.row{padding:6px 8px;border-bottom:1px solid var(--c-sep);align-items:center}',
    '.row:hover{background:var(--c-foot)}',
    '.row .col-key{display:flex;flex-direction:column;gap:2px}',
    '.k{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:var(--c-key);word-break:break-all}',
    '.badge{font-size:10px;padding:0 5px;border-radius:2px;align-self:flex-start;',
    'background:var(--c-chip);color:var(--c-tx2);border:1px solid var(--c-bd);margin-right:3px}',
    '.badge.http{background:rgba(176,112,106,.14);color:var(--c-err2);border-color:rgba(176,112,106,.3)}',
    '.badge.sec{background:rgba(125,155,127,.14);color:var(--c-ok2);border-color:rgba(125,155,127,.3)}',
    '.badge.sess{background:rgba(179,146,87,.14);color:var(--c-warn2);border-color:rgba(179,146,87,.3)}',
    '.badge.int{background:rgba(138,133,121,.16);color:var(--c-int);border-color:rgba(138,133,121,.35)}',
    '.btn.toggle-on{background:rgba(138,133,121,.18);border-color:rgba(138,133,121,.45);color:var(--c-int)}',
    '.row.is-internal .k{opacity:.78}',
    '.row .col-val{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:var(--c-tx2);',
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:zoom-in;padding:2px 4px;border-radius:2px}',
    '.row .col-val:hover{color:var(--c-tx);background:var(--c-btn)}',
    '.row .col-ops{display:flex;gap:4px;justify-content:flex-end;align-items:center}',
    '.icon-btn{width:24px;height:24px;padding:0;line-height:1;background:var(--c-btn2);',
    'border:1px solid var(--c-bd);border-radius:2px;color:var(--c-tx2);cursor:pointer;font-size:12px}',
    '.icon-btn:hover{background:var(--c-btn-h);color:#fff}',
    '.icon-btn.del:hover{background:rgba(176,112,106,.2);color:var(--c-err2);border-color:rgba(176,112,106,.4)}',
    '.empty{padding:26px 0;text-align:center;color:var(--c-tx3);font-size:12px}',

    '.notice{margin:10px 0;padding:8px 10px;border-radius:3px;background:rgba(179,146,87,.1);',
    'border:1px solid rgba(179,146,87,.3);color:var(--c-warn2);font-size:12px}',
    '.db-card{margin:10px 0;border:1px solid var(--c-bd);border-radius:3px;background:var(--c-card);overflow:hidden}',
    '.db-head{display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--c-head);',
    'border-bottom:1px solid var(--c-bd);font-size:12px}',
    '.dbname{font-weight:600;font-family:ui-monospace,Menlo,Consolas,monospace}',
    '.ver{font-size:10px;color:var(--c-tx3)}',
    '.store-row{display:flex;align-items:center;gap:8px;padding:6px 10px;',
    'border-bottom:1px solid var(--c-sep);font-size:12px}',
    '.store-row:last-child{border-bottom:0}',
    '.sname{flex:0 0 170px;font-family:ui-monospace,Menlo,Consolas,monospace;color:var(--c-key);word-break:break-all}',
    '.smeta{flex:1 1 auto;color:var(--c-tx3);font-size:11px}',
    '.crumb{display:flex;align-items:center;gap:8px;padding:10px 0 6px;',
    'border-bottom:1px solid var(--c-bd);margin-bottom:6px;font-size:12px}',
    '.crumb .ct{font-family:ui-monospace,Menlo,Consolas,monospace;color:var(--c-key)}',

    '.toasts{position:absolute;right:12px;bottom:12px;z-index:60;display:flex;',
    'flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none}',
    '.toast{min-width:180px;max-width:320px;padding:8px 12px;background:var(--c-btn);',
    'border:1px solid var(--c-bd);border-left:3px solid var(--c-ac);border-radius:3px;color:var(--c-tx);',
    'font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.42);animation:sm-tin .18s ease-out;pointer-events:auto}',
    '.toast.ok{border-left-color:var(--c-ok)}.toast.warn{border-left-color:var(--c-warn)}',
    '.toast.err{border-left-color:var(--c-err)}.toast.out{animation:sm-tout .2s ease-in forwards}',
    '@keyframes sm-tin{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}',
    '@keyframes sm-tout{to{opacity:0;transform:translateX(12px)}}',

    '.modal-root{position:absolute;inset:0;z-index:80;background:rgba(0,0,0,.55);',
    'display:flex;align-items:flex-start;justify-content:center;padding:3vh 12px;overflow:auto}',
    '.modal{width:100%;max-width:640px;background:var(--c-card);border:1px solid var(--c-bd);',
    'border-radius:2px;box-shadow:0 10px 28px rgba(0,0,0,.5);animation:sm-min .16s ease-out}',
    '@keyframes sm-min{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}',
    '.modal-head{display:flex;align-items:center;gap:8px;padding:10px 14px;',
    'border-bottom:1px solid var(--c-bd);font-size:13px;font-weight:600}',
    '.modal-head .x{margin-left:auto}',
    '.modal-body{padding:12px 14px}',
    '.modal-foot{display:flex;align-items:center;gap:8px;padding:10px 14px;',
    'border-top:1px solid var(--c-bd);background:var(--c-foot);border-radius:0 0 8px 8px}',
    '.field{margin-bottom:10px}',
    '.field>label{display:block;font-size:11px;color:var(--c-tx2);margin-bottom:4px;',
    'text-transform:uppercase;letter-spacing:.4px}',
    '.field input[type=text],.field textarea,.field select{width:100%;padding:7px 9px;',
    'border-radius:3px;background:var(--c-sunk);border:1px solid var(--c-bd);color:var(--c-tx);',
    'font-size:12px;outline:none;resize:vertical}',
    '.field textarea{font-family:ui-monospace,Menlo,Consolas,monospace;line-height:1.55;',
    'white-space:pre-wrap;word-break:break-all}',
    '.field input:focus,.field textarea:focus,.field select:focus{border-color:var(--c-ac)}',
    '.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '.checkline{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--c-tx2)}',
    '.checkline input{accent-color:var(--c-ac)}',
    '.json-state{font-size:11px;margin-top:4px}',
    '.json-state.ok{color:var(--c-ok)}.json-state.bad{color:var(--c-err)}.json-state.info{color:var(--c-tx3)}',
    '.viewer{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;background:var(--c-sunk);',
    'border:1px solid var(--c-bd);border-radius:3px;padding:10px;max-height:42vh;overflow:auto;',
    'white-space:pre-wrap;word-break:break-all;color:var(--c-code)}',
    '.kv{font-size:11px;color:var(--c-tx3);margin-bottom:8px;',
    'font-family:ui-monospace,Menlo,Consolas,monospace;word-break:break-all}',
    '.radio-row{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--c-tx2)}',
    '.radio-row label{display:flex;align-items:center;gap:5px;cursor:pointer}',
    '.radio-row input{accent-color:var(--c-ac)}',
    '.hint{font-size:11px;color:var(--c-tx3);line-height:1.6}',
    '.warnbox{padding:8px 10px;border-radius:3px;font-size:12px;background:rgba(176,112,106,.1);',
    'border:1px solid rgba(176,112,106,.3);color:var(--c-err3)}',
    '::-webkit-scrollbar{width:10px;height:10px}',
    '::-webkit-scrollbar-track{background:var(--c-sunk)}',
    '::-webkit-scrollbar-thumb{background:var(--c-sb);border-radius:3px;border:2px solid var(--c-sunk)}',
    '::-webkit-scrollbar-thumb:hover{background:var(--c-sb-h)}',

    /* 悬浮按钮 FAB：尺寸由 --sm-fab-size 统一控制，空闲时半透明，悬停/激活时恢复 */
    '.sm-fab{position:fixed;z-index:2147483647;',
    'width:var(--sm-fab-size,52px);height:var(--sm-fab-size,52px);',
    'border-radius:50%;border:none;padding:0;',
    'display:flex;align-items:center;justify-content:center;cursor:pointer;',
    'background:var(--sm-fab-bg,rgba(23,24,26,.62));',
    'color:var(--sm-fab-color,#fff);',
    'border:1px solid var(--sm-fab-border,rgba(255,255,255,.42));',
    /* 宿主层是 pointer-events:none，按钮必须显式恢复，否则点不动、hover 也不生效 */
    'pointer-events:auto;',
    '-webkit-backdrop-filter:blur(10px) saturate(1.3);backdrop-filter:blur(10px) saturate(1.3);',
    'box-shadow:0 4px 18px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.16),',
    '0 0 0 1px rgba(0,0,0,.28);',
    'user-select:none;-webkit-user-select:none;touch-action:none;',
    'transition:transform .16s,background .22s,right .18s,left .18s,box-shadow .22s,border-color .22s}',
    '.sm-fab:hover{transform:scale(1.08);',
    'background:var(--sm-fab-bg-hover,rgba(17,18,20,.88));',
    'border-color:var(--sm-fab-border,rgba(255,255,255,.7))}',
    '.sm-fab:active{transform:scale(.93)}',
    '.sm-fab.on{background:var(--sm-fab-bg-on,rgba(13,14,16,.92));',
    'border-color:var(--sm-fab-border,rgba(255,255,255,.75));',
    'box-shadow:0 4px 20px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18),',
    '0 0 0 1px rgba(0,0,0,.3)}',
    '.sm-fab.away{opacity:0!important;pointer-events:none;transform:scale(.5)}',
    /* 图标与徽标始终不透明：深色/浅色背景下都看得清 */
    '.sm-fab svg{width:56%;height:56%;display:block;pointer-events:none;',
    'filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))}',
    '.sm-fab .sm-ico-fallback{font-size:calc(var(--sm-fab-size,52px) * .45);line-height:1;',
    'pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))}',
    '.sm-fab img{pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))}',
    /* 用户仍可用 setOpacity 调整体透明度（可选，默认不启用） */
    '.sm-fab.dim{opacity:var(--sm-fab-idle-opacity,.55)}',
    '.sm-fab.dim:hover,.sm-fab.dim.on{opacity:var(--sm-fab-active-opacity,1)}',
    '.sm-fab .sm-ico-fallback{font-size:calc(var(--sm-fab-size,52px) * .45);line-height:1;pointer-events:none}',
    /* 小尺寸档位：把 --sm-fab-size 调小即可，图标随之等比缩放 */
    '.sm-fab.sm{--sm-fab-size:42px}',
    '.sm-fab.xs{--sm-fab-size:34px}',
    '.sm-badge{position:absolute;top:-2px;right:-2px;min-width:18px;height:18px;padding:0 5px;',
    'border-radius:9px;background:var(--c-err);color:#fff;font:600 11px/18px system-ui,sans-serif;',
    'text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.4);pointer-events:none}',
    '.sm-fab.sm .sm-badge,.sm-fab.xs .sm-badge{min-width:15px;height:15px;font-size:9px;line-height:15px}',
    '.sm-badge.hidden{display:none!important}',

    /* 高度把手 / 缩放角 */
    '.sm-grip{flex:0 0 auto;height:16px;display:flex;align-items:center;justify-content:center;',
    'cursor:row-resize;background:var(--c-bar);border-bottom:1px solid var(--c-bd);',
    'user-select:none;-webkit-user-select:none;touch-action:none}',
    '.sm-grip span{width:46px;height:3px;border-radius:2px;background:var(--c-bd-h);transition:background .15s}',
    '.sm-grip:hover span{background:var(--c-ac)}',
    '.sm-grip.dragging span{background:var(--c-ac);width:64px}',
    '.sm-resize{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;',
    'z-index:5;background:linear-gradient(135deg,transparent 0 45%,var(--c-bd-h) 45% 55%,',
    'transparent 55% 70%,var(--c-bd-h) 70% 80%,transparent 80%)}',
    '.sm-resize:hover{background:linear-gradient(135deg,transparent 0 45%,var(--c-ac) 45% 55%,',
    'transparent 55% 70%,var(--c-ac) 70% 80%,transparent 80%)}',
    '.sm-app.max .sm-resize,.sm-app.narrow .sm-resize{display:none}',
    /* 折叠态：只留把手 + 标题栏 */
    '.sm-app.folded .sitebar,.sm-app.folded .diag,.sm-app.folded .tabs,',
    '.sm-app.folded .toolbar,.sm-app.folded main,.sm-app.folded .toasts{display:none}',
    '.sm-app.folded{height:auto!important;min-height:0!important}',
    '.sm-app.folded .sm-resize{display:none}',

    /* 移动端 / 触屏适配：底部 sheet，高度可拖、可折叠 */
    '@media (max-width:768px),(pointer:coarse){',
    ' .sm-fab{--sm-fab-size:56px}',
    ' .sm-grip{height:22px}',
    ' .sm-grip span{width:52px;height:4px}',
    /* 未拖动过：底部吸附为 sheet。拖动后进入 .free，由 JS 自由定位 */
    ' .sm-app:not(.free){left:0!important;right:0!important;bottom:0!important;top:auto!important;',
    ' width:100vw!important;height:var(--sm-panel-h,72vh)!important;border-radius:8px 8px 0 0}',
    ' .sm-app.free{width:min(92vw,560px)!important;height:min(70vh,560px)!important;',
    ' border-radius:5px}',
    ' .sm-app.free .sm-grip{cursor:move}',
    /* 拖动中的视觉反馈 */
    ' .sm-app.dragging{opacity:.94;box-shadow:0 14px 40px rgba(0,0,0,.6)}',
    ' .sm-app.dragging,.sm-app.dragging *{cursor:grabbing!important}',
    /* 可拖动提示：标题栏左侧小抓手 */
    ' .sm-drag-hint{flex:0 0 auto;width:14px;height:14px;margin-right:-2px;cursor:grab;',
    'opacity:.45;background:repeating-linear-gradient(0deg,var(--c-tx3) 0 2px,transparent 2px 4px)}',
    ' .sm-drag-hint:hover{opacity:.85}',
    ' .sm-bar-tip{font-size:10px;color:var(--c-tx3);flex:0 0 auto}',
    ' .sm-app.max{top:0!important;height:100vh!important;border-radius:0}',
    ' .topbar{padding:12px;flex-wrap:wrap}',
    ' .table-head{display:none}',
    ' .row{flex-wrap:wrap;padding:11px 8px;gap:4px}',
    ' .row .col-key{flex:1 1 100%;min-width:0}',
    ' .row .col-val{flex:1 1 100%;white-space:normal;max-height:3.2em;overflow:hidden;margin-top:5px}',
    ' .row .col-ops{flex:1 1 100%;justify-content:flex-end;margin-top:8px;flex:0 0 auto}',
    ' .icon-btn{width:38px;height:38px;font-size:16px}',
    ' .btn{padding:9px 13px;font-size:13px;min-height:40px}',
    ' .btn.tiny{min-height:32px;padding:4px 9px}',
    ' .search{font-size:16px;min-width:130px}',
    ' .field input[type=text],.field textarea,.field select{font-size:16px;padding:9px 10px}',
    ' .modal{max-width:100%;margin:0}',
    ' .modal-foot{flex-wrap:wrap}',
    ' .toolbar{flex-wrap:wrap}',
    ' .diag-name{flex:0 0 78px}',
    ' .grid2,.grid3{grid-template-columns:1fr}',
    ' .db-head,.store-row{flex-wrap:wrap}',
    ' .sname{flex:1 1 100%}',
    '}'
  ].join('\n');

  /* =========================================================================
   * 结构
   * ======================================================================= */
  var HTML = [
    '<div class="sm-app" id="smApp">',
    ' <div class="sm-grip" id="smGrip" title="拖动调整高度 · 双击切换档位 · 向下拖到底可收起"><span></span></div>',
    ' <div class="topbar" id="smBar" title="拖动此处移动面板 · 双击标题栏复位">',
    '  <span class="sm-drag-hint" aria-hidden="true"></span>',
    '  <span class="brand"><b>Storage Manager</b><span class="pill">单文件版</span></span>',
    '  <span class="sm-bar-tip" id="smBarTip"></span>',
    '  <span class="spacer"></span>',
    '  <button class="btn tiny" id="btnFold" title="折叠收起面板">▾</button>',
    '  <button class="btn tiny" id="btnMax" title="最大化/还原">⤢</button>',
    '  <button class="btn tiny" id="btnRefresh" title="刷新">↻</button>',
    '  <button class="btn tiny" id="btnClose" title="关闭（再次执行脚本可重新打开）">✕</button>',
    ' </div>',
    ' <div class="sitebar"><span class="dot" id="siteDot"></span>',
    '  <span id="siteOrigin" class="origin"></span><span id="siteTip" class="tip"></span></div>',
    ' <div class="diag" id="diag">',
    '  <div class="diag-head" id="diagHead"><span class="diag-title">状态自检</span>',
    '   <span class="diag-sum" id="diagSum">检测中…</span><span class="diag-caret">▾</span>',
    '   <span class="spacer"></span><button class="btn tiny" id="btnDiag">重新检测</button></div>',
    '  <ul class="diag-list" id="diagList"></ul>',
    ' </div>',
    ' <div class="tabs" id="tabs"></div>',
    ' <div class="toolbar">',
    '  <input id="search" class="search" type="text" placeholder="搜索 key 或 value…（Ctrl+K）" spellcheck="false">',
    '  <button class="btn primary" id="btnAdd">+ 新增</button>',
    '  <button class="btn" id="btnInternal" title="浏览器 / 框架写入的内部键（DevTools、统计 SDK、Service Worker 缓存等）">内部</button>',
    '  <button class="btn" id="btnImport">导入</button>',
    '  <button class="btn" id="btnExport">导出</button>',
    '  <button class="btn danger" id="btnClear">清空</button>',
    '  <span class="stat" id="stat"></span>',
    ' </div>',
    ' <main>',
    '  <div id="listView"><div class="table-head"><span class="col-key">Key</span>',
    '   <span class="col-val">Value</span><span class="col-ops">操作</span></div>',
    '   <div id="rows"></div><div id="empty" class="empty hidden"></div></div>',
    '  <div id="idbView" class="hidden">',
    '   <div id="idbNotice" class="notice hidden"></div>',
    '   <div id="dbList"></div>',
    '   <div id="idbCrumb" class="crumb hidden">',
    '    <button class="btn small" id="btnIdbBack">← 返回数据库列表</button>',
    '    <span class="ct" id="idbCrumbText"></span><span class="spacer"></span>',
    '    <button class="btn small danger" id="btnIdbClearStore">清空该仓库</button></div>',
    '   <div id="idbRows"></div><div id="idbEmpty" class="empty hidden"></div>',
    '  </div>',
    ' </main>',
    ' <div class="toasts" id="toasts"></div>',
    ' <div class="sm-resize" id="smResize" title="拖动调整大小"></div>',
    ' <div class="modal-root hidden" id="modalRoot"></div>',
    '</div>',
    '<button class="sm-fab" id="smFab" title="Storage Manager（快捷键 Alt+S）" aria-label="打开存储管理器">',
    '<span class="sm-fab-icon" id="smFabIcon"></span></button>'
  ].join('\n');

  /* =========================================================================
   * 挂载（Shadow DOM 隔离页面样式）
   * ======================================================================= */
  var host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;';
  var shadow = host.attachShadow({ mode: 'open' });
  var styleEl = document.createElement('style');
  styleEl.textContent = CSS;
  var wrap = document.createElement('div');
  wrap.innerHTML = HTML;
  shadow.appendChild(styleEl);
  shadow.appendChild(wrap);
  (document.documentElement || document.body).appendChild(host);

  var $ = function (id) { return shadow.getElementById(id); };
  var app = $('smApp');

  /* =========================================================================
   * 工具
   * ======================================================================= */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function preview(s, len) {
    s = String(s === undefined || s === null ? '' : s);
    return s.length > len ? s.slice(0, len) + '…' : s;
  }
  function toast(msg, type) {
    var box = $('toasts');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }, type === 'err' ? 4200 : 2600);
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).catch(function () { fallback(t); });
    }
    fallback(t);
    return Promise.resolve();
  }
  function fallback(t) {
    var ta = document.createElement('textarea');
    ta.value = t;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    document.body.removeChild(ta);
  }
  function download(name, text, mime) {
    var url = URL.createObjectURL(new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
  }

  /* 安全序列化 */
  function replacer() {
    var seen = typeof WeakSet === 'function' ? new WeakSet() : null;
    return function (k, v) {
      try {
        if (typeof v === 'string') return v.length > 200000 ? v.slice(0, 200000) + '…[超长截断]' : v;
        if (v === null) return null;
        if (v instanceof Date) return '[Date ' + v.toISOString() + ']';
        if (typeof Blob !== 'undefined' && v instanceof Blob) return '[Blob type=' + v.type + ' size=' + v.size + ']';
        if (typeof File !== 'undefined' && v instanceof File) return '[File ' + v.name + ']';
        if (v instanceof ArrayBuffer) return '[ArrayBuffer len=' + v.byteLength + ']';
        if (ArrayBuffer.isView && ArrayBuffer.isView(v)) return '[TypedArray len=' + v.length + ']';
        if (v instanceof RegExp) return '[RegExp ' + v + ']';
        if (v instanceof Error) return '[Error ' + v.message + ']';
        if (typeof Map !== 'undefined' && v instanceof Map) return '[Map size=' + v.size + ']';
        if (typeof Set !== 'undefined' && v instanceof Set) return '[Set size=' + v.size + ']';
        if (typeof v === 'bigint') return String(v) + 'n';
        if (typeof v === 'function') return '[Function ' + (v.name || 'anonymous') + ']';
        if (typeof v === 'symbol') return '[Symbol]';
        if (v === undefined) return '[undefined]';
      } catch (e) { }
      if (v && typeof v === 'object') {
        if (seen) { if (seen.has(v)) return '[Circular]'; seen.add(v); }
      }
      return v;
    };
  }
  function toText(v) {
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v, replacer()); } catch (e) { return String(v); }
  }

  /* =========================================================================
   * 数据源适配层
   * ======================================================================= */
  var hasLS = (function () { try { return !!window.localStorage; } catch (e) { return false; } })();
  var hasSS = (function () { try { return !!window.sessionStorage; } catch (e) { return false; } })();
  var hasIDB = typeof window.indexedDB !== 'undefined';
  /* chrome.storage：只有在扩展页面（chrome-extension://）等暴露了 chrome API 的
     上下文里才存在；普通网页没有。这里做真实探测，能用就启用，不能就标灰。 */
  var hasExtStorage = (function () {
    try {
      var c = window.chrome;
      return !!(c && c.storage && (c.storage.local || c.storage.sync));
    } catch (e) { return false; }
  })();

  var SOURCES = [
    { id: 'local', label: 'localStorage', cap: hasLS },
    { id: 'session', label: 'sessionStorage', cap: hasSS },
    { id: 'idb', label: 'IndexedDB', cap: hasIDB },
    { id: 'cookies', label: 'Cookies', cap: true },
    { id: 'extLocal', label: 'ext · local', cap: hasExtStorage, area: 'local' },
    { id: 'extSync', label: 'ext · sync', cap: hasExtStorage, area: 'sync' }
  ];
  function src() {
    for (var i = 0; i < SOURCES.length; i++) if (SOURCES[i].id === state.source) return SOURCES[i];
    return SOURCES[0];
  }

  var state = {
    source: 'local',
    items: [],
    filtered: [],
    counts: { local: 0, session: 0, idb: 0, cookies: 0, extLocal: 0, extSync: 0 },
    hideInternal: false,
    idb: { dbs: [], supported: hasIDB, view: 'dbs', db: null, store: null, keyPath: null, total: 0 }
  };

  /* ---- Web Storage ---- */
  function storeOf(kind) {
    var s = kind === 'session' ? window.sessionStorage : window.localStorage;
    if (!s) throw new Error('当前页面不支持 ' + kind + 'Storage');
    return s;
  }
  /* 本脚本自身写入的键（按钮位置、开合状态、提示标记），不应混进用户数据列表。
     用前缀匹配而非逐个枚举，以后新增的自有键也不会漏掉 */
  var SELF_KEYS = { '__SM_FAB_POS__': 1, '__SM_TIP_SHOWN__': 1, '__SM_OPEN__': 1 };
  function isSelfKey(k) {
    return !!k && (Object.prototype.hasOwnProperty.call(SELF_KEYS, k) || /^__SM_/i.test(String(k)));
  }
  function readStorage(kind) {
    var s = storeOf(kind), items = [], total = 0;
    for (var i = 0; i < s.length; i++) {
      var k = s.key(i);
      if (k === null || isSelfKey(k)) continue;
      var v = s.getItem(k) || '';
      total += v.length;
      items.push({ key: k, keyValue: k, value: v.length > 300 ? v.slice(0, 300) : v, size: v.length, truncated: v.length > 300 });
    }
    items.sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
    return Promise.resolve({ items: items, count: items.length, totalSize: total });
  }
  function getItem(kind, key) {
    var v = storeOf(kind).getItem(key);
    if (v === null) throw new Error('键不存在：' + key);
    return Promise.resolve({ value: v });
  }

  /* ---- Cookies（页面上下文：HttpOnly 不可见） ---- */
  function readCookies() {
    var raw = document.cookie || '';
    var items = raw.split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (p) {
      var i = p.indexOf('=');
      var n = i < 0 ? p : p.slice(0, i);
      var v = i < 0 ? '' : p.slice(i + 1);
      try { v = decodeURIComponent(v); } catch (e) { }
      return {
        key: n, keyValue: n,
        value: v.length > 300 ? v.slice(0, 300) : v,
        size: v.length, truncated: v.length > 300,
        meta: { domain: location.hostname, path: '/', secure: location.protocol === 'https:', httpOnly: false, session: true, sameSite: '—', _pageCtx: true }
      };
    });
    items.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
    return Promise.resolve({ items: items, count: items.length });
  }
  function setCookieRaw(name, value, opts) {
    opts = opts || {};
    var s = encodeURIComponent(name) + '=' + encodeURIComponent(String(value));
    s += '; path=' + (opts.path || '/');
    if (opts.domain) s += '; domain=' + opts.domain;
    if (opts.secure) s += '; secure';
    if (opts.sameSite && opts.sameSite !== 'unspecified' && opts.sameSite !== '—') s += '; samesite=' + opts.sameSite;
    if (opts.expirationDate) s += '; expires=' + new Date(opts.expirationDate * 1000).toUTCString();
    document.cookie = s;
    return Promise.resolve({ ok: true });
  }
  function delCookieRaw(name, path, domain) {
    document.cookie = encodeURIComponent(name) + '=; path=' + (path || '/') +
      (domain ? '; domain=' + domain : '') + '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    return Promise.resolve({ ok: true });
  }

  /* ---- chrome.storage（浏览器/扩展内部存储）---- */
  function csArea(name) {
    return window.chrome.storage[name === 'sync' ? 'sync' : 'local'];
  }
  function csCall(fn, args) {
    return new Promise(function (res, rej) {
      try {
        fn.apply(null, (args || []).concat([function (r) {
          var e = null;
          try { e = window.chrome.runtime && window.chrome.runtime.lastError; } catch (x) { }
          if (e) rej(new Error(e.message || 'chrome.storage 调用失败'));
          else res(r);
        }]));
      } catch (err) { rej(err); }
    });
  }
  function csText(v) {
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v, replacer()); } catch (e) { return String(v); }
  }
  function csItem(k, v) {
    var t = csText(v);
    return { key: k, keyValue: k, value: t.length > 300 ? t.slice(0, 300) : t, size: t.length, truncated: t.length > 300 };
  }
  function readExtStorage(area) {
    return csCall(csArea(area).get, [null]).then(function (obj) {
      var items = Object.keys(obj || {}).map(function (k) { return csItem(k, obj[k]); });
      items.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
      return { items: items, count: items.length };
    });
  }
  function getExtValue(area, key) {
    return csCall(csArea(area).get, [key]).then(function (obj) {
      if (!obj || !(key in obj)) throw new Error('键不存在：' + key);
      return csText(obj[key]);
    });
  }
  function setExtValue(area, key, valueText) {
    var v;
    try { v = JSON.parse(valueText); } catch (e) { v = valueText; }
    var payload = {};
    payload[key] = v;
    return csCall(csArea(area).set, [payload]).catch(function (e) {
      var m = String(e.message || e);
      if (/QUOTA_BYTES|quota/i.test(m)) {
        throw new Error(area === 'sync'
          ? '写入失败：storage.sync 配额超限（单条 8KB / 总计 100KB）'
          : '写入失败：storage.local 配额超限');
      }
      throw e;
    });
  }

  /* ---- IndexedDB ---- */
  function idbOpen(name) {
    return new Promise(function (res, rej) {
      var r;
      try { r = indexedDB.open(name); } catch (e) { rej(e); return; }
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('打开数据库失败')); };
      r.onblocked = function () { rej(new Error('数据库被阻塞：请关闭占用该数据库的其他连接')); };
    });
  }
  function listStores(db) {
    var names = Array.prototype.slice.call(db.objectStoreNames || []);
    return names.map(function (n) {
      var st = db.transaction(n, 'readonly').objectStore(n);
      return {
        name: n,
        keyPath: st.keyPath === null ? null : st.keyPath,
        autoIncrement: !!st.autoIncrement,
        indexes: Array.prototype.slice.call(st.indexNames || []),
        count: -1
      };
    });
  }
  function countOf(db, sn) {
    return new Promise(function (res) {
      try {
        var r = db.transaction(sn, 'readonly').objectStore(sn).count();
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(-1); };
      } catch (e) { res(-1); }
    });
  }
  function openAndDescribe(name) {
    return idbOpen(name).then(function (db) {
      var info = { name: name, version: db.version, stores: listStores(db) };
      var chain = Promise.resolve();
      info.stores.forEach(function (si) {
        chain = chain.then(function () {
          return countOf(db, si.name).then(function (c) { si.count = c; });
        });
      });
      return chain.then(function () { db.close(); return info; });
    });
  }
  function listIDB() {
    var supported = hasIDB && typeof indexedDB.databases === 'function';
    if (!supported) return Promise.resolve({ supported: false, dbs: [] });
    return indexedDB.databases().then(function (list) {
      var out = [], chain = Promise.resolve();
      (list || []).forEach(function (d) {
        chain = chain.then(function () {
          return openAndDescribe(d.name).then(function (i) { out.push(i); })
            .catch(function (e) { out.push({ name: d.name, version: d.version, stores: [], error: String(e.message || e) }); });
        });
      });
      return chain.then(function () {
        out.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
        return { supported: true, dbs: out };
      });
    });
  }
  function readStore(dbName, storeName, limit) {
    var lim = limit || 300;
    return idbOpen(dbName).then(function (db) {
      return new Promise(function (res, rej) {
        if (!db.objectStoreNames.contains || !db.objectStoreNames.contains(storeName)) {
          db.close(); rej(new Error('对象仓库不存在：' + storeName)); return;
        }
        var tx = db.transaction(storeName, 'readonly');
        var st = tx.objectStore(storeName);
        var total = -1, countReq = st.count();
        countReq.onsuccess = function () { total = countReq.result; };
        var items = [], req = st.openCursor();
        req.onsuccess = function () {
          var c = req.result;
          if (!c || items.length >= lim) {
            var kp = st.keyPath === null ? null : st.keyPath;
            db.close();
            res({ keyPath: kp, total: total, count: items.length, limited: total > items.length, items: items });
            return;
          }
          var t = toText(c.value);
          items.push({ key: toText(c.key), keyValue: c.key, value: t.length > 300 ? t.slice(0, 300) : t, size: t.length, truncated: t.length > 300 });
          c.continue();
        };
        req.onerror = function () { db.close(); rej(req.error || new Error('游标读取失败')); };
      });
    });
  }
  function putRecord(db, sn, text) {
    var v;
    try { v = JSON.parse(text); } catch (e) { v = text; }
    return idbOpen(db).then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(sn, 'readwrite');
        var r = tx.objectStore(sn).put(v);
        r.onsuccess = function () { d.close(); res({ key: toText(r.result) }); };
        r.onerror = function () { d.close(); rej(r.error || new Error('写入失败')); };
        tx.onabort = function () { d.close(); rej(tx.error || new Error('事务中止')); };
      });
    });
  }
  function delRecord(db, sn, key) {
    return idbOpen(db).then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(sn, 'readwrite');
        var r = tx.objectStore(sn).delete(key);
        r.onsuccess = function () { d.close(); res({ ok: true }); };
        r.onerror = function () { d.close(); rej(r.error || new Error('删除失败')); };
      });
    });
  }
  function clearStore(db, sn) {
    return idbOpen(db).then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(sn, 'readwrite');
        var r = tx.objectStore(sn).clear();
        r.onsuccess = function () { d.close(); res({ ok: true }); };
        r.onerror = function () { d.close(); rej(r.error || new Error('清空失败')); };
      });
    });
  }

  /* ---- 统一入口 ---- */
  function loadList() {
    var s = src();
    if (!s.cap) return Promise.resolve({ items: [], count: 0 });
    if (s.id === 'local' || s.id === 'session') return readStorage(s.id);
    if (s.id === 'cookies') return readCookies();
    if (s.id === 'extLocal' || s.id === 'extSync') return readExtStorage(s.area);
    if (s.id === 'idb') return listIDB().then(function (r) {
      state.idb.dbs = r.dbs || [];
      state.idb.supported = r.supported !== false;
      renderIDB(); updateStat();
      return { items: [] };
    });
    return Promise.resolve({ items: [] });
  }
  function readFull(item) {
    var s = src();
    if (!item.truncated) return Promise.resolve(item.value || '');
    if (s.id === 'local' || s.id === 'session') return getItem(s.id, item.keyValue).then(function (r) { return r.value; });
    if (s.id === 'extLocal' || s.id === 'extSync') return getExtValue(s.area, item.keyValue);
    return Promise.resolve(item.value);
  }
  function writeItem(key, valueText, opts) {
    var s = src();
    if (s.id === 'local' || s.id === 'session') {
      var st = storeOf(s.id);
      var ex = st.getItem(key) !== null;
      st.setItem(key, String(valueText));
      return Promise.resolve({ existed: ex });
    }
    if (s.id === 'cookies') return setCookieRaw(key, valueText, opts);
    if (s.id === 'extLocal' || s.id === 'extSync') return setExtValue(s.area, key, valueText);
    return putRecord(state.idb.db, state.idb.store, valueText);
  }
  function removeItem(key, item) {
    var s = src();
    if (s.id === 'local' || s.id === 'session') {
      storeOf(s.id).removeItem(key);
      return Promise.resolve({ ok: true });
    }
    if (s.id === 'cookies') return delCookieRaw(key, item && item.meta && item.meta.path, item && item.meta && item.meta.domain);
    if (s.id === 'extLocal' || s.id === 'extSync') return csCall(csArea(s.area).remove, [key]);
    return delRecord(state.idb.db, state.idb.store, item.keyValue);
  }
  function clearCurrent() {
    var s = src();
    if (s.id === 'local' || s.id === 'session') {
      var st = storeOf(s.id), n = st.length;
      st.clear();
      return Promise.resolve({ count: n });
    }
    if (s.id === 'cookies') {
      var all = state.items.slice(), chain = Promise.resolve();
      all.forEach(function (it) {
        chain = chain.then(function () {
          return delCookieRaw(it.keyValue, it.meta && it.meta.path, it.meta && it.meta.domain).catch(function () { });
        });
      });
      return chain.then(function () { return { count: all.length }; });
    }
    if (s.id === 'extLocal' || s.id === 'extSync') {
      var n = state.items.length;
      return csCall(csArea(s.area).clear, []).then(function () { return { count: n }; });
    }
    return clearStore(state.idb.db, state.idb.store);
  }
  function keyExists(k) {
    return state.items.some(function (i) { return String(i.key) === String(k); });
  }

  /* =========================================================================
   * 内部键识别：浏览器 / 框架 / 统计 SDK 自己写入的键，不是业务数据
   * 默认仍显示，但打上「内部」标记，可一键隐藏（工具栏 ⚙ 按钮）
   * ======================================================================= */
  var INTERNAL_PATTERNS = [
    /^__.*__$/,                                   // __dunder__ 约定俗成的内部键
    /_DEVTOOLS_/i, /^devtools/i,                  // React / Redux / Vue DevTools
    /^(_ga|_gid|_gcl|AMP_|amplitude_|mixpanel|_mp_)/i,   // Google Analytics / Amplitude / Mixpanel
    /^(_fbp|_fbc|_hj|_hjid|_hjs|_tt_|_clck|_uetsid|_uetvid)/i,  // 广告与热图 SDK
    /^(workbox-|swrcache|precache|runtime-caching)/i,    // Service Worker 缓存
    /^(sentry|bugsnag|rollbar)/i,                 // 错误监控
    /^(persist:|reduxPersist|i18next)/i,          // 状态持久化框架
    /^(OT_|SAPISID|VISITOR_INFO|NID|SIDCC)/i,     // 浏览器/Google 账号侧写入
    /^(_sm_|__SM_)/i                              // 本脚本自身
  ];
  function isInternalKey(k) {
    k = String(k == null ? '' : k);
    for (var i = 0; i < INTERNAL_PATTERNS.length; i++) if (INTERNAL_PATTERNS[i].test(k)) return true;
    return false;
  }
  function markInternal(items) {
    (items || []).forEach(function (it) { it.internal = isInternalKey(it.key); });
    return items;
  }
  function internalCount() {
    return state.items.filter(function (i) { return i.internal; }).length;
  }

  /* =========================================================================
   * 渲染
   * ======================================================================= */
  function renderTabs() {
    $('tabs').innerHTML = SOURCES.map(function (s) {
      var c = s.id === 'idb' ? '' : '<span class="cnt">' + (state.counts[s.id] || 0) + '</span>';
      return '<div class="tab' + (s.id === state.source ? ' active' : '') + (s.cap ? '' : ' off') +
        '" data-src="' + s.id + '" title="' + (s.cap ? '' :
          (s.id === 'idb' ? '当前页面无 IndexedDB' :
            (s.area ? '当前页面未暴露 chrome.storage（仅扩展页面可用）' : '当前页面不可用'))) + '">' +
        esc(s.label) + c + '</div>';
    }).join('');
  }
  function badgeHtml(it) {
    var o = '';
    if (it.internal) o += '<span class="badge int" title="浏览器 / 框架内部键，非业务数据">内部</span>';
    if (src().id === 'cookies' && it.meta) {
      if (it.meta.httpOnly) o += '<span class="badge http">HttpOnly</span>';
      if (it.meta.secure) o += '<span class="badge sec">Secure</span>';
      if (it.meta.session) o += '<span class="badge sess">Session</span>';
    }
    if (it.size !== undefined) o += '<span class="badge">' + fmtSize(it.size) + '</span>';
    return o;
  }
  function rowHtml(it, i) {
    return '<div class="row' + (it.internal ? ' is-internal' : '') + '" data-i="' + i + '">' +
      '<div class="col-key"><span class="k">' + esc(preview(it.key, 300)) + '</span><span>' + badgeHtml(it) + '</span></div>' +
      '<div class="col-val" data-act="view" title="点击查看完整内容"><code>' + esc(preview(it.value, 400)) + '</code></div>' +
      '<div class="col-ops">' +
      '<button class="icon-btn" data-act="view" title="详情">⋯</button>' +
      '<button class="icon-btn" data-act="edit" title="编辑">✎</button>' +
      '<button class="icon-btn" data-act="copy" title="复制">⧉</button>' +
      '<button class="icon-btn del" data-act="del" title="删除">✕</button></div></div>';
  }
  function renderRows() {
    if (state.source === 'idb') return;
    $('rows').innerHTML = state.filtered.map(rowHtml).join('');
    var e = $('empty');
    e.classList.toggle('hidden', state.filtered.length > 0);
    e.textContent = state.items.length === 0 ? '暂无数据' : '没有匹配「' + ($('search').value || '') + '」的条目';
  }
  function renderIDB() {
    $('listView').classList.toggle('hidden', state.source === 'idb');
    $('idbView').classList.toggle('hidden', state.source !== 'idb');
    if (state.source !== 'idb') return;
    var notice = $('idbNotice');
    if (!state.idb.supported) {
      notice.classList.remove('hidden');
      notice.innerHTML = (hasIDB ? '当前浏览器不支持 <code>indexedDB.databases()</code> 自动枚举' : '当前页面无 IndexedDB') +
        '，可手动输入数据库名打开：<div style="display:flex;gap:6px;margin-top:6px">' +
        '<input id="idbNameInput" type="text" placeholder="例如 my-database" style="flex:1;padding:5px 8px;background:#101216;border:1px solid #2c313b;border-radius:6px;color:#e6e9ef">' +
        '<button class="btn" id="btnIdbOpen">打开</button></div>';
      $('btnIdbOpen').addEventListener('click', function () {
        var n = $('idbNameInput').value.trim();
        if (!n) { toast('请输入数据库名', 'warn'); return; }
        openAndDescribe(n).then(function (info) {
          state.idb.dbs = state.idb.dbs.filter(function (d) { return d.name !== n; }).concat([info]);
          renderIDB(); toast('已打开数据库 ' + n, 'ok');
        }).catch(function (e) { toast('打开失败：' + e.message, 'err'); });
      });
    } else notice.classList.add('hidden');

    var crumb = $('idbCrumb');
    if (state.idb.view === 'store') {
      crumb.classList.remove('hidden');
      $('idbCrumbText').textContent = state.idb.db + ' › ' + state.idb.store +
        '（keyPath: ' + (state.idb.keyPath === null || state.idb.keyPath === undefined ? '无 / out-of-line' : JSON.stringify(state.idb.keyPath)) +
        '，共 ' + state.idb.total + ' 条）';
      $('dbList').innerHTML = '';
      $('idbRows').innerHTML = state.filtered.map(rowHtml).join('');
      $('idbEmpty').classList.toggle('hidden', state.filtered.length > 0);
    } else {
      crumb.classList.add('hidden');
      $('idbRows').innerHTML = '';
      $('idbEmpty').classList.add('hidden');
      var dbs = state.idb.dbs;
      $('dbList').innerHTML = !dbs.length ? '<div class="empty">当前页面没有检测到 IndexedDB 数据库</div>' :
        dbs.map(function (db, di) {
          var stores = (db.stores || []).map(function (st, si) {
            return '<div class="store-row"><span class="sname">' + esc(st.name) + '</span>' +
              '<span class="smeta">keyPath: ' + esc(st.keyPath === null || st.keyPath === undefined ? '—' : JSON.stringify(st.keyPath)) +
              (st.autoIncrement ? ' · 自增' : '') + ' · 索引 ' + (st.indexes || []).length + ' 个 · ' +
              esc(st.count >= 0 ? st.count + ' 条' : '—') + '</span><span class="spacer"></span>' +
              '<button class="btn small" data-act="open" data-db="' + di + '" data-store="' + si + '">查看</button>' +
              '<button class="btn small danger" data-act="cs" data-db="' + di + '" data-store="' + si + '">清空</button></div>';
          }).join('');
          return '<div class="db-card"><div class="db-head"><span class="dbname">' + esc(db.name) + '</span>' +
            '<span class="ver">v' + esc(db.version) + '</span><span class="spacer"></span>' +
            '<span class="ver">' + (db.stores || []).length + ' 个仓库</span>' +
            (db.error ? '<span class="ver" style="color:#ff8187">' + esc(db.error) + '</span>' : '') +
            '<button class="btn small" data-act="rd" data-db="' + di + '">↻</button></div>' +
            (stores || '<div class="store-row smeta">无对象仓库</div>') + '</div>';
        }).join('');
    }
  }
  function updateStat() {
    var el = $('stat');
    if (state.source === 'idb' && state.idb.view !== 'store') { el.textContent = state.idb.dbs.length + ' 个数据库'; return; }
    var t = 0;
    state.items.forEach(function (i) { t += i.size || 0; });
    var txt = '共 ' + state.items.length + ' 条 · ' + fmtSize(t);
    if (state.filtered.length !== state.items.length) txt += ' · 筛出 ' + state.filtered.length + ' 条';
    var ic = internalCount();
    if (ic) txt += state.hideInternal ? '（已隐藏 ' + ic + ' 条内部键）' : '（含 ' + ic + ' 条内部键）';
    el.textContent = txt;
    if (typeof updateBadge === 'function') updateBadge();
  }
  function applyFilter() {
    var q = ($('search').value || '').trim().toLowerCase();
    state.filtered = state.items.filter(function (i) {
      if (state.hideInternal && i.internal) return false;
      if (!q) return true;
      return String(i.key == null ? '' : i.key).toLowerCase().indexOf(q) >= 0 ||
        String(i.value == null ? '' : i.value).toLowerCase().indexOf(q) >= 0;
    });
  }
  function applyItems(items) {
    state.items = markInternal(items) || [];
    state.counts[state.source] = state.items.length;
    applyFilter(); renderRows(); renderTabs(); updateStat();
  }
  function reload(quiet) {
    $('btnRefresh').disabled = true;
    var p = (state.source === 'idb' && state.idb.view === 'store') ?
      readStore(state.idb.db, state.idb.store, 300).then(function (r) {
        state.idb.keyPath = r.keyPath; state.idb.total = r.total; state.idb.view = 'store';
        state.items = markInternal(r.items) || []; state.counts.idb = r.total || 0;
        applyFilter(); renderIDB(); renderRows(); updateStat();
        if (r.limited) toast('仓库共 ' + r.total + ' 条，仅加载前 ' + r.count + ' 条', 'warn');
      }) : loadList().then(function (r) { applyItems(r.items); });
    return p.then(function () {
      $('btnRefresh').disabled = false;
      if (!quiet) toast('已刷新', 'ok');
    }).catch(function (e) {
      $('btnRefresh').disabled = false;
      toast(e.message || '加载失败', 'err');
    });
  }

  /* =========================================================================
   * 弹窗
   * ======================================================================= */
  var stack = [];
  function openModal(o) {
    var root = $('modalRoot');
    root.classList.remove('hidden');
    var w = document.createElement('div');
    w.className = 'modal';
    w.innerHTML = '<div class="modal-head"><span>' + esc(o.title || '') + '</span><button class="btn tiny x">✕</button></div>' +
      '<div class="modal-body"></div><div class="modal-foot"></div>';
    var body = w.querySelector('.modal-body'), foot = w.querySelector('.modal-foot');
    body.innerHTML = o.body || '';
    foot.innerHTML = o.footer || '';
    root.innerHTML = '';
    root.appendChild(w);
    var m = {
      body: body, foot: foot, onSave: null,
      close: function () {
        var i = stack.indexOf(m);
        if (i >= 0) stack.splice(i, 1);
        if (!stack.length) root.classList.add('hidden');
        if (w.parentNode) w.parentNode.removeChild(w);
      }
    };
    w.querySelector('.x').addEventListener('click', m.close);
    root.onclick = function (e) { if (e.target === root) m.close(); };
    stack.push(m);
    if (o.onReady) o.onReady(m);
    return m;
  }
  function confirmModal(title, html, okText, onOk) {
    openModal({
      title: title, body: html,
      footer: '<span class="spacer"></span><button class="btn" data-c="1">取消</button><button class="btn danger" data-ok="1">' + esc(okText || '确认') + '</button>',
      onReady: function (m) {
        m.foot.querySelector('[data-c]').addEventListener('click', m.close);
        m.foot.querySelector('[data-ok]').addEventListener('click', function () { m.close(); onOk(); });
      }
    });
  }

  function openViewer(item) {
    openModal({
      title: '⋯ 详情查看器',
      body: '<div class="kv" id="vKey"></div><div class="viewer" id="vBody">加载中…</div><div class="hint" id="vMeta" style="margin-top:6px"></div>',
      footer: '<button class="btn" data-fmt="1">格式化 JSON</button><button class="btn" data-min="1">压缩</button>' +
        '<button class="btn" data-copy="1">复制</button><span class="spacer"></span>' +
        (src().cap ? '<button class="btn primary" data-edit="1">编辑</button>' : '') +
        '<button class="btn" data-c="1">关闭 (Esc)</button>',
      onReady: function (m) {
        var full = '';
        $('vKey').textContent = 'Key: ' + preview(String(item.key), 200);
        readFull(item).then(function (v) {
          full = v;
          $('vBody').textContent = v;
          $('vMeta').textContent = '长度 ' + v.length + ' 字符 · ' + fmtSize(v.length);
        }).catch(function (e) { $('vBody').textContent = '读取失败：' + e.message; });
        m.foot.querySelector('[data-fmt]').addEventListener('click', function () {
          try { $('vBody').textContent = JSON.stringify(JSON.parse(full), null, 2); } catch (e) { toast('不是合法 JSON', 'warn'); }
        });
        m.foot.querySelector('[data-min]').addEventListener('click', function () {
          try { $('vBody').textContent = JSON.stringify(JSON.parse(full)); } catch (e) { toast('不是合法 JSON', 'warn'); }
        });
        m.foot.querySelector('[data-copy]').addEventListener('click', function () {
          copyText($('vBody').textContent).then(function () { toast('已复制', 'ok'); });
        });
        var eb = m.foot.querySelector('[data-edit]');
        if (eb) eb.addEventListener('click', function () { m.close(); openEditor(item); });
        m.foot.querySelector('[data-c]').addEventListener('click', m.close);
      }
    });
  }

  function validateJSON(t) {
    t = (t || '').trim();
    if (!t) return { state: 'info', msg: '空值' };
    if (/^[[{]/.test(t)) {
      try { JSON.parse(t); return { state: 'ok', msg: '✓ 合法 JSON' }; }
      catch (e) { return { state: 'bad', msg: '✗ JSON 语法错误：' + e.message }; }
    }
    if (/^("|-?\d|true|false|null)/.test(t)) {
      try { JSON.parse(t); return { state: 'ok', msg: '✓ 合法 JSON' }; }
      catch (e) { return { state: 'info', msg: '纯文本（非 JSON），将原样保存' }; }
    }
    return { state: 'info', msg: '纯文本（非 JSON），将原样保存' };
  }

  function openEditor(item) {
    var s = src();
    if (!s.cap) { toast('该数据源在页面上下文不可访问，请使用扩展版', 'warn'); return; }
    var isNew = !item;
    var isCookie = s.id === 'cookies';
    var isIDB = s.id === 'idb';
    var meta = (item && item.meta) || {};
    var body = '<div class="field"><label>Key' + (isIDB ? '（由值中的 keyPath 决定）' : '') + '</label>' +
      '<input type="text" id="eKey" ' + (isIDB ? 'disabled' : '') + ' value="' + esc(isNew ? '' : String(item.key)) + '" spellcheck="false"></div>' +
      '<div class="field"><label>Value</label><textarea id="eVal" rows="11" spellcheck="false"></textarea>' +
      '<div class="json-state" id="eState"></div></div>';
    if (isCookie) {
      body += '<div class="field"><label>Cookie 属性</label><div class="grid2">' +
        '<input type="text" id="eDomain" placeholder="domain（留空=当前 host）" value="' + esc(meta.domain || '') + '">' +
        '<input type="text" id="ePath" placeholder="path（默认 /）" value="' + esc(meta.path || '/') + '"></div>' +
        '<div class="grid3" style="margin-top:8px">' +
        '<label class="checkline"><input type="checkbox" id="eSecure"> Secure</label>' +
        '<label class="checkline"><input type="checkbox" id="eHttp" disabled> HttpOnly</label>' +
        '<select id="eSame"><option value="">SameSite 默认</option>' +
        ['lax', 'strict', 'none'].map(function (v) { return '<option value="' + v + '">' + v + '</option>'; }).join('') +
        '</select></div>' +
        '<div style="margin-top:8px"><input type="text" id="eExp" placeholder="过期时间戳（Unix 秒，留空=会话级）"></div>' +
        '<div class="hint" style="margin-top:6px">页面上下文无法设置 HttpOnly（浏览器安全限制）；若存在同名 HttpOnly Cookie，写入会被忽略或产生影子 Cookie。</div></div>';
    }
    if (isIDB) {
      body += '<div class="hint">值需为合法 JSON 对象' +
        (state.idb.keyPath === null || state.idb.keyPath === undefined ? '（该仓库无 keyPath 或自增）。' :
          '，需包含 keyPath 字段 <code>' + esc(JSON.stringify(state.idb.keyPath)) + '</code>。') + '</div>';
    }
    openModal({
      title: (isNew ? '新增' : '✎ 编辑') + ' · ' + s.label,
      body: body,
      footer: '<button class="btn" data-fmt="1">格式化</button><button class="btn" data-min="1">压缩</button>' +
        '<span class="spacer"></span><button class="btn" data-c="1">取消 (Esc)</button>' +
        '<button class="btn primary" data-ok="1">保存 (Ctrl+Enter)</button>',
      onReady: function (m) {
        var ta = $('eVal'), st = $('eState'), okBtn = m.foot.querySelector('[data-ok]');
        function refresh() {
          var r = validateJSON(ta.value);
          st.className = 'json-state ' + r.state;
          st.textContent = r.msg;
          okBtn.disabled = r.state === 'bad';
        }
        ta.addEventListener('input', refresh);
        if (isNew) ta.value = isIDB ? idbTemplate() : '';
        else readFull(item).then(function (v) { ta.value = v; refresh(); }).catch(function () { ta.value = item.value || ''; refresh(); });
        refresh();
        m.foot.querySelector('[data-fmt]').addEventListener('click', function () {
          try { ta.value = JSON.stringify(JSON.parse(ta.value), null, 2); refresh(); } catch (e) { toast('不是合法 JSON', 'warn'); }
        });
        m.foot.querySelector('[data-min]').addEventListener('click', function () {
          try { ta.value = JSON.stringify(JSON.parse(ta.value)); refresh(); } catch (e) { toast('不是合法 JSON', 'warn'); }
        });
        m.foot.querySelector('[data-c]').addEventListener('click', m.close);
        m.onSave = function () {
          if (okBtn.disabled) return;
          var key = $('eKey') ? $('eKey').value : '';
          var val = ta.value;
          var opts = {};
          if (isCookie) {
            opts.domain = $('eDomain').value.trim() || undefined;
            opts.path = $('ePath').value.trim() || '/';
            opts.secure = $('eSecure').checked;
            opts.sameSite = $('eSame').value || undefined;
            opts.expirationDate = parseInt($('eExp').value.trim(), 10) || undefined;
          }
          if (isIDB && validateJSON(val).state === 'bad') { toast('JSON 不合法，无法写入', 'err'); return; }
          if (!isIDB && !key) { toast('Key 不能为空', 'warn'); return; }
          function save() {
            writeItem(isIDB ? null : key, val, opts).then(function () {
              m.close(); toast(isNew ? '已新增' : '已保存', 'ok'); reload(true);
            }).catch(function (e) { toast('保存失败：' + e.message, 'err'); });
          }
          if (isNew && !isIDB && keyExists(key)) {
            confirmModal('Key 已存在', '<div class="warnbox">键 <code>' + esc(key) + '</code> 已存在，继续将覆盖原值。</div>', '覆盖写入', save);
          } else if (!isNew && !isIDB && String(item.key) !== key) {
            writeItem(key, val, opts).then(function () { return removeItem(String(item.key), item); })
              .then(function () { m.close(); toast('已保存并改名', 'ok'); reload(true); })
              .catch(function (e) { toast('保存失败：' + e.message, 'err'); });
          } else save();
        };
        okBtn.addEventListener('click', m.onSave);
        setTimeout(function () { (isNew && !isIDB ? $('eKey') : ta).focus(); }, 30);
      }
    });
  }
  function idbTemplate() {
    var kp = state.idb.keyPath;
    if (kp === null || kp === undefined) return '{\n  "data": ""\n}';
    var p = Array.isArray(kp) ? kp : [kp], o = {};
    p.forEach(function (k) { o[k] = ''; });
    return JSON.stringify(o, null, 2);
  }

  /* ---- 导入 ---- */
  function parseImport(text) {
    var d;
    try { d = JSON.parse(text); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
    var out = [];
    function ts(v) { return typeof v === 'string' ? v : (v === undefined ? '' : JSON.stringify(v)); }
    if (Array.isArray(d)) {
      d.forEach(function (o) {
        if (!o || typeof o !== 'object') return;
        if ('key' in o && 'value' in o) out.push({ key: String(o.key), value: ts(o.value) });
        else {
          var ks = Object.keys(o);
          if (ks.length === 1) out.push({ key: ks[0], value: ts(o[ks[0]]) });
          else if (ks.length > 1) out.push({ key: String(o[ks[0]]), value: JSON.stringify(o) });
        }
      });
    } else if (d && typeof d === 'object') {
      Object.keys(d).forEach(function (k) { out.push({ key: k, value: ts(d[k]) }); });
    }
    if (!out.length) throw new Error('未识别到任何键值对');
    return out;
  }
  function openImport() {
    var s = src();
    if (!s.cap) { toast('该数据源不可访问', 'warn'); return; }
    if (s.id === 'idb' && state.idb.view !== 'store') { toast('请先进入对象仓库', 'warn'); return; }
    openModal({
      title: '导入 · ' + s.label,
      body: '<div class="hint" style="margin-bottom:8px">支持 <code>{"k":"v"}</code> 或 <code>[{"key":"k","value":"v"}]</code>。</div>' +
        '<div class="field"><textarea id="iText" rows="8" spellcheck="false" placeholder=\'粘贴 JSON，如 {"theme":"dark"}\'></textarea>' +
        '<div class="json-state" id="iState"></div></div>' +
        '<div class="field"><label>或选择 .json 文件</label><input type="file" id="iFile" accept=".json,.txt"></div>' +
        '<div class="field"><label>键冲突策略</label><select id="iPolicy">' +
        '<option value="overwrite">覆盖同名键</option><option value="skip">跳过同名键</option></select></div>',
      footer: '<span class="spacer"></span><button class="btn" data-c="1">取消</button><button class="btn primary" data-ok="1">开始导入</button>',
      onReady: function (m) {
        var ta = $('iText'), st = $('iState');
        $('iFile').addEventListener('change', function (e) {
          var f = e.target.files && e.target.files[0];
          if (!f) return;
          var fr = new FileReader();
          fr.onload = function () { ta.value = String(fr.result); check(); };
          fr.readAsText(f, 'utf-8');
        });
        function check() {
          try { var l = parseImport(ta.value); st.className = 'json-state ok'; st.textContent = '✓ 解析成功，共 ' + l.length + ' 条'; }
          catch (e) { st.className = 'json-state bad'; st.textContent = '✗ ' + e.message; }
        }
        ta.addEventListener('input', check);
        m.foot.querySelector('[data-c]').addEventListener('click', m.close);
        m.foot.querySelector('[data-ok]').addEventListener('click', function () {
          var es;
          try { es = parseImport(ta.value); } catch (e) { toast(e.message, 'err'); return; }
          var pol = $('iPolicy').value;
          m.close();
          runImport(es, pol);
        });
      }
    });
  }
  function runImport(es, pol) {
    var a = 0, u = 0, sk = 0, f = 0, chain = Promise.resolve();
    es.forEach(function (e) {
      chain = chain.then(function () {
        var ex = keyExists(e.key);
        if (ex && pol === 'skip') { sk++; return; }
        return writeItem(e.key, e.value).then(function () { ex ? u++ : a++; }).catch(function () { f++; });
      });
    });
    chain.then(function () {
      toast('导入完成：新增 ' + a + '，覆盖 ' + u + '，跳过 ' + sk + (f ? '，失败 ' + f : ''), f ? 'warn' : 'ok');
      reload(true);
    });
  }

  /* ---- 导出 ---- */
  function buildExport(fmt, onlyFiltered) {
    var list = onlyFiltered ? state.filtered : state.items;
    return Promise.all(list.map(function (i) { return readFull(i).catch(function () { return i.value || ''; }); }))
      .then(function (vals) {
        var pairs = list.map(function (it, i) {
          var v = vals[i], p;
          try { p = JSON.parse(v); } catch (e) { p = v; }
          return { key: String(it.key), value: p, raw: v };
        });
        if (fmt === 'json') {
          var o = {};
          pairs.forEach(function (p) { o[p.key] = p.value; });
          return { text: JSON.stringify(o, null, 2), mime: 'application/json', ext: 'json' };
        }
        if (fmt === 'text') {
          return { text: pairs.map(function (p) { return p.key + '=' + p.raw; }).join('\n'), mime: 'text/plain', ext: 'txt' };
        }
        var rows = ['key,value'];
        pairs.forEach(function (p) {
          rows.push('"' + String(p.key).replace(/"/g, '""') + '","' + String(p.raw).replace(/"/g, '""') + '"');
        });
        return { text: rows.join('\n'), mime: 'text/csv', ext: 'csv' };
      });
  }
  function openExport() {
    var s = src();
    if (s.id === 'idb' && state.idb.view !== 'store') { toast('请先进入对象仓库', 'warn'); return; }
    if (!state.items.length) { toast('当前没有数据可导出', 'warn'); return; }
    openModal({
      title: '导出 · ' + s.label,
      body: '<div class="field"><label>格式</label><div class="radio-row">' +
        '<label><input type="radio" name="fmt" value="json" checked> JSON</label>' +
        '<label><input type="radio" name="fmt" value="text"> key=value</label>' +
        '<label><input type="radio" name="fmt" value="csv"> CSV</label></div></div>' +
        '<div class="field"><label class="checkline"><input type="checkbox" id="xOnly" checked> 仅导出筛选结果（' +
        state.filtered.length + ' / ' + state.items.length + ' 条）</label></div>' +
        '<div class="field"><label>预览</label><textarea id="xPreview" rows="9" readonly spellcheck="false"></textarea></div>',
      footer: '<span class="spacer"></span><button class="btn" data-c="1">取消</button>' +
        '<button class="btn" data-copy="1">复制</button><button class="btn primary" data-ok="1">下载文件</button>',
      onReady: function (m) {
        var ta = $('xPreview');
        function fmt() { var r = m.body.querySelector('input[name=fmt]:checked'); return r ? r.value : 'json'; }
        function refresh() {
          ta.value = '生成中…';
          buildExport(fmt(), $('xOnly').checked).then(function (r) {
            ta.value = r.text.length > 6000 ? r.text.slice(0, 6000) + '\n…（预览已截断，下载为完整内容）' : r.text;
          }).catch(function (e) { ta.value = '生成失败：' + e.message; });
        }
        Array.prototype.forEach.call(m.body.querySelectorAll('input'), function (i) { i.addEventListener('change', refresh); });
        refresh();
        m.foot.querySelector('[data-c]').addEventListener('click', m.close);
        m.foot.querySelector('[data-copy]').addEventListener('click', function () {
          buildExport(fmt(), $('xOnly').checked).then(function (r) {
            copyText(r.text).then(function () { toast('已复制 ' + fmtSize(r.text.length), 'ok'); });
          });
        });
        m.foot.querySelector('[data-ok]').addEventListener('click', function () {
          buildExport(fmt(), $('xOnly').checked).then(function (r) {
            var h = (location.hostname || 'page').replace(/[^\w.-]/g, '_');
            download('storage-' + state.source + '-' + h + '.' + r.ext, r.text, r.mime);
            toast('已导出', 'ok');
          });
        });
      }
    });
  }

  /* =========================================================================
   * 自检（6 项，按页面上下文能力适配）
   * ======================================================================= */
  function uaInfo() {
    var ua = navigator.userAgent, n = 'Unknown', m;
    if (/Edg\//.test(ua)) n = 'Edge';
    else if (/OPR\//.test(ua)) n = 'Opera';
    else if (/Chrome\//.test(ua)) n = 'Chrome';
    else if (/Firefox\//.test(ua)) n = 'Firefox';
    else if (/Safari\//.test(ua)) n = 'Safari';
    m = ua.match(/(?:Edg|OPR|Chrome|Firefox|Version)\/(\d+)/);
    return n + (m ? ' ' + m[1] : '');
  }
  /* 判断按钮是否处于"用户看不到/点不到"的状态 */
  function fabIssueText() {
    if (!fab) return '按钮未创建';
    if (!fab.isConnected) return '按钮已被页面移除，执行 __SM__.resetPosition() 重建';
    if (fab.classList.contains('away')) return '当前处于隐藏态（移动端面板展开时自动隐藏）';
    var sz = fabSize();
    var r = parseFloat(fab.style.right), l = parseFloat(fab.style.left), b = parseFloat(fab.style.bottom);
    if (!isFinite(r) && !isFinite(l)) return '按钮位置异常，执行 __SM__.resetPosition() 复位';
    var x = isFinite(r) ? window.innerWidth - r - sz : (l || 0);
    var y = isFinite(b) ? window.innerHeight - b - sz : 0;
    if (x < 0 || y < 0 || x > window.innerWidth - sz || y > window.innerHeight - sz) {
      return '按钮落在视口外（' + Math.round(x) + ',' + Math.round(y) + '），执行 __SM__.resetPosition() 复位';
    }
    return '';
  }

  function runDiag() {
    var rows = [], pass = 0, total = 6;
    function R(icon, name, detail, sub) {
      rows.push('<li><span class="diag-ico">' + icon + '</span><span class="diag-name">' + esc(name) +
        '</span><span class="diag-detail">' + detail + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</span></li>');
    }
    // 1 运行环境
    pass++;
    R('✓', '运行环境', '<span class="st-ok">' + esc(uaInfo()) + '</span> · 单文件版（页面上下文）');
    // 2 页面上下文
    var secure = location.protocol === 'https:';
    var internalPage = isBrowserInternalPage();
    pass++;
    R(internalPage ? '!' : '✓', '页面上下文',
      '<span class="' + (internalPage ? 'st-warn' : 'st-ok') + '">' + esc(location.origin || location.href) + '</span> · ' +
      esc(location.protocol.replace(':', '')) + (window.top === window ? ' · 顶层页面' : ' · iframe 内'),
      internalPage ? '浏览器内部页面：无常规 origin，存储读写会被拒绝或为空'
        : (secure ? '' : 'HTTP 站点下 Cookie 的 Secure 属性不可用'));
    // 3 Web Storage
    if (hasLS && hasSS) { pass++; R('✓', 'Web Storage', '<span class="st-ok">可用</span> · localStorage / sessionStorage 均可读写'); }
    else if (hasLS || hasSS) {
      R('!', 'Web Storage', '<span class="st-warn">部分可用</span> · local:' + (hasLS ? '✓' : '✗') + ' session:' + (hasSS ? '✓' : '✗'),
        '可能被浏览器隐私模式或 Cookie 拦截策略禁用');
    } else { R('✗', 'Web Storage', '<span class="st-err">不可用</span>', '页面禁用了 storage（常见于无痕模式或严格隐私设置）'); }
    // 4 IndexedDB
    if (hasIDB) {
      var supportEnum = typeof indexedDB.databases === 'function';
      pass++;
      R('✓', 'IndexedDB', '<span class="st-ok">可用</span> · ' +
        (supportEnum ? '支持自动枚举 databases()' : '<span class="st-warn">不支持 databases()，可手动输入库名</span>'));
    } else { R('✗', 'IndexedDB', '<span class="st-err">不可用</span>'); }
    // 5 Cookie 可见性
    var ck = document.cookie ? document.cookie.split(';').filter(function (s) { return s.trim(); }).length : 0;
    pass++;
    R('!', 'Cookies 可见性', '<span class="st-warn">可见 ' + ck + ' 条</span> · HttpOnly <b>不可见/不可改</b>',
      '页面脚本受安全限制无法读取 HttpOnly；需完整能力请用扩展版（chrome.cookies API）');
    // 6 悬浮按钮可见性（按钮点不动/被挤没时，这里会直接告诉你怎么救）
    var fabIssue = fabIssueText();
    if (!fabIssue) {
      pass++;
      R('✓', '悬浮按钮', '<span class="st-ok">正常显示</span> · 位置 ' +
        (isFinite(parseFloat(fab.style.right)) ? '距右 ' + Math.round(parseFloat(fab.style.right)) + 'px' : '距左 ' + Math.round(parseFloat(fab.style.left) || 0) + 'px') +
        ' · 距底 ' + Math.round(parseFloat(fab.style.bottom) || 0) + 'px',
        '点不动或看不见？点这里执行 __SM__.resetPosition()');
    } else {
      R('!', '悬浮按钮', '<span class="st-warn">' + fabIssue + '</span>',
        '可在控制台执行 window.__SM__.resetPosition() 复位');
    }

    $('diagList').innerHTML = rows.join('');
    var sum = $('diagSum');
    if (pass === total) { sum.textContent = '全部正常 (' + pass + '/' + total + ')'; sum.className = 'diag-sum st-ok'; }
    else if (pass >= total - 1) { sum.textContent = '基本可用 (' + pass + '/' + total + ')'; sum.className = 'diag-sum st-warn'; }
    else { sum.textContent = '存在问题 (' + pass + '/' + total + ')'; sum.className = 'diag-sum st-err'; }
  }

  /* =========================================================================
   * 事件
   * ======================================================================= */
  function switchSource(id) {
    state.source = id;
    if (id === 'idb') { state.idb.view = 'dbs'; state.items = []; state.filtered = []; }
    if ((id === 'extLocal' || id === 'extSync') && !hasExtStorage) {
      state.items = []; state.filtered = [];
      renderRows(); renderTabs(); updateStat();
      toast('chrome.storage.* 只在暴露了 chrome API 的上下文（如扩展页面）中存在，当前页面访问不到。需要完整能力请用 MV3 扩展版', 'warn');
      return;
    }
    renderTabs(); renderIDB(); reload(true);
  }

  $('tabs').addEventListener('click', function (e) {
    var t = e.target.closest('.tab');
    if (t) switchSource(t.getAttribute('data-src'));
  });
  $('btnRefresh').addEventListener('click', function () { reload(false); });
  $('btnDiag').addEventListener('click', function (e) { e.stopPropagation(); runDiag(); });
  $('diagHead').addEventListener('click', function () { $('diag').classList.toggle('collapsed'); });
  $('btnClose').addEventListener('click', function () { app.classList.add('hidden'); saveOpenState(false); updateFab(); });
  $('btnMax').addEventListener('click', function () { app.classList.toggle('max'); });
  $('search').addEventListener('input', function () {
    applyFilter();
    if (state.source === 'idb') renderIDB(); else renderRows();
    updateStat();
  });
  $('btnAdd').addEventListener('click', function () {
    if (state.source === 'idb' && state.idb.view !== 'store') { toast('请先选择对象仓库', 'warn'); return; }
    openEditor(null);
  });
  $('btnInternal').addEventListener('click', function () {
    state.hideInternal = !state.hideInternal;
    var b = $('btnInternal');
    b.classList.toggle('toggle-on', state.hideInternal);
    b.textContent = state.hideInternal ? '内部 · 已隐藏' : '内部';
    applyFilter();
    if (state.source === 'idb') renderIDB(); else renderRows();
    updateStat();
    toast(state.hideInternal ? '已隐藏 ' + internalCount() + ' 条内部键' : '已显示全部条目（含内部键）', 'ok');
  });
  $('btnImport').addEventListener('click', openImport);
  $('btnExport').addEventListener('click', openExport);
  $('btnClear').addEventListener('click', function () {
    var s = src();
    if (!s.cap) { toast('该数据源不可访问', 'warn'); return; }
    if (s.id === 'idb' && state.idb.view !== 'store') { toast('请先选择对象仓库', 'warn'); return; }
    var n = s.id === 'idb' ? state.idb.total : state.items.length;
    if (!n) { toast('当前没有数据可清空', 'warn'); return; }
    confirmModal('确认清空', '<div class="warnbox">即将清空 <b>' + esc(s.label) + '</b> 的全部 <b>' + n + '</b> 条数据，不可撤销。</div>',
      '确认清空', function () {
        clearCurrent().then(function () {
          toast('已清空 ' + n + ' 条', 'ok');
          if (s.id === 'idb') state.idb.view = 'dbs';
          reload(true);
        }).catch(function (e) { toast('清空失败：' + e.message, 'err'); });
      });
  });

  function rowHandler(e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var row = e.target.closest('.row');
    if (!row) return;
    var it = state.filtered[Number(row.getAttribute('data-i'))];
    if (!it) return;
    var act = b.getAttribute('data-act');
    if (act === 'view') openViewer(it);
    else if (act === 'edit') openEditor(it);
    else if (act === 'copy') readFull(it).then(function (v) { copyText(v).then(function () { toast('已复制 ' + v.length + ' 字符', 'ok'); }); });
    else if (act === 'del') {
      confirmModal('✕ 确认删除', '<div class="warnbox">确定删除 <code>' + esc(preview(String(it.key), 120)) + '</code> ？<br>' +
        '<span style="color:#9aa3b2">值预览：' + esc(preview(String(it.value), 160)) + '</span></div>', '删除', function () {
          removeItem(it.keyValue === undefined ? it.key : it.keyValue, it).then(function () {
            toast('已删除', 'ok'); reload(true);
          }).catch(function (e2) { toast('删除失败：' + e2.message, 'err'); });
        });
    }
  }
  $('rows').addEventListener('click', rowHandler);
  $('idbRows').addEventListener('click', rowHandler);
  $('dbList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var db = state.idb.dbs[Number(b.getAttribute('data-db'))];
    if (!db) return;
    var act = b.getAttribute('data-act');
    if (act === 'open') {
      var st = (db.stores || [])[Number(b.getAttribute('data-store'))];
      if (!st) return;
      readStore(db.name, st.name, 300).then(function (r) {
        state.idb.db = db.name; state.idb.store = st.name;
        state.idb.keyPath = r.keyPath; state.idb.total = r.total; state.idb.view = 'store';
        state.items = markInternal(r.items) || []; state.counts.idb = r.total || 0;
        applyFilter(); renderIDB(); renderRows(); updateStat();
        if (r.limited) toast('仓库共 ' + r.total + ' 条，仅加载前 ' + r.count + ' 条', 'warn');
      }).catch(function (er) { toast('读取失败：' + er.message, 'err'); });
    } else if (act === 'cs') {
      var st2 = (db.stores || [])[Number(b.getAttribute('data-store'))];
      if (!st2) return;
      confirmModal('清空对象仓库', '<div class="warnbox">即将清空 <code>' + esc(db.name) + ' › ' + esc(st2.name) + '</code>。</div>',
        '确认清空', function () {
          clearStore(db.name, st2.name).then(function () { toast('已清空', 'ok'); switchSource('idb'); })
            .catch(function (e2) { toast('清空失败：' + e2.message, 'err'); });
        });
    } else if (act === 'rd') { switchSource('idb'); }
  });
  $('btnIdbBack').addEventListener('click', function () {
    state.idb.view = 'dbs'; state.items = []; state.filtered = [];
    renderIDB(); updateStat();
  });
  $('btnIdbClearStore').addEventListener('click', function () {
    confirmModal('清空对象仓库', '<div class="warnbox">即将清空 <code>' + esc(state.idb.db) + ' › ' + esc(state.idb.store) + '</code>。</div>',
      '确认清空', function () {
        clearStore(state.idb.db, state.idb.store).then(function () { toast('已清空', 'ok'); reload(true); })
          .catch(function (e) { toast('清空失败：' + e.message, 'err'); });
      });
  });

  /* =========================================================================
   * 面板拖动：标题栏（含抓手）按住即可移动，鼠标与触摸都支持
   * · 用 left/top 定位，边界钳制保证面板永远留一部分在视口内
   * · 窄屏（底部 sheet）下拖动会脱离吸附变为自由浮窗，可拖到屏幕任意处
   * · 位置写入 localStorage，下次打开自动恢复
   * · 双击标题栏复位（窄屏则恢复底部吸附）
   * ======================================================================= */
  var PANEL_POS_KEY = '__SM_PANEL_POS__';
  var panelPos = null;   // {left, top} 或 null 表示用默认 / 底部吸附
  try {
    var pp = localStorage.getItem(PANEL_POS_KEY);
    if (pp) {
      var o = JSON.parse(pp);
      if (o && typeof o.left === 'number' && typeof o.top === 'number') panelPos = o;
    }
  } catch (e) { }

  function savePanelPos() {
    try {
      if (panelPos) localStorage.setItem(PANEL_POS_KEY, JSON.stringify(panelPos));
      else localStorage.removeItem(PANEL_POS_KEY);
    } catch (e) { }
  }
  function applyPanelPos() {
    if (!panelPos) {
      // 归位：交回 CSS 默认（桌面右下角 / 窄屏底部吸附）
      app.classList.remove('free');
      app.style.left = ''; app.style.top = ''; app.style.right = ''; app.style.bottom = '';
      return;
    }
    app.classList.add('free');
    app.style.left = panelPos.left + 'px';
    app.style.top = panelPos.top + 'px';
    app.style.right = 'auto';
    app.style.bottom = 'auto';
    clampPanelPos();
  }
  /* 保证面板不会被拖出视口：至少保留 60px 可见，且不允许顶部被拖到负太多 */
  function clampPanelPos() {
    if (!panelPos) return;
    var r = app.getBoundingClientRect();
    var w = r.width || 480, h = r.height || 380;
    var vw = window.innerWidth, vh = window.innerHeight;
    var minVis = 60;
    panelPos.left = Math.max(minVis - w + 20, Math.min(vw - minVis, panelPos.left));
    panelPos.top = Math.max(0, Math.min(vh - minVis, panelPos.top));
    app.style.left = panelPos.left + 'px';
    app.style.top = panelPos.top + 'px';
  }
  function resetPanelPos() {
    panelPos = null;
    savePanelPos();
  applyPanelPos();
  applySheetHeight();
  $('smBarTip').textContent = isNarrow() ? '拖动可移动' : '拖动标题栏移动 · 双击复位';
    toast('面板位置已复位', 'ok');
  }

  var bar = $('smBar'), pDrag = null;
  function panelDragStart(x, y) {
    var r = app.getBoundingClientRect();
    // 先切到 left/top 定位体系，记录当前实际像素位置作为起点
    var startLeft = panelPos ? panelPos.left : r.left;
    var startTop = panelPos ? panelPos.top : r.top;
    pDrag = { x: x, y: y, l: startLeft, t: startTop, moved: false };
  }
  function panelDragMove(x, y, e) {
    if (!pDrag) return;
    var dx = x - pDrag.x, dy = y - pDrag.y;
    if (!pDrag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    if (!pDrag.moved) {
      pDrag.moved = true;
      app.classList.add('dragging');
      if (!panelPos) { app.classList.add('free'); app.style.right = 'auto'; app.style.bottom = 'auto'; }
    }
    panelPos = { left: pDrag.l + dx, top: pDrag.t + dy };
    clampPanelPos();
    if (e && e.cancelable) e.preventDefault();
  }
  function panelDragEnd() {
    if (!pDrag) return;
    var moved = pDrag.moved;
    pDrag = null;
    app.classList.remove('dragging');
    if (moved) {
      clampPanelPos();
      savePanelPos();
    }
  }

  function barHit(e) {
    if (e.target.closest('button')) return false;
    if (app.classList.contains('max')) return false;
    return true;
  }
  bar.addEventListener('mousedown', function (e) {
    if (!barHit(e)) return;
    panelDragStart(e.clientX, e.clientY);
    e.preventDefault();
  });
  document.addEventListener('mousemove', function (e) { panelDragMove(e.clientX, e.clientY, null); });
  document.addEventListener('mouseup', panelDragEnd);
  bar.addEventListener('touchstart', function (e) {
    if (!barHit(e)) return;
    var t = e.touches && e.touches[0];
    if (t) panelDragStart(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches && e.touches[0];
    if (t) panelDragMove(t.clientX, t.clientY, e);
  }, { passive: false });
  document.addEventListener('touchend', panelDragEnd);
  document.addEventListener('touchcancel', panelDragEnd);
  // 双击标题栏复位
  bar.addEventListener('dblclick', function (e) {
    if (e.target.closest('button')) return;
    resetPanelPos();
  });
  var barLastTap = 0;
  bar.addEventListener('click', function (e) {
    if (e.target.closest('button')) return;
    var now = Date.now();
    if (now - barLastTap < 320) { resetPanelPos(); barLastTap = 0; }
    else barLastTap = now;
  });

  // 视口变化时把面板拉回可见区域
  window.addEventListener('resize', function () {
    if (panelPos) { clampPanelPos(); savePanelPos(); }
  });

  /* 快捷键 */
  document.addEventListener('keydown', function (e) {
    var meta = e.ctrlKey || e.metaKey;
    if (meta && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      $('search').focus(); $('search').select();
      return;
    }
    if (e.key === 'Escape') {
      if (stack.length) { e.preventDefault(); stack[stack.length - 1].close(); }
      return;
    }
    if (meta && e.key === 'Enter') {
      var m = stack[stack.length - 1];
      if (m && m.onSave) { e.preventDefault(); m.onSave(); }
    }
  }, true);

  /* =========================================================================
   * 悬浮按钮（FAB）：点击开/关面板，可拖动并记忆位置，显示条目数徽标
   * 支持鼠标与触摸（移动端）：拖动超过阈值不再触发点击，避免误操作
   * ======================================================================= */
  /* ---- 图标：内置 SVG（矢量、清晰、可换色），也支持自定义 ---- */
  function svgIcon(inner, stroke) {
    return '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" ' +
      (stroke
        ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
        : 'fill="currentColor"') + '>' + inner + '</svg>';
  }

  var ICONS = {
    // 数据库（默认：打开面板前）
    db: svgIcon([
      '<ellipse cx="12" cy="5.5" rx="8" ry="3.2"/>',
      '<path d="M4 5.5v6c0 1.77 3.58 3.2 8 3.2s8-1.43 8-3.2v-6"/>',
      '<path d="M4 11.5v6c0 1.77 3.58 3.2 8 3.2s8-1.43 8-3.2v-6"/>'
    ].join('')),
    // 关闭（面板打开后）
    close: svgIcon([
      '<line x1="6" y1="6" x2="18" y2="18"/>',
      '<line x1="18" y1="6" x2="6" y2="18"/>'
    ].join(''), true),
    gear: svgIcon([
      '<circle cx="12" cy="12" r="3.2"/>',
      '<path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.09A1.7 1.7 0 0 0 10.13 3.07V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>'
    ].join(''), true),
    list: svgIcon([
      '<line x1="8" y1="6" x2="21" y2="6"/>', '<line x1="8" y1="12" x2="21" y2="12"/>',
      '<line x1="8" y1="18" x2="21" y2="18"/>', '<circle cx="3.5" cy="6" r="1.2"/>',
      '<circle cx="3.5" cy="12" r="1.2"/>', '<circle cx="3.5" cy="18" r="1.2"/>'
    ].join(''), true),
    layers: svgIcon([
      '<polygon points="12 2 2 7 12 12 22 7 12 2"/>',
      '<polyline points="2 17 12 22 22 17"/>',
      '<polyline points="2 12 12 17 22 12"/>'
    ].join(''), true),
    box: svgIcon([
      '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
      '<polyline points="3.27 6.96 12 12.01 20.73 6.96"/>',
      '<line x1="12" y1="22.08" x2="12" y2="12"/>'
    ].join(''), true),
    terminal: svgIcon([
      '<polyline points="4 17 10 11 4 5"/>', '<line x1="12" y1="19" x2="20" y2="19"/>'
    ].join(''), true),
    search: svgIcon(['<circle cx="11" cy="11" r="7"/>', '<line x1="20" y1="20" x2="16.65" y2="16.65"/>'].join(''), true),
    // 兜底（SVG 不可用时）
    emoji: '',
    emojiClose: '\u2715'
  };

  /* ---- 外部图标库：按「库名:图标名」从 CDN 拉取 SVG 并内联，可用 currentColor 换色 ----
     说明：@grant none 让脚本跑在页面上下文，因此 fetch 受页面 CSP 的 connect-src 约束。
     拉取失败（离线 / 被 CSP 拦截 / 库无此图标）时会自动回退，不会让按钮变空白。 */
  var ICON_CDN = {
    lucide: 'https://unpkg.com/lucide-static@latest/icons/{name}.svg',
    feather: 'https://unpkg.com/feather-icons@4.29.2/dist/icons/{name}.svg',
    bootstrap: 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/icons/{name}.svg',
    heroicons: 'https://unpkg.com/heroicons@2.1.5/24/outline/{name}.svg',
    simple: 'https://cdn.jsdelivr.net/npm/simple-icons@13.0.0/icons/{name}.svg',
    iconify: 'https://api.iconify.design/{name}.svg',      // name 形如 mdi:database
    tabler: 'https://unpkg.com/@tabler/icons@3.12.0/icons/{name}.svg'
  };
  var ICON_CACHE = {};

  function cdnUrl(spec) {
    var i = String(spec).indexOf(':');
    if (i < 0) return null;
    var lib = spec.slice(0, i).toLowerCase();
    var name = spec.slice(i + 1).replace(/^\/+|\.svg$/g, '');
    var tpl = ICON_CDN[lib];
    if (!tpl || !name) return null;
    // iconify 的名字本身含冒号，需要单独处理
    if (lib === 'iconify') {
      var j = spec.indexOf(':', i + 1);
      if (j < 0) return null;
      name = spec.slice(j + 1);
      var prefix = spec.slice(i + 1, j);
      return tpl.replace('{name}', prefix + ':' + name);
    }
    return tpl.replace('{name}', name);
  }
  function isCdnSpec(v) {
    return typeof v === 'string' && v.indexOf(':') > 0 && !!ICON_CDN[v.slice(0, v.indexOf(':')).toLowerCase()];
  }

  /* 把外部 SVG 的硬编码颜色改成 currentColor，才能跟随按钮配色 */
  function recolorSvg(text) {
    var m = text.match(/<svg[\s\S]*?<\/svg>/i);
    var svg = m ? m[0] : text;
    svg = svg.replace(/<svg\s/i, '<svg ');
    // 去掉宽高，交给 CSS 控制
    svg = svg.replace(/\s(?:width|height)="[^"]*"/gi, '');
    svg = svg.replace(/\sclass="[^"]*"/gi, '');
    svg = svg.replace(/fill="(?!none|currentColor)[^"]*"/gi, 'fill="currentColor"');
    svg = svg.replace(/stroke="(?!none|currentColor)[^"]*"/gi, 'stroke="currentColor"');
    // 无 fill 属性的 path 默认黑色，显式补上
    svg = svg.replace(/<(path|circle|rect|ellipse|polygon|line|polyline)\b(?![^>]*\bfill=)(?![^>]*\bstroke=)/gi,
      '<$1 fill="currentColor"');
    if (!/viewBox=/i.test(svg)) svg = svg.replace('<svg ', '<svg viewBox="0 0 24 24" ');
    if (!/xmlns=/i.test(svg)) svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    return svg;
  }

  function fetchText(url) {
    return new Promise(function (res, rej) {
      if (typeof fetch !== 'function') { rej(new Error('当前环境无 fetch')); return; }
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; rej(new Error('超时')); } }, 8000);
      fetch(url, { mode: 'cors', credentials: 'omit' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) {
        if (done) return;
        done = true; clearTimeout(timer); res(t);
      }).catch(function (e) {
        if (done) return;
        done = true; clearTimeout(timer); rej(e);
      });
    });
  }

  /* 加载外部图标：成功返回内联 SVG 字符串，失败返回 null */
  function loadExternalIcon(spec) {
    var url = cdnUrl(spec);
    if (!url) return Promise.resolve(null);
    if (ICON_CACHE[spec]) return Promise.resolve(ICON_CACHE[spec]);
    return fetchText(url).then(function (t) {
      if (!/\<svg/i.test(t)) throw new Error('返回内容不是 SVG');
      var svg = recolorSvg(t);
      ICON_CACHE[spec] = svg;
      return svg;
    }).catch(function () {
      // 内联失败仍可用 <img> 直连（受 img-src 约束，通常比 connect-src 宽松）
      ICON_CACHE[spec] = url;
      return url;
    });
  }

  var iconOpenUser = null, iconCloseUser = null;
  /* 每次设置图标递增；异步拉取回来时比对 token，避免旧请求覆盖新设置 */
  var iconToken = 0;

  function setFabIcon(nameOrHtml, which) {
    /* 任何一次设置都让旧请求作废，包括"恢复默认"这类不含 CDN 的调用 */
    var my = ++iconToken;
    var html = nameOrHtml;
    if (typeof html === 'string' && ICONS[html]) html = ICONS[html];

    // 形如 "库名:图标名" 但库名不在内置表里 —— 明确提示，而不是把它当文本画出来
    if (typeof html === 'string' && html.indexOf(':') > 0 && !isCdnSpec(html) &&
      !/^\s*<svg[\s>]/i.test(html) && !/^(https?:\/\/|data:image\/)/i.test(html)) {
      toast('未知图标库「' + html.slice(0, html.indexOf(':')) + '」，可用：' + Object.keys(ICON_CDN).join(', '), 'warn');
      return;
    }

    // which: 'open' | 'close' | 空=两者都设
    if (which === 'open') iconOpenUser = html;
    else if (which === 'close') iconCloseUser = html;
    else { iconOpenUser = html; iconCloseUser = html; }
    drawFabIcon();

    // 外部图标：先画内置占位，异步拉取完成后再替换
    if (isCdnSpec(html)) {
      loadExternalIcon(html).then(function (got) {
        if (!got) return;
        if (my !== iconToken) return;                 // 期间又被改过，丢弃这次结果
        if (which === 'open') iconOpenUser = got;
        else if (which === 'close') iconCloseUser = got;
        else { iconOpenUser = got; iconCloseUser = got; }
        drawFabIcon();
      });
    }
  }

  function drawFabIcon() {
    if (!fabIcon) return;
    var open = !app.classList.contains('hidden');
    var html = open ? (iconCloseUser || ICONS.close) : (iconOpenUser || ICONS.db);
    if (typeof html !== 'string') return;
    if (/^\s*<svg[\s>]/i.test(html)) {
      fabIcon.innerHTML = html;
      return;
    }
    // CDN 规格但还没拉到：先显示内置默认，不显示空白
    if (isCdnSpec(html)) {
      fabIcon.innerHTML = open ? ICONS.close : ICONS.db;
      return;
    }
    // 图片 URL / data URI：渲染为 img
    if (/^(https?:\/\/|data:image\/|\.\/|\/)/i.test(html.trim())) {
      fabIcon.innerHTML = '<img src="' + esc(html.trim()) + '" alt="" ' +
        'style="width:60%;height:60%;object-fit:contain;pointer-events:none;' +
        'filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))">';
      return;
    }
    // emoji / 纯文本兜底
    fabIcon.innerHTML = '<span class="sm-ico-fallback">' + esc(html) + '</span>';
  }

  var FAB_POS_KEY = '__SM_FAB_POS__';
  var fab = $('smFab');
  var fabIcon = $('smFabIcon');
  var badge = document.createElement('span');
  badge.className = 'sm-badge';
  badge.style.display = 'none';
  fab.appendChild(badge);

  var fabPos = { right: 16, bottom: 16 };
  try {
    var savedPos = localStorage.getItem(FAB_POS_KEY);
    if (savedPos) {
      var sp = JSON.parse(savedPos);
      if (sp && typeof sp.right === 'number' && typeof sp.bottom === 'number') fabPos = sp;
    }
  } catch (e) { }
  function clampPos() {
    fabPos.right = Math.max(4, Math.min(window.innerWidth - 62, fabPos.right));
    fabPos.bottom = Math.max(4, Math.min(window.innerHeight - 62, fabPos.bottom));
  }
  clampPos();
  function applyFabPos() {
    fab.style.left = 'auto';
    fab.style.top = 'auto';
    fab.style.right = fabPos.right + 'px';
    fab.style.bottom = fabPos.bottom + 'px';
  }
  applyFabPos();
  function saveFabPos() {
    try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(fabPos)); } catch (e) { }
  }
  /* 必须返回严格布尔值：若返回 undefined，classList.toggle('away', undefined)
     会退化成无条件来回切换，导致按钮闪烁消失 */
  function isNarrow() {
    var narrow = window.innerWidth <= 768;
    try {
      if (window.matchMedia) narrow = narrow || !!window.matchMedia('(pointer:coarse)').matches;
    } catch (e) { }
    return !!narrow;
  }

  var drag = null, moved = false;
  function dragStart(x, y) {
    drag = { x: x, y: y, r: fabPos.right, b: fabPos.bottom };
    moved = false;
  }
  function dragMove(x, y, e) {
    if (!drag) return;
    var dx = x - drag.x, dy = y - drag.y;
    if (!moved && Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
    moved = true;
    fabPos.right = drag.r - dx;
    fabPos.bottom = drag.b - dy;
    clampPos();
    applyFabPos();
    if (e && e.cancelable) e.preventDefault();
  }
  function dragEnd() {
    if (!drag) return;
    if (moved) {
      var w = window.innerWidth;
      var rect = fab.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      fabPos.right = cx < w / 2 ? Math.max(4, w - rect.width - 8) : 8;
      clampPos();
      applyFabPos();
      saveFabPos();
    }
    drag = null;
    setTimeout(function () { moved = false; }, 0);
  }
  fab.addEventListener('mousedown', function (e) { dragStart(e.clientX, e.clientY); });
  document.addEventListener('mousemove', function (e) { dragMove(e.clientX, e.clientY, null); });
  document.addEventListener('mouseup', dragEnd);
  fab.addEventListener('touchstart', function (e) {
    var t = e.touches && e.touches[0];
    if (t) dragStart(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches && e.touches[0];
    if (t) dragMove(t.clientX, t.clientY, e);
  }, { passive: false });
  document.addEventListener('touchend', dragEnd);

  /* 点击（非拖动）切换面板 */
  fab.addEventListener('click', function () {
    if (moved || drag) return;
    togglePanel();
  });

  var OPEN_STATE_KEY = '__SM_OPEN__';
  function saveOpenState(open) {
    try { localStorage.setItem(OPEN_STATE_KEY, open ? '1' : '0'); } catch (e) { }
  }
  function togglePanel() {
    var willOpen = app.classList.contains('hidden');
    if (willOpen) app.classList.remove('hidden');
    else app.classList.add('hidden');
    saveOpenState(willOpen);
    updateFab();
    if (willOpen) reload(true);
  }
  function updateFab() {
    var open = !app.classList.contains('hidden');
    drawFabIcon();
    fab.classList.toggle('on', open);
    // 移动端面板接近全屏，打开时让按钮淡出，避免遮挡内容
    fab.classList.toggle('away', open && isNarrow());
    if (open && !isNarrow()) {
      // 桌面端：仅在按钮与面板真的重叠时才避让，否则保持原位，避免"按钮跑掉"
      var r = app.getBoundingClientRect();
      var sz = fabSize();
      var fabLeft = window.innerWidth - fabPos.right - sz;
      var fabTop = window.innerHeight - fabPos.bottom - sz;
      var overlap = r.width > 0 && !(fabLeft + sz < r.left || fabLeft > r.right ||
        fabTop + sz < r.top || fabTop > r.bottom);
      if (overlap) {
        var spaceRight = window.innerWidth - r.right;
        if (spaceRight >= sz + 16) {
          setFabSide('right', spaceRight + 12);
        } else {
          setFabSide('left', 12);
        }
      }
    } else if (!open) {
      applyFabPos();
    }
    ensureFabVisible();
  }

  function fabSize() {
    var v = parseFloat(fab.style.getPropertyValue('--sm-fab-size'));
    if (!v) {
      if (fab.classList.contains('xs')) v = 34;
      else if (fab.classList.contains('sm')) v = 42;
      else v = window.innerWidth <= 768 ? 56 : 52;
    }
    return v || 52;
  }
  /* 统一设置水平位置：'right' 表示贴右，'left' 表示贴左 */
  function setFabSide(side, px) {
    var sz = fabSize();
    px = Math.max(4, Math.min(window.innerWidth - sz - 4, Number(px) || 0));
    if (side === 'left') { fab.style.left = px + 'px'; fab.style.right = 'auto'; }
    else { fab.style.right = px + 'px'; fab.style.left = 'auto'; }
  }
  /* 兜底：无论如何都保证按钮落在视口内且可见 */
  function ensureFabVisible() {
    if (fab.classList.contains('away')) return;
    var sz = fabSize();
    var maxX = window.innerWidth - sz - 4;
    var maxY = window.innerHeight - sz - 4;
    var r = parseFloat(fab.style.right), l = parseFloat(fab.style.left), b = parseFloat(fab.style.bottom);
    if (!isFinite(r) && !isFinite(l)) { setFabSide('right', 16); }
    else if (isFinite(r)) {
      if (r < 4 || r > maxX) fab.style.right = Math.max(4, Math.min(maxX, 16)) + 'px';
    } else if (isFinite(l)) {
      if (l < 4 || l > maxX) setFabSide('left', 12);
    }
    if (!isFinite(b) || b < 4 || b > maxY) fab.style.bottom = Math.max(4, Math.min(maxY, 16)) + 'px';
    fab.style.display = 'flex';
    fab.style.visibility = 'visible';
  }
  function updateBadge() {
    if (!badge) return;
    var n = (state.source === 'idb' && state.idb.view !== 'store') ? state.idb.dbs.length : state.items.length;
    if (n > 0) { badge.textContent = n > 99 ? '99+' : String(n); badge.style.display = ''; }
    else badge.style.display = 'none';
  }
  window.addEventListener('resize', function () {
    clampPos();
    applyFabPos();
    applySheetHeight();
    updateFab();
  });

  /* =========================================================================
   * 面板高度：移动端底部 sheet 可拖动调高、下滑收起、双击切档；桌面可拖右下角改大小
   * ======================================================================= */
  var H_KEY = '__SM_H__';
  var H_STEPS = [0.45, 0.72, 0.94];
  var hIndex = 1;
  try {
    var sh0 = localStorage.getItem(H_KEY);
    if (sh0 !== null) hIndex = Math.max(0, Math.min(H_STEPS.length - 1, parseInt(sh0, 10) || 0));
  } catch (e) { }

  function applySheetHeight() {
    if (isNarrow()) {
      app.classList.add('narrow');
      app.style.setProperty('--sm-panel-h', Math.round(window.innerHeight * H_STEPS[hIndex]) + 'px');
    } else {
      app.classList.remove('narrow');
      app.style.removeProperty('--sm-panel-h');
    }
  }
  function saveSheetHeight() {
    try { localStorage.setItem(H_KEY, String(hIndex)); } catch (e) { }
  }
  function cycleSheetHeight() {
    hIndex = (hIndex + 1) % H_STEPS.length;
    applySheetHeight();
    saveSheetHeight();
    toast('面板高度 ' + Math.round(H_STEPS[hIndex] * 100) + '%', 'ok');
  }

  var grip = $('smGrip');
  var gDrag = null;
  function gripStart(x, y, from) {
    var r = app.getBoundingClientRect();
    gDrag = { y: y, h: r.height, from: from, moved: false, dy: 0 };
    grip.classList.add('dragging');
  }
  function gripMove(y, e) {
    if (!gDrag) return;
    var dy = y - gDrag.y;
    gDrag.dy = dy;
    if (Math.abs(dy) > 4) gDrag.moved = true;
    if (!gDrag.moved) return;
    var vh = window.innerHeight;
    var nh = Math.max(Math.round(vh * 0.2), Math.min(vh, gDrag.h - dy));
    app.style.setProperty('--sm-panel-h', nh + 'px');
    if (e && e.cancelable) e.preventDefault();
  }
  function gripEnd() {
    if (!gDrag) return;
    grip.classList.remove('dragging');
    var d = gDrag;
    gDrag = null;
    if (!d.moved) return;
    var vh = window.innerHeight;
    // 向下拖超过 22% 视口高 -> 收起面板（只在移动端生效，桌面无此交互）
    if (isNarrow() && d.dy > vh * 0.22) {
      saveOpenState(false);
      app.classList.add('hidden');
      updateFab();
      toast('已收起面板', 'ok');
      applySheetHeight();
      return;
    }
    var cur = app.getBoundingClientRect().height / vh;
    var best = 0, bd = Infinity;
    for (var i = 0; i < H_STEPS.length; i++) {
      var dd = Math.abs(H_STEPS[i] - cur);
      if (dd < bd) { bd = dd; best = i; }
    }
    hIndex = best;
    applySheetHeight();
    saveSheetHeight();
  }
  grip.addEventListener('mousedown', function (e) { gripStart(e.clientX, e.clientY, 'mouse'); e.preventDefault(); });
  document.addEventListener('mousemove', function (e) { gripMove(e.clientY, null); });
  document.addEventListener('mouseup', gripEnd);
  grip.addEventListener('touchstart', function (e) {
    var t = e.touches && e.touches[0];
    if (t) gripStart(t.clientX, t.clientY, 'touch');
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches && e.touches[0];
    if (t) gripMove(t.clientY, e);
  }, { passive: false });
  document.addEventListener('touchend', gripEnd);
  grip.addEventListener('dblclick', function (e) { e.preventDefault(); cycleSheetHeight(); });
  // 移动端把手双击（部分浏览器 dblclick 不触发，用两次快速点击兜底）
  var lastTap = 0;
  grip.addEventListener('click', function () {
    var now = Date.now();
    if (now - lastTap < 320) { cycleSheetHeight(); lastTap = 0; }
    else lastTap = now;
  });

  /* 桌面：右下角拖动改大小 */
  var rz = $('smResize'), rDrag = null;
  rz.addEventListener('mousedown', function (e) {
    if (app.classList.contains('max') || isNarrow()) return;
    var r = app.getBoundingClientRect();
    rDrag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    e.preventDefault();
    e.stopPropagation();
  });
  document.addEventListener('mousemove', function (e) {
    if (!rDrag) return;
    var w = Math.max(360, Math.min(window.innerWidth - 24, rDrag.w - (e.clientX - rDrag.x)));
    var h = Math.max(260, Math.min(window.innerHeight - 24, rDrag.h - (e.clientY - rDrag.y)));
    app.style.width = w + 'px';
    app.style.height = h + 'px';
  });
  document.addEventListener('mouseup', function () { rDrag = null; });

  /* 折叠按钮：把面板收到只剩标题栏（内容区隐藏），再点展开 */
  var foldKey = '__SM_FOLD__';
  function setFolded(on) {
    app.classList.toggle('folded', on);
    $('btnFold').textContent = on ? '▴' : '▾';
    $('btnFold').title = on ? '展开面板' : '折叠收起面板';
    try { localStorage.setItem(foldKey, on ? '1' : '0'); } catch (e) { }
  }
  $('btnFold').addEventListener('click', function () {
    setFolded(!app.classList.contains('folded'));
  });

  /* =========================================================================
   * 启动
   * ======================================================================= */
  /* 浏览器内置 / 受保护页面（chrome://、edge://、about: 等）：
     这些页面没有常规 origin，存储读写会被拒绝或返回空，需要明确告知 */
  function isBrowserInternalPage() {
    var p = (location.protocol || '').toLowerCase();
    return /^(chrome|edge|about|devtools|view-source|chrome-extension|moz-extension|data|blob):/.test(p);
  }

  $('siteOrigin').textContent = location.origin || location.href;
  $('siteDot').className = 'dot ' + (hasLS || hasIDB ? 'ok' : 'bad');
  $('siteTip').textContent = (location.protocol === 'https:' ? '' : ' · HTTP 站点') +
    (window.top === window ? '' : ' · iframe') +
    (isBrowserInternalPage() ? ' · 浏览器内部页面，存储读写可能不可用' : '');
  if (isBrowserInternalPage()) {
    $('siteDot').className = 'dot bad';
  }
  renderTabs();
  runDiag();
  reload(true);
  drawFabIcon();
  updateFab();
  applySheetHeight();
  // 恢复折叠态
  try { if (localStorage.getItem('__SM_FOLD__') === '1') setFolded(true); } catch (e) { }
  // 移动端空间紧张：自检区默认折叠
  if (isNarrow()) $('diag').classList.add('collapsed');
  // 启动自检：若按钮落在视口外或位置异常，自动复位，避免"按钮不见了"
  if (fabIssueText() && !fab.classList.contains('away')) {
    try { localStorage.removeItem(FAB_POS_KEY); } catch (e) { }
    fabPos = { right: 16, bottom: 16 };
    applyFabPos();
    ensureFabVisible();
  }

  window.__SM__ = {
    version: '1.6.0',
    root: host,
    fab: fab,
    icons: ICONS,
    /* 可用图标库（用于 '库名:图标名' 写法） */
    iconLibs: function () { return Object.keys(ICON_CDN).slice(); },
    /* 预加载外部图标，便于提前发现被 CSP 拦截的情况；返回 Promise<boolean> */
    preloadIcon: function (spec) {
      return loadExternalIcon(spec).then(function (r) { return !!r; },
        function () { return false; });
    },
    /* 自定义图标：传内置名、'库名:图标名'、SVG 字符串、图片 URL 或 emoji */
    setIcon: function (html, which) { setFabIcon(html, which); return this; },
    /* 尺寸：'sm' | 'xs' | null(默认)；也可 setSize(64) 指定像素 */
    setSize: function (v) {
      fab.classList.remove('sm', 'xs');
      if (v === 'sm' || v === 'xs') fab.classList.add(v);
      else if (typeof v === 'number') fab.style.setProperty('--sm-fab-size', v + 'px');
      else fab.style.removeProperty('--sm-fab-size');
      return this;
    },
    /* 若按钮被页面样式/异常位置搞没了，一键复位到右下角并显示 */
    resetPosition: function () {
      try { localStorage.removeItem(FAB_POS_KEY); } catch (e) { }
      fabPos = { right: 16, bottom: 16 };
      // 若按钮被页面脚本移除，重新挂回去
      if (!fab.isConnected) shadow.appendChild(fab);
      fab.classList.remove('away', 'sm', 'xs');
      fab.style.removeProperty('--sm-fab-size');
      fab.style.left = 'auto';
      fab.style.top = 'auto';
      fab.style.display = 'flex';
      fab.style.visibility = 'visible';
      applyFabPos();
      ensureFabVisible();
      updateFab();
      toast('悬浮按钮已复位到右下角', 'ok');
      return this;
    },
    /* 自定义配色：setStyle({bg, bgHover, bgOn, color, border})
       例：恢复蓝色 __SM__.setStyle({bg:'rgba(47,111,224,.7)', bgHover:'rgba(47,111,224,.95)'})
           恢复默认 __SM__.setStyle(null) */
    setStyle: function (o) {
      var map = { bg: '--sm-fab-bg', bgHover: '--sm-fab-bg-hover', bgOn: '--sm-fab-bg-on',
        color: '--sm-fab-color', border: '--sm-fab-border' };
      Object.keys(map).forEach(function (k) {
        if (!o || o[k] === undefined) fab.style.removeProperty(map[k]);
        else fab.style.setProperty(map[k], o[k]);
      });
      return this;
    },
    /* 默认按钮整体不透明（只靠背景 alpha 做通透，保证深色背景下也看得见）。
       调用本方法会启用「整体淡出」效果：空闲 idle、悬停/激活 active（0.2~1）。
       传 null 恢复默认。 */
    setOpacity: function (idle, active) {
      if (idle === null || idle === undefined) {
        fab.classList.remove('dim');
        fab.style.removeProperty('--sm-fab-idle-opacity');
        fab.style.removeProperty('--sm-fab-active-opacity');
        return this;
      }
      fab.classList.add('dim');
      fab.style.setProperty('--sm-fab-idle-opacity',
        String(Math.max(0.2, Math.min(1, Number(idle) || 0.55))));
      fab.style.setProperty('--sm-fab-active-opacity',
        String(Math.max(0.2, Math.min(1, Number(active === undefined ? 1 : active)))));
      return this;
    },
    /* 面板位置：setPanelPos({left,top}) 或 setPanelPos(100, 200)；传 null 复位 */
    setPanelPos: function (a, b) {
      if (a === null || a === undefined) { resetPanelPos(); return this; }
      panelPos = (typeof a === 'object' && a) ? { left: a.left, top: a.top } : { left: Number(a) || 0, top: Number(b) || 0 };
      applyPanelPos();
      savePanelPos();
      return this;
    },
    /* 复位面板位置（窄屏则回到底部吸附） */
    resetPanelPos: function () { resetPanelPos(); return this; },
    /* 面板高度档位：0=45% 1=72% 2=94%（移动端底部 sheet） */
    setHeight: function (i) {
      hIndex = Math.max(0, Math.min(H_STEPS.length - 1, parseInt(i, 10) || 0));
      applySheetHeight();
      saveSheetHeight();
      return this;
    },
    /* 折叠 / 展开面板内容（只留标题栏） */
    setFolded: function (on) { setFolded(!!on); return this; },
    /* 每次打开页面都自动展开面板（默认 false，即默认收起） */
    setAutoOpen: function (on) {
      try { localStorage.setItem(OPEN_STATE_KEY, on ? '1' : '0'); } catch (e) { }
      if (on) { app.classList.remove('hidden'); updateFab(); reload(true); }
      return this;
    },
    show: function () { app.classList.remove('hidden'); saveOpenState(true); updateFab(); },
    hide: function () { app.classList.add('hidden'); saveOpenState(false); updateFab(); },
    toggle: function () { togglePanel(); },
    destroy: function () {
      if (host.parentNode) host.parentNode.removeChild(host);
      delete window.__SM__;
    }
  };
})();

/* =========================================================================
 * 唤出入口：Alt + S 快捷键 + 首次使用提示
 * 油猴安装 / 控制台执行两种方式下都生效
 * ======================================================================= */
(function () {
  'use strict';
  if (!window.__SM__) return;
  var TIP_KEY = '__SM_TIP_SHOWN__';

  document.addEventListener('keydown', function (e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 's' || e.key === 'S')) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      e.preventDefault();
      window.__SM__.toggle();
    }
  }, true);

  // 恢复上次的开合状态（首次默认收起）；用 __SM__.setAutoOpen(true) 可改成每次都展开
  var rememberOpen = false;
  try { rememberOpen = localStorage.getItem('__SM_OPEN__') === '1'; } catch (e) { }
  if (rememberOpen) window.__SM__.show(); else window.__SM__.hide();

  try {
    if (!sessionStorage.getItem(TIP_KEY)) {
      sessionStorage.setItem(TIP_KEY, '1');
      setTimeout(function () {
        var t = document.createElement('div');
        t.textContent = 'Storage Manager 已就绪 · 点击右下角 按钮（或按 Alt + S）唤出面板';
        t.style.cssText = 'position:fixed;right:14px;bottom:82px;z-index:2147483646;' +
          'max-width:min(320px,72vw);padding:10px 14px;border-radius:10px;' +
          'background:#1b1e24;color:#e6e9ef;border:1px solid #2c313b;' +
          'border-left:3px solid #4c8dff;font:13px/1.55 system-ui,sans-serif;' +
          'box-shadow:0 6px 18px rgba(0,0,0,.45);pointer-events:none;' +
          'transition:opacity .35s;opacity:1';
        (document.body || document.documentElement).appendChild(t);
        setTimeout(function () { t.style.opacity = '0'; }, 3200);
        setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3700);
      }, 400);
    }
  } catch (err) {
    window.__SM__.show();
  }
})();
