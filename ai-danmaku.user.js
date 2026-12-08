// ==UserScript==
// @name         AI 弹幕 Pro v3 · 平台预设 / 自动抓评论 / 链接任务
// @namespace    yuanbao-ai-danmaku
// @version      3.0.0
// @description  任意网页视频叠加弹幕。内置 B站/抖音/快手/YouTube/斗鱼/虎牙 预设，自动抓取视频评论与直播聊天当弹幕；支持粘贴链接让 AI 生成时间轴弹幕并按进度随机触发；全部功能独立开关
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        GM_addStyle
// @grant        GM_setClipboard
// @connect      *
// @run-at       document-idle
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  /* ==================== 平台预设库 ==================== */
  // type: video 视频评论 / live 直播聊天
  // dom: 候选选择器，运行时自动探测第一个抓得到文本的
  const PLATFORMS = [
    {
      id: 'bili_video', name: 'B站 视频', type: 'video', icon: '📺',
      hosts: ['bilibili.com'], urlTest: /bilibili\.com\/(video|bangumi|list)\//,
      api: 'bili', // 走 B站评论接口
      dom: ['.reply-item', '[class*="reply-item"]', '.comment-item', '[class*="comment-item"]'],
      desc: '评论区自动转弹幕（含接口直取）'
    },
    {
      id: 'bili_live', name: 'B站 直播', type: 'live', icon: '🔴',
      hosts: ['live.bilibili.com'], urlTest: /live\.bilibili\.com/,
      dom: ['.chat-item', '[class*="chat-item"]', '[class*="danmaku-item"]', '[class*="message-item"]'],
      observe: true, desc: '实时抓取直播间聊天'
    },
    {
      id: 'douyin_video', name: '抖音 视频', type: 'video', icon: '🎵',
      hosts: ['douyin.com'], urlTest: /douyin\.com\/video\//,
      dom: ['[class*="comment-item"]', '[data-e2e*="comment"]', '.comment-item', '[class*="CommentItem"]'],
      desc: '评论区转弹幕（需已登录）'
    },
    {
      id: 'douyin_live', name: '抖音 直播', type: 'live', icon: '🔴',
      hosts: ['live.douyin.com'], urlTest: /live\.douyin\.com/,
      dom: ['[class*="webcast-chatroom"] [class*="item"]', '[class*="chat-item"]', '[class*="comment-item"]'],
      observe: true, desc: '实时抓取直播弹幕'
    },
    {
      id: 'kuaishou_video', name: '快手 视频', type: 'video', icon: '⚡',
      hosts: ['kuaishou.com'], urlTest: /kuaishou\.com\/(f|short-video|profile)/,
      dom: ['[class*="comment-item"]', '.comment-item', '[class*="CommentItem"]'],
      desc: '评论区转弹幕'
    },
    {
      id: 'kuaishou_live', name: '快手 直播', type: 'live', icon: '🔴',
      hosts: ['live.kuaishou.com'], urlTest: /live\.kuaishou\.com/,
      dom: ['[class*="comment-item"]', '[class*="chat-item"]', '.danmaku-item'],
      observe: true, desc: '实时抓取直播弹幕'
    },
    {
      id: 'youtube', name: 'YouTube', type: 'video', icon: '▶️',
      hosts: ['youtube.com'], urlTest: /youtube\.com\/watch/,
      dom: ['#content-text', 'ytd-comment-thread-renderer #content-text'],
      desc: '评论区转弹幕（滚动加载更多）'
    },
    {
      id: 'douyu', name: '斗鱼 直播', type: 'live', icon: '🔴',
      hosts: ['douyu.com'], urlTest: /douyu\.com/,
      dom: ['.danmaku-item', '[class*="danmaku-item"]', '[class*="chat-item"]'],
      observe: true, desc: '实时抓取直播弹幕'
    },
    {
      id: 'huya', name: '虎牙 直播', type: 'live', icon: '🔴',
      hosts: ['huya.com'], urlTest: /huya\.com/,
      dom: ['.msg-item', '[class*="msg-item"]', '[class*="chat-item"]'],
      observe: true, desc: '实时抓取直播弹幕'
    },
    {
      id: 'twitch', name: 'Twitch 直播', type: 'live', icon: '🔴',
      hosts: ['twitch.tv'], urlTest: /twitch\.tv/,
      dom: ['.chat-line__message', '[class*="chat-line"]'],
      observe: true, desc: '实时抓取聊天'
    }
  ];

  /* ==================== 默认配置 ==================== */
  const DEFAULTS = {
    sw: {
      master: true,        // 总开关
      layer: true,         // 弹幕层渲染
      pool: true,          // XML/接口弹幕池按进度播放
      preset: false,       // 预设随机发送
      capture: true,       // 抓页面内容转弹幕
      live: true,          // 直播聊天抓取
      autoPlatform: true,  // 自动识别平台并应用预设
      linkTask: true,      // 链接任务
      aiFilter: false, aiTranslate: false, aiCompanion: false,
      vision: true,
      autoSend: false      // 自动发送到平台输入框（默认关，谨慎开启）
    },
    enabled: true,
    speed: 140, fontSize: 22, opacity: 0.9, area: 0.5, bold: true,
    direction: 'rtl', maxOnScreen: 80, durationTop: 4,
    blockWords: ['加微信', '加V', '代刷', '刷单', '私聊', '约炮'],

    freq: { minGap: 0.35, perMinute: 60, burst: 5, concurrency: 3 },

    trigger: { random: false, rate: 0.7, jitter: 0 }, // 时间轴弹幕随机触发

    preset: {
      enabled: false, items: ['哈哈哈哈', '前方高能', 'AWSL', '这也太顶了', '泪目', '学到了'],
      mode: 'random', interval: 6, jitter: 3, seqIndex: 0
    },

    rules: [],
    platform: { auto: true, picked: [], capLen: 40, dedupe: true, maxPerTick: 3 },

    linkTask: {
      urls: '', count: 20, prompt: '',
      source: 'url',      // url 链接 / page 当前页面文本
      autoRun: false, jitter: 5, randomTrigger: true
    },

    danmakuApi: '',
    sendToPage: false, pageInputSelector: '',

    ai: {
      enabled: false,
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: '', model: 'deepseek-chat', visionModel: '',
      autoFilter: false, translate: false, companion: false,
      visionPrompt: '用一句中文弹幕吐槽这个画面，像真实观众一样，20字内，不要剧透。直接输出弹幕文本。',
      visionCount: 1,
      linkPrompt: '为这个视频内容生成中文弹幕，要像真实观众的吐槽/科普/玩梗，分散在时间轴上，不要剧透结局。只返回 JSON 数组：[{"t":秒数,"text":"弹幕"}]'
    },

    ui: { collapsed: false, hidden: false, pos: null, setPos: null, autoHide: false, opacity: 1 }
  };

  const saved = GM_getValue('cfg', {});
  const cfg = Object.assign({}, DEFAULTS, saved);
  ['freq', 'trigger', 'preset', 'platform', 'linkTask', 'ai', 'ui', 'sw'].forEach(k => {
    cfg[k] = Object.assign({}, DEFAULTS[k], saved[k] || {});
  });
  cfg.rules = Array.isArray(saved.rules) ? saved.rules : [];
  const save = () => GM_setValue('cfg', cfg);

  /* ==================== 状态 ==================== */
  const state = {
    video: null, layer: null, list: [], cursor: 0,
    tracks: [], topSlot: 0, bottomSlot: 0, alive: 0,
    panel: null, settings: null, dot: null, cand: null,
    outQ: [], lastEmit: 0, rateWindow: [], seen: new Set(),
    presetTimer: null, picker: false, platform: null,
    captured: 0, liveOn: false, timerAt: 0
  };
  const anims = [];
  const log = (...a) => console.log('[AI弹幕]', ...a);

  /* ==================== 样式 ==================== */
  GM_addStyle(`
    .aidm-layer{position:fixed;z-index:2147483000;overflow:hidden;pointer-events:none;
      font-family:"Microsoft YaHei","PingFang SC",sans-serif;line-height:1.2;}
    .aidm-item{position:absolute;white-space:nowrap;will-change:transform;
      text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 2px rgba(0,0,0,.8);}
    .aidm-item.aidm-ai{font-style:italic;}
    .aidm-item.aidm-preset{color:#ffd479 !important;}
    .aidm-item.aidm-live{color:#ff9db4 !important;}
    .aidm-item.aidm-comm{color:#a8e6a1 !important;}
    .aidm-item.aidm-link{color:#8fd3ff !important;}
    .aidm-panel{position:fixed;top:12px;right:12px;z-index:2147483001;
      background:rgba(20,20,24,.94);color:#eee;border:1px solid rgba(255,255,255,.12);
      border-radius:10px;padding:8px 10px;font-size:12px;backdrop-filter:blur(6px);
      box-shadow:0 6px 24px rgba(0,0,0,.45);max-width:300px;
      transition:opacity .25s;user-select:none;}
    .aidm-panel.hidden{display:none;}
    .aidm-panel.dragging{transition:none;}
    .aidm-panel.faded{opacity:.18;}
    .aidm-panel.faded:hover{opacity:1;}
    .aidm-bar{display:flex;align-items:center;gap:4px;margin:-2px -4px 4px;padding-bottom:5px;
      border-bottom:1px solid rgba(255,255,255,.1);cursor:grab;}
    .aidm-bar.drag{cursor:grabbing;}
    .aidm-title{flex:1;font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .aidm-ic{background:transparent;border:0;color:#bbb;cursor:pointer;font-size:13px;line-height:1;
      padding:2px 4px;border-radius:4px;font-family:inherit;}
    .aidm-ic:hover{background:#4d4d5a;color:#fff;}
    .aidm-panel.collapsed .aidm-body{display:none;}
    .aidm-panel.collapsed .aidm-bar{border-bottom:0;margin-bottom:0;padding-bottom:0;}
    .aidm-dot{position:fixed;width:26px;height:26px;border-radius:50%;z-index:2147483001;
      background:rgba(20,20,24,.9);color:#7fe3a0;border:1px solid rgba(255,255,255,.2);
      display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:14px;
      font-weight:700;box-shadow:0 3px 12px rgba(0,0,0,.5);user-select:none;}
    .aidm-dot:hover{background:#2a2a32;}
    .aidm-row{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:4px 0;}
    .aidm-btn{background:#3a3a44;color:#eee;border:0;border-radius:6px;padding:4px 8px;
      cursor:pointer;font-size:11px;}
    .aidm-btn:hover{background:#4d4d5a;}
    .aidm-btn.on{background:#2f7d4f;}
    .aidm-btn.warn{background:#7a3b3b;}
    .aidm-plat{background:#2b2b34;border:1px solid #3a3a44;border-radius:6px;padding:5px 7px;
      font-size:11px;color:#9fe3b0;margin:4px 0;line-height:1.5;}
    .aidm-set{position:fixed;top:56px;right:12px;z-index:2147483002;width:340px;
      max-height:82vh;overflow:auto;background:rgba(18,18,22,.98);color:#eee;
      border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:12px;font-size:12px;user-select:none;}
    .aidm-set label{display:block;margin:8px 0 3px;color:#aaa;}
    .aidm-set input[type=text],.aidm-set input[type=number],.aidm-set textarea,.aidm-set select{
      width:100%;box-sizing:border-box;background:#26262e;color:#eee;border:1px solid #3a3a44;
      border-radius:5px;padding:5px 6px;font-size:12px;}
    .aidm-set textarea{height:70px;resize:vertical;font-family:inherit;}
    .aidm-set input[type=range]{width:100%;}
    .aidm-set input[type=checkbox]{width:auto;vertical-align:middle;}
    .aidm-tip{color:#888;margin-top:8px;line-height:1.55;}
    .aidm-hd{font-weight:700;margin:10px 0 6px;font-size:13px;border-top:1px solid #333;padding-top:8px;}
    .aidm-hd:first-child{border-top:0;margin-top:0;padding-top:0;}
    .aidm-pick{position:fixed;inset:0;z-index:2147483009;cursor:crosshair;background:rgba(0,120,255,.05);}
    .aidm-pick-hl{position:fixed;outline:2px solid #ff6b6b;outline-offset:1px;pointer-events:none;z-index:2147483010;}
    .aidm-pick-tip{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483011;
      background:#111;color:#fff;padding:6px 12px;border-radius:6px;font-size:12px;}
    .aidm-shot-box{position:fixed;border:2px dashed #fff;background:rgba(255,255,255,.08);
      pointer-events:none;z-index:2147483010;}
    .aidm-cand{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483012;
      background:rgba(20,20,24,.96);border:1px solid rgba(255,255,255,.15);border-radius:8px;
      padding:8px;display:flex;flex-direction:column;gap:4px;max-width:80vw;}
    .aidm-cand div{background:#333;color:#eee;padding:5px 9px;border-radius:5px;cursor:pointer;font-size:13px;}
    .aidm-cand div:hover{background:#4d4d5a;}
    .aidm-sw{display:flex;align-items:center;gap:6px;padding:3px 0;}
    .aidm-sw span{flex:1;color:#ccc;}
    .aidm-sw button{min-width:44px;}
  `);

  /* ==================== 工具 ==================== */
  function http(o) {
    return new Promise((res, rej) => {
      GM_xmlhttpRequest(Object.assign({
        timeout: 30000, onload: res, onerror: rej, ontimeout: () => rej(new Error('timeout'))
      }, o));
    });
  }
  function collectVideos(root, out) {
    root.querySelectorAll('video').forEach(v => out.push(v));
    root.querySelectorAll('*').forEach(el => { if (el.shadowRoot) collectVideos(el.shadowRoot, out); });
    return out;
  }
  function pickVideo() {
    let vs = [];
    try { vs = collectVideos(document, []); } catch (e) { vs = [...document.querySelectorAll('video')]; }
    vs = vs.filter(v => (v.offsetWidth || v.clientWidth) > 80);
    if (!vs.length) return null;
    return vs.sort((a, b) => (b.offsetWidth * b.offsetHeight) - (a.offsetWidth * a.offsetHeight))[0];
  }
  function guessTitle() {
    let t = document.title || '';
    t = t.replace(/\s*[-_|]\s*(哔哩哔哩|bilibili|优酷|爱奇艺|腾讯视频|YouTube|Netflix|抖音|快手).*$/i, '');
    t = t.replace(/[（(【\[].*?[)）】\]]/g, ' ').trim();
    return t.slice(0, 40);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const cleanText = s => String(s || '').replace(/\s+/g, ' ').trim();

  /* ==================== 平台识别 ==================== */
  function detectPlatform() {
    const href = location.href;
    const hit = PLATFORMS.filter(p => {
      try { return p.urlTest.test(href) || p.hosts.some(h => location.hostname.includes(h.replace('www.', ''))); }
      catch (e) { return false; }
    });
    return hit;
  }

  // 从候选选择器里挑一个真能抓到文本的
  function probeSelector(cands, minLen) {
    for (const sel of cands) {
      try {
        const nodes = [...document.querySelectorAll(sel)];
        const ok = nodes.filter(n => cleanText(n.innerText || n.textContent).length >= (minLen || 1));
        if (ok.length) return { sel, count: ok.length };
      } catch (e) { /* 选择器非法，跳过 */ }
    }
    return null;
  }

  /* ==================== B站评论接口 ==================== */
  function getBiliOid() {
    try {
      const s = window.__INITIAL_STATE__;
      if (s && s.aid) return s.aid;
      if (s && s.videoData && s.videoData.aid) return s.videoData.aid;
    } catch (e) { /* ignore */ }
    const m = location.pathname.match(/\/video\/(BV[\w]+)/);
    return m ? m[1] : null;
  }

  async function fetchBiliComments(limit) {
    let oid = getBiliOid();
    if (!oid) throw new Error('未能识别稿件 ID');
    if (typeof oid === 'string' && oid.startsWith('BV')) {
      const r = await http({
        method: 'GET', url: `https://api.bilibili.com/x/web-interface/view?bvid=${oid}`, responseType: 'json'
      });
      if (!r.response || r.response.code !== 0) throw new Error('BV 转 aid 失败');
      oid = r.response.data.aid;
    }
    const r = await http({
      method: 'GET',
      url: `https://api.bilibili.com/x/v2/reply?type=1&oid=${oid}&sort=2&ps=49&pn=1`,
      responseType: 'json'
    });
    const b = r.response;
    if (!b || b.code !== 0) throw new Error('评论接口返回 ' + (b && b.code));
    const arr = ((b.data && b.data.replies) || []).map(x => cleanText(x.content && x.content.message))
      .filter(Boolean).slice(0, limit || 60);
    return arr;
  }

  /* ==================== 抓内容通用 ==================== */
  function makeDanmaku(text, src, color) {
    return { text: String(text).slice(0, 60), mode: 1, size: 25, color: color || '#fff', src: src || 'local', time: 0 };
  }

  function pushOut(d) {
    if (!cfg.sw.master || !cfg.sw.layer) return;
    if (cfg.blockWords.some(w => d.text.includes(w))) return;
    state.outQ.push(d);
    if (state.outQ.length > 300) state.outQ.shift();
  }

  // 从节点批量提取文本并入队
  function harvest(nodes, opt) {
    const o = Object.assign({ color: '#8fd3ff', src: 'rule', max: cfg.platform.maxPerTick, dedupe: true, len: cfg.platform.capLen }, opt || {});
    let added = 0;
    for (const n of nodes) {
      if (added >= o.max) break;
      if (o.mark !== false && n.dataset) {
        if (n.dataset.aidm === '1') continue;
        n.dataset.aidm = '1';
      }
      let txt = cleanText(n.innerText || n.textContent);
      if (!txt) continue;
      if (o.regex) {
        const m = txt.match(new RegExp(o.regex));
        if (!m) continue;
        txt = (o.template || '$1').replace(/\$(\d)/g, (_, i) => m[+i] != null ? m[+i] : '');
      } else if (o.template) {
        txt = o.template.replace(/\$1/g, txt);
      }
      txt = cleanText(txt).slice(0, o.len);
      if (!txt) continue;
      if (o.dedupe) {
        if (state.seen.has(txt)) continue;
        state.seen.add(txt);
        if (state.seen.size > 3000) state.seen = new Set([...state.seen].slice(-1500));
      }
      pushOut(makeDanmaku(txt, o.src, o.color));
      if (cfg.sw.autoSend && cfg.sendToPage) sendToPageInput(txt);
      added++;
      state.captured++;
    }
    return added;
  }

  /* ==================== 平台自动抓取 ==================== */
  let capObserver = null, capTimer = null;

  function startPlatformCapture(p, opts) {
    if (!cfg.sw.master || !cfg.sw.capture) return 0;
    const force = opts && opts.force;
    if (p.type === 'live' && !cfg.sw.live && !force) return 0;

    // 视频页优先走接口
    if (p.api === 'bili' && cfg.sw.capture) {
      fetchBiliComments(60).then(arr => {
        arr.forEach(t => pushOut(makeDanmaku(t, 'comm', '#a8e6a1')));
        log('B站评论入库 ' + arr.length + ' 条');
        updateStat();
      }).catch(e => log('B站评论失败：' + e.message));
    }

    const probe = probeSelector(p.dom, 2);
    if (!probe) return 0;
    const nodes = [...document.querySelectorAll(probe.sel)]
      .filter(n => cleanText(n.innerText || n.textContent).length >= 2);
    const color = p.type === 'live' ? '#ff9db4' : '#a8e6a1';
    const src = p.type === 'live' ? 'live' : 'comm';
    const n = harvest(nodes.slice(-cfg.platform.maxPerTick * 3), { color, src });

    if (p.observe && p.type === 'live' && cfg.sw.live) startLiveObserver(p, probe.sel);
    return n;
  }

  function startLiveObserver(p, sel) {
    stopLiveObserver();
    state.liveOn = true;
    const tickFn = () => {
      if (!cfg.sw.master || !cfg.sw.live) return;
      const nodes = [...document.querySelectorAll(sel)]
        .filter(n => cleanText(n.innerText || n.textContent).length >= 2);
      const fresh = nodes.filter(n => !n.dataset || n.dataset.aidm !== '1');
      if (fresh.length) {
        harvest(fresh.slice(-cfg.platform.maxPerTick * 2), { color: '#ff9db4', src: 'live' });
        updateStat();
      }
    };
    capObserver = new MutationObserver(() => {
      if (Date.now() - state.timerAt > 400) { state.timerAt = Date.now(); tickFn(); }
    });
    capObserver.observe(document.body, { childList: true, subtree: true });
    capTimer = setInterval(tickFn, 1200);
    log('直播抓取已启动：' + p.name + ' → ' + sel);
  }
  function stopLiveObserver() {
    if (capObserver) { capObserver.disconnect(); capObserver = null; }
    if (capTimer) { clearInterval(capTimer); capTimer = null; }
    state.liveOn = false;
  }

  function applyPlatforms(list, force) {
    if (!cfg.sw.autoPlatform && !force) return;
    let total = 0;
    (list || detectPlatform()).forEach(p => { total += startPlatformCapture(p, { force }); });
    if (total) log('本页共抓取 ' + total + ' 条');
    updateStat();
    return total;
  }

  /* ==================== AI ==================== */
  async function aiChat(messages, temperature) {
    if (!cfg.ai.enabled || !cfg.ai.apiKey) throw new Error('请先配置 AI');
    const base = (cfg.ai.baseUrl || '').replace(/\/+$/, '');
    const r = await http({
      method: 'POST', url: `${base}/chat/completions`,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.ai.apiKey },
      data: JSON.stringify({ model: cfg.ai.model, messages, temperature: temperature == null ? 0.3 : temperature }),
      responseType: 'json'
    });
    const b = r.response;
    if (!b || !b.choices) throw new Error('AI 返回异常：' + String(r.responseText || '').slice(0, 200));
    return b.choices[0].message.content;
  }
  function extractJson(s) {
    const m = String(s).match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!m) throw new Error('无法解析 AI 输出');
    return JSON.parse(m[0]);
  }

  async function aiFilter() {
    const sample = state.list.filter(d => d.src !== 'ai');
    if (!sample.length) return 0;
    const kill = new Set();
    for (let i = 0; i < sample.length; i += 60) {
      const part = sample.slice(i, i + 60);
      try {
        const out = await aiChat([
          { role: 'system', content: '你是弹幕净化器。屏蔽：广告引流、刷量、重复刷屏、剧透、引战、无意义字符、色情违规。正常吐槽科普保留。只返回 JSON：{"remove":[索引,...]}' },
          { role: 'user', content: part.map((d, k) => `${k}|${d.text.slice(0, 40)}`).join('\n') }
        ], 0.1);
        (extractJson(out).remove || []).forEach(k => part[k] && kill.add(part[k]));
      } catch (e) { log('净化批次失败', e.message); }
    }
    const before = state.list.length;
    state.list = state.list.filter(d => !kill.has(d));
    return before - state.list.length;
  }

  async function aiTranslate() {
    const cand = state.list.filter(d => /^[\x00-\x7F\s\p{P}]{4,}$/u.test(d.text)).slice(0, 200);
    if (!cand.length) return 0;
    const out = await aiChat([
      { role: 'system', content: '把每条弹幕翻译成中文，保留语气与梗。只返回 JSON 字符串数组。' },
      { role: 'user', content: JSON.stringify(cand.map(d => d.text)) }
    ], 0.4);
    const arr = extractJson(out);
    if (!Array.isArray(arr)) return 0;
    cand.forEach((d, i) => { if (arr[i]) d.text = String(arr[i]).slice(0, 60); });
    return cand.length;
  }

  async function aiCompanion() {
    const dur = Math.round((state.video && state.video.duration) || 600);
    const out = await aiChat([
      { role: 'system', content: '你是弹幕嘴替。根据标题和时长生成 30 条中文吐槽弹幕，分散在不同时间点，不要剧透结局。只返回 JSON：[{"t":秒,"text":"弹幕"}]' },
      { role: 'user', content: `标题：${guessTitle()}\n时长：${dur}秒` }
    ], 0.9);
    const arr = extractJson(out);
    if (!Array.isArray(arr)) throw new Error('生成失败');
    arr.forEach(x => {
      const t = parseFloat(x.t);
      if (isNaN(t) || !x.text) return;
      state.list.push({ time: Math.min(t, Math.max(dur - 2, 0)), mode: 1, size: 25, color: '#7fe3a0', text: String(x.text).slice(0, 40), src: 'ai' });
    });
    state.list.sort((a, b) => a.time - b.time);
    return arr.length;
  }

  /* ---------- 链接任务 ---------- */
  function pagePlainText() {
    const kill = ['script', 'style', 'noscript'];
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll(kill.join(',')).forEach(n => n.remove());
    return cleanText(clone.innerText || clone.textContent).slice(0, 4000);
  }

  async function runLinkTask(urlList, manual) {
    if (!cfg.sw.linkTask && !manual) return 0;
    if (!cfg.ai.enabled || !cfg.ai.apiKey) throw new Error('请先配置 AI');
    const urls = (urlList || cfg.linkTask.urls).split('\n').map(s => s.trim()).filter(Boolean);
    if (!urls.length) throw new Error('没有链接');
    const dur = Math.round((state.video && state.video.duration) || 600);
    const count = cfg.linkTask.count || 20;
    const base = cfg.ai.linkPrompt || DEFAULTS.ai.linkPrompt;
    const custom = cfg.linkTask.prompt ? '\n额外要求：' + cfg.linkTask.prompt : '';
    let total = 0;
    for (const u of urls) {
      const content = cfg.linkTask.source === 'page'
        ? pagePlainText()
        : `链接：${u}\n（若你能联网请访问该链接获取内容；若不能，请基于标题/已知信息合理推断）`;
      const out = await aiChat([
        { role: 'system', content: base + `\n生成 ${count} 条，时间分布在 0 到 ${dur} 秒之间。只返回 JSON 数组。` + custom },
        { role: 'user', content: `视频时长 ${dur} 秒，标题：${guessTitle()}\n${content}` }
      ], 0.8);
      const arr = extractJson(out);
      if (!Array.isArray(arr)) { log('链接任务解析失败：' + u); continue; }
      arr.forEach(x => {
        const t = parseFloat(x.t);
        if (isNaN(t) || !x.text) return;
        state.list.push({
          time: Math.min(Math.max(t, 0), Math.max(dur - 2, 0)), mode: 1, size: 25,
          color: '#8fd3ff', text: String(x.text).slice(0, 40), src: 'link'
        });
        total++;
      });
    }
    if (total) {
      state.list.sort((a, b) => a.time - b.time);
      resetPlayback();
      log('链接任务生成 ' + total + ' 条弹幕');
    }
    updateStat();
    return total;
  }

  /* ---------- 识图 ---------- */
  function captureFrame(region) {
    const v = state.video;
    if (!v) throw new Error('没有视频');
    const cv = document.createElement('canvas');
    const vw = v.videoWidth || v.offsetWidth, vh = v.videoHeight || v.offsetHeight;
    const r = region || { x: 0, y: 0, w: vw, h: vh };
    cv.width = Math.max(16, Math.round(r.w)); cv.height = Math.max(16, Math.round(r.h));
    cv.getContext('2d').drawImage(v, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
    try { return cv.toDataURL('image/jpeg', 0.8); }
    catch (e) { throw new Error('无法截图（跨域视频受限），请换本地视频'); }
  }
  async function aiVision(dataUrl, prompt, count) {
    if (!cfg.ai.enabled || !cfg.ai.apiKey) throw new Error('请先配置 AI');
    const base = (cfg.ai.baseUrl || '').replace(/\/+$/, '');
    const r = await http({
      method: 'POST', url: `${base}/chat/completions`,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.ai.apiKey },
      data: JSON.stringify({
        model: cfg.ai.visionModel || cfg.ai.model,
        messages: [{ role: 'user', content: [
          { type: 'image_url', image_url: { url: dataUrl } },
          { type: 'text', text: `${prompt}\n输出 ${count} 条，每行一条，不要编号。` }
        ] }],
        temperature: 0.9, max_tokens: 300
      }), responseType: 'json'
    });
    const b = r.response;
    if (!b || !b.choices) throw new Error('识图失败：' + String(r.responseText || '').slice(0, 200));
    return String(b.choices[0].message.content || '').split('\n')
      .map(s => s.replace(/^[\d.、\-*\s]+/, '').trim()).filter(Boolean);
  }
  function selectRegion() {
    return new Promise(resolve => {
      const v = state.video; if (!v) return resolve(null);
      const rect = v.getBoundingClientRect();
      const ov = document.createElement('div'); ov.className = 'aidm-pick';
      const box = document.createElement('div'); box.className = 'aidm-shot-box';
      const tip = document.createElement('div'); tip.className = 'aidm-pick-tip';
      tip.textContent = '拖拽框选（直接点=全画面，Esc 取消）';
      document.body.append(ov, box, tip);
      let sx = 0, sy = 0, drag = false;
      const fin = r => { ov.remove(); box.remove(); tip.remove(); window.removeEventListener('keydown', k, true); resolve(r); };
      const k = e => { if (e.key === 'Escape') { e.preventDefault(); fin(null); } };
      ov.addEventListener('mousedown', e => {
        drag = true; sx = e.clientX; sy = e.clientY;
        box.style.left = sx + 'px'; box.style.top = sy + 'px'; box.style.width = '0'; box.style.height = '0';
      });
      ov.addEventListener('mousemove', e => {
        if (!drag) return;
        box.style.left = Math.min(sx, e.clientX) + 'px'; box.style.top = Math.min(sy, e.clientY) + 'px';
        box.style.width = Math.abs(e.clientX - sx) + 'px'; box.style.height = Math.abs(e.clientY - sy) + 'px';
      });
      ov.addEventListener('mouseup', e => {
        if (!drag) return; drag = false;
        const dx = Math.abs(e.clientX - sx), dy = Math.abs(e.clientY - sy);
        if (dx < 12 || dy < 12) return fin(null);
        const kx = (v.videoWidth || v.offsetWidth) / rect.width;
        const ky = (v.videoHeight || v.offsetHeight) / rect.height;
        fin({ x: (Math.min(sx, e.clientX) - rect.left) * kx, y: (Math.min(sy, e.clientY) - rect.top) * ky, w: dx * kx, h: dy * ky });
      });
      window.addEventListener('keydown', k, true);
    });
  }
  async function visionFlow() {
    if (!cfg.sw.master || !cfg.sw.vision) return alert('识图功能已关闭');
    if (!state.video) return alert('页面里没有视频');
    let region = null;
    if (cfg.ai.visionRegion) {
      region = await selectRegion();
      if (region === null && cfg.ai.visionRegion === 'always') return;
    }
    let lines;
    try { lines = await aiVision(captureFrame(region), cfg.ai.visionPrompt, cfg.ai.visionCount); }
    catch (e) { return alert(e.message); }
    if (!lines.length) return alert('没有生成内容');
    showCand(lines.concat(['▶ 全部发送']), (t, i) => {
      if (i === lines.length) lines.forEach(x => pushOut(makeDanmaku(x, 'ai', '#7fe3a0')));
      else pushOut(makeDanmaku(t, 'ai', '#7fe3a0'));
      closeCand();
    }, true);
  }
  function showCand(list, onPick, sticky) {
    closeCand();
    const box = document.createElement('div'); box.className = 'aidm-cand';
    list.forEach((t, i) => {
      const d = document.createElement('div'); d.textContent = t;
      d.onclick = () => onPick(t, i); box.appendChild(d);
    });
    document.body.appendChild(box); state.cand = box;
    if (!sticky) setTimeout(() => { if (state.cand === box) closeCand(); }, 5000);
  }
  function closeCand() { if (state.cand) { state.cand.remove(); state.cand = null; } }

  /* ==================== XML / 弹弹play ==================== */
  function parseXml(text) {
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    const out = [];
    doc.querySelectorAll('d').forEach(n => {
      const p = (n.getAttribute('p') || '').split(',');
      const c = parseInt(p[3], 10);
      out.push({
        time: parseFloat(p[0]) || 0, mode: parseInt(p[1], 10) || 1, size: parseInt(p[2], 10) || 25,
        color: '#' + (isNaN(c) ? 'ffffff' : c.toString(16).padStart(6, '0')),
        text: (n.textContent || '').trim(), src: 'xml'
      });
    });
    return out.sort((a, b) => a.time - b.time);
  }
  async function fetchFromApi(kw) {
    const base = (cfg.danmakuApi || '').replace(/\/+$/, '');
    if (!base) throw new Error('未配置弹幕 API');
    const r1 = await http({ method: 'GET', url: `${base}/api/v2/search/episodes?keyword=${encodeURIComponent(kw)}`, responseType: 'json' });
    const animes = (r1.response && r1.response.animes) || [];
    let ep = null;
    for (const a of animes) if (a.episodes && a.episodes.length) { ep = a.episodes[0]; break; }
    if (!ep) throw new Error('没有匹配到剧集');
    const r2 = await http({ method: 'GET', url: `${base}/api/v2/comment/${ep.episodeId}?with_related=true&ch_convert=1`, responseType: 'json' });
    return ((r2.response && r2.response.comments) || []).map(c => {
      const p = String(c.p || '').split(','); const col = parseInt(p[2], 10);
      return {
        time: parseFloat(p[0]) || 0, mode: parseInt(p[1], 10) || 1, size: 25,
        color: '#' + (isNaN(col) ? 'ffffff' : col.toString(16).padStart(6, '0')),
        text: String(c.m || '').trim(), src: 'api'
      };
    }).sort((a, b) => a.time - b.time);
  }

  /* ==================== 渲染 ==================== */
  function layerParent() { return document.fullscreenElement || document.body; }
  function ensureLayer() {
    const parent = layerParent();
    if (state.layer) {
      if (!state.layer.isConnected) state.layer = null;
      else { if (state.layer.parentElement !== parent) parent.appendChild(state.layer); return state.layer; }
    }
    const el = document.createElement('div');
    el.className = 'aidm-layer';
    parent.appendChild(el);
    state.layer = el;
    return el;
  }
  function syncLayer() {
    const v = state.video, L = state.layer;
    if (!v || !L) return;
    const r = v.getBoundingClientRect();
    L.style.left = r.left + 'px'; L.style.top = r.top + 'px';
    L.style.width = r.width + 'px'; L.style.height = (r.height * cfg.area) + 'px';
  }
  const trackCount = () => Math.max(1, Math.floor((state.layer ? state.layer.clientHeight : 0) / (cfg.fontSize * 1.45)));

  function spawn(d) {
    const L = state.layer;
    if (!L || !cfg.sw.master || !cfg.sw.layer || state.alive >= cfg.maxOnScreen) return;
    const el = document.createElement('div');
    el.className = 'aidm-item' + (['ai', 'preset', 'live', 'comm', 'link'].includes(d.src) ? ' aidm-' + d.src : '');
    el.textContent = d.text;
    el.style.fontSize = (cfg.fontSize * (d.size / 25)) + 'px';
    el.style.color = d.color || '#fff';
    el.style.opacity = cfg.opacity;
    el.style.fontWeight = cfg.bold ? '700' : '400';
    L.appendChild(el);
    state.alive++;

    const W = L.clientWidth, w = el.offsetWidth, th = cfg.fontSize * 1.45;
    if (d.mode === 5 || d.mode === 4) {
      el.style.left = ((W - w) / 2) + 'px';
      const maxRow = Math.max(1, Math.floor(L.clientHeight / th));
      const idx = d.mode === 5 ? (state.topSlot++ % maxRow) : (state.bottomSlot++ % maxRow);
      el.style.top = (d.mode === 5 ? idx * th : Math.max(0, L.clientHeight - (idx + 1) * th)) + 'px';
      const a = el.animate([{ opacity: 0 }, { opacity: cfg.opacity, offset: .08 }, { opacity: cfg.opacity, offset: .9 }, { opacity: 0 }],
        { duration: cfg.durationTop * 1000, fill: 'forwards' });
      a.onfinish = () => { el.remove(); state.alive--; };
      anims.push(a); return;
    }
    const n = trackCount();
    const now = state.video ? state.video.currentTime : performance.now() / 1000;
    let slot = -1;
    for (let i = 0; i < n; i++) if (!state.tracks[i] || now >= state.tracks[i]) { slot = i; break; }
    if (slot < 0) { el.remove(); state.alive--; return; }
    el.style.top = (slot * th) + 'px';
    const from = cfg.direction === 'ltr' ? -w : W, to = cfg.direction === 'ltr' ? W : -w;
    const a = el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }],
      { duration: (Math.abs(to - from) / cfg.speed) * 1000, easing: 'linear', fill: 'forwards' });
    state.tracks[slot] = now + (w + 24) / cfg.speed;
    if (state.video) { a.playbackRate = state.video.playbackRate || 1; if (state.video.paused) a.pause(); }
    a.onfinish = () => { el.remove(); state.alive--; };
    anims.push(a);
    if (anims.length > 600) anims.splice(0, 300);
  }
  function setPlayback(paused, rate) {
    anims.forEach(a => {
      if (a.playState === 'finished') return;
      a.playbackRate = rate || 1;
      paused ? a.pause() : a.play();
    });
  }

  // 时间轴弹幕：按进度触发，可随机跳过 + 抖动延后
  function emit(t) {
    if (!cfg.sw.pool) return;
    while (state.cursor < state.list.length && state.list[state.cursor].time <= t + 0.08) {
      const d = state.list[state.cursor++];
      if (!d || !d.text) continue;
      if (cfg.blockWords.some(w => d.text.includes(w))) continue;
      if (cfg.trigger.random && Math.random() > (cfg.trigger.rate || 1)) continue;
      const jit = cfg.trigger.jitter || 0;
      if (jit > 0) setTimeout(() => pushOut(d), rnd(0, jit) * 1000);
      else pushOut(d);
    }
  }
  function resetPlayback(fromTime) {
    if (state.layer) state.layer.innerHTML = '';
    anims.length = 0; state.alive = 0; state.tracks = [];
    state.topSlot = state.bottomSlot = 0; state.cursor = 0;
    const t = fromTime != null ? fromTime : (state.video ? state.video.currentTime : 0);
    while (state.cursor < state.list.length && state.list[state.cursor].time < t) state.cursor++;
  }

  // 节流消费
  function drainOut() {
    const now = performance.now() / 1000;
    let shot = 0;
    const conc = Math.max(1, cfg.freq.concurrency || 1);
    while (state.outQ.length && shot < conc) {
      if (now - state.lastEmit < cfg.freq.minGap) break;
      if (cfg.freq.perMinute > 0) {
        while (state.rateWindow.length && now - state.rateWindow[0] > 60) state.rateWindow.shift();
        if (state.rateWindow.length >= cfg.freq.perMinute) break;
      }
      const d = state.outQ.shift();
      state.lastEmit = now; state.rateWindow.push(now);
      spawn(d);
      if (cfg.sw.autoSend && cfg.sendToPage) sendToPageInput(d.text);
      shot++;
    }
  }

  function sendToPageInput(text) {
    try {
      const el = cfg.pageInputSelector ? document.querySelector(cfg.pageInputSelector)
        : document.querySelector('textarea, input[type="text"], [contenteditable="true"]');
      if (!el) return;
      el.focus();
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        const set = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set;
        set.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
        el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true }));
      } else {
        el.textContent = text;
        el.dispatchEvent(new InputEvent('input', { bubbles: true }));
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
      }
    } catch (e) { log('发送页面失败', e.message); }
  }

  /* ==================== 预设随机 ==================== */
  function startPreset() {
    stopPreset();
    if (!cfg.sw.master || !cfg.sw.preset || !cfg.preset.items.length) return;
    const loop = () => {
      const items = cfg.preset.items.filter(Boolean);
      if (!items.length) return;
      let text;
      if (cfg.preset.mode === 'sequence') {
        text = items[cfg.preset.seqIndex % items.length];
        cfg.preset.seqIndex = (cfg.preset.seqIndex + 1) % items.length;
        save();
      } else text = pickOne(items);
      pushOut(makeDanmaku(text, 'preset', '#ffd479'));
      state.presetTimer = setTimeout(loop, Math.max(0.2, cfg.preset.interval + rnd(-cfg.preset.jitter, cfg.preset.jitter)) * 1000);
    };
    state.presetTimer = setTimeout(loop, Math.max(0.2, cfg.preset.interval + rnd(-cfg.preset.jitter, cfg.preset.jitter)) * 1000);
  }
  function stopPreset() { if (state.presetTimer) { clearTimeout(state.presetTimer); state.presetTimer = null; } }

  /* ==================== 自定义规则 ==================== */
  function matchUrl(pat, url) {
    if (!pat) return true;
    try { return new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i').test(url); }
    catch (e) { return false; }
  }
  function genSelector(el) {
    if (!el || el === document.body) return '';
    if (el.id) return '#' + CSS.escape(el.id);
    const parts = []; let cur = el, d = 0;
    while (cur && cur.nodeType === 1 && d < 5) {
      let s = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift('#' + CSS.escape(cur.id)); break; }
      const cls = [...cur.classList].filter(c => /^[a-zA-Z][\w-]{1,30}$/.test(c)).slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      const p = cur.parentElement;
      if (p) {
        const same = [...p.children].filter(c => c.tagName === cur.tagName);
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(cur) + 1})`;
      }
      parts.unshift(s); cur = cur.parentElement; d++;
    }
    return parts.join(' > ');
  }
  function runRule(r) {
    if (!r.enabled || !r.selector || !cfg.sw.capture) return 0;
    if (!matchUrl(r.match, location.href)) return 0;
    let nodes;
    try { nodes = [...document.querySelectorAll(r.selector)]; } catch (e) { return 0; }
    return harvest(nodes.slice(-(cfg.freq.burst || 5) * 3), {
      color: '#8fd3ff', src: 'rule', regex: r.regex, template: r.template,
      dedupe: !!r.dedupe, len: r.maxLen || 40, max: cfg.freq.burst || 5,
      mark: !r.observe
    });
  }
  let ruleObs = null;
  function bindRules() {
    if (ruleObs) { ruleObs.disconnect(); ruleObs = null; }
    if (!cfg.sw.capture) return 0;
    const act = cfg.rules.filter(r => r.enabled && r.selector && matchUrl(r.match, location.href));
    let n = 0; act.forEach(r => { n += runRule(r); });
    if (act.some(r => r.observe)) {
      ruleObs = new MutationObserver(() => {
        if (Date.now() - state.timerAt > 500) { state.timerAt = Date.now(); act.filter(r => r.observe).forEach(r => runRule(r)); }
      });
      ruleObs.observe(document.body, { childList: true, subtree: true });
    }
    return n;
  }
  function pickElement(cb) {
    if (state.picker) return;
    state.picker = true;
    const ov = document.createElement('div'); ov.className = 'aidm-pick';
    const hl = document.createElement('div'); hl.className = 'aidm-pick-hl';
    const tip = document.createElement('div'); tip.className = 'aidm-pick-tip';
    tip.textContent = '点击要抓取的元素（Esc 取消）';
    document.body.append(ov, hl, tip);
    const mv = e => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === ov || el === hl) return;
      const r = el.getBoundingClientRect();
      hl.style.left = r.left + 'px'; hl.style.top = r.top + 'px';
      hl.style.width = r.width + 'px'; hl.style.height = r.height + 'px';
    };
    const kk = e => { if (e.key === 'Escape') { e.preventDefault(); clean(); cb(null); } };
    const ck = e => {
      e.preventDefault(); e.stopPropagation();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      clean(); cb(el);
    };
    function clean() {
      ov.remove(); hl.remove(); tip.remove();
      ov.removeEventListener('mousemove', mv); ov.removeEventListener('click', ck, true);
      window.removeEventListener('keydown', kk, true); state.picker = false;
    }
    ov.addEventListener('mousemove', mv); ov.addEventListener('click', ck, true);
    window.addEventListener('keydown', kk, true);
  }

  /* ==================== 拖拽 ==================== */
  function makeDraggable(el, handle, onMove, onEnd) {
    let drag = false, ox = 0, oy = 0, moved = false;
    handle.addEventListener('mousedown', e => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
      drag = true; moved = false;
      const r = el.getBoundingClientRect();
      ox = e.clientX - r.left; oy = e.clientY - r.top;
      el.style.right = 'auto'; el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
      el.classList.add('dragging');
      if (handle.classList) handle.classList.add('drag');
      e.preventDefault();
    });
    window.addEventListener('mousemove', e => {
      if (!drag) return;
      if (!moved) { moved = true; if (onMove) onMove(); }
      el.style.left = Math.max(0, Math.min(e.clientX - ox, window.innerWidth - el.offsetWidth)) + 'px';
      el.style.top = Math.max(0, Math.min(e.clientY - oy, window.innerHeight - 40)) + 'px';
    });
    window.addEventListener('mouseup', () => {
      if (!drag) return;
      drag = false;
      el.classList.remove('dragging');
      if (handle.classList) handle.classList.remove('drag');
      if (onEnd) onEnd(moved);
    });
  }

  /* ==================== 面板 ==================== */
  function buildPanel() {
    const p = document.createElement('div');
    p.className = 'aidm-panel';
    p.innerHTML = `
      <div class="aidm-bar" id="aidm-bar">
        <span class="aidm-title" id="aidm-title">AI 弹幕 Pro<span id="aidm-count" style="color:#888"></span></span>
        <button class="aidm-ic" id="aidm-min" title="折叠/展开">－</button>
        <button class="aidm-ic" id="aidm-hide" title="隐藏 (Alt+H)">×</button>
      </div>
      <div class="aidm-body" id="aidm-body">
      <div class="aidm-plat" id="aidm-plat">检测中…</div>
      <div class="aidm-row">
        <button class="aidm-btn on" id="aidm-toggle">弹幕开</button>
        <button class="aidm-btn" id="aidm-grab">抓评论</button>
        <button class="aidm-btn" id="aidm-xml">导入XML</button>
        <button class="aidm-btn" id="aidm-api">匹配</button>
      </div>
      <div class="aidm-row">
        <button class="aidm-btn" id="aidm-preset">预设随机</button>
        <button class="aidm-btn" id="aidm-link">链接任务</button>
        <button class="aidm-btn" id="aidm-shot">AI识图</button>
      </div>
      <div class="aidm-row">
        <button class="aidm-btn" id="aidm-clean">AI净化</button>
        <button class="aidm-btn" id="aidm-gen">AI陪看</button>
        <button class="aidm-btn" id="aidm-set">设置</button>
      </div>
      <div class="aidm-row">
        <button class="aidm-btn on" id="aidm-test">测试弹幕</button>
        <button class="aidm-btn" id="aidm-diag">诊断</button>
      </div>
      <div id="aidm-stat" style="color:#8fd3ff;font-size:11px;line-height:1.5"></div>
      </div>`;
    document.body.appendChild(p);
    const $ = id => p.querySelector('#' + id);

    const applyCollapse = () => {
      p.classList.toggle('collapsed', cfg.ui.collapsed);
      $('aidm-min').textContent = cfg.ui.collapsed ? '＋' : '－';
    };
    $('aidm-min').onclick = e => { e.stopPropagation(); cfg.ui.collapsed = !cfg.ui.collapsed; save(); applyCollapse(); };
    applyCollapse();

    const makeDot = () => {
      const d = document.createElement('div'); d.className = 'aidm-dot'; d.textContent = '弹';
      d.title = 'AI 弹幕（点击恢复）';
      if (cfg.ui.pos) { d.style.left = cfg.ui.pos.x + 'px'; d.style.top = cfg.ui.pos.y + 'px'; }
      else { d.style.right = '12px'; d.style.top = '12px'; }
      d.onclick = () => { cfg.ui.hidden = false; save(); d.remove(); applyHidden(); };
      document.body.appendChild(d); state.dot = d;
    };
    const applyHidden = () => {
      p.classList.toggle('hidden', !!cfg.ui.hidden);
      if (cfg.ui.hidden) { if (!state.dot) makeDot(); }
      else if (state.dot) { state.dot.remove(); state.dot = null; }
    };
    $('aidm-hide').onclick = e => { e.stopPropagation(); cfg.ui.hidden = true; save(); applyHidden(); };
    applyHidden();

    const bar = $('aidm-bar');
    let dragEnd = 0;
    makeDraggable(p, bar, null, moved => {
      if (!moved) return;
      dragEnd = Date.now();
      cfg.ui.pos = { x: Math.round(parseFloat(p.style.left) || 0), y: Math.round(parseFloat(p.style.top) || 0) };
      save();
    });
    bar.addEventListener('click', () => {
      if (Date.now() - dragEnd < 250) return;
      if (cfg.ui.collapsed) { cfg.ui.collapsed = false; save(); applyCollapse(); }
    });
    bar.addEventListener('dblclick', () => { cfg.ui.collapsed = !cfg.ui.collapsed; save(); applyCollapse(); });
    if (cfg.ui.pos) { p.style.right = 'auto'; p.style.left = cfg.ui.pos.x + 'px'; p.style.top = cfg.ui.pos.y + 'px'; }
    state.toggleHidden = () => { cfg.ui.hidden = !cfg.ui.hidden; save(); applyHidden(); };
    state.toggleCollapse = () => { cfg.ui.collapsed = !cfg.ui.collapsed; save(); applyCollapse(); };

    let fadeT = null;
    const wake = () => { p.classList.remove('faded'); if (fadeT) clearTimeout(fadeT); if (cfg.ui.autoHide) fadeT = setTimeout(() => p.classList.add('faded'), 3000); };
    p.addEventListener('mouseenter', wake); p.addEventListener('mousemove', wake);
    p.addEventListener('mouseleave', () => { if (cfg.ui.autoHide) fadeT = setTimeout(() => p.classList.add('faded'), 3000); });
    if (cfg.ui.autoHide) wake();

    /* 按钮逻辑 */
    $('aidm-toggle').onclick = () => {
      cfg.sw.master = !cfg.sw.master; save();
      $('aidm-toggle').textContent = cfg.sw.master ? '弹幕开' : '弹幕关';
      $('aidm-toggle').classList.toggle('on', cfg.sw.master);
      if (state.layer) state.layer.style.display = cfg.sw.master ? '' : 'none';
      if (cfg.sw.master) { resetPlayback(); startPreset(); bindRules(); applyPlatforms(null, true); }
      else { stopPreset(); stopLiveObserver(); }
    };
    $('aidm-toggle').classList.toggle('on', cfg.sw.master);

    $('aidm-grab').onclick = () => {
      const n = applyPlatforms(null, true) + bindRules();
      alert(n ? '本次抓取 ' + n + ' 条' : '没抓到内容。可点"设置→拾取元素"手动指定，或确认该站需要登录。');
    };

    $('aidm-xml').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xml,.json';
      inp.onchange = () => {
        const f = inp.files[0]; if (!f) return;
        const fr = new FileReader();
        fr.onload = () => {
          try {
            let data = fr.result;
            if (f.name.endsWith('.json')) {
              const j = JSON.parse(data);
              data = '<x>' + (j.comments || j).map(c => `<d p="${c.p || (c.time + ',1,25,16777215')}">${String(c.m || c.text || '').replace(/[<>&]/g, '')}</d>`).join('') + '</x>';
            }
            state.list = parseXml(data);
            resetPlayback(); updateStat(); log('导入 ' + state.list.length + ' 条');
            if (cfg.ai.enabled && cfg.ai.autoFilter) aiFilter().then(n => { resetPlayback(); log('净化 ' + n + ' 条'); });
          } catch (e) { alert('解析失败：' + e.message); }
        };
        fr.readAsText(f, 'utf-8');
      };
      inp.click();
    };

    $('aidm-api').onclick = async () => {
      if (!cfg.danmakuApi) return alert('请先在设置里填弹幕 API');
      const kw = prompt('搜索关键词：', guessTitle()); if (!kw) return;
      try { state.list = await fetchFromApi(kw); resetPlayback(); updateStat(); log('匹配 ' + state.list.length + ' 条'); }
      catch (e) { alert('匹配失败：' + e.message); }
    };

    $('aidm-preset').onclick = () => {
      cfg.sw.preset = !cfg.sw.preset; cfg.preset.enabled = cfg.sw.preset; save();
      $('aidm-preset').classList.toggle('on', cfg.sw.preset);
      if (cfg.sw.preset) {
        if (!cfg.preset.items.filter(Boolean).length) return alert('设置里还没填预设弹幕');
        startPreset();
      } else stopPreset();
    };
    $('aidm-preset').classList.toggle('on', cfg.sw.preset);

    $('aidm-link').onclick = async () => {
      if (!cfg.ai.enabled) return alert('请先配置 AI');
      const u = prompt('输入链接（多行可批量）：', cfg.linkTask.urls);
      if (u === null) return;
      cfg.linkTask.urls = u; save();
      try { const n = await runLinkTask(u, true); alert('生成 ' + n + ' 条弹幕'); }
      catch (e) { alert(e.message); }
    };

    $('aidm-shot').onclick = () => visionFlow();
    $('aidm-clean').onclick = async () => {
      try { const n = await aiFilter(); resetPlayback(); alert('移除 ' + n + ' 条'); } catch (e) { alert(e.message); }
    };
    $('aidm-gen').onclick = async () => {
      try { const n = await aiCompanion(); resetPlayback(); alert('生成 ' + n + ' 条'); } catch (e) { alert(e.message); }
    };
    $('aidm-set').onclick = toggleSettings;

    $('aidm-test').onclick = () => {
      if (!cfg.sw.master) $('aidm-toggle').click();
      ensureLayer(); syncLayer();
      const L = state.layer;
      if (!L) return alert('弹幕层创建失败');
      ['测试 ① 看到了吗', '测试 ②', '测试 ③ 滚动中', '顶部固定弹幕'].forEach(t => {
        state.outQ.push({ text: t, mode: t.indexOf('顶部') >= 0 ? 5 : 1, size: 25, color: '#ff6b6b', src: 'test' });
      });
      const old = cfg.freq.minGap; cfg.freq.minGap = 0;
      drainOut(); drainOut(); drainOut(); drainOut();
      cfg.freq.minGap = old;
    };

    $('aidm-diag').onclick = () => {
      const v = state.video, L = state.layer;
      const why = [];
      if (!v) why.push('· 没找到 video（iframe 内需另加 @match）');
      if (!state.list.length) why.push('· 弹幕池为空：导入XML / 匹配 / 预设 / 抓评论 / 链接任务');
      if (!cfg.sw.preset && !cfg.rules.length && !cfg.sw.capture) why.push('· 预设、规则、抓内容都未启用');
      if (L && L.clientHeight < 10) why.push('· 弹幕层高度 0，检查「显示区域」');
      if (!cfg.sw.master) why.push('· 总开关已关闭');
      alert([
        '视频：' + (v ? v.offsetWidth + 'x' + v.offsetHeight + ' ' + (v.paused ? '暂停' : '播放') : '未找到'),
        '弹幕层：' + (L ? L.clientWidth + 'x' + L.clientHeight : '未创建'),
        '弹幕池：' + state.list.length + ' 条 · 已抓：' + state.captured + ' 条',
        '队列：' + state.outQ.length,
        '平台：' + (state.platform ? state.platform.map(x => x.name).join('、') : '未识别'),
        '直播抓取：' + (state.liveOn ? '运行中' : '停止'),
        'AI：' + (cfg.ai.enabled ? '已配置' : '未启用'),
        '',
        why.length ? '可能原因：\n' + why.join('\n') : '状态正常，点「测试弹幕」试试'
      ].join('\n'));
    };

    state.panel = p;
  }

  function updateStat() {
    const el = state.panel && state.panel.querySelector('#aidm-stat');
    if (!el) return;
    const v = state.video;
    const src = state.list.length ? state.list.length + '条池'
      : (cfg.sw.preset ? '预设' : '') + (cfg.sw.capture ? ' 抓取' : '');
    el.textContent = (v ? (v.paused ? '⏸ 暂停' : '▶ 播放') : '⏳ 找视频') + ' · ' +
      (src ? src : '⚠ 无弹幕源，点「测试弹幕」或开启预设') +
      (state.outQ.length ? ' · 队列' + state.outQ.length : '');
    const pc = state.panel.querySelector('#aidm-plat');
    if (pc) pc.textContent = state.platform && state.platform.length
      ? '✅ ' + state.platform.map(x => x.icon + ' ' + x.name).join(' / ') + ' — ' + state.platform[0].desc
      : '○ 未识别到预设平台，可用「设置→拾取元素」自定义';
    const c = state.panel.querySelector('#aidm-count');
    if (c) c.textContent = state.list.length ? ' · ' + state.list.length + '条' : '';
  }

  /* ==================== 设置 ==================== */
  function toggleSettings() {
    if (state.settings) { state.settings.remove(); state.settings = null; return; }
    const sw = cfg.sw;
    const s = document.createElement('div');
    s.className = 'aidm-set';
    s.innerHTML = `
      <div class="aidm-bar" id="set-bar" style="margin:0 0 8px">
        <span class="aidm-title">弹幕设置<span style="color:#888;font-weight:400"> · 拖动此处移动</span></span>
        <button class="aidm-ic" id="set-close" title="关闭">×</button>
      </div>

      <div class="aidm-hd">功能开关</div>
      ${[
        ['master', '总开关（关闭后一切停止）'],
        ['layer', '弹幕层渲染'],
        ['pool', '弹幕池按进度播放'],
        ['preset', '预设弹幕随机发送'],
        ['capture', '抓页面内容转弹幕'],
        ['live', '直播聊天实时抓取'],
        ['autoPlatform', '自动识别平台并应用预设'],
        ['linkTask', '链接任务'],
        ['aiCompanion', '无弹幕时 AI 陪看生成'],
        ['vision', 'AI 识图发弹幕'],
        ['autoSend', '⚠ 自动发送到平台输入框（谨慎）']
      ].map(([k, t]) => `<div class="aidm-sw"><span>${t}</span>
        <button class="aidm-btn ${sw[k] ? 'on' : ''}${k === 'autoSend' ? ' warn' : ''}" data-sw="${k}">${sw[k] ? '开' : '关'}</button></div>`).join('')}

      <div class="aidm-hd">平台预设</div>
      <div class="aidm-tip" style="margin:0 0 6px">当前页：${state.platform && state.platform.length ? state.platform.map(x => x.name).join('、') : '未识别'}
        <br>自动探测选择器，抓不到时可用下方「拾取元素」补一条自定义规则。</div>
      <label>单条最大长度</label><input type="number" id="s-caplen" value="${cfg.platform.capLen}" min="10" max="100">
      <label>每次最多抓取条数</label><input type="number" id="s-maxtick" value="${cfg.platform.maxPerTick}" min="1" max="20">
      <label><input type="checkbox" id="s-dedupe" ${cfg.platform.dedupe ? 'checked' : ''}> 内容去重</label>
      <div class="aidm-row"><button class="aidm-btn" id="s-pick">拾取元素新增规则</button>
        <button class="aidm-btn" id="s-clear">去重缓存清零</button></div>
      <label>自定义规则 JSON</label><textarea id="s-rules" style="height:90px">${JSON.stringify(cfg.rules, null, 1)}</textarea>

      <div class="aidm-hd">链接任务</div>
      <label>链接（一行一个，可批量）</label><textarea id="s-urls" style="height:56px">${cfg.linkTask.urls}</textarea>
      <label>内容来源</label>
      <select id="s-lsrc">
        <option value="url">让 AI 看链接（需模型支持联网）</option>
        <option value="page">用当前页面正文文本</option>
      </select>
      <label>每个链接生成条数</label><input type="number" id="s-lcount" value="${cfg.linkTask.count}" min="5" max="100">
      <label>额外要求（可选）</label><textarea id="s-lprompt" style="height:50px">${cfg.linkTask.prompt}</textarea>
      <label><input type="checkbox" id="s-lrand" ${cfg.trigger.random ? 'checked' : ''}> 随机触发（按下方比例决定是否发出）</label>
      <label>触发比例 ${cfg.trigger.rate}</label><input type="range" id="s-lrate" min="0.1" max="1" step="0.05" value="${cfg.trigger.rate}">
      <label>进度抖动 ±<span id="v-jit">${cfg.trigger.jitter}</span> 秒</label>
      <input type="range" id="s-ljit" min="0" max="30" step="1" value="${cfg.trigger.jitter}">
      <div class="aidm-row"><button class="aidm-btn" id="s-lrun">立即执行链接任务</button></div>

      <div class="aidm-hd">AI</div>
      <label><input type="checkbox" id="s-ai" ${cfg.ai.enabled ? 'checked' : ''}> 启用 AI</label>
      <label>Base URL</label><input type="text" id="s-base" value="${cfg.ai.baseUrl}">
      <label>API Key</label><input type="text" id="s-key" value="${cfg.ai.apiKey}">
      <label>文本模型</label><input type="text" id="s-model" value="${cfg.ai.model}">
      <label>视觉模型（留空同上）</label><input type="text" id="s-vmodel" value="${cfg.ai.visionModel}">
      <label>识图提示词</label><textarea id="s-vprompt" style="height:50px">${cfg.ai.visionPrompt}</textarea>
      <label>识图条数</label><input type="number" id="s-vcount" value="${cfg.ai.visionCount}" min="1" max="10">
      <label>识图方式</label><select id="s-vregion">
        <option value="">全画面</option><option value="optional">每次框选（可跳过）</option>
        <option value="always">每次必须框选</option></select>
      <label><input type="checkbox" id="s-autof" ${cfg.ai.autoFilter ? 'checked' : ''}> 导入后自动净化</label>

      <div class="aidm-hd">频率</div>
      <label>最小间隔 <span id="v-gap">${cfg.freq.minGap}</span> 秒</label>
      <input type="range" id="s-gap" min="0" max="5" step="0.05" value="${cfg.freq.minGap}">
      <label>每分钟上限（0=不限）</label><input type="number" id="s-pm" value="${cfg.freq.perMinute}" min="0" max="600">
      <label>单次事件连发上限</label><input type="number" id="s-burst" value="${cfg.freq.burst}" min="1" max="50">
      <label>每帧并发发射数</label><input type="number" id="s-conc" value="${cfg.freq.concurrency}" min="1" max="20">

      <div class="aidm-hd">预设弹幕</div>
      <label>弹幕库（一行一条）</label><textarea id="s-pitems">${cfg.preset.items.join('\n')}</textarea>
      <label>模式</label><select id="s-pmode">
        <option value="random">随机</option><option value="sequence">顺序</option></select>
      <label>平均间隔 <span id="v-pi">${cfg.preset.interval}</span> 秒</label>
      <input type="range" id="s-pint" min="1" max="120" value="${cfg.preset.interval}">
      <label>抖动 ±<span id="v-pj">${cfg.preset.jitter}</span> 秒</label>
      <input type="range" id="s-pjit" min="0" max="60" value="${cfg.preset.jitter}">

      <div class="aidm-hd">显示</div>
      <label>速度 <span id="v-sp">${cfg.speed}</span></label>
      <input type="range" id="s-sp" min="40" max="400" value="${cfg.speed}">
      <label>字号 <span id="v-sz">${cfg.fontSize}</span></label>
      <input type="range" id="s-sz" min="12" max="48" value="${cfg.fontSize}">
      <label>不透明度 <span id="v-op">${cfg.opacity}</span></label>
      <input type="range" id="s-op" min="0.2" max="1" step="0.05" value="${cfg.opacity}">
      <label>显示区域 <span id="v-ar">${Math.round(cfg.area * 100)}%</span></label>
      <input type="range" id="s-ar" min="0.2" max="1" step="0.1" value="${cfg.area}">
      <label>方向</label><select id="s-dir"><option value="rtl">右→左</option><option value="ltr">左→右</option></select>
      <label>同屏上限</label><input type="number" id="s-max" value="${cfg.maxOnScreen}" min="10" max="300">
      <label>屏蔽词（逗号分隔）</label><textarea id="s-words" style="height:50px">${cfg.blockWords.join(',')}</textarea>
      <label>弹幕 API（弹弹play 兼容）</label><input type="text" id="s-api" value="${cfg.danmakuApi}">
      <label>发送框选择器（留空自动猜）</label><input type="text" id="s-psel" value="${cfg.pageInputSelector}">

      <div class="aidm-hd">面板</div>
      <label><input type="checkbox" id="s-autohide" ${cfg.ui.autoHide ? 'checked' : ''}> 鼠标离开 3 秒淡出</label>
      <div class="aidm-row"><button class="aidm-btn" id="s-resetpos">面板位置复位</button></div>

      <div class="aidm-row" style="margin-top:12px">
        <button class="aidm-btn on" id="s-save">保存并应用</button>
        <button class="aidm-btn" id="s-export">导出配置</button>
        <button class="aidm-btn" id="s-close">关闭</button>
      </div>
      <div class="aidm-tip">
        快捷键：Alt+D 弹幕开关 · Alt+S 设置 · Alt+V 识图 · Alt+P 预设<br>
        Alt+H 隐藏面板 · Alt+M 折叠面板<br>
        颜色区分：<span style="color:#ffd479">金=预设</span> ·
        <span style="color:#a8e6a1">绿=视频评论</span> ·
        <span style="color:#ff9db4">粉=直播聊天</span> ·
        <span style="color:#8fd3ff">蓝=链接/规则</span> ·
        <span style="color:#7fe3a0">青=AI</span>
      </div>`;
    document.body.appendChild(s);
    state.settings = s;
    const q = id => s.querySelector('#' + id);

    // 功能开关按钮
    s.querySelectorAll('[data-sw]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.sw;
        cfg.sw[k] = !cfg.sw[k]; save();
        b.classList.toggle('on', cfg.sw[k]);
        b.textContent = cfg.sw[k] ? '开' : '关';
        afterSwitch(k);
      };
    });
    function afterSwitch(k) {
      if (k === 'preset') { cfg.preset.enabled = cfg.sw.preset; save(); cfg.sw.preset ? startPreset() : stopPreset(); }
      if (k === 'live') { cfg.sw.live ? applyPlatforms(null, true) : stopLiveObserver(); }
      if (k === 'capture') { cfg.sw.capture ? bindRules() : (ruleObs && ruleObs.disconnect()); }
      if (k === 'master') {
        // 只同步面板按钮外观，不反触发它（避免状态被二次取反）
        const b = state.panel && state.panel.querySelector('#aidm-toggle');
        if (b) {
          b.textContent = cfg.sw.master ? '弹幕开' : '弹幕关';
          b.classList.toggle('on', cfg.sw.master);
        }
        if (state.layer) state.layer.style.display = cfg.sw.master ? '' : 'none';
        if (cfg.sw.master) { resetPlayback(); startPreset(); bindRules(); applyPlatforms(null, true); }
        else { stopPreset(); stopLiveObserver(); }
      }
      updateStat();
    }

    const live = (id, out, fn) => {
      const el = q(id);
      el.oninput = () => { const v = fn(el.value); if (out) q(out).textContent = v; };
    };
    live('s-sp', 'v-sp', v => { cfg.speed = +v; return v; });
    live('s-sz', 'v-sz', v => { cfg.fontSize = +v; return v; });
    live('s-op', 'v-op', v => { cfg.opacity = +v; return v; });
    live('s-ar', 'v-ar', v => { cfg.area = +v; return Math.round(v * 100) + '%'; });
    live('s-gap', 'v-gap', v => { cfg.freq.minGap = +v; return v; });
    live('s-pint', 'v-pi', v => { cfg.preset.interval = +v; return v; });
    live('s-pjit', 'v-pj', v => { cfg.preset.jitter = +v; return v; });
    live('s-lrate', null, v => { cfg.trigger.rate = +v; });
    live('s-ljit', 'v-jit', v => { cfg.trigger.jitter = +v; return v; });
    q('s-dir').value = cfg.direction; q('s-dir').onchange = e => { cfg.direction = e.target.value; };
    q('s-pmode').value = cfg.preset.mode; q('s-pmode').onchange = e => { cfg.preset.mode = e.target.value; };
    q('s-lsrc').value = cfg.linkTask.source; q('s-lsrc').onchange = e => { cfg.linkTask.source = e.target.value; };
    q('s-vregion').value = cfg.ai.visionRegion || ''; q('s-vregion').onchange = e => { cfg.ai.visionRegion = e.target.value; };
    q('s-ai').onchange = e => { cfg.ai.enabled = e.target.checked; };
    q('s-autof').onchange = e => { cfg.ai.autoFilter = e.target.checked; };
    q('s-lrand').onchange = e => { cfg.trigger.random = e.target.checked; };
    q('s-dedupe').onchange = e => { cfg.platform.dedupe = e.target.checked; };
    q('s-autohide').onchange = e => { cfg.ui.autoHide = e.target.checked; save(); };

    q('s-pick').onclick = () => {
      s.style.display = 'none';
      pickElement(el => {
        s.style.display = '';
        if (!el) return;
        cfg.rules.push({
          id: 'r' + Date.now(), enabled: true, match: location.origin + '/*',
          selector: genSelector(el), regex: '', template: '',
          dedupe: true, maxLen: 40, observe: true, toPage: false
        });
        save(); q('s-rules').value = JSON.stringify(cfg.rules, null, 1); bindRules();
      });
    };
    q('s-clear').onclick = () => { state.seen = new Set(); };
    q('s-lrun').onclick = async () => {
      try { const n = await runLinkTask(q('s-urls').value, true); alert('生成 ' + n + ' 条'); }
      catch (e) { alert(e.message); }
    };
    q('s-resetpos').onclick = () => {
      cfg.ui.pos = null; save();
      const p = state.panel;
      if (p) { p.style.right = '12px'; p.style.left = 'auto'; p.style.top = '12px'; }
    };
    q('s-save').onclick = () => {
      cfg.speed = +q('s-sp').value; cfg.fontSize = +q('s-sz').value;
      cfg.opacity = +q('s-op').value; cfg.area = +q('s-ar').value;
      cfg.maxOnScreen = +q('s-max').value || 80;
      cfg.freq.minGap = +q('s-gap').value; cfg.freq.perMinute = +q('s-pm').value || 0;
      cfg.freq.burst = +q('s-burst').value || 5; cfg.freq.concurrency = +q('s-conc').value || 3;
      cfg.preset.items = q('s-pitems').value.split('\n').map(x => x.trim()).filter(Boolean);
      cfg.platform.capLen = +q('s-caplen').value || 40;
      cfg.platform.maxPerTick = +q('s-maxtick').value || 3;
      cfg.linkTask.urls = q('s-urls').value;
      cfg.linkTask.count = +q('s-lcount').value || 20;
      cfg.linkTask.prompt = q('s-lprompt').value;
      cfg.blockWords = q('s-words').value.split(/[,，]/).map(x => x.trim()).filter(Boolean);
      try { const r = JSON.parse(q('s-rules').value || '[]'); cfg.rules = Array.isArray(r) ? r : []; }
      catch (e) { return alert('规则 JSON 错误：' + e.message); }
      cfg.ai.baseUrl = q('s-base').value.trim(); cfg.ai.apiKey = q('s-key').value.trim();
      cfg.ai.model = q('s-model').value.trim(); cfg.ai.visionModel = q('s-vmodel').value.trim();
      cfg.ai.visionPrompt = q('s-vprompt').value.trim() || DEFAULTS.ai.visionPrompt;
      cfg.ai.visionCount = +q('s-vcount').value || 1;
      cfg.pageInputSelector = q('s-psel').value.trim();
      cfg.danmakuApi = q('s-api').value.trim();
      save();
      resetPlayback(); syncLayer();
      stopPreset(); if (cfg.sw.preset) startPreset();
      bindRules();
      alert('已保存');
    };
    q('s-export').onclick = () => { GM_setClipboard(JSON.stringify(cfg, null, 2)); alert('配置已复制'); };
    q('s-close').onclick = toggleSettings;

    makeDraggable(s, q('set-bar'), null, () => {
      cfg.ui.setPos = { x: Math.round(parseFloat(s.style.left) || 0), y: Math.round(parseFloat(s.style.top) || 0) };
      save();
    });
    q('set-close').onclick = toggleSettings;
    if (cfg.ui.setPos) { s.style.right = 'auto'; s.style.left = cfg.ui.setPos.x + 'px'; s.style.top = cfg.ui.setPos.y + 'px'; }
  }

  /* ==================== 主流程 ==================== */
  function bindVideo(v) {
    state.video = v;
    ensureLayer(); syncLayer();
    v.addEventListener('play', () => setPlayback(false, v.playbackRate));
    v.addEventListener('pause', () => setPlayback(true, v.playbackRate));
    v.addEventListener('ratechange', () => setPlayback(v.paused, v.playbackRate));
    v.addEventListener('seeking', () => resetPlayback());
    v.addEventListener('loadedmetadata', () => { if (!state.list.length) resetPlayback(0); });
    log('绑定视频：' + guessTitle());
  }

  function tick() {
    const now = performance.now();
    const v = state.video;
    if (!v || !v.isConnected) {
      if (now - (state.scanAt || 0) > 600) { state.scanAt = now; const nv = pickVideo(); if (nv) bindVideo(nv); }
    } else {
      syncLayer();
      if (cfg.sw.master && !v.paused) emit(v.currentTime);
    }
    drainOut();
    if (now - (state.statAt || 0) > 1000) { state.statAt = now; updateStat(); }
    requestAnimationFrame(tick);
  }

  // 页面加载后延迟启动抓取（等评论区渲染完）
  function boot() {
    state.platform = detectPlatform();
    log('识别平台：' + (state.platform.map(p => p.name).join('、') || '无'));
    if (cfg.sw.master && cfg.sw.autoPlatform) {
      setTimeout(() => applyPlatforms(state.platform), 1500);
      setTimeout(() => applyPlatforms(state.platform), 4000);
    }
    if (cfg.sw.master && cfg.sw.capture) setTimeout(bindRules, 1800);
    if (cfg.sw.master && cfg.sw.preset) startPreset();
    if (cfg.sw.master && cfg.ai.enabled && cfg.ai.companion && !state.list.length && !cfg.sw.preset) {
      setTimeout(() => aiCompanion().then(n => { resetPlayback(); log('AI 陪看 ' + n + ' 条'); }).catch(() => {}), 2500);
    }
    if (cfg.linkTask.autoRun && cfg.sw.linkTask) setTimeout(() => runLinkTask().catch(() => {}), 3000);
  }

  document.addEventListener('keydown', e => {
    if (!e.altKey) return;
    const c = e.code;
    if (c === 'KeyD') { const b = state.panel && state.panel.querySelector('#aidm-toggle'); if (b) b.click(); }
    if (c === 'KeyS') { e.preventDefault(); toggleSettings(); }
    if (c === 'KeyV') { e.preventDefault(); visionFlow(); }
    if (c === 'KeyP') { const b = state.panel && state.panel.querySelector('#aidm-preset'); if (b) b.click(); }
    if (c === 'KeyH') { e.preventDefault(); if (state.toggleHidden) state.toggleHidden(); }
    if (c === 'KeyM') { e.preventDefault(); if (state.toggleCollapse) state.toggleCollapse(); }
  });
  window.addEventListener('resize', syncLayer);
  window.addEventListener('scroll', syncLayer, true);
  document.addEventListener('fullscreenchange', () => setTimeout(() => { ensureLayer(); syncLayer(); }, 60));

  buildPanel();
  GM_registerMenuCommand('AI 弹幕设置', toggleSettings);
  GM_registerMenuCommand('隐藏/恢复面板 (Alt+H)', () => state.toggleHidden && state.toggleHidden());
  GM_registerMenuCommand('折叠/展开面板 (Alt+M)', () => state.toggleCollapse && state.toggleCollapse());
  GM_registerMenuCommand('面板位置复位', () => {
    cfg.ui.pos = null; save();
    const p = state.panel;
    if (p) { p.style.right = '12px'; p.style.left = 'auto'; p.style.top = '12px'; }
  });
  GM_registerMenuCommand('立即抓取本页评论', () => { applyPlatforms(null, true); bindRules(); });
  GM_registerMenuCommand('执行链接任务', () => runLinkTask(null, true).catch(e => alert(e.message)));

  updateStat();
  tick();
  boot();
  log('v3.0 已启动 · 平台预设 ' + PLATFORMS.length + ' 个');
})();
