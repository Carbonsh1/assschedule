// =========================================================================
// 成都旅行公數系統 (CHENGDU SPLIT) - V3.5.1 (防連點重複記帳修復)
// =========================================================================
(function () {
  'use strict';

  const CHENGDU_META = {
    gennadius: { group: 'A', isCaptain: true,  short: 'GE' },
    juno:      { group: 'A', isCaptain: false, short: 'JU' },
    tenson:    { group: 'A', isCaptain: false, short: 'TE' },
    jason:     { group: 'A', isCaptain: false, short: 'JA' },
    kim:       { group: 'B', isCaptain: true,  short: 'KI' },
    matthew:   { group: 'B', isCaptain: false, short: 'MA' },
    hino:      { group: 'B', isCaptain: false, short: 'HI' },
    kelvin:    { group: 'B', isCaptain: false, short: 'KE' }
  };

  const CHENGDU_IDS = ['gennadius', 'juno', 'tenson', 'jason', 'kim', 'matthew', 'hino', 'kelvin'];
  const GROUP_A_IDS = ['gennadius', 'juno', 'tenson', 'jason'];
  const GROUP_B_IDS = ['kim', 'matthew', 'hino', 'kelvin'];

  const STORAGE_KEY_CD_DATA = 'SHIT_HUB_CHENGDU_DATA_V1';
  const STORAGE_KEY_CD_CFG  = 'SHIT_HUB_CHENGDU_CFG_V1';
  const CLOUD_KEY_CD_DATA   = 'chengdu:expenses';
  const CLOUD_KEY_CD_CFG    = 'chengdu:config';

  const SVG = {
    overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9" rx="1.5"></rect><rect x="14" y="3" width="7" height="5" rx="1.5"></rect><rect x="14" y="12" width="7" height="9" rx="1.5"></rect><rect x="3" y="16" width="7" height="5" rx="1.5"></rect></svg>',
    list:     '<svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1"></circle><circle cx="4" cy="12" r="1"></circle><circle cx="4" cy="18" r="1"></circle></svg>',
    repay:    '<svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4"></path><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><path d="M7 23l-4-4 4-4"></path><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>',
    logs:     '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 15"></polyline></svg>',
    plus:     '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
    sync:     '<svg viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>',
    calc:     '<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"></rect><line x1="8" y1="6" x2="16" y2="6"></line><line x1="8" y1="11" x2="8.01" y2="11"></line><line x1="12" y1="11" x2="12.01" y2="11"></line><line x1="16" y1="11" x2="16.01" y2="11"></line><line x1="8" y1="15" x2="8.01" y2="15"></line><line x1="12" y1="15" x2="12.01" y2="15"></line><line x1="16" y1="15" x2="16.01" y2="15"></line><line x1="8" y1="19" x2="12" y2="19"></line><line x1="16" y1="19" x2="16.01" y2="19"></line></svg>',
    wallet:   '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>',
    swap:     '<svg viewBox="0 0 24 24"><path d="M7 16V4m0 0L3 8m4-4l4 4"></path><path d="M17 8v12m0 0l4-4m-4 4l-4-4"></path></svg>'
  };

  let cdData = { expenses: [], repayments: [], logs: [] };
  let cdConfig = { refRateRmbToHkd: 1.08 };
  let cdActiveTab = 'overview';

  let cdForm = {
    editingId: null,
    currency: 'RMB',
    payerId: 'gennadius',
    splitMode: 'equal',
    selectedIds: [...CHENGDU_IDS],
    customAmounts: {},
    totalAutoSynced: true,
    calcOpen: false,
    calcExpr: '',
    payerExpandedMobile: false
  };

  let cdRepayForm = {
    currency: 'RMB',
    fromId: '',
    toId: '',
    contextOwed: { RMB: 0, HKD: 0 }
  };

  let cdConfirmCallback = null;

  const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const fmtMoney = n => {
    const v = round2(n || 0);
    return (Object.is(v, -0) ? 0 : v).toFixed(2);
  };
  const fmtCleanNum = n => {
    const v = round2(n || 0);
    return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '');
  };
  const fmtSigned = n => {
    const v = round2(n || 0);
    if (Math.abs(v) < 0.005) return '0.00';
    return (v > 0 ? '+' : '-') + Math.abs(v).toFixed(2);
  };
  const fmtTime = ts => {
    const d = new Date(ts);
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const esc = t => (typeof escPro === 'function' ? escPro(t) : String(t ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s])));
  const getMember = id => (typeof MEMBERS_CONFIG !== 'undefined' ? MEMBERS_CONFIG.find(m => m.id === id) : null);
  const getMemberName = id => getMember(id)?.name || id;
  const isMe = id => !!(typeof state !== 'undefined' && state.currentUser && state.currentUser.memberId === id);
  const isChengduUser = () => !!(typeof state !== 'undefined' && state.currentUser && CHENGDU_IDS.includes(state.currentUser.memberId));
  const isGennadius = () => !!(typeof state !== 'undefined' && state.currentUser && state.currentUser.memberId === 'gennadius');

  // 自動同步 iOS Safari 狀態列、底部安全區與回彈底色，消除邊緣露白
  function syncMobileChromeTheme() {
    const fallbackBg = '#0b1120';
    let bg = fallbackBg;
    try {
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      if (bodyBg && bodyBg !== 'rgba(0, 0, 0, 0)' && bodyBg !== 'transparent' && bodyBg !== 'rgb(255, 255, 255)') {
        bg = bodyBg;
      }
    } catch {}

    document.documentElement.style.backgroundColor = bg;

    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = bg;

    let metaBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (!metaBar) {
      metaBar = document.createElement('meta');
      metaBar.name = 'apple-mobile-web-app-status-bar-style';
      document.head.appendChild(metaBar);
    }
    metaBar.content = 'black-translucent';
  }

  function parseCustomExpr(raw) {
    const str = String(raw ?? '').trim().replace(/,/g, '');
    if (!str) return 0;
    if (!/^[0-9+\-*/().\s]+$/.test(str)) return NaN;
    try {
      const val = Function(`"use strict"; return (${str});`)();
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return NaN;
      return round2(val);
    } catch {
      return NaN;
    }
  }

  function getGroupBadgeHtml(id) {
    const meta = CHENGDU_META[id];
    if (!meta) return '';
    return `<span class="member-chengdu-badge group-${meta.group.toLowerCase()}">組 ${meta.group}${meta.isCaptain ? ' ★' : ''}</span>`;
  }

  // 時間感知預設項目（05-10 早餐 / 11-14 午餐 / 15-16 下午茶 / 17-20 晚餐 / 21-04 宵夜）
  function getTimeAwarePresets() {
    const h = new Date().getHours();
    let meal = '宵夜';
    if (h >= 5 && h < 11) meal = '早餐';
    else if (h >= 11 && h < 15) meal = '午餐';
    else if (h >= 15 && h < 17) meal = '下午茶';
    else if (h >= 17 && h < 21) meal = '晚餐';
    return [
      { label: meal, primary: true },
      { label: '打車' },
      { label: '飲品' },
      { label: '門票' },
      { label: '零食' }
    ];
  }

  // =========================================================================
  // 站內確認視窗
  // =========================================================================
  function openCdConfirm(title, message, confirmLabel, onConfirm) {
    const bd = document.getElementById('cdConfirmModalBackdrop');
    if (!bd) return;
    document.getElementById('cdConfirmTitle').textContent = title || '確認操作';
    document.getElementById('cdConfirmMsg').textContent = message || '';
    document.getElementById('cdConfirmOk').textContent = confirmLabel || '確認';
    cdConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    bd.classList.add('active');
  }

  function closeCdConfirm() {
    const bd = document.getElementById('cdConfirmModalBackdrop');
    if (bd) bd.classList.remove('active');
    cdConfirmCallback = null;
  }

  // =========================================================================
  // 本機與 Cloudflare KV 同步（Pull-then-Merge）
  // =========================================================================
  function loadCdLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CD_DATA);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          cdData.expenses   = Array.isArray(p.expenses) ? p.expenses : [];
          cdData.repayments = Array.isArray(p.repayments) ? p.repayments : [];
          cdData.logs       = Array.isArray(p.logs) ? p.logs : [];
        }
      }
      const cfg = localStorage.getItem(STORAGE_KEY_CD_CFG);
      if (cfg) {
        const c = JSON.parse(cfg);
        if (c && Number(c.refRateRmbToHkd) > 0) cdConfig.refRateRmbToHkd = Number(c.refRateRmbToHkd);
      }
    } catch (e) { console.warn('[Chengdu] local load error', e); }
  }

  function saveCdLocal() {
    try {
      localStorage.setItem(STORAGE_KEY_CD_DATA, JSON.stringify(cdData));
      localStorage.setItem(STORAGE_KEY_CD_CFG, JSON.stringify(cdConfig));
    } catch (e) { console.warn('[Chengdu] local save error', e); }
  }

  function mergeById(localArr, remoteArr) {
    const map = new Map();
    (remoteArr || []).forEach(it => { if (it && it.id) map.set(it.id, it); });
    (localArr || []).forEach(it => {
      if (!it || !it.id) return;
      const ex = map.get(it.id);
      const tNew = it.updatedAt || it.createdAt || it.at || 0;
      const tOld = ex ? (ex.updatedAt || ex.createdAt || ex.at || 0) : -1;
      if (!ex || tNew >= tOld) map.set(it.id, it);
    });
    return [...map.values()].sort((a, b) => (b.createdAt || b.at || 0) - (a.createdAt || a.at || 0));
  }

  async function pullCdCloud(silent = true) {
    if (typeof CloudSync === 'undefined') return;
    const syncBtn = document.getElementById('btnCdSyncCloud');
    if (!silent && syncBtn) syncBtn.classList.add('is-syncing');
    try {
      const [remoteData, remoteCfg] = await Promise.all([
        CloudSync.pull(CLOUD_KEY_CD_DATA),
        CloudSync.pull(CLOUD_KEY_CD_CFG)
      ]);
      if (remoteData && typeof remoteData === 'object') {
        cdData.expenses   = Array.isArray(remoteData.expenses) ? remoteData.expenses : [];
        cdData.repayments = Array.isArray(remoteData.repayments) ? remoteData.repayments : [];
        cdData.logs       = Array.isArray(remoteData.logs) ? remoteData.logs : [];
      }
      if (remoteCfg && Number(remoteCfg.refRateRmbToHkd) > 0) {
        cdConfig.refRateRmbToHkd = Number(remoteCfg.refRateRmbToHkd);
      }
      saveCdLocal();
      renderAll();
      if (!silent && typeof showToast === 'function') showToast('已同步最新資料');
    } finally {
      if (syncBtn) syncBtn.classList.remove('is-syncing');
    }
  }

  async function commitCdMutation(mutator) {
    if (typeof CloudSync !== 'undefined') {
      const remote = await CloudSync.pull(CLOUD_KEY_CD_DATA);
      if (remote && typeof remote === 'object') {
        cdData.expenses   = mergeById(cdData.expenses, remote.expenses);
        cdData.repayments = mergeById(cdData.repayments, remote.repayments);
        cdData.logs       = mergeById(cdData.logs, remote.logs);
      }
    }
    mutator();
    saveCdLocal();
    renderAll();
    if (typeof CloudSync !== 'undefined') {
      await CloudSync.pushNow(CLOUD_KEY_CD_DATA, cdData);
    }
  }

  function pushLog(action, summary, detail, undoMeta) {
    const actor = state.currentUser ? state.currentUser.username : 'Unknown';
    cdData.logs.unshift({
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      at: Date.now(),
      actor,
      action,
      summary,
      detail: detail || '',
      undoMeta: undoMeta || null,
      undone: false
    });
    if (cdData.logs.length > 250) cdData.logs.length = 250;
  }

  // =========================================================================
  // 核心計數引擎（RMB / HKD 嚴格分開）
  // =========================================================================
  function computeBalances() {
    const net = { RMB: {}, HKD: {} };
    const total = { RMB: 0, HKD: 0 };
    CHENGDU_IDS.forEach(id => { net.RMB[id] = 0; net.HKD[id] = 0; });

    cdData.expenses.filter(e => !e.deleted).forEach(exp => {
      const cur = exp.currency === 'HKD' ? 'HKD' : 'RMB';
      const amt = Number(exp.amount) || 0;
      total[cur] += amt;
      if (net[cur][exp.payerId] !== undefined) net[cur][exp.payerId] += amt;
      Object.entries(exp.splits || {}).forEach(([uid, share]) => {
        if (net[cur][uid] !== undefined) net[cur][uid] -= (Number(share) || 0);
      });
    });

    cdData.repayments.filter(r => !r.deleted).forEach(rep => {
      const cur = rep.currency === 'HKD' ? 'HKD' : 'RMB';
      const amt = Number(rep.amount) || 0;
      if (net[cur][rep.fromId] !== undefined) net[cur][rep.fromId] += amt;
      if (net[cur][rep.toId]   !== undefined) net[cur][rep.toId]   -= amt;
    });

    CHENGDU_IDS.forEach(id => {
      net.RMB[id] = round2(net.RMB[id]);
      net.HKD[id] = round2(net.HKD[id]);
    });
    return { net, total: { RMB: round2(total.RMB), HKD: round2(total.HKD) } };
  }

  function computeMinTransfers(balanceMap) {
    const creditors = [];
    const debtors = [];
    Object.entries(balanceMap).forEach(([id, val]) => {
      const v = round2(val);
      if (v > 0.01) creditors.push({ id, amt: v });
      else if (v < -0.01) debtors.push({ id, amt: -v });
    });
    creditors.sort((a, b) => b.amt - a.amt);
    debtors.sort((a, b) => b.amt - a.amt);

    const out = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i], c = creditors[j];
      const pay = round2(Math.min(d.amt, c.amt));
      if (pay > 0.01) out.push({ from: d.id, to: c.id, amount: pay });
      d.amt = round2(d.amt - pay);
      c.amt = round2(c.amt - pay);
      if (d.amt <= 0.01) i++;
      if (c.amt <= 0.01) j++;
    }
    return out;
  }

  function getReceiverSettlements() {
    const { net } = computeBalances();
    const tRmb = computeMinTransfers(net.RMB);
    const tHkd = computeMinTransfers(net.HKD);
    const rate = cdConfig.refRateRmbToHkd;
    const byReceiver = new Map();

    const ensure = (toId, fromId) => {
      if (!byReceiver.has(toId)) byReceiver.set(toId, new Map());
      const m = byReceiver.get(toId);
      if (!m.has(fromId)) m.set(fromId, { fromId, hkd: 0, rmb: 0 });
      return m.get(fromId);
    };
    tHkd.forEach(t => { ensure(t.to, t.from).hkd = round2(ensure(t.to, t.from).hkd + t.amount); });
    tRmb.forEach(t => { ensure(t.to, t.from).rmb = round2(ensure(t.to, t.from).rmb + t.amount); });

    const cards = [];
    byReceiver.forEach((payerMap, receiverId) => {
      const payers = [...payerMap.values()].map(p => ({
        ...p,
        estHkd: round2(p.hkd + p.rmb * rate)
      })).sort((a, b) => {
        const aMe = isMe(a.fromId) ? 1 : 0;
        const bMe = isMe(b.fromId) ? 1 : 0;
        if (aMe !== bMe) return bMe - aMe;
        return b.estHkd - a.estHkd;
      });
      const totalHkd = round2(payers.reduce((s, p) => s + p.hkd, 0));
      const totalRmb = round2(payers.reduce((s, p) => s + p.rmb, 0));
      const totalEst = round2(totalHkd + totalRmb * rate);
      cards.push({ receiverId, payers, totalHkd, totalRmb, totalEst });
    });

    return cards.sort((a, b) => {
      const aMe = isMe(a.receiverId) ? 1 : 0;
      const bMe = isMe(b.receiverId) ? 1 : 0;
      if (aMe !== bMe) return bMe - aMe;
      return b.totalEst - a.totalEst;
    });
  }

  function getOwedBetween(fromId, toId) {
    const { net } = computeBalances();
    const rmbHit = computeMinTransfers(net.RMB).find(t => t.from === fromId && t.to === toId);
    const hkdHit = computeMinTransfers(net.HKD).find(t => t.from === fromId && t.to === toId);
    return { RMB: rmbHit ? rmbHit.amount : 0, HKD: hkdHit ? hkdHit.amount : 0 };
  }

  // =========================================================================
  // 手機底部導覽列：毛玻璃滑動膠囊位置同步
  // =========================================================================
  function updateBottomNavIndicator(immediate = false, popActive = false) {
    const nav = document.getElementById('cdMobileBottomNav');
    const indicator = document.getElementById('cdBottomNavIndicator');
    if (!nav || !indicator || !nav.classList.contains('active')) return;

    const activeBtn = nav.querySelector(`.cd-bottom-nav-btn[data-cd-tab="${cdActiveTab}"]`);
    if (!activeBtn || activeBtn.offsetWidth === 0) return;

    if (immediate) indicator.classList.add('no-anim');
    indicator.style.width = `${activeBtn.offsetWidth}px`;
    indicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
    indicator.classList.add('ready');

    if (immediate) {
      indicator.getBoundingClientRect();
      indicator.classList.remove('no-anim');
    }

    if (popActive) {
      activeBtn.classList.remove('pop-anim');
      void activeBtn.offsetWidth;
      activeBtn.classList.add('pop-anim');
    }
  }

  // =========================================================================
  // 動態建立 DOM
  // =========================================================================
  function injectChengduDOM() {
    if (document.getElementById('chengduWorkspace')) return;

    const sidebarViewport = document.querySelector('.sidebar-content-viewport');
    const sidebarSchedule = document.getElementById('sidebarScheduleBody');
    if (sidebarViewport && sidebarSchedule) {
      const cdSidebar = document.createElement('div');
      cdSidebar.className = 'sidebar-expanded-body';
      cdSidebar.id = 'sidebarChengduBody';
      cdSidebar.style.display = 'none';
      cdSidebar.innerHTML = `
        <div id="mobileChengduTopAnchor"></div>
        <div>
          <div class="sidebar-group-title"><span>成都公數</span><span class="count">8 人</span></div>
          <div class="btn-group-toggle" style="grid-template-columns:1fr; gap:6px;">
            <button class="btn-group-item active" data-cd-nav="overview">總覽</button>
            <button class="btn-group-item" data-cd-nav="expenses">明細</button>
            <button class="btn-group-item" data-cd-nav="repayments">還款</button>
            <button class="btn-group-item" id="btnSidebarCdLogs" data-cd-nav="logs" style="display:none;">修改記錄</button>
          </div>
        </div>
        <div>
          <div class="sidebar-group-title"><span>快速操作</span></div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button class="btn-chengdu-entry" id="btnSidebarAddExpense">${SVG.plus}<span>新增賬單</span></button>
            <button class="btn-cd-sidebar-sub" id="btnSidebarAddRepayment">${SVG.repay}<span>記錄還款</span></button>
          </div>
        </div>
        <div style="margin-top:auto; border-top:1px solid var(--glass-border); padding-top:12px;">
          <div class="sidebar-group-title"><span>切換功能</span></div>
          <div class="btn-group-toggle" style="grid-template-columns:1fr; gap:6px;">
            <button class="btn-group-item" id="btnSwitchToScheduleFromCd">課表系統</button>
            <button class="btn-group-item" id="btnSwitchToToolboxFromCd">工具箱</button>
          </div>
        </div>
      `;
      sidebarViewport.insertBefore(cdSidebar, sidebarSchedule);

      const mkReturnBtn = id => {
        const b = document.createElement('button');
        b.className = 'btn-chengdu-entry';
        b.id = id;
        b.style.display = 'none';
        b.innerHTML = `${SVG.wallet}<span>成都旅行公數</span>`;
        b.addEventListener('click', () => {
          switchModule('chengdu');
          document.getElementById('sidebar')?.classList.remove('mobile-open');
        });
        return b;
      };
      sidebarSchedule.insertBefore(mkReturnBtn('btnOpenChengduFromSchedule'), sidebarSchedule.children[2] || null);
      const sidebarToolbox = document.getElementById('sidebarToolboxBody');
      if (sidebarToolbox) sidebarToolbox.insertBefore(mkReturnBtn('btnOpenChengduFromToolbox'), sidebarToolbox.firstChild);
    }

    const contentContainer = document.getElementById('contentContainer');
    if (contentContainer) {
      const ws = document.createElement('section');
      ws.className = 'chengdu-workspace';
      ws.id = 'chengduWorkspace';
      ws.innerHTML = `
        <div class="cd-topbar-minimal">
          <div class="cd-topbar-left">
            <span class="cd-topbar-kicker">CHENGDU TRIP <span class="cd-slash">//</span> EXPENSE SPLIT</span>
          </div>
          <div class="cd-topbar-actions">
            <label class="cd-rate-pill" title="參考匯率（僅供折算顯示）">
              <span>1 RMB ≈</span>
              <input type="number" id="cdRefRateInput" step="0.01" min="0.1" max="10" value="1.08" />
              <span>HKD</span>
            </label>
            <button class="btn-action-glass" id="btnCdSyncCloud" title="同步">${SVG.sync}<span>同步</span></button>
            <button class="btn-action-glass primary-action" id="btnCdOpenAddExpense">${SVG.plus}<span>新增賬單</span></button>
          </div>
        </div>

        <div class="cd-tabs-bar" id="cdTabsBar">
          <button class="cd-tab-btn active" data-cd-tab="overview">總覽</button>
          <button class="cd-tab-btn" data-cd-tab="expenses">明細 (<span id="cdExpCountBadge">0</span>)</button>
          <button class="cd-tab-btn" data-cd-tab="repayments">還款 (<span id="cdRepCountBadge">0</span>)</button>
          <button class="cd-tab-btn" id="btnCdTabLogs" data-cd-tab="logs" style="display:none;">修改記錄</button>
        </div>

        <!-- Tab 1: 總覽 -->
        <div class="cd-view-pane active" id="cdViewOverview">
          <div class="cd-my-net-card" id="cdMyNetCard"></div>
          <div class="cd-two-col">
            <div class="cd-card">
              <div class="cd-card-header">
                <div class="cd-card-title">${SVG.overview}<span>成員淨額</span></div>
              </div>
              <div class="cd-table-wrap">
                <table class="cd-net-table">
                  <thead>
                    <tr>
                      <th>成員</th>
                      <th>RMB</th>
                      <th>HKD</th>
                      <th>預計合計</th>
                    </tr>
                  </thead>
                  <tbody id="cdNetTableBody"></tbody>
                </table>
              </div>
            </div>
            <div class="cd-card" id="cdOverviewSettleCard">
              <div class="cd-card-header">
                <div class="cd-card-title">${SVG.repay}<span>結算方案</span></div>
              </div>
              <div class="cd-settle-list" id="cdSettleOverviewList"></div>
            </div>
          </div>
          <div class="cd-team-footer-bar" id="cdTeamFooterBar"></div>
        </div>

        <!-- Tab 2: 明細 -->
        <div class="cd-view-pane" id="cdViewExpenses">
          <div class="cd-card cd-mobile-only-settle">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.repay}<span>結算方案</span></div>
            </div>
            <div class="cd-settle-list" id="cdSettleMobileList"></div>
          </div>
          <div class="cd-card">
            <div class="cd-card-header" style="flex-wrap:wrap;">
              <div class="cd-card-title">${SVG.list}<span>賬單明細</span></div>
              <div style="display:flex; gap:6px;">
                <select class="soft-input" id="cdFilterCurrency" style="width:auto; padding:5px 9px;">
                  <option value="ALL">全部幣別</option>
                  <option value="RMB">RMB</option>
                  <option value="HKD">HKD</option>
                </select>
                <select class="soft-input" id="cdFilterMember" style="width:auto; padding:5px 9px;">
                  <option value="ALL">全部成員</option>
                </select>
              </div>
            </div>
            <div class="cd-expense-list" id="cdExpensesList"></div>
          </div>
        </div>

        <!-- Tab 3: 還款 -->
        <div class="cd-view-pane" id="cdViewRepayments">
          <div class="cd-card cd-my-repay-card" id="cdMyRepaySummaryCard">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.wallet}<span>我的待結清單</span></div>
            </div>
            <div class="cd-my-repay-grid" id="cdMyRepaySummaryGrid"></div>
          </div>
          <div class="cd-card">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.repay}<span>還款記錄</span></div>
              <button class="btn-action-glass primary-action" id="btnCdOpenRepayInline" style="padding:5px 11px; font-size:0.74rem;">記錄還款</button>
            </div>
            <div class="cd-expense-list" id="cdRepaymentsList"></div>
          </div>
        </div>

        <!-- Tab 4: 修改記錄（僅 Gennadius） -->
        <div class="cd-view-pane" id="cdViewLogs">
          <div class="cd-card">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.logs}<span>修改記錄</span></div>
            </div>
            <div class="cd-expense-list" id="cdLogsList"></div>
          </div>
        </div>
      `;
      contentContainer.insertBefore(ws, contentContainer.firstChild);
    }

    const miniNetPill = document.createElement('div');
    miniNetPill.className = 'cd-mobile-net-pill';
    miniNetPill.id = 'cdMobileNetPill';
    document.body.appendChild(miniNetPill);

    const bNav = document.createElement('nav');
    bNav.className = 'cd-mobile-bottom-nav';
    bNav.id = 'cdMobileBottomNav';
    bNav.innerHTML = `
      <div class="cd-bottom-nav-indicator" id="cdBottomNavIndicator" aria-hidden="true"></div>
      <button class="cd-bottom-nav-btn active" data-cd-tab="overview">${SVG.overview}<span>總覽</span></button>
      <button class="cd-bottom-nav-btn" data-cd-tab="expenses">${SVG.list}<span>明細</span></button>
      <button class="cd-bottom-nav-btn" data-cd-tab="repayments">${SVG.repay}<span>還款</span></button>
      <button class="cd-bottom-nav-btn" id="btnCdBottomLogs" data-cd-tab="logs" style="display:none;">${SVG.logs}<span>記錄</span></button>
    `;
    document.body.appendChild(bNav);

    const modals = document.createElement('div');
    modals.innerHTML = `
      <!-- 新增 / 編輯賬單彈窗 -->
      <div class="glass-modal-backdrop" id="cdExpenseModalBackdrop">
        <div class="cd-exp-modal-shell">
          <div class="glass-modal-card cd-exp-modal-card">
            <div class="modal-header-row">
              <div class="modal-title" id="cdExpModalTitle">新增賬單</div>
              <button class="btn-icon-close" id="btnCloseCdExpModal">×</button>
            </div>

            <div class="cd-exp-modal-scroll" id="cdExpModalScroll">
              <div class="modal-section">
                <div class="modal-section-title">項目名稱</div>
                <input type="text" class="modal-input-field" id="cdExpTitle" placeholder="輸入項目名稱" maxlength="40" />
                <div class="cd-preset-chips" id="cdExpPresetChips"></div>
              </div>

              <div class="modal-section">
                <div class="modal-section-title">金額</div>
                <div class="cd-amount-row">
                  <div class="cd-curr-seg">
                    <button type="button" class="cd-curr-btn active" data-cd-curr="RMB">RMB</button>
                    <button type="button" class="cd-curr-btn" data-cd-curr="HKD">HKD</button>
                  </div>
                  <input type="number" class="modal-input-field" id="cdExpAmount" step="0.01" min="0" placeholder="0.00" style="font-family:var(--font-mono); font-weight:800; height:42px;" />
                  <button type="button" class="cd-calc-toggle-btn" id="btnCdCalcToggle" title="計算器">${SVG.calc}</button>
                </div>
                <div id="cdMobileCalcSlot"></div>
              </div>

              <div class="modal-section">
                <div class="modal-section-title">付款人</div>
                <div class="cd-payer-collapsed-bar" id="cdPayerCollapsedBar">
                  <div class="cd-payer-selected-pill" id="cdPayerSelectedPill"></div>
                  <button type="button" class="cd-payer-change-btn" id="btnCdTogglePayerMobile" title="更改付款人">${SVG.swap}</button>
                </div>
                <div class="cd-payer-grid-wrap" id="cdPayerGridWrap">
                  <div class="cd-payer-grid-inner">
                    <div class="cd-payer-grid" id="cdExpPayerGrid"></div>
                  </div>
                </div>
              </div>

              <div class="modal-section">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                  <div class="modal-section-title">分攤對象</div>
                  <div class="cd-quick-group-row">
                    <button type="button" class="cd-quick-btn" data-cd-quick="ALL">全員</button>
                    <button type="button" class="cd-quick-btn" data-cd-quick="A">組 A</button>
                    <button type="button" class="cd-quick-btn" data-cd-quick="B">組 B</button>
                    <button type="button" class="cd-quick-btn clear-btn" data-cd-quick="CLEAR">清除</button>
                  </div>
                </div>
                <div class="btn-group-toggle" style="margin:2px 0 4px;">
                  <button type="button" class="btn-group-item active" id="btnCdSplitEqual">均分</button>
                  <button type="button" class="btn-group-item" id="btnCdSplitCustom">自訂金額</button>
                </div>
                <div class="cd-split-groups-grid" id="cdExpSplitGroups"></div>
                <div class="cd-split-status-bar ok" id="cdSplitStatusBar"></div>
              </div>
            </div>

            <div class="modal-footer-row cd-exp-modal-footer-sticky">
              <button type="button" class="modal-btn" id="btnCancelCdExp">取消</button>
              <button type="button" class="modal-btn confirm" id="btnSaveCdExp">儲存賬單</button>
            </div>
          </div>

          <div class="cd-mini-calc" id="cdMiniCalc">
            <div class="cd-calc-head">
              <span>CALCULATOR</span>
              <span class="cd-calc-kbd-hint">支援鍵盤輸入</span>
            </div>
            <div class="cd-calc-screen" id="cdCalcScreen">0</div>
            <div class="cd-calc-grid">
              <button type="button" class="cd-calc-key op" data-ck="C">C</button>
              <button type="button" class="cd-calc-key op" data-ck="DEL">⌫</button>
              <button type="button" class="cd-calc-key op" data-ck="/">÷</button>
              <button type="button" class="cd-calc-key op" data-ck="*">×</button>
              <button type="button" class="cd-calc-key" data-ck="7">7</button>
              <button type="button" class="cd-calc-key" data-ck="8">8</button>
              <button type="button" class="cd-calc-key" data-ck="9">9</button>
              <button type="button" class="cd-calc-key op" data-ck="-">−</button>
              <button type="button" class="cd-calc-key" data-ck="4">4</button>
              <button type="button" class="cd-calc-key" data-ck="5">5</button>
              <button type="button" class="cd-calc-key" data-ck="6">6</button>
              <button type="button" class="cd-calc-key op" data-ck="+">+</button>
              <button type="button" class="cd-calc-key" data-ck="1">1</button>
              <button type="button" class="cd-calc-key" data-ck="2">2</button>
              <button type="button" class="cd-calc-key" data-ck="3">3</button>
              <button type="button" class="cd-calc-key eq" data-ck="=">=</button>
              <button type="button" class="cd-calc-key" data-ck="0" style="grid-column:span 2;">0</button>
              <button type="button" class="cd-calc-key" data-ck=".">.</button>
              <button type="button" class="cd-calc-key eq" data-ck="APPLY">套用</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 記錄還款彈窗 -->
      <div class="glass-modal-backdrop" id="cdRepayModalBackdrop">
        <div class="glass-modal-card">
          <div class="modal-header-row">
            <div class="modal-title">記錄還款</div>
            <button class="btn-icon-close" id="btnCloseCdRepayModal">×</button>
          </div>
          <div class="form-grid-row">
            <div class="modal-section">
              <div class="modal-section-title">還款人</div>
              <select class="modal-select-field" id="cdRepayFrom"></select>
            </div>
            <div class="modal-section">
              <div class="modal-section-title">收款人</div>
              <select class="modal-select-field" id="cdRepayTo"></select>
            </div>
          </div>
          <div class="modal-section">
            <div class="modal-section-title">幣別與金額</div>
            <div style="display:grid; grid-template-columns: 112px 1fr; gap:8px;">
              <div class="cd-curr-seg">
                <button type="button" class="cd-curr-btn active" data-repay-curr="RMB">RMB</button>
                <button type="button" class="cd-curr-btn" data-repay-curr="HKD">HKD</button>
              </div>
              <input type="number" class="modal-input-field" id="cdRepayAmount" step="0.01" min="0" placeholder="0.00" style="font-family:var(--font-mono); font-weight:800; height:42px;" />
            </div>
            <button type="button" class="cd-quick-btn" id="btnCdRepayFillFull" style="align-self:flex-start; margin-top:2px;">填入應還全額</button>
            <div class="cd-repay-warn" id="cdRepayCurrencyWarn"></div>
          </div>
          <div class="modal-section">
            <div class="modal-section-title">備註</div>
            <input type="text" class="modal-input-field" id="cdRepayNote" placeholder="選填" maxlength="40" />
          </div>
          <div class="modal-footer-row">
            <button type="button" class="modal-btn" id="btnCancelCdRepay">取消</button>
            <button type="button" class="modal-btn confirm" id="btnSaveCdRepay">確認還款</button>
          </div>
        </div>
      </div>

      <!-- 站內毛玻璃確認彈窗 -->
      <div class="glass-modal-backdrop" id="cdConfirmModalBackdrop">
        <div class="glass-modal-card cd-confirm-card">
          <div class="modal-header-row">
            <div class="modal-title" id="cdConfirmTitle">確認操作</div>
            <button class="btn-icon-close" id="btnCloseCdConfirm">×</button>
          </div>
          <div class="cd-confirm-msg" id="cdConfirmMsg"></div>
          <div class="modal-footer-row">
            <button type="button" class="modal-btn" id="cdConfirmCancel">取消</button>
            <button type="button" class="modal-btn danger" id="cdConfirmOk">確認</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modals);
  }

  function syncCalcPlacement() {
    const calc = document.getElementById('cdMiniCalc');
    const mobileSlot = document.getElementById('cdMobileCalcSlot');
    const shell = document.querySelector('.cd-exp-modal-shell');
    if (!calc || !mobileSlot || !shell) return;
    if (window.innerWidth <= 900) {
      if (calc.parentElement !== mobileSlot) mobileSlot.appendChild(calc);
    } else {
      if (calc.parentElement !== shell) shell.appendChild(calc);
    }
  }

  function syncMobileTopToolsForChengdu() {
    const anchor = document.getElementById('mobileChengduTopAnchor');
    const schedBody = document.getElementById('sidebarScheduleBody');
    const topEl = document.getElementById('mobileSidebarTop');
    const toolsEl = document.getElementById('mobileSidebarTools');
    if (!anchor || !schedBody || !topEl || !toolsEl) return;

    if (window.innerWidth <= 900 && state.currentModule === 'chengdu') {
      if (topEl.parentElement !== anchor) anchor.appendChild(topEl);
      if (toolsEl.parentElement !== anchor) anchor.appendChild(toolsEl);
    } else {
      if (topEl.parentElement !== schedBody) schedBody.insertBefore(topEl, schedBody.firstChild);
      if (toolsEl.parentElement !== schedBody) schedBody.insertBefore(toolsEl, topEl.nextSibling);
    }
  }

  // =========================================================================
  // 畫面渲染
  // =========================================================================
  function renderAll() {
    if (!document.getElementById('chengduWorkspace')) return;
    const isAdmin = isGennadius();
    ['btnCdTabLogs', 'btnSidebarCdLogs', 'btnCdBottomLogs'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = isAdmin ? '' : 'none';
    });

    const rateInput = document.getElementById('cdRefRateInput');
    if (rateInput && document.activeElement !== rateInput) {
      rateInput.value = cdConfig.refRateRmbToHkd;
    }

    const activeExp = cdData.expenses.filter(e => !e.deleted);
    const activeRep = cdData.repayments.filter(r => !r.deleted);
    const expBadge = document.getElementById('cdExpCountBadge');
    const repBadge = document.getElementById('cdRepCountBadge');
    if (expBadge) expBadge.textContent = activeExp.length;
    if (repBadge) repBadge.textContent = activeRep.length;

    const filterSel = document.getElementById('cdFilterMember');
    if (filterSel && filterSel.options.length <= 1) {
      CHENGDU_IDS.forEach(id => {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = getMemberName(id);
        filterSel.appendChild(opt);
      });
    }

    renderPersonalAndTeam();
    renderNetTable();
    renderSettlements();
    renderExpenses();
    renderMyRepaySummary();
    renderRepayments();
    if (isAdmin) renderLogs();
    requestAnimationFrame(() => updateBottomNavIndicator(false, false));
  }

  function renderPersonalAndTeam() {
    const { net, total } = computeBalances();
    const rate = cdConfig.refRateRmbToHkd;
    const myId = state.currentUser?.memberId;
    const myRmb = myId ? (net.RMB[myId] || 0) : 0;
    const myHkd = myId ? (net.HKD[myId] || 0) : 0;
    const myEst = round2(myHkd + myRmb * rate);
    const cls = myEst > 0.01 ? 'cd-amt-pos' : myEst < -0.01 ? 'cd-amt-neg' : 'cd-amt-zero';

    const myCard = document.getElementById('cdMyNetCard');
    if (myCard) {
      myCard.innerHTML = `
        <div class="cd-my-net-main">
          <div class="cd-my-net-label">我的預計淨額 (HKD)</div>
          <div class="cd-my-net-value ${cls}">${fmtSigned(myEst)}</div>
        </div>
        <div class="cd-my-net-sub">
          <span>RMB <strong>${fmtSigned(myRmb)}</strong></span>
          <span>HKD <strong>${fmtSigned(myHkd)}</strong></span>
        </div>
      `;
    }

    const pill = document.getElementById('cdMobileNetPill');
    if (pill) {
      pill.innerHTML = `
        <span class="cd-mobile-net-pill-label">我的預計淨額</span>
        <span class="cd-mobile-net-pill-right">
          <span class="${cls}">HKD ${fmtSigned(myEst)}</span>
          <span style="color:var(--text-dim); font-size:0.68rem;">RMB ${fmtSigned(myRmb)}</span>
        </span>
      `;
    }

    const teamBar = document.getElementById('cdTeamFooterBar');
    if (teamBar) {
      const teamEst = round2(total.HKD + total.RMB * rate);
      teamBar.innerHTML = `
        <span>全隊支出</span>
        <span>RMB <strong>${fmtMoney(total.RMB)}</strong> · HKD <strong>${fmtMoney(total.HKD)}</strong> · 預計 <strong>HKD ${fmtMoney(teamEst)}</strong></span>
      `;
    }
  }

  function renderNetTable() {
    const tbody = document.getElementById('cdNetTableBody');
    if (!tbody) return;
    const { net } = computeBalances();
    const rate = cdConfig.refRateRmbToHkd;

    tbody.innerHTML = '';
    CHENGDU_IDS.forEach((id, idx) => {
      const rmb = net.RMB[id] || 0;
      const hkd = net.HKD[id] || 0;
      const est = round2(hkd + rmb * rate);
      const clsR = rmb > 0.01 ? 'cd-amt-pos' : rmb < -0.01 ? 'cd-amt-neg' : 'cd-amt-zero';
      const clsH = hkd > 0.01 ? 'cd-amt-pos' : hkd < -0.01 ? 'cd-amt-neg' : 'cd-amt-zero';
      const clsE = est > 0.01 ? 'cd-amt-pos' : est < -0.01 ? 'cd-amt-neg' : 'cd-amt-zero';
      const me = isMe(id);

      const tr = document.createElement('tr');
      tr.className = 'cd-net-row' + (me ? ' is-me-row' : '');
      tr.style.animationDelay = `${idx * 22}ms`;
      tr.innerHTML = `
        <td>
          <div class="cd-net-member-cell">
            <span style="font-weight:800; color:#fff;">${esc(getMemberName(id))}</span>
            ${getGroupBadgeHtml(id)}
            ${me ? '<span class="cd-me-badge">我</span>' : ''}
          </div>
        </td>
        <td class="${clsR}">${fmtSigned(rmb)}</td>
        <td class="${clsH}">${fmtSigned(hkd)}</td>
        <td class="${clsE}">${fmtSigned(est)}</td>
      `;
      tr.addEventListener('click', () => openExpenseModal(null, id));
      tbody.appendChild(tr);
    });
  }

  function buildSettlementListHtml(cards) {
    if (!cards.length) return '<div class="cd-empty-state">所有款項已結清</div>';
    return cards.map((card, cIdx) => {
      const receiverIsMe = isMe(card.receiverId);
      const receiverLabel = receiverIsMe
        ? `<span class="cd-me-badge">我</span>`
        : `${esc(getMemberName(card.receiverId))} ${getGroupBadgeHtml(card.receiverId)}`;

      const rows = card.payers.map(p => {
        const payerIsMe = isMe(p.fromId);
        const payerLabel = payerIsMe
          ? `<span class="cd-me-badge">我</span>`
          : esc(getMemberName(p.fromId));
        return `
          <tr class="cd-settle-row${payerIsMe ? ' is-my-pay' : ''}" data-from="${esc(p.fromId)}" data-to="${esc(card.receiverId)}" data-hkd="${p.hkd}" data-rmb="${p.rmb}">
            <td>${payerLabel}</td>
            <td>${p.hkd > 0 ? fmtMoney(p.hkd) : '—'}</td>
            <td>${p.rmb > 0 ? fmtMoney(p.rmb) : '—'}</td>
            <td style="color:var(--primary);">${fmtMoney(p.estHkd)}</td>
          </tr>
        `;
      }).join('');

      return `
        <div class="cd-settle-card${receiverIsMe ? ' is-my-receive' : ''}" style="animation-delay:${cIdx * 35}ms;">
          <div class="cd-settle-head">
            <div class="cd-settle-receiver">
              ${receiverLabel}
              <span style="font-size:0.74rem; color:var(--text-muted); font-weight:700;">應收</span>
            </div>
            <div class="cd-settle-total">HKD ≈ ${fmtMoney(card.totalEst)}</div>
          </div>
          <table class="cd-settle-table">
            <thead><tr><th>付款人</th><th>HKD</th><th>RMB</th><th>預計合計</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }).join('');
  }

  function renderSettlements() {
    const cards = getReceiverSettlements();
    const html = buildSettlementListHtml(cards);
    ['cdSettleOverviewList', 'cdSettleMobileList'].forEach(id => {
      const host = document.getElementById(id);
      if (!host) return;
      host.innerHTML = html;
      host.querySelectorAll('.cd-settle-row').forEach(row => {
        row.addEventListener('click', () => {
          const fromId = row.dataset.from;
          const toId = row.dataset.to;
          const hkd = Number(row.dataset.hkd) || 0;
          const rmb = Number(row.dataset.rmb) || 0;
          const defaultCur = rmb > 0 ? 'RMB' : 'HKD';
          openRepayModal({ fromId, toId, currency: defaultCur, amount: defaultCur === 'RMB' ? rmb : hkd, owed: { RMB: rmb, HKD: hkd } });
        });
      });
    });
  }

  function renderExpenses() {
    const host = document.getElementById('cdExpensesList');
    if (!host) return;
    const fCur = document.getElementById('cdFilterCurrency')?.value || 'ALL';
    const fMem = document.getElementById('cdFilterMember')?.value || 'ALL';

    const list = cdData.expenses.filter(e => {
      if (e.deleted) return false;
      if (fCur !== 'ALL' && e.currency !== fCur) return false;
      if (fMem !== 'ALL' && e.payerId !== fMem && !(e.splits && e.splits[fMem] > 0)) return false;
      return true;
    }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    if (!list.length) {
      host.innerHTML = '<div class="cd-empty-state">尚無賬單記錄</div>';
      return;
    }

    host.innerHTML = '';
    list.forEach((exp, idx) => {
      const curCls = exp.currency === 'HKD' ? 'hkd' : 'rmb';
      const payerMe = isMe(exp.payerId);
      const payerHtml = payerMe
        ? `<span class="cd-me-badge">我</span>`
        : `<strong style="color:#fff;">${esc(getMemberName(exp.payerId))}</strong>`;

      const splitEntries = Object.entries(exp.splits || {}).filter(([, v]) => Number(v) > 0);
      splitEntries.sort(([aId], [bId]) => (isMe(bId) ? 1 : 0) - (isMe(aId) ? 1 : 0));

      const splitsHtml = splitEntries.map(([uid, val]) => {
        const me = isMe(uid);
        return `
          <span class="cd-split-badge${me ? ' is-me' : ''}">
            <span class="cd-split-badge-name">${me ? '我' : esc(getMemberName(uid))}</span>
            <span class="cd-split-badge-dot">·</span>
            <span>${fmtMoney(val)}</span>
          </span>
        `;
      }).join('');

      const involvesMe = payerMe || splitEntries.some(([uid]) => isMe(uid));
      const item = document.createElement('div');
      item.className = 'cd-expense-item' + (involvesMe ? ' is-my-expense' : '');
      item.style.animationDelay = `${Math.min(idx, 10) * 24}ms`;
      item.innerHTML = `
        <div class="cd-exp-left">
          <div class="cd-exp-title">
            <span class="cd-currency-badge ${curCls}">${esc(exp.currency)}</span>
            <span>${esc(exp.title)}</span>
          </div>
          <div class="cd-exp-meta">
            <span>付款：${payerHtml}</span>
            <span>·</span>
            <span>${fmtTime(exp.createdAt)}</span>
          </div>
          <div class="cd-splits-wrap">${splitsHtml}</div>
        </div>
        <div class="cd-exp-right">
          <div class="cd-exp-amount">${esc(exp.currency)} ${fmtMoney(exp.amount)}</div>
          <div class="cd-exp-actions">
            <button type="button" class="editor-action-btn cd-btn-edit">編輯</button>
            <button type="button" class="editor-action-btn btn-del cd-btn-del">刪除</button>
          </div>
        </div>
      `;
      item.querySelector('.cd-btn-edit').addEventListener('click', () => openExpenseModal(exp.id));
      item.querySelector('.cd-btn-del').addEventListener('click', () => deleteExpense(exp.id));
      host.appendChild(item);
    });
  }

  function renderMyRepaySummary() {
    const grid = document.getElementById('cdMyRepaySummaryGrid');
    if (!grid) return;
    const myId = state.currentUser?.memberId;
    if (!myId) { grid.innerHTML = ''; return; }

    const { net } = computeBalances();
    const tRmb = computeMinTransfers(net.RMB);
    const tHkd = computeMinTransfers(net.HKD);
    const rate = cdConfig.refRateRmbToHkd;

    const toPayMap = new Map();
    const toRecvMap = new Map();

    const addMap = (map, otherId, cur, amt) => {
      if (!map.has(otherId)) map.set(otherId, { id: otherId, RMB: 0, HKD: 0 });
      map.get(otherId)[cur] = round2(map.get(otherId)[cur] + amt);
    };

    tRmb.forEach(t => {
      if (t.from === myId) addMap(toPayMap, t.to, 'RMB', t.amount);
      if (t.to === myId) addMap(toRecvMap, t.from, 'RMB', t.amount);
    });
    tHkd.forEach(t => {
      if (t.from === myId) addMap(toPayMap, t.to, 'HKD', t.amount);
      if (t.to === myId) addMap(toRecvMap, t.from, 'HKD', t.amount);
    });

    const toPay = [...toPayMap.values()].sort((a, b) => (b.HKD + b.RMB * rate) - (a.HKD + a.RMB * rate));
    const toRecv = [...toRecvMap.values()].sort((a, b) => (b.HKD + b.RMB * rate) - (a.HKD + a.RMB * rate));

    const fmtPairLines = row => {
      const parts = [];
      if (row.HKD > 0) parts.push(`HKD ${fmtMoney(row.HKD)}`);
      if (row.RMB > 0) parts.push(`RMB ${fmtMoney(row.RMB)}`);
      const est = round2(row.HKD + row.RMB * rate);
      return {
        main: parts.join(' / '),
        sub: row.RMB > 0 ? `預計 HKD ${fmtMoney(est)}` : ''
      };
    };

    const payRowsHtml = toPay.length ? toPay.map(r => {
      const f = fmtPairLines(r);
      return `
        <div class="cd-my-repay-row" data-from="${esc(myId)}" data-to="${esc(r.id)}" data-rmb="${r.RMB}" data-hkd="${r.HKD}">
          <span class="cd-my-repay-name">還給 ${esc(getMemberName(r.id))}</span>
          <span class="cd-my-repay-amts">
            <span class="cd-amt-neg">${f.main}</span>
            ${f.sub ? `<span class="cd-my-repay-sub">${f.sub}</span>` : ''}
          </span>
        </div>
      `;
    }).join('') : '<div class="cd-my-repay-empty">無需還款項目</div>';

    const recvRowsHtml = toRecv.length ? toRecv.map(r => {
      const f = fmtPairLines(r);
      return `
        <div class="cd-my-repay-row" data-from="${esc(r.id)}" data-to="${esc(myId)}" data-rmb="${r.RMB}" data-hkd="${r.HKD}">
          <span class="cd-my-repay-name">向 ${esc(getMemberName(r.id))} 收取</span>
          <span class="cd-my-repay-amts">
            <span class="cd-amt-pos">${f.main}</span>
            ${f.sub ? `<span class="cd-my-repay-sub">${f.sub}</span>` : ''}
          </span>
        </div>
      `;
    }).join('') : '<div class="cd-my-repay-empty">無待收款項目</div>';

    grid.innerHTML = `
      <div class="cd-my-repay-box">
        <div class="cd-my-repay-box-title pay"><span>我需還給</span><span>${toPay.length} 筆</span></div>
        <div class="cd-my-repay-items">${payRowsHtml}</div>
      </div>
      <div class="cd-my-repay-box">
        <div class="cd-my-repay-box-title recv"><span>應收款項</span><span>${toRecv.length} 筆</span></div>
        <div class="cd-my-repay-items">${recvRowsHtml}</div>
      </div>
    `;

    grid.querySelectorAll('.cd-my-repay-row').forEach(el => {
      el.addEventListener('click', () => {
        const fromId = el.dataset.from;
        const toId = el.dataset.to;
        const rmb = Number(el.dataset.rmb) || 0;
        const hkd = Number(el.dataset.hkd) || 0;
        const cur = rmb > 0 ? 'RMB' : 'HKD';
        openRepayModal({ fromId, toId, currency: cur, amount: cur === 'RMB' ? rmb : hkd, owed: { RMB: rmb, HKD: hkd } });
      });
    });
  }

  function renderRepayments() {
    const host = document.getElementById('cdRepaymentsList');
    if (!host) return;
    const list = cdData.repayments.filter(r => !r.deleted).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (!list.length) {
      host.innerHTML = '<div class="cd-empty-state">尚無還款記錄</div>';
      return;
    }

    host.innerHTML = '';
    list.forEach((rep, idx) => {
      const curCls = rep.currency === 'HKD' ? 'hkd' : 'rmb';
      const fromLabel = isMe(rep.fromId) ? '我' : getMemberName(rep.fromId);
      const toLabel   = isMe(rep.toId)   ? '我' : getMemberName(rep.toId);
      const item = document.createElement('div');
      item.className = 'cd-expense-item';
      item.style.animationDelay = `${Math.min(idx, 10) * 24}ms`;
      item.innerHTML = `
        <div class="cd-exp-left">
          <div class="cd-exp-title">
            <span class="cd-currency-badge ${curCls}">${esc(rep.currency)}</span>
            <span>${esc(fromLabel)} → ${esc(toLabel)}</span>
          </div>
          <div class="cd-exp-meta">
            <span>${fmtTime(rep.createdAt)}</span>
            ${rep.note ? `<span>· ${esc(rep.note)}</span>` : ''}
          </div>
        </div>
        <div class="cd-exp-right">
          <div class="cd-exp-amount" style="color:#4ade80;">${esc(rep.currency)} ${fmtMoney(rep.amount)}</div>
          <div class="cd-exp-actions">
            <button type="button" class="editor-action-btn btn-del cd-btn-del-rep">刪除</button>
          </div>
        </div>
      `;
      item.querySelector('.cd-btn-del-rep').addEventListener('click', () => deleteRepayment(rep.id));
      host.appendChild(item);
    });
  }

  function renderLogs() {
    const host = document.getElementById('cdLogsList');
    if (!host) return;
    if (!cdData.logs.length) {
      host.innerHTML = '<div class="cd-empty-state">尚無修改記錄</div>';
      return;
    }
    host.innerHTML = '';
    cdData.logs.forEach((log, idx) => {
      const el = document.createElement('div');
      el.className = 'cd-log-item';
      el.style.animationDelay = `${Math.min(idx, 12) * 20}ms`;
      const canUndo = !!(log.undoMeta && !log.undone);
      el.innerHTML = `
        <div class="cd-log-top">
          <span class="cd-log-actor">${esc(log.actor)} · ${esc(log.action)}</span>
          <span class="cd-log-time">${fmtTime(log.at)}</span>
        </div>
        <div class="cd-log-summary">${esc(log.summary)}</div>
        <div class="cd-log-foot">
          <div class="cd-log-detail">${log.detail ? esc(log.detail) : ''}</div>
          ${canUndo ? '<button type="button" class="editor-action-btn cd-btn-undo" style="color:var(--primary); border-color:rgba(56,189,248,0.45);">撤回</button>' : (log.undone ? '<span class="cd-log-undone-tag">已撤回</span>' : '')}
        </div>
      `;
      const undoBtn = el.querySelector('.cd-btn-undo');
      if (undoBtn) undoBtn.addEventListener('click', () => undoLogAction(log.id));
      host.appendChild(el);
    });
  }

  function undoLogAction(logId) {
    if (!isGennadius()) return;
    const log = cdData.logs.find(l => l.id === logId);
    if (!log || !log.undoMeta || log.undone) return;

    openCdConfirm('撤回操作', `確定要撤回「${log.summary}」嗎？`, '確認撤回', async () => {
      await commitCdMutation(() => {
        const targetLog = cdData.logs.find(l => l.id === logId);
        if (!targetLog || !targetLog.undoMeta || targetLog.undone) return;
        const m = targetLog.undoMeta;
        const now = Date.now();

        if (m.type === 'ADD_EXPENSE') {
          const e = cdData.expenses.find(x => x.id === m.id);
          if (e) { e.deleted = true; e.updatedAt = now; }
        } else if (m.type === 'DEL_EXPENSE') {
          const e = cdData.expenses.find(x => x.id === m.id);
          if (e) { e.deleted = false; e.updatedAt = now; }
        } else if (m.type === 'EDIT_EXPENSE' && m.before) {
          const idx = cdData.expenses.findIndex(x => x.id === m.id);
          if (idx >= 0) cdData.expenses[idx] = { ...m.before, updatedAt: now };
        } else if (m.type === 'ADD_REPAY') {
          const r = cdData.repayments.find(x => x.id === m.id);
          if (r) { r.deleted = true; r.updatedAt = now; }
        } else if (m.type === 'DEL_REPAY') {
          const r = cdData.repayments.find(x => x.id === m.id);
          if (r) { r.deleted = false; r.updatedAt = now; }
        }

        targetLog.undone = true;
        pushLog('撤回操作', `已撤回：${targetLog.summary}`, `原操作者：${targetLog.actor}`, null);
      });
      if (typeof showToast === 'function') showToast('已撤回該筆操作');
    });
  }

  // =========================================================================
  // 新增 / 編輯賬單彈窗 & 小計算器（支援鍵盤操作）
  // =========================================================================
  function evalCalcExpr(expr) {
    const clean = String(expr || '').replace(/[^0-9+\-*/.()]/g, '');
    if (!clean) return NaN;
    try {
      const val = Function('"use strict";return (' + clean + ')')();
      return Number.isFinite(val) ? round2(val) : NaN;
    } catch { return NaN; }
  }

  function handleCalcKey(key) {
    const screen = document.getElementById('cdCalcScreen');
    if (key === 'C') {
      cdForm.calcExpr = '';
    } else if (key === 'DEL') {
      cdForm.calcExpr = cdForm.calcExpr.slice(0, -1);
    } else if (key === '=') {
      const r = evalCalcExpr(cdForm.calcExpr);
      if (!Number.isNaN(r) && r >= 0) cdForm.calcExpr = String(r);
    } else if (key === 'APPLY') {
      const r = evalCalcExpr(cdForm.calcExpr);
      if (!Number.isNaN(r) && r >= 0) {
        document.getElementById('cdExpAmount').value = r;
        cdForm.totalAutoSynced = false;
        updateSplitStatusBar();
      }
      cdForm.calcOpen = false;
      document.getElementById('cdMiniCalc').classList.remove('open');
      document.getElementById('btnCdCalcToggle').classList.remove('active');
    } else {
      cdForm.calcExpr += key;
    }
    if (screen) screen.textContent = cdForm.calcExpr || '0';
  }

  function flashCalcButton(key) {
    const btn = document.querySelector(`#cdMiniCalc .cd-calc-key[data-ck="${CSS.escape(key)}"]`);
    if (!btn) return;
    btn.classList.add('kbd-flash');
    clearTimeout(btn._ft);
    btn._ft = setTimeout(() => btn.classList.remove('kbd-flash'), 120);
  }

  function renderPresetChips() {
    const host = document.getElementById('cdExpPresetChips');
    if (!host) return;
    host.innerHTML = '';
    getTimeAwarePresets().forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cd-preset-chip' + (p.primary ? ' primary-time' : '');
      b.textContent = p.label;
      b.addEventListener('click', () => { document.getElementById('cdExpTitle').value = p.label; });
      host.appendChild(b);
    });
  }

  function updatePayerCollapsedBar() {
    const pill = document.getElementById('cdPayerSelectedPill');
    const wrap = document.getElementById('cdPayerGridWrap');
    const btn  = document.getElementById('btnCdTogglePayerMobile');
    if (pill) {
      const short = CHENGDU_META[cdForm.payerId]?.short || '??';
      pill.innerHTML = `<span class="cd-payer-selected-tag">${esc(short)}</span><span>${esc(getMemberName(cdForm.payerId))}</span>`;
    }
    if (wrap) wrap.classList.toggle('collapsed', window.innerWidth <= 900 && !cdForm.payerExpandedMobile);
    if (btn) btn.classList.toggle('open', cdForm.payerExpandedMobile);
  }

  function renderPayerGrid() {
    const host = document.getElementById('cdExpPayerGrid');
    if (!host) return;
    host.innerHTML = '';
    CHENGDU_IDS.forEach(id => {
      const meta = CHENGDU_META[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cd-payer-chip' + (cdForm.payerId === id ? ' active' : '');
      b.title = getMemberName(id);
      b.innerHTML = `<span>${esc(meta.short)}</span><span class="sub-name">${esc(getMemberName(id).slice(0, 4))}</span>`;
      b.addEventListener('click', () => {
        cdForm.payerId = id;
        if (window.innerWidth <= 900) cdForm.payerExpandedMobile = false;
        renderPayerGrid();
        updatePayerCollapsedBar();
      });
      host.appendChild(b);
    });
    updatePayerCollapsedBar();
  }

  function renderSplitGroups() {
    const host = document.getElementById('cdExpSplitGroups');
    if (!host) return;
    host.innerHTML = '';
    host.classList.toggle('is-custom-mode', cdForm.splitMode === 'custom');

    const groups = [
      { title: '組 A', ids: GROUP_A_IDS },
      { title: '組 B', ids: GROUP_B_IDS }
    ];

    groups.forEach(g => {
      const col = document.createElement('div');
      col.className = 'cd-split-group-col';
      col.innerHTML = `<div class="cd-split-group-head"><span>${g.title}</span></div>`;

      g.ids.forEach(id => {
        const isSel = cdForm.selectedIds.includes(id);
        const tile = document.createElement('div');
        tile.className = 'cd-split-tile' + (isSel ? ' selected' : '');
        tile.dataset.uid = id;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'cd-split-tile-name';
        nameSpan.textContent = getMemberName(id) + (CHENGDU_META[id]?.isCaptain ? ' ★' : '');
        tile.appendChild(nameSpan);

        if (cdForm.splitMode === 'custom') {
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.inputMode = 'decimal';
          inp.autocomplete = 'off';
          inp.className = 'cd-split-custom-input';
          inp.value = isSel && cdForm.customAmounts[id] !== undefined ? cdForm.customAmounts[id] : '';
          inp.placeholder = '0.00';
          inp.addEventListener('click', e => e.stopPropagation());
          inp.addEventListener('input', () => {
            const raw = inp.value;
            cdForm.customAmounts[id] = raw;
            const parsed = parseCustomExpr(raw);
            const hasVal = raw.trim() !== '' && (Number.isNaN(parsed) || parsed > 0);
            if (hasVal && !cdForm.selectedIds.includes(id)) {
              cdForm.selectedIds.push(id);
              tile.classList.add('selected');
            } else if (!hasVal && cdForm.selectedIds.includes(id)) {
              cdForm.selectedIds = cdForm.selectedIds.filter(x => x !== id);
              tile.classList.remove('selected');
            }
            updateSplitStatusBar();
          });
          inp.addEventListener('blur', () => {
            const raw = inp.value.trim();
            if (!raw) return;
            const parsed = parseCustomExpr(raw);
            if (!Number.isNaN(parsed) && /[+\-*/()]/.test(raw)) {
              inp.value = parsed > 0 ? fmtCleanNum(parsed) : '';
              cdForm.customAmounts[id] = inp.value;
              updateSplitStatusBar();
            }
          });
          tile.appendChild(inp);
        } else {
          const amtSpan = document.createElement('span');
          amtSpan.className = 'cd-split-tile-amt';
          tile.appendChild(amtSpan);
        }

        tile.addEventListener('click', () => {
          if (cdForm.splitMode === 'custom') {
            const inp = tile.querySelector('.cd-split-custom-input');
            const currentlySel = cdForm.selectedIds.includes(id);
            if (currentlySel) {
              cdForm.selectedIds = cdForm.selectedIds.filter(x => x !== id);
              delete cdForm.customAmounts[id];
              tile.classList.remove('selected');
              if (inp) inp.value = '';
            } else {
              cdForm.selectedIds.push(id);
              tile.classList.add('selected');
              if (inp) inp.focus();
            }
            updateSplitStatusBar();
            return;
          }

          const nowSel = !cdForm.selectedIds.includes(id);
          if (nowSel) cdForm.selectedIds.push(id);
          else cdForm.selectedIds = cdForm.selectedIds.filter(x => x !== id);
          tile.classList.toggle('selected', nowSel);
          updateSplitStatusBar();
        });

        col.appendChild(tile);
      });
      host.appendChild(col);
    });
    updateSplitStatusBar();
  }

  function updateSplitStatusBar() {
    const bar = document.getElementById('cdSplitStatusBar');
    const totalInput = document.getElementById('cdExpAmount');
    if (!bar || !totalInput) return;

    if (cdForm.splitMode === 'equal') {
      const total = round2(Number(totalInput.value) || 0);
      const n = cdForm.selectedIds.length;
      const per = n > 0 ? round2(total / n) : 0;
      document.querySelectorAll('#cdExpSplitGroups .cd-split-tile').forEach(tile => {
        const amtEl = tile.querySelector('.cd-split-tile-amt');
        if (amtEl) amtEl.textContent = tile.classList.contains('selected') && total > 0 ? fmtMoney(per) : '';
      });
      if (n === 0) {
        bar.className = 'cd-split-status-bar warn';
        bar.innerHTML = '<span>請選擇分攤對象</span><span>0 人</span>';
      } else {
        bar.className = 'cd-split-status-bar ok';
        bar.innerHTML = `<span>每人均分 ${cdForm.currency} ${fmtMoney(per)}</span><span>${n} 人</span>`;
      }
      return;
    }

    // 自訂金額模式：支援免填總額自動加總 + 簡易算式
    let sum = 0;
    let validCount = 0;
    let hasInvalid = false;

    CHENGDU_IDS.forEach(id => {
      const raw = String(cdForm.customAmounts[id] ?? '').trim();
      if (!raw) return;
      const v = parseCustomExpr(raw);
      if (Number.isNaN(v)) {
        hasInvalid = true;
      } else if (v > 0) {
        sum = round2(sum + v);
        validCount++;
      }
    });

    if (hasInvalid) {
      bar.className = 'cd-split-status-bar warn';
      bar.innerHTML = '<span>算式格式有誤</span><span>請檢查輸入</span>';
      return;
    }

    if (cdForm.totalAutoSynced || String(totalInput.value || '').trim() === '') {
      cdForm.totalAutoSynced = true;
      totalInput.value = sum > 0 ? fmtCleanNum(sum) : '';
      if (sum > 0) {
        bar.className = 'cd-split-status-bar auto';
        bar.innerHTML = `<span>自動加總 ${cdForm.currency} ${fmtMoney(sum)}</span><span>${validCount} 人</span>`;
      } else {
        bar.className = 'cd-split-status-bar auto';
        bar.innerHTML = '<span>已分配 0.00</span><span>0 人</span>';
      }
      return;
    }

    const total = round2(Number(totalInput.value) || 0);
    const diff = round2(total - sum);
    const ok = validCount > 0 && total > 0 && Math.abs(diff) <= 0.01;
    bar.className = 'cd-split-status-bar ' + (ok ? 'ok' : 'warn');
    if (ok) {
      bar.innerHTML = `<span>已分配 ${fmtMoney(sum)} / ${fmtMoney(total)}</span><span>符合</span>`;
    } else {
      bar.innerHTML = `
        <span>已分配 ${fmtMoney(sum)} / ${fmtMoney(total)}（差額 ${fmtSigned(diff)}）</span>
        ${sum > 0 ? `<button type="button" class="cd-apply-sum-btn" id="btnCdApplyCustomSum">套用 ${fmtCleanNum(sum)}</button>` : ''}
      `;
      document.getElementById('btnCdApplyCustomSum')?.addEventListener('click', () => {
        cdForm.totalAutoSynced = true;
        totalInput.value = fmtCleanNum(sum);
        updateSplitStatusBar();
      });
    }
  }

  function openExpenseModal(editId = null, presetPayerId = null) {
    const bd = document.getElementById('cdExpenseModalBackdrop');
    if (!bd) return;
    syncCalcPlacement();
    cdForm.editingId = editId;
    cdForm.calcOpen = false;
    cdForm.calcExpr = '';
    cdForm.payerExpandedMobile = false;
    document.getElementById('cdMiniCalc').classList.remove('open');
    document.getElementById('btnCdCalcToggle').classList.remove('active');
    document.getElementById('cdCalcScreen').textContent = '0';

    if (editId) {
      const exp = cdData.expenses.find(e => e.id === editId);
      if (!exp) return;
      document.getElementById('cdExpModalTitle').textContent = '編輯賬單';
      document.getElementById('cdExpTitle').value = exp.title;
      document.getElementById('cdExpAmount').value = exp.amount;
      cdForm.currency = exp.currency;
      cdForm.payerId = exp.payerId;
      cdForm.splitMode = exp.splitMode || 'equal';
      cdForm.selectedIds = Object.keys(exp.splits || {}).filter(id => exp.splits[id] > 0);
      cdForm.customAmounts = { ...(exp.splits || {}) };
      cdForm.totalAutoSynced = false;
    } else {
      document.getElementById('cdExpModalTitle').textContent = '新增賬單';
      document.getElementById('cdExpTitle').value = '';
      document.getElementById('cdExpAmount').value = '';
      cdForm.currency = 'RMB';
      cdForm.payerId = presetPayerId || state.currentUser?.memberId || 'gennadius';
      cdForm.splitMode = 'equal';
      cdForm.selectedIds = [...CHENGDU_IDS];
      cdForm.customAmounts = {};
      cdForm.totalAutoSynced = true;
    }

    document.querySelectorAll('[data-cd-curr]').forEach(b => b.classList.toggle('active', b.dataset.cdCurr === cdForm.currency));
    document.getElementById('btnCdSplitEqual').classList.toggle('active', cdForm.splitMode === 'equal');
    document.getElementById('btnCdSplitCustom').classList.toggle('active', cdForm.splitMode === 'custom');

    renderPresetChips();
    renderPayerGrid();
    renderSplitGroups();
    bd.classList.add('active');
  }

  async function saveExpense() {
    const title = document.getElementById('cdExpTitle').value.trim();
    if (!title) { showToast('請輸入項目名稱'); return; }

    const splits = {};
    let amount = round2(Number(document.getElementById('cdExpAmount').value) || 0);

    if (cdForm.splitMode === 'equal') {
      if (amount <= 0) { showToast('請輸入大於 0 的金額'); return; }
      if (!cdForm.selectedIds.length) { showToast('請選擇分攤對象'); return; }
      const n = cdForm.selectedIds.length;
      const base = Math.floor((amount * 100) / n) / 100;
      let rem = Math.round(amount * 100 - base * 100 * n);
      cdForm.selectedIds.forEach(id => {
        splits[id] = round2(base + (rem > 0 ? 0.01 : 0));
        if (rem > 0) rem--;
      });
    } else {
      let sum = 0;
      for (const id of CHENGDU_IDS) {
        const raw = String(cdForm.customAmounts[id] ?? '').trim();
        if (!raw) continue;
        const v = parseCustomExpr(raw);
        if (Number.isNaN(v)) { showToast('自訂金額算式格式有誤'); return; }
        if (v > 0) { splits[id] = v; sum = round2(sum + v); }
      }
      if (sum <= 0) { showToast('請輸入至少一位成員的分攤金額'); return; }
      if (cdForm.totalAutoSynced || amount <= 0) {
        amount = sum;
        document.getElementById('cdExpAmount').value = fmtCleanNum(sum);
      } else if (Math.abs(round2(amount - sum)) > 0.01) {
        showToast('自訂金額總和需等於總金額');
        return;
      }
    }

    const btn = document.getElementById('btnSaveCdExp');
    if (btn?.disabled) return;
    if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; btn.style.opacity = '0.6'; }

    try {
      const now = Date.now();
      await commitCdMutation(() => {
        if (cdForm.editingId) {
          const idx = cdData.expenses.findIndex(e => e.id === cdForm.editingId);
          if (idx >= 0) {
            const old = JSON.parse(JSON.stringify(cdData.expenses[idx]));
            cdData.expenses[idx] = {
              ...old,
              title, currency: cdForm.currency, amount, payerId: cdForm.payerId,
              splitMode: cdForm.splitMode, splits, updatedAt: now
            };
            pushLog('修改賬單', `${title} (${cdForm.currency} ${fmtMoney(amount)})`, `原：${old.title} ${old.currency} ${fmtMoney(old.amount)}`, { type: 'EDIT_EXPENSE', id: old.id, before: old });
          }
        } else {
          const newId = 'exp_' + now + '_' + Math.random().toString(36).slice(2, 6);
          cdData.expenses.unshift({
            id: newId,
            title, currency: cdForm.currency, amount, payerId: cdForm.payerId,
            splitMode: cdForm.splitMode, splits,
            createdAt: now, updatedAt: now, createdBy: state.currentUser?.username || '', deleted: false
          });
          pushLog('新增賬單', `${title} (${cdForm.currency} ${fmtMoney(amount)})`, `付款人：${getMemberName(cdForm.payerId)}`, { type: 'ADD_EXPENSE', id: newId });
        }
      });

      document.getElementById('cdExpenseModalBackdrop').classList.remove('active');
      showToast(cdForm.editingId ? '已更新賬單' : '已新增賬單');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '儲存賬單'; btn.style.opacity = ''; }
    }
  }

  function deleteExpense(id) {
    const exp = cdData.expenses.find(e => e.id === id);
    if (!exp) return;
    openCdConfirm('刪除賬單', `確定要刪除「${exp.title}」（${exp.currency} ${fmtMoney(exp.amount)}）嗎？`, '確認刪除', async () => {
      await commitCdMutation(() => {
        const target = cdData.expenses.find(e => e.id === id);
        if (target) {
          target.deleted = true;
          target.updatedAt = Date.now();
          pushLog('刪除賬單', `${target.title} (${target.currency} ${fmtMoney(target.amount)})`, '', { type: 'DEL_EXPENSE', id });
        }
      });
      showToast('已刪除賬單');
    });
  }

  // =========================================================================
  // 記錄還款彈窗（雙鍵幣別切換 + 異幣別官方提醒）
  // =========================================================================
  function updateRepayCurrencyUI() {
    document.querySelectorAll('[data-repay-curr]').forEach(b => {
      b.classList.toggle('active', b.dataset.repayCurr === cdRepayForm.currency);
    });
    const fromId = document.getElementById('cdRepayFrom').value;
    const toId   = document.getElementById('cdRepayTo').value;
    const owed   = getOwedBetween(fromId, toId);
    cdRepayForm.contextOwed = owed;

    const warn = document.getElementById('cdRepayCurrencyWarn');
    const cur = cdRepayForm.currency;
    const other = cur === 'RMB' ? 'HKD' : 'RMB';
    if (owed[cur] <= 0.01 && owed[other] > 0.01) {
      warn.textContent = `此對象目前僅有 ${other} ${fmtMoney(owed[other])} 待結餘額。改以 ${cur} 記錄將獨立計入 ${cur} 帳目（視為對方新增欠款），不會抵銷 ${other} 餘額。`;
      warn.classList.add('show');
    } else {
      warn.classList.remove('show');
    }
  }

  function openRepayModal(preset = {}) {
    const bd = document.getElementById('cdRepayModalBackdrop');
    if (!bd) return;
    const selFrom = document.getElementById('cdRepayFrom');
    const selTo   = document.getElementById('cdRepayTo');
    const fillSel = (sel, defId) => {
      sel.innerHTML = '';
      CHENGDU_IDS.forEach(id => {
        const o = document.createElement('option');
        o.value = id;
        o.textContent = getMemberName(id);
        if (id === defId) o.selected = true;
        sel.appendChild(o);
      });
    };
    const defFrom = preset.fromId || state.currentUser?.memberId || 'gennadius';
    const defTo   = preset.toId || CHENGDU_IDS.find(x => x !== defFrom) || 'kim';
    fillSel(selFrom, defFrom);
    fillSel(selTo, defTo);

    cdRepayForm.currency = preset.currency || 'RMB';
    document.getElementById('cdRepayAmount').value = preset.amount ? fmtMoney(preset.amount) : '';
    document.getElementById('cdRepayNote').value = '';
    updateRepayCurrencyUI();
    bd.classList.add('active');
  }

  async function saveRepayment() {
    const fromId = document.getElementById('cdRepayFrom').value;
    const toId   = document.getElementById('cdRepayTo').value;
    const currency = cdRepayForm.currency;
    const amount = round2(Number(document.getElementById('cdRepayAmount').value) || 0);
    const note   = document.getElementById('cdRepayNote').value.trim();
    if (fromId === toId) { showToast('還款人與收款人不可相同'); return; }
    if (amount <= 0) { showToast('請輸入大於 0 的還款金額'); return; }

    const btn = document.getElementById('btnSaveCdRepay');
    if (btn?.disabled) return;
    if (btn) { btn.disabled = true; btn.textContent = '儲存中...'; btn.style.opacity = '0.6'; }

    try {
      const now = Date.now();
      await commitCdMutation(() => {
        const newId = 'rep_' + now + '_' + Math.random().toString(36).slice(2, 6);
        cdData.repayments.unshift({
          id: newId, fromId, toId, currency, amount, note,
          createdAt: now, updatedAt: now, createdBy: state.currentUser?.username || '', deleted: false
        });
        pushLog('記錄還款', `${getMemberName(fromId)} → ${getMemberName(toId)} (${currency} ${fmtMoney(amount)})`, note, { type: 'ADD_REPAY', id: newId });
      });

      document.getElementById('cdRepayModalBackdrop').classList.remove('active');
      showToast('已記錄還款');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '確認還款'; btn.style.opacity = ''; }
    }
  }

  function deleteRepayment(id) {
    const rep = cdData.repayments.find(r => r.id === id);
    if (!rep) return;
    openCdConfirm('刪除還款記錄', `確定要刪除「${getMemberName(rep.fromId)} → ${getMemberName(rep.toId)}（${rep.currency} ${fmtMoney(rep.amount)}）」嗎？`, '確認刪除', async () => {
      await commitCdMutation(() => {
        const target = cdData.repayments.find(r => r.id === id);
        if (target) {
          target.deleted = true;
          target.updatedAt = Date.now();
          pushLog('刪除還款', `${getMemberName(target.fromId)} → ${getMemberName(target.toId)} (${target.currency} ${fmtMoney(target.amount)})`, '', { type: 'DEL_REPAY', id });
        }
      });
      showToast('已刪除還款記錄');
    });
  }

  // =========================================================================
  // 分頁與模組切換
  // =========================================================================
  function switchCdTab(tab) {
    if (tab === 'logs' && !isGennadius()) tab = 'overview';
    const changed = cdActiveTab !== tab;
    cdActiveTab = tab;
    const map = { overview: 'cdViewOverview', expenses: 'cdViewExpenses', repayments: 'cdViewRepayments', logs: 'cdViewLogs' };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', k === tab);
    });
    document.querySelectorAll('[data-cd-tab]').forEach(b => b.classList.toggle('active', b.dataset.cdTab === tab));
    document.querySelectorAll('[data-cd-nav]').forEach(b => b.classList.toggle('active', b.dataset.cdNav === tab));
    updateBottomNavIndicator(false, changed);
    renderAll();
  }

  function patchHostSystem() {
    const origSwitchModule = window.switchModule;
    window.switchModule = function (moduleName) {
      if (moduleName === 'chengdu' && !isChengduUser()) moduleName = 'schedule';
      const cdWs      = document.getElementById('chengduWorkspace');
      const cdSidebar = document.getElementById('sidebarChengduBody');
      const bNav      = document.getElementById('cdMobileBottomNav');
      const netPill   = document.getElementById('cdMobileNetPill');

      if (moduleName === 'chengdu') {
        if (typeof origSwitchModule === 'function') origSwitchModule('schedule');
        state.currentModule = 'chengdu';
        document.getElementById('scheduleWorkspace').style.display = 'none';
        document.getElementById('toolboxWorkspace').style.display = 'none';
        document.getElementById('sidebarScheduleBody').style.display = 'none';
        document.getElementById('sidebarToolboxBody').style.display = 'none';
        document.getElementById('scheduleWeekNav').style.display = 'none';
        document.getElementById('btnJumpToday').style.display = 'none';
        document.getElementById('btnOpenExportModal').style.display = 'none';
        const btnEd = document.getElementById('btnOpenScheduleEditor');
        if (btnEd) btnEd.style.display = 'none';

        if (cdWs) cdWs.style.display = 'flex';
        if (cdSidebar) cdSidebar.style.display = 'flex';
        if (bNav) bNav.classList.add('active');
        if (netPill) netPill.classList.add('active');
        const sub = document.getElementById('txtBrandSub');
        if (sub) sub.innerHTML = '<span class="cd-slash">//</span> 成都公數';
        syncMobileChromeTheme();
        syncMobileTopToolsForChengdu();
        renderAll();
        requestAnimationFrame(() => updateBottomNavIndicator(true, false));
      } else {
        if (cdWs) cdWs.style.display = 'none';
        if (cdSidebar) cdSidebar.style.display = 'none';
        if (bNav) bNav.classList.remove('active');
        if (netPill) netPill.classList.remove('active');
        if (typeof origSwitchModule === 'function') origSwitchModule(moduleName);
        syncMobileTopToolsForChengdu();
      }
      updateChengduVisibility();
    };

    const origSyncMobile = window.syncMobileToolbarPlacement;
    if (typeof origSyncMobile === 'function') {
      window.syncMobileToolbarPlacement = function () {
        origSyncMobile();
        syncMobileTopToolsForChengdu();
        syncCalcPlacement();
        requestAnimationFrame(() => updateBottomNavIndicator(true, false));
      };
    }

    const origRenderMembers = window.renderMembersList;
    if (typeof origRenderMembers === 'function') {
      window.renderMembersList = function () {
        origRenderMembers();
        if (!isChengduUser()) return;
        document.querySelectorAll('#membersListContainer .member-item').forEach(item => {
          const id = item.dataset.memberId;
          if (!CHENGDU_META[id]) return;
          const col = item.querySelector('.member-info-col');
          if (col && !col.querySelector('.member-chengdu-badge')) {
            col.insertAdjacentHTML('beforeend', getGroupBadgeHtml(id));
          }
        });
      };
    }

    const origLogin = window.handleLogin;
    if (typeof origLogin === 'function') {
      window.handleLogin = function (u, p, rem) {
        const ok = origLogin(u, p, rem);
        if (ok) {
          updateChengduVisibility();
          if (isChengduUser()) {
            window.switchModule('chengdu');
            pullCdCloud(true);
          } else {
            window.switchModule('schedule');
          }
        }
        return ok;
      };
    }

    const origLogout = window.handleLogout;
    if (typeof origLogout === 'function') {
      window.handleLogout = function () {
        origLogout();
        updateChengduVisibility();
        window.switchModule('schedule');
      };
    }
  }

  function updateChengduVisibility() {
    const show = isChengduUser();
    ['btnOpenChengduFromSchedule', 'btnOpenChengduFromToolbox'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? 'flex' : 'none';
    });
  }

  // =========================================================================
  // 事件綁定（含電腦版計算器鍵盤監聽）
  // =========================================================================
  function bindEvents() {
    document.querySelectorAll('[data-cd-tab]').forEach(b => {
      b.addEventListener('click', () => switchCdTab(b.dataset.cdTab));
    });
    document.querySelectorAll('[data-cd-nav]').forEach(b => {
      b.addEventListener('click', () => {
        switchCdTab(b.dataset.cdNav);
        document.getElementById('sidebar')?.classList.remove('mobile-open');
      });
    });

    document.getElementById('btnSwitchToScheduleFromCd')?.addEventListener('click', () => {
      window.switchModule('schedule');
      document.getElementById('sidebar')?.classList.remove('mobile-open');
    });
    document.getElementById('btnSwitchToToolboxFromCd')?.addEventListener('click', () => {
      window.switchModule('toolbox');
      document.getElementById('sidebar')?.classList.remove('mobile-open');
    });

    document.getElementById('btnCdOpenAddExpense')?.addEventListener('click', () => openExpenseModal(null));
    document.getElementById('btnSidebarAddExpense')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      openExpenseModal(null);
    });
    document.getElementById('btnSidebarAddRepayment')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      openRepayModal();
    });
    document.getElementById('btnCdOpenRepayInline')?.addEventListener('click', () => openRepayModal());
    document.getElementById('btnCdSyncCloud')?.addEventListener('click', () => pullCdCloud(false));

    document.getElementById('cdRefRateInput')?.addEventListener('change', e => {
      const v = Number(e.target.value);
      if (v > 0 && v < 20) {
        cdConfig.refRateRmbToHkd = round2(v);
        saveCdLocal();
        if (typeof CloudSync !== 'undefined') CloudSync.push(CLOUD_KEY_CD_CFG, cdConfig);
        renderAll();
      }
    });

    document.getElementById('cdFilterCurrency')?.addEventListener('change', renderExpenses);
    document.getElementById('cdFilterMember')?.addEventListener('change', renderExpenses);

    document.getElementById('btnCloseCdExpModal')?.addEventListener('click', () => document.getElementById('cdExpenseModalBackdrop').classList.remove('active'));
    document.getElementById('btnCancelCdExp')?.addEventListener('click', () => document.getElementById('cdExpenseModalBackdrop').classList.remove('active'));
    document.getElementById('btnSaveCdExp')?.addEventListener('click', saveExpense);

    document.getElementById('btnCdTogglePayerMobile')?.addEventListener('click', () => {
      cdForm.payerExpandedMobile = !cdForm.payerExpandedMobile;
      updatePayerCollapsedBar();
    });

    document.querySelectorAll('[data-cd-curr]').forEach(b => {
      b.addEventListener('click', () => {
        cdForm.currency = b.dataset.cdCurr;
        document.querySelectorAll('[data-cd-curr]').forEach(x => x.classList.toggle('active', x === b));
        updateSplitStatusBar();
      });
    });

    document.getElementById('cdExpAmount')?.addEventListener('input', e => {
      cdForm.totalAutoSynced = String(e.target.value || '').trim() === '';
      updateSplitStatusBar();
    });

    document.getElementById('btnCdCalcToggle')?.addEventListener('click', () => {
      syncCalcPlacement();
      cdForm.calcOpen = !cdForm.calcOpen;
      document.getElementById('cdMiniCalc').classList.toggle('open', cdForm.calcOpen);
      document.getElementById('btnCdCalcToggle').classList.toggle('active', cdForm.calcOpen);
      if (cdForm.calcOpen) {
        const cur = document.getElementById('cdExpAmount').value.trim();
        cdForm.calcExpr = cur || '';
        document.getElementById('cdCalcScreen').textContent = cdForm.calcExpr || '0';
        document.activeElement?.blur?.();
      }
    });

    document.querySelectorAll('#cdMiniCalc .cd-calc-key').forEach(btn => {
      btn.addEventListener('click', () => handleCalcKey(btn.dataset.ck));
    });

    document.addEventListener('keydown', e => {
      const expOpen = document.getElementById('cdExpenseModalBackdrop')?.classList.contains('active');
      if (!expOpen || !cdForm.calcOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const k = e.key;
      if (/^[0-9.]$/.test(k) || ['+', '-', '*', '/'].includes(k)) {
        e.preventDefault();
        handleCalcKey(k);
        flashCalcButton(k);
      } else if (k === 'Backspace') {
        e.preventDefault();
        handleCalcKey('DEL');
        flashCalcButton('DEL');
      } else if (k === 'Enter' || k === '=') {
        e.preventDefault();
        handleCalcKey('=');
        flashCalcButton('=');
      } else if (k === 'c' || k === 'C') {
        e.preventDefault();
        handleCalcKey('C');
        flashCalcButton('C');
      } else if (k === 'Escape') {
        e.preventDefault();
        cdForm.calcOpen = false;
        document.getElementById('cdMiniCalc').classList.remove('open');
        document.getElementById('btnCdCalcToggle').classList.remove('active');
      }
    });

    document.querySelectorAll('[data-cd-quick]').forEach(b => {
      b.addEventListener('click', () => {
        const q = b.dataset.cdQuick;
        if (q === 'ALL') cdForm.selectedIds = [...CHENGDU_IDS];
        else if (q === 'A') cdForm.selectedIds = [...GROUP_A_IDS];
        else if (q === 'B') cdForm.selectedIds = [...GROUP_B_IDS];
        else if (q === 'CLEAR') { cdForm.selectedIds = []; cdForm.customAmounts = {}; }
        renderSplitGroups();
      });
    });

    document.getElementById('btnCdSplitEqual')?.addEventListener('click', () => {
      cdForm.splitMode = 'equal';
      document.getElementById('btnCdSplitEqual').classList.add('active');
      document.getElementById('btnCdSplitCustom').classList.remove('active');
      renderSplitGroups();
    });
    document.getElementById('btnCdSplitCustom')?.addEventListener('click', () => {
      cdForm.splitMode = 'custom';
      document.getElementById('btnCdSplitCustom').classList.add('active');
      document.getElementById('btnCdSplitEqual').classList.remove('active');
      if (String(document.getElementById('cdExpAmount')?.value || '').trim() === '') {
        cdForm.totalAutoSynced = true;
      }
      renderSplitGroups();
    });

    document.getElementById('btnCloseCdRepayModal')?.addEventListener('click', () => document.getElementById('cdRepayModalBackdrop').classList.remove('active'));
    document.getElementById('btnCancelCdRepay')?.addEventListener('click', () => document.getElementById('cdRepayModalBackdrop').classList.remove('active'));
    document.getElementById('btnSaveCdRepay')?.addEventListener('click', saveRepayment);

    document.querySelectorAll('[data-repay-curr]').forEach(b => {
      b.addEventListener('click', () => {
        cdRepayForm.currency = b.dataset.repayCurr;
        updateRepayCurrencyUI();
      });
    });
    document.getElementById('cdRepayFrom')?.addEventListener('change', updateRepayCurrencyUI);
    document.getElementById('cdRepayTo')?.addEventListener('change', updateRepayCurrencyUI);

    document.getElementById('btnCdRepayFillFull')?.addEventListener('click', () => {
      const amt = cdRepayForm.contextOwed[cdRepayForm.currency] || 0;
      if (amt > 0) document.getElementById('cdRepayAmount').value = fmtMoney(amt);
      else showToast(`此對象在 ${cdRepayForm.currency} 無待還金額`);
    });

    // 站內確認視窗事件
    document.getElementById('btnCloseCdConfirm')?.addEventListener('click', closeCdConfirm);
    document.getElementById('cdConfirmCancel')?.addEventListener('click', closeCdConfirm);
    document.getElementById('cdConfirmOk')?.addEventListener('click', async () => {
      const fn = cdConfirmCallback;
      closeCdConfirm();
      if (fn) await fn();
    });

    ['cdExpenseModalBackdrop', 'cdRepayModalBackdrop', 'cdConfirmModalBackdrop'].forEach(id => {
      document.getElementById(id)?.addEventListener('click', e => {
        if (e.target.id === id) e.target.classList.remove('active');
      });
    });

    window.addEventListener('resize', () => {
      syncMobileTopToolsForChengdu();
      syncCalcPlacement();
      updatePayerCollapsedBar();
      updateBottomNavIndicator(true, false);
    });
  }

  // =========================================================================
  // 啟動掛載
  // =========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      syncMobileChromeTheme();
      loadCdLocal();
      injectChengduDOM();
      patchHostSystem();
      bindEvents();
      updateChengduVisibility();
      if (isChengduUser()) {
        window.renderMembersList?.();
        window.switchModule('chengdu');
        pullCdCloud(true);
      }
    }, 0);
  });
})();
