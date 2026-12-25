/* =========================================================================
   CHENGDU TRIP // EXPENSE SPLIT — Core Logic (V3.3)
   自動掛載至現有 SH1T_HUB index.html，無需修改主檔結構
========================================================================= */
(function () {
  const CHENGDU_ROSTER = {
    gennadius: { group: 'A', captain: true },
    juno:      { group: 'A', captain: false },
    tenson:    { group: 'A', captain: false },
    jason:     { group: 'A', captain: false },
    kim:       { group: 'B', captain: true },
    matthew:   { group: 'B', captain: false },
    hino:      { group: 'B', captain: false },
    kelvin:    { group: 'B', captain: false }
  };

  const GROUP_A_IDS = ['gennadius', 'juno', 'tenson', 'jason'];
  const GROUP_B_IDS = ['kim', 'matthew', 'hino', 'kelvin'];
  const ALL_CD_IDS = [...GROUP_A_IDS, ...GROUP_B_IDS];

  const STORAGE_CD_DATA = 'SHIT_HUB_CHENGDU_DATA_V2';
  const STORAGE_CD_CFG  = 'SHIT_HUB_CHENGDU_CFG_V2';
  const KV_CD_DATA = 'chengdu:expenses';
  const KV_CD_CFG  = 'chengdu:config';

  const SVG = {
    overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    list:     '<svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
    repay:    '<svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    logs:     '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>',
    plus:     '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    sync:     '<svg viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    calc:     '<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8" y2="11.01"/><line x1="12" y1="11" x2="12" y2="11.01"/><line x1="16" y1="11" x2="16" y2="11.01"/><line x1="8" y1="15" x2="8" y2="15.01"/><line x1="12" y1="15" x2="12" y2="15.01"/><line x1="16" y1="15" x2="16" y2="15.01"/></svg>',
    wallet:   '<svg viewBox="0 0 24 24"><path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"/><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2"/><circle cx="16.5" cy="14" r="1"/></svg>',
    swap:     '<svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>'
  };

  const cdState = {
    tab: 'overview',
    refRate: 1.08,
    expenses: [],
    repayments: [],
    logs: [],
    modal: {
      editId: null,
      currency: 'RMB',
      payerId: 'gennadius',
      payerExpanded: false,
      splitMode: 'equal',
      selectedIds: [...ALL_CD_IDS],
      customAmounts: {},
      calcExpr: ''
    },
    repay: {
      currency: 'RMB',
      fromSettle: false,
      expectedHkd: 0,
      expectedRmb: 0
    }
  };

  const isCdUser = u => !!(u && CHENGDU_ROSTER[u.memberId]);
  const isGennadius = u => !!(u && u.memberId === 'gennadius');
  const memById = id => (typeof MEMBERS_CONFIG !== 'undefined' ? MEMBERS_CONFIG.find(m => m.id === id) : null);
  const memName = id => memById(id)?.name || id;
  const memTag = id => (memById(id)?.tag || id.slice(0, 2).toUpperCase()).replace(/[\[\]]/g, '');
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const fmtAmt = n => (Math.abs(round2(n)) < 0.005 ? '0.00' : round2(n).toFixed(2));
  const fmtSigned = (n, prefix = '') => {
    const v = round2(n);
    if (Math.abs(v) < 0.005) return `${prefix}0.00`;
    return `${v > 0 ? '+' : '-'}${prefix}${Math.abs(v).toFixed(2)}`;
  };
  const amtClass = n => (round2(n) > 0.005 ? 'cd-amt-pos' : round2(n) < -0.005 ? 'cd-amt-neg' : 'cd-amt-zero');

  // =========================================================================
  // 0. 站內毛玻璃確認視窗（取代瀏覽器原生 confirm，雙端穩定可用）
  // =========================================================================
  let confirmResolve = null;

  function openConfirmModal({ title = '確認操作', message = '', confirmText = '確認', danger = true } = {}) {
    return new Promise(resolve => {
      confirmResolve = resolve;
      setText('cdConfirmTitle', title);
      setText('cdConfirmMessage', message);
      const okBtn = document.getElementById('btnCdConfirmOk');
      if (okBtn) {
        okBtn.textContent = confirmText;
        okBtn.className = 'modal-btn ' + (danger ? 'danger' : 'confirm');
      }
      document.getElementById('cdConfirmModalBackdrop')?.classList.add('active');
    });
  }

  function closeConfirmModal(result) {
    document.getElementById('cdConfirmModalBackdrop')?.classList.remove('active');
    if (confirmResolve) {
      const fn = confirmResolve;
      confirmResolve = null;
      fn(!!result);
    }
  }

  // =========================================================================
  // 1. 持久化與 Cloudflare KV Pull-then-Merge 防覆蓋同步
  // =========================================================================
  function loadCdLocal() {
    try {
      const d = JSON.parse(localStorage.getItem(STORAGE_CD_DATA) || '{}');
      cdState.expenses = Array.isArray(d.expenses) ? d.expenses : [];
      cdState.repayments = Array.isArray(d.repayments) ? d.repayments : [];
      cdState.logs = Array.isArray(d.logs) ? d.logs : [];
    } catch (e) {}
    try {
      const c = JSON.parse(localStorage.getItem(STORAGE_CD_CFG) || '{}');
      if (Number(c.refRate) > 0) cdState.refRate = Number(c.refRate);
    } catch (e) {}
  }

  function saveCdLocal() {
    try {
      localStorage.setItem(STORAGE_CD_DATA, JSON.stringify({
        expenses: cdState.expenses,
        repayments: cdState.repayments,
        logs: cdState.logs
      }));
      localStorage.setItem(STORAGE_CD_CFG, JSON.stringify({ refRate: cdState.refRate }));
    } catch (e) {}
  }

  function mergeById(localArr, cloudArr) {
    const map = new Map();
    [...(cloudArr || []), ...(localArr || [])].forEach(item => {
      if (!item || !item.id) return;
      const prev = map.get(item.id);
      if (!prev || (item.updatedAt || item.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)) {
        map.set(item.id, item);
      }
    });
    return [...map.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async function pullCdCloud(silent = false) {
    if (typeof CloudSync === 'undefined') return;
    const syncBtn = document.getElementById('btnCdSync');
    if (syncBtn && !silent) syncBtn.classList.add('cd-syncing');
    try {
      const [data, cfg] = await Promise.all([CloudSync.pull(KV_CD_DATA), CloudSync.pull(KV_CD_CFG)]);
      if (data && typeof data === 'object') {
        cdState.expenses = Array.isArray(data.expenses) ? data.expenses : [];
        cdState.repayments = Array.isArray(data.repayments) ? data.repayments : [];
        cdState.logs = Array.isArray(data.logs) ? data.logs : [];
      }
      if (cfg && Number(cfg.refRate) > 0) cdState.refRate = Number(cfg.refRate);
      saveCdLocal();
      renderChengduAll();
      if (!silent && typeof showToast === 'function') showToast('已同步最新資料');
    } finally {
      if (syncBtn) setTimeout(() => syncBtn.classList.remove('cd-syncing'), 300);
    }
  }

  async function pushCdCloudMerged(mutator) {
    if (typeof CloudSync !== 'undefined') {
      const remote = await CloudSync.pull(KV_CD_DATA);
      if (remote && typeof remote === 'object') {
        cdState.expenses = mergeById(cdState.expenses, remote.expenses);
        cdState.repayments = mergeById(cdState.repayments, remote.repayments);
        cdState.logs = mergeById(cdState.logs, remote.logs);
      }
    }
    mutator();
    saveCdLocal();
    if (typeof CloudSync !== 'undefined') {
      await CloudSync.pushNow(KV_CD_DATA, {
        expenses: cdState.expenses,
        repayments: cdState.repayments,
        logs: cdState.logs
      });
    }
    renderChengduAll();
  }

  function addLog(action, summary, detail = '', undoData = null) {
    const actor = state.currentUser?.username || 'Unknown';
    cdState.logs.unshift({
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      actor,
      action,
      summary,
      detail,
      undoData: undoData || null,
      reverted: false
    });
    if (cdState.logs.length > 300) cdState.logs.length = 300;
  }

  // =========================================================================
  // 2. 雙幣別獨立計 Net + 最少轉帳演算法 + 收款人視角整合
  // =========================================================================
  function computeLedger() {
    const netRmb = {}, netHkd = {};
    ALL_CD_IDS.forEach(id => { netRmb[id] = 0; netHkd[id] = 0; });
    let teamRmb = 0, teamHkd = 0;

    cdState.expenses.filter(e => !e.deleted).forEach(exp => {
      const isRmb = exp.currency === 'RMB';
      const net = isRmb ? netRmb : netHkd;
      const amt = Number(exp.amount) || 0;
      if (isRmb) teamRmb += amt; else teamHkd += amt;
      if (net[exp.payerId] !== undefined) net[exp.payerId] += amt;
      Object.entries(exp.splits || {}).forEach(([uid, share]) => {
        if (net[uid] !== undefined) net[uid] -= Number(share) || 0;
      });
    });

    cdState.repayments.filter(r => !r.deleted).forEach(rep => {
      const net = rep.currency === 'RMB' ? netRmb : netHkd;
      const amt = Number(rep.amount) || 0;
      if (net[rep.fromId] !== undefined) net[rep.fromId] += amt;
      if (net[rep.toId] !== undefined) net[rep.toId] -= amt;
    });

    ALL_CD_IDS.forEach(id => {
      netRmb[id] = round2(netRmb[id]);
      netHkd[id] = round2(netHkd[id]);
    });

    const solveMinTransfers = netMap => {
      const debtors = [], creditors = [];
      ALL_CD_IDS.forEach(id => {
        const v = round2(netMap[id]);
        if (v < -0.005) debtors.push({ id, amt: -v });
        else if (v > 0.005) creditors.push({ id, amt: v });
      });
      debtors.sort((a, b) => b.amt - a.amt);
      creditors.sort((a, b) => b.amt - a.amt);
      const tx = [];
      let i = 0, j = 0;
      while (i < debtors.length && j < creditors.length) {
        const pay = round2(Math.min(debtors[i].amt, creditors[j].amt));
        if (pay > 0.005) tx.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
        debtors[i].amt = round2(debtors[i].amt - pay);
        creditors[j].amt = round2(creditors[j].amt - pay);
        if (debtors[i].amt < 0.005) i++;
        if (creditors[j].amt < 0.005) j++;
      }
      return tx;
    };

    const txRmb = solveMinTransfers(netRmb);
    const txHkd = solveMinTransfers(netHkd);

    const payeeMap = new Map();
    const ensurePayee = toId => {
      if (!payeeMap.has(toId)) payeeMap.set(toId, { toId, totalHkd: 0, totalRmb: 0, debtors: new Map() });
      return payeeMap.get(toId);
    };
    const addDebt = (toId, fromId, cur, amt) => {
      const p = ensurePayee(toId);
      if (cur === 'HKD') p.totalHkd = round2(p.totalHkd + amt);
      else p.totalRmb = round2(p.totalRmb + amt);
      if (!p.debtors.has(fromId)) p.debtors.set(fromId, { fromId, hkd: 0, rmb: 0 });
      const d = p.debtors.get(fromId);
      if (cur === 'HKD') d.hkd = round2(d.hkd + amt);
      else d.rmb = round2(d.rmb + amt);
    };

    txHkd.forEach(t => addDebt(t.to, t.from, 'HKD', t.amount));
    txRmb.forEach(t => addDebt(t.to, t.from, 'RMB', t.amount));

    const payees = [...payeeMap.values()].map(p => ({
      ...p,
      estHkd: round2(p.totalHkd + p.totalRmb * cdState.refRate),
      debtorList: [...p.debtors.values()].map(d => ({
        ...d,
        estHkd: round2(d.hkd + d.rmb * cdState.refRate)
      }))
    })).sort((a, b) => b.estHkd - a.estHkd);

    return {
      netRmb, netHkd,
      teamRmb: round2(teamRmb),
      teamHkd: round2(teamHkd),
      teamEstHkd: round2(teamHkd + teamRmb * cdState.refRate),
      payees
    };
  }

  // =========================================================================
  // 3. 動態注入 DOM 結構
  // =========================================================================
  function injectChengduDOM() {
    if (document.getElementById('chengduWorkspace')) return;

    const viewport = document.querySelector('.sidebar-content-viewport');
    const sbCd = document.createElement('div');
    sbCd.className = 'sidebar-expanded-body';
    sbCd.id = 'sidebarChengduBody';
    sbCd.style.display = 'none';
    sbCd.innerHTML = `
      <div id="cdMobileSidebarHost" style="display:flex; flex-direction:column; gap:8px;"></div>
      <div>
        <div class="sidebar-group-title"><span>成都旅行公數</span><span class="count">8</span></div>
        <div class="btn-group-toggle" style="grid-template-columns:1fr; gap:6px;">
          <button class="btn-group-item active" data-cd-nav="overview">總覽與結算</button>
          <button class="btn-group-item" data-cd-nav="expenses">賬單明細</button>
          <button class="btn-group-item" data-cd-nav="repayments">還款記錄</button>
          <button class="btn-group-item" id="btnSbCdLogs" data-cd-nav="logs" style="display:none;">修改記錄</button>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        <button class="cd-sidebar-entry" id="btnSbAddExp">${SVG.plus}<span>新增賬單</span></button>
        <button class="cd-sidebar-entry secondary" id="btnSbAddRepay">${SVG.repay}<span>記錄還款</span></button>
      </div>
      <div style="margin-top:auto; border-top:1px solid var(--glass-border); padding-top:14px;">
        <div class="sidebar-group-title"><span>切換功能</span></div>
        <div class="btn-group-toggle" style="grid-template-columns:1fr; gap:6px;">
          <button class="btn-group-item" id="btnCdToSchedule">課表系統</button>
          <button class="btn-group-item" id="btnCdToToolbox">工具箱</button>
        </div>
      </div>
    `;
    viewport?.insertBefore(sbCd, viewport.firstChild);

    const addEntryBtn = (parentId, btnId) => {
      const p = document.getElementById(parentId);
      if (!p) return;
      const b = document.createElement('button');
      b.className = 'cd-sidebar-entry';
      b.id = btnId;
      b.style.display = 'none';
      b.innerHTML = `${SVG.wallet}<span>成都旅行公數</span>`;
      b.onclick = () => {
        switchModule('chengdu');
        document.getElementById('sidebar')?.classList.remove('mobile-open');
      };
      p.insertBefore(b, p.firstChild);
    };
    addEntryBtn('sidebarScheduleBody', 'btnEntryCdFromSchedule');
    addEntryBtn('sidebarToolboxBody', 'btnEntryCdFromToolbox');

    const content = document.getElementById('contentContainer');
    const ws = document.createElement('section');
    ws.className = 'chengdu-workspace';
    ws.id = 'chengduWorkspace';
    ws.innerHTML = `
      <div class="cd-top-strip">
        <div class="cd-top-left">
          <span class="cd-kicker">CHENGDU TRIP <span class="cd-slash">//</span> EXPENSE SPLIT</span>
        </div>
        <div class="cd-top-right">
          <label class="cd-rate-pill">
            <span>1 RMB ≈</span>
            <input type="number" id="cdRefRateInput" step="0.01" min="0.1" max="10" value="1.08" />
            <span>HKD</span>
          </label>
          <button class="cd-icon-btn" id="btnCdSync" title="同步">${SVG.sync}<span>同步</span></button>
          <button class="cd-icon-btn primary" id="btnCdAddExp">${SVG.plus}<span>新增賬單</span></button>
        </div>
      </div>

      <div class="cd-tabs-desktop" id="cdTabsDesktop">
        <button class="cd-tab-btn active" data-cd-tab="overview">${SVG.overview}<span>總覽</span></button>
        <button class="cd-tab-btn" data-cd-tab="expenses">${SVG.list}<span>明細 (<span id="cdExpCount">0</span>)</span></button>
        <button class="cd-tab-btn" data-cd-tab="repayments">${SVG.repay}<span>還款 (<span id="cdRepCount">0</span>)</span></button>
        <button class="cd-tab-btn" id="btnCdTabLogs" data-cd-tab="logs" style="display:none;">${SVG.logs}<span>修改記錄</span></button>
      </div>

      <!-- Tab 1: 總覽 -->
      <div id="cdViewOverview" style="display:flex; flex-direction:column; gap:14px;">
        <div class="cd-my-net-hero" id="cdMyNetHero"></div>
        <div class="cd-two-col">
          <div class="cd-card">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.wallet}<span>成員淨額</span></div>
            </div>
            <div class="cd-table-wrap">
              <table class="cd-net-table">
                <thead>
                  <tr><th>成員</th><th>HKD</th><th>RMB</th><th>預計 (HKD)</th></tr>
                </thead>
                <tbody id="cdNetTbody"></tbody>
              </table>
            </div>
          </div>
          <div class="cd-card" id="cdOverviewSettleCard">
            <div class="cd-card-header">
              <div class="cd-card-title">${SVG.repay}<span>結算方案</span></div>
            </div>
            <div class="cd-settle-list" id="cdSettleDesktopHost"></div>
          </div>
        </div>
        <div class="cd-team-footer" id="cdTeamFooter"></div>
      </div>

      <!-- Tab 2: 賬單明細 -->
      <div id="cdViewExpenses" style="display:none; flex-direction:column; gap:12px;">
        <div class="cd-card cd-mobile-expenses-settle">
          <div class="cd-card-header">
            <div class="cd-card-title">${SVG.repay}<span>結算方案</span></div>
          </div>
          <div class="cd-settle-list" id="cdSettleMobileHost"></div>
        </div>
        <div class="cd-card">
          <div class="cd-card-header" style="flex-wrap:wrap;">
            <div class="cd-card-title">${SVG.list}<span>賬單明細</span></div>
            <div style="display:flex; gap:6px;">
              <select class="soft-input" id="cdFilterCur" style="width:auto; padding:5px 8px;">
                <option value="ALL">全部幣別</option>
                <option value="RMB">RMB</option>
                <option value="HKD">HKD</option>
              </select>
              <select class="soft-input" id="cdFilterMem" style="width:auto; padding:5px 8px;">
                <option value="ALL">全部成員</option>
              </select>
            </div>
          </div>
          <div class="cd-list" id="cdExpensesList"></div>
        </div>
      </div>

      <!-- Tab 3: 還款記錄 -->
      <div id="cdViewRepayments" style="display:none; flex-direction:column; gap:12px;">
        <div class="cd-card">
          <div class="cd-card-header">
            <div class="cd-card-title">${SVG.repay}<span>還款記錄</span></div>
            <button class="cd-icon-btn primary" id="btnCdAddRepayInline" style="padding:5px 10px;">${SVG.plus}<span>記錄還款</span></button>
          </div>
          <div class="cd-list" id="cdRepaymentsList"></div>
        </div>
      </div>

      <!-- Tab 4: 修改記錄（僅 Gennadius） -->
      <div id="cdViewLogs" style="display:none; flex-direction:column; gap:12px;">
        <div class="cd-card">
          <div class="cd-card-header">
            <div class="cd-card-title">${SVG.logs}<span>修改記錄</span></div>
          </div>
          <div class="cd-list" id="cdLogsList"></div>
        </div>
      </div>
    `;
    content?.insertBefore(ws, content.firstChild);

    // 手機底部常駐毛玻璃組合
    const dock = document.createElement('div');
    dock.className = 'cd-mobile-bottom-dock';
    dock.id = 'cdMobileBottomDock';
    dock.innerHTML = `
      <div class="cd-mobile-net-pill" id="cdMobileNetPill"></div>
      <nav class="cd-mobile-bottom-nav">
        <button class="cd-mob-nav-btn active" data-cd-tab="overview">${SVG.overview}<span>總覽</span></button>
        <button class="cd-mob-nav-btn" data-cd-tab="expenses">${SVG.list}<span>明細</span></button>
        <button class="cd-mob-nav-btn" data-cd-tab="repayments">${SVG.repay}<span>還款</span></button>
        <button class="cd-mob-nav-btn" id="btnCdMobLogs" data-cd-tab="logs" style="display:none;">${SVG.logs}<span>記錄</span></button>
      </nav>
    `;
    document.body.appendChild(dock);

    // 新增 / 編輯賬單彈窗
    const expModal = document.createElement('div');
    expModal.className = 'glass-modal-backdrop';
    expModal.id = 'cdExpenseModalBackdrop';
    expModal.innerHTML = `
      <div class="cd-exp-modal-shell">
        <div class="glass-modal-card cd-exp-modal-card">
          <div class="cd-exp-modal-head">
            <div class="modal-title" id="cdExpModalTitle">新增賬單</div>
            <button class="btn-icon-close" id="btnCloseCdExpModal">×</button>
          </div>

          <div class="cd-exp-modal-scroll">
            <div class="modal-section">
              <div class="modal-section-title">項目名稱</div>
              <input type="text" class="modal-input-field" id="cdExpTitleInput" placeholder="輸入項目名稱" maxlength="40" />
              <div class="cd-preset-tags" id="cdPresetTagsHost"></div>
            </div>

            <div class="form-grid-row">
              <div class="modal-section">
                <div class="modal-section-title">幣別</div>
                <div class="btn-group-toggle">
                  <button type="button" class="btn-group-item active" data-exp-cur="RMB">RMB</button>
                  <button type="button" class="btn-group-item" data-exp-cur="HKD">HKD</button>
                </div>
              </div>
              <div class="modal-section">
                <div class="modal-section-title">總金額</div>
                <div class="cd-amt-row">
                  <input type="number" class="modal-input-field" id="cdExpAmountInput" step="0.01" min="0" placeholder="0.00" />
                  <button type="button" class="cd-calc-toggle" id="btnCdCalcToggle" title="計算機">${SVG.calc}</button>
                </div>
              </div>
            </div>

            <div class="modal-section">
              <div class="modal-section-title">付款人</div>
              <div class="cd-payer-collapsed-bar" id="cdPayerCollapsedBar">
                <div class="cd-payer-collapsed-info" id="cdPayerCollapsedInfo"></div>
                <button type="button" class="cd-payer-change-btn" id="btnCdPayerToggle" title="更改付款人">${SVG.swap}</button>
              </div>
              <div class="cd-payer-grid-wrap" id="cdPayerGridWrap">
                <div class="cd-payer-grid-inner">
                  <div class="cd-payer-grid" id="cdPayerGrid"></div>
                </div>
              </div>
            </div>

            <div class="modal-section">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                <div class="modal-section-title">分攤對象</div>
                <div class="cd-quick-row">
                  <button type="button" class="cd-quick-btn" data-cd-pick="ALL">全員</button>
                  <button type="button" class="cd-quick-btn" data-cd-pick="A">組 A</button>
                  <button type="button" class="cd-quick-btn" data-cd-pick="B">組 B</button>
                  <button type="button" class="cd-quick-btn clear-btn" data-cd-pick="NONE">清除</button>
                </div>
              </div>
              <div class="btn-group-toggle" style="margin-bottom:4px;">
                <button type="button" class="btn-group-item active" data-split-mode="equal">均分</button>
                <button type="button" class="btn-group-item" data-split-mode="custom">自訂金額</button>
              </div>
              <div class="cd-split-groups">
                <div class="cd-split-col">
                  <div class="cd-split-col-title">組 A</div>
                  <div id="cdSplitGroupA" style="display:flex; flex-direction:column; gap:6px;"></div>
                </div>
                <div class="cd-split-col">
                  <div class="cd-split-col-title">組 B</div>
                  <div id="cdSplitGroupB" style="display:flex; flex-direction:column; gap:6px;"></div>
                </div>
              </div>
              <div class="cd-split-status" id="cdSplitStatus"></div>
            </div>
          </div>

          <div class="cd-exp-modal-footer">
            <button type="button" class="modal-btn" id="btnCancelCdExpModal">取消</button>
            <button type="button" class="modal-btn confirm" id="btnSaveCdExpModal">儲存賬單</button>
          </div>
        </div>

        <div class="cd-mini-calc" id="cdMiniCalc">
          <div class="cd-calc-head">
            <span>CALCULATOR</span>
            <button type="button" class="btn-icon-close" id="btnCloseCdCalc" style="width:24px;height:24px;font-size:0.9rem;">×</button>
          </div>
          <div class="cd-calc-expr" id="cdCalcExpr">0</div>
          <div class="cd-calc-grid">
            <button type="button" class="cd-calc-key op" data-ck="C">C</button>
            <button type="button" class="cd-calc-key op" data-ck="BS">⌫</button>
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
            <button type="button" class="cd-calc-key op" data-ck="OK">套用</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(expModal);

    // 記錄還款彈窗
    const repModal = document.createElement('div');
    repModal.className = 'glass-modal-backdrop';
    repModal.id = 'cdRepayModalBackdrop';
    repModal.innerHTML = `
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
        <div class="form-grid-row">
          <div class="modal-section">
            <div class="modal-section-title">幣別</div>
            <div class="btn-group-toggle">
              <button type="button" class="btn-group-item active" data-repay-cur="RMB">RMB</button>
              <button type="button" class="btn-group-item" data-repay-cur="HKD">HKD</button>
            </div>
          </div>
          <div class="modal-section">
            <div class="modal-section-title">金額</div>
            <input type="number" class="modal-input-field" id="cdRepayAmount" step="0.01" min="0" placeholder="0.00" />
          </div>
        </div>
        <div class="cd-repay-warn" id="cdRepayCurWarn"></div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" class="cd-quick-btn" id="btnCdRepayFillAll">填入應還全額</button>
        </div>
        <div class="modal-section">
          <div class="modal-section-title">備註（選填）</div>
          <input type="text" class="modal-input-field" id="cdRepayNote" placeholder="例如：Alipay / FPS / 現金" maxlength="40" />
        </div>
        <div class="modal-footer-row">
          <button type="button" class="modal-btn" id="btnCancelCdRepayModal">取消</button>
          <button type="button" class="modal-btn confirm" id="btnSaveCdRepayModal">確認還款</button>
        </div>
      </div>
    `;
    document.body.appendChild(repModal);

    // 站內統一確認彈窗（刪除 / 撤回共用）
    const confirmModal = document.createElement('div');
    confirmModal.className = 'glass-modal-backdrop';
    confirmModal.id = 'cdConfirmModalBackdrop';
    confirmModal.innerHTML = `
      <div class="glass-modal-card cd-confirm-card">
        <div class="modal-header-row">
          <div class="modal-title" id="cdConfirmTitle">確認操作</div>
          <button class="btn-icon-close" id="btnCdConfirmClose">×</button>
        </div>
        <div class="cd-confirm-msg" id="cdConfirmMessage"></div>
        <div class="modal-footer-row">
          <button type="button" class="modal-btn" id="btnCdConfirmCancel">取消</button>
          <button type="button" class="modal-btn danger" id="btnCdConfirmOk">確認</button>
        </div>
      </div>
    `;
    document.body.appendChild(confirmModal);
  }

  // =========================================================================
  // 4. 手機側欄帳號與設定同步
  // =========================================================================
  function syncSidebarAccountPlacement() {
    const mobile = window.innerWidth <= 900;
    const inCd = state.currentModule === 'chengdu';
    const cdHost = document.getElementById('cdMobileSidebarHost');
    const schBody = document.getElementById('sidebarScheduleBody');
    const topBox = document.getElementById('mobileSidebarTop');
    const toolsBox = document.getElementById('mobileSidebarTools');
    if (!cdHost || !schBody || !topBox || !toolsBox) return;

    if (mobile && inCd) {
      if (topBox.parentElement !== cdHost) cdHost.appendChild(topBox);
      if (toolsBox.parentElement !== cdHost) cdHost.appendChild(toolsBox);
    } else {
      const anchor = schBody.firstChild;
      if (topBox.parentElement !== schBody) schBody.insertBefore(topBox, anchor);
      if (toolsBox.parentElement !== schBody) schBody.insertBefore(toolsBox, topBox.nextSibling);
    }
  }

  // =========================================================================
  // 5. 畫面渲染
  // =========================================================================
  function switchCdTab(tab) {
    if (tab === 'logs' && !isGennadius(state.currentUser)) tab = 'overview';
    cdState.tab = tab;
    const views = { overview: 'cdViewOverview', expenses: 'cdViewExpenses', repayments: 'cdViewRepayments', logs: 'cdViewLogs' };
    Object.entries(views).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (k === tab) {
        el.style.display = 'flex';
        el.classList.remove('cd-view-anim');
        void el.offsetWidth;
        el.classList.add('cd-view-anim');
      } else {
        el.style.display = 'none';
      }
    });
    document.querySelectorAll('[data-cd-tab], [data-cd-nav]').forEach(btn => {
      const key = btn.dataset.cdTab || btn.dataset.cdNav;
      btn.classList.toggle('active', key === tab);
    });
  }

  function renderSettleCards(payees, hostEl) {
    if (!hostEl) return;
    if (!payees.length) {
      hostEl.innerHTML = '<div class="cd-empty">目前全員已結清</div>';
      return;
    }
    hostEl.innerHTML = payees.map((p, idx) => {
      const parts = [];
      if (p.totalHkd > 0.005) parts.push(`HKD ${fmtAmt(p.totalHkd)}`);
      if (p.totalRmb > 0.005) parts.push(`RMB ${fmtAmt(p.totalRmb)}`);
      const rowsHtml = p.debtorList.map(d => `
        <tr class="cd-debtor-row" data-from="${d.fromId}" data-to="${p.toId}" data-hkd="${d.hkd}" data-rmb="${d.rmb}">
          <td>${escPro(memName(d.fromId))}</td>
          <td>${d.hkd > 0.005 ? fmtAmt(d.hkd) : '—'}</td>
          <td>${d.rmb > 0.005 ? fmtAmt(d.rmb) : '—'}</td>
          <td style="color:var(--primary);">${fmtAmt(d.estHkd)}</td>
        </tr>
      `).join('');
      return `
        <div class="cd-payee-card" style="animation-delay:${idx * 40}ms">
          <div class="cd-payee-head">
            <span>${escPro(memName(p.toId))} 應收</span>
            <span class="cd-payee-totals">${parts.join(' · ')}</span>
          </div>
          <table class="cd-debtor-table">
            <thead><tr><th>付款人</th><th>HKD</th><th>RMB</th><th>預計 (HKD)</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }).join('');

    hostEl.querySelectorAll('.cd-debtor-row').forEach(tr => {
      tr.addEventListener('click', () => {
        const fromId = tr.dataset.from, toId = tr.dataset.to;
        const rmb = Number(tr.dataset.rmb) || 0, hkd = Number(tr.dataset.hkd) || 0;
        const cur = rmb > 0.005 ? 'RMB' : 'HKD';
        const amt = cur === 'RMB' ? rmb : hkd;
        openRepayModal({ fromId, toId, currency: cur, amount: amt, fromSettle: true, expectedHkd: hkd, expectedRmb: rmb });
      });
    });
  }

  function renderChengduAll() {
    if (!isCdUser(state.currentUser)) return;
    const myId = state.currentUser.memberId;
    const showLogs = isGennadius(state.currentUser);
    ['btnCdTabLogs', 'btnSbCdLogs', 'btnCdMobLogs'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = showLogs ? '' : 'none';
    });

    const rateInp = document.getElementById('cdRefRateInput');
    if (rateInp && document.activeElement !== rateInp) rateInp.value = cdState.refRate;

    const ledger = computeLedger();
    const myHkd = ledger.netHkd[myId] || 0;
    const myRmb = ledger.netRmb[myId] || 0;
    const myEst = round2(myHkd + myRmb * cdState.refRate);

    const myHero = document.getElementById('cdMyNetHero');
    if (myHero) {
      myHero.innerHTML = `
        <div class="cd-my-net-main">
          <span class="cd-my-net-label">我的預計淨額（HKD 參考）</span>
          <div class="cd-my-net-val ${amtClass(myEst)}">${fmtSigned(myEst, 'HKD ')}</div>
        </div>
        <div class="cd-my-net-breakdown">
          <div class="cd-my-net-sub-item"><span>HKD 淨額</span><strong class="${amtClass(myHkd)}">${fmtSigned(myHkd)}</strong></div>
          <div class="cd-my-net-sub-item"><span>RMB 淨額</span><strong class="${amtClass(myRmb)}">${fmtSigned(myRmb)}</strong></div>
        </div>
      `;
    }

    const mobPill = document.getElementById('cdMobileNetPill');
    if (mobPill) {
      mobPill.innerHTML = `
        <span>我的預計淨額</span>
        <strong class="${amtClass(myEst)}">${fmtSigned(myEst, 'HKD ')}</strong>
        <span class="cd-mobile-net-sep">|</span>
        <span class="${amtClass(myRmb)}">¥${fmtSigned(myRmb)}</span>
      `;
    }

    const tbody = document.getElementById('cdNetTbody');
    if (tbody) {
      tbody.innerHTML = ALL_CD_IDS.map((id, idx) => {
        const m = memById(id);
        const h = ledger.netHkd[id], r = ledger.netRmb[id], est = round2(h + r * cdState.refRate);
        const info = CHENGDU_ROSTER[id];
        const grpCls = info?.group === 'A' ? 'grp-a' : 'grp-b';
        const cap = info?.captain ? ' ★' : '';
        const isMe = id === myId;
        const indicatorHtml = isMe
          ? '<span class="cd-me-badge">我</span>'
          : `<span class="cd-mem-dot" style="background:${m?.color || '#38bdf8'}"></span>`;
        return `
          <tr class="cd-net-row${isMe ? ' is-me' : ''}" data-payer-id="${id}" style="animation-delay:${idx * 24}ms">
            <td>
              <div class="cd-mem-cell">
                ${indicatorHtml}
                <span>${escPro(memName(id))}${cap}</span>
                <span class="cd-grp-tag ${grpCls}">組 ${info?.group || ''}</span>
              </div>
            </td>
            <td class="${amtClass(h)}">${fmtSigned(h)}</td>
            <td class="${amtClass(r)}">${fmtSigned(r)}</td>
            <td class="${amtClass(est)}">${fmtSigned(est)}</td>
          </tr>
        `;
      }).join('');
      tbody.querySelectorAll('.cd-net-row').forEach(tr => {
        tr.addEventListener('click', () => openExpenseModal(null, tr.dataset.payerId));
      });
    }

    renderSettleCards(ledger.payees, document.getElementById('cdSettleDesktopHost'));
    renderSettleCards(ledger.payees, document.getElementById('cdSettleMobileHost'));

    const teamFooter = document.getElementById('cdTeamFooter');
    if (teamFooter) {
      teamFooter.innerHTML = `
        <span>全隊總支出</span>
        <span>HKD <strong>${fmtAmt(ledger.teamHkd)}</strong> · RMB <strong>${fmtAmt(ledger.teamRmb)}</strong> · 預計 <strong>HKD ${fmtAmt(ledger.teamEstHkd)}</strong></span>
      `;
    }

    const activeExps = cdState.expenses.filter(e => !e.deleted);
    const activeReps = cdState.repayments.filter(r => !r.deleted);
    setText('cdExpCount', activeExps.length);
    setText('cdRepCount', activeReps.length);

    const fCur = document.getElementById('cdFilterCur')?.value || 'ALL';
    const fMem = document.getElementById('cdFilterMem')?.value || 'ALL';
    const filteredExps = activeExps.filter(e => {
      if (fCur !== 'ALL' && e.currency !== fCur) return false;
      if (fMem !== 'ALL' && e.payerId !== fMem && !(e.splits && fMem in e.splits)) return false;
      return true;
    });

    const expHost = document.getElementById('cdExpensesList');
    if (expHost) {
      expHost.innerHTML = filteredExps.length ? filteredExps.map((e, idx) => {
        const dt = new Date(e.createdAt || Date.now());
        const tStr = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
        const splitsHtml = Object.entries(e.splits || {}).map(([uid, v]) => `
          <span class="cd-split-badge">
            <span class="cd-split-badge-name">${escPro(memName(uid))}</span>
            <span class="cd-split-badge-dot">·</span>
            <span class="cd-split-badge-amt">${fmtAmt(v)}</span>
          </span>
        `).join('');
        return `
          <div class="cd-item-card" style="animation-delay:${Math.min(idx, 8) * 26}ms">
            <div class="cd-item-left">
              <div class="cd-item-title">
                <span>${escPro(e.title)}</span>
                <span class="cd-cur-tag ${e.currency === 'RMB' ? 'rmb' : 'hkd'}">${e.currency}</span>
              </div>
              <div class="cd-item-meta">${escPro(memName(e.payerId))} 付款 · ${tStr}</div>
              <div class="cd-splits-wrap">${splitsHtml}</div>
            </div>
            <div class="cd-item-right">
              <div class="cd-item-amt">${e.currency} ${fmtAmt(e.amount)}</div>
              <div class="cd-item-actions">
                <button type="button" class="editor-action-btn" data-edit-exp="${e.id}">編輯</button>
                <button type="button" class="editor-action-btn btn-del" data-del-exp="${e.id}">刪除</button>
              </div>
            </div>
          </div>
        `;
      }).join('') : '<div class="cd-empty">尚無賬單記錄</div>';

      expHost.querySelectorAll('[data-edit-exp]').forEach(b => b.onclick = () => {
        const exp = cdState.expenses.find(x => x.id === b.dataset.editExp);
        if (exp) openExpenseModal(exp);
      });
      expHost.querySelectorAll('[data-del-exp]').forEach(b => b.onclick = () => deleteExpense(b.dataset.delExp));
    }

    const repHost = document.getElementById('cdRepaymentsList');
    if (repHost) {
      repHost.innerHTML = activeReps.length ? activeReps.map((r, idx) => {
        const dt = new Date(r.createdAt || Date.now());
        const tStr = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
        return `
          <div class="cd-item-card" style="animation-delay:${Math.min(idx, 8) * 26}ms">
            <div class="cd-item-left">
              <div class="cd-item-title">
                <span>${escPro(memName(r.fromId))} → ${escPro(memName(r.toId))}</span>
                <span class="cd-cur-tag ${r.currency === 'RMB' ? 'rmb' : 'hkd'}">${r.currency}</span>
              </div>
              <div class="cd-item-meta">${tStr}${r.note ? ' · ' + escPro(r.note) : ''}</div>
            </div>
            <div class="cd-item-right">
              <div class="cd-item-amt">${r.currency} ${fmtAmt(r.amount)}</div>
              <div class="cd-item-actions">
                <button type="button" class="editor-action-btn btn-del" data-del-rep="${r.id}">刪除</button>
              </div>
            </div>
          </div>
        `;
      }).join('') : '<div class="cd-empty">尚無還款記錄</div>';

      repHost.querySelectorAll('[data-del-rep]').forEach(b => b.onclick = () => deleteRepayment(b.dataset.delRep));
    }

    const logHost = document.getElementById('cdLogsList');
    if (logHost && showLogs) {
      logHost.innerHTML = cdState.logs.length ? cdState.logs.map((l, idx) => {
        const dt = new Date(l.createdAt || Date.now());
        const tStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
        const canUndo = !!(l.undoData && !l.reverted);
        const statusTag = l.reverted ? '<span class="cd-cur-tag reverted">已撤回</span>' : '';
        const undoBtnHtml = canUndo ? `<button type="button" class="cd-undo-btn" data-undo-log="${l.id}">撤回</button>` : '';
        return `
          <div class="cd-item-card${l.reverted ? ' is-reverted' : ''}" style="animation-delay:${Math.min(idx, 8) * 22}ms">
            <div class="cd-item-left">
              <div class="cd-item-title">
                <span>${escPro(l.actor)}</span>
                <span class="cd-cur-tag hkd">${escPro(l.action)}</span>
                ${statusTag}
              </div>
              <div class="cd-item-meta">${escPro(l.summary)}</div>
              ${l.detail ? `<div class="cd-item-splits">${escPro(l.detail)}</div>` : ''}
            </div>
            <div class="cd-item-right">
              <span class="cd-item-splits">${tStr}</span>
              ${undoBtnHtml}
            </div>
          </div>
        `;
      }).join('') : '<div class="cd-empty">尚無修改記錄</div>';

      logHost.querySelectorAll('[data-undo-log]').forEach(b => {
        b.onclick = () => revertLogAction(b.dataset.undoLog);
      });
    }
  }

  // =========================================================================
  // 6. Gennadius 專屬：撤回操作
  // =========================================================================
  async function revertLogAction(logId) {
    if (!isGennadius(state.currentUser)) return;
    const log = cdState.logs.find(x => x.id === logId);
    if (!log || !log.undoData || log.reverted) return;

    const ok = await openConfirmModal({
      title: '確認撤回操作',
      message: `確定撤回「${log.actor}」於先前執行的【${log.action}：${log.summary}】？`,
      confirmText: '確認撤回',
      danger: true
    });
    if (!ok) return;

    let applied = false;
    await pushCdCloudMerged(() => {
      const targetLog = cdState.logs.find(x => x.id === logId);
      if (!targetLog || !targetLog.undoData || targetLog.reverted) return;
      const u = targetLog.undoData;
      const now = Date.now();

      if (u.type === 'add_expense') {
        const exp = cdState.expenses.find(e => e.id === u.targetId);
        if (exp) { exp.deleted = true; exp.updatedAt = now; applied = true; }
      } else if (u.type === 'delete_expense') {
        const exp = cdState.expenses.find(e => e.id === u.targetId);
        if (exp) { exp.deleted = false; exp.updatedAt = now; applied = true; }
      } else if (u.type === 'edit_expense' && u.prevSnapshot) {
        const idx = cdState.expenses.findIndex(e => e.id === u.targetId);
        if (idx >= 0) {
          cdState.expenses[idx] = { ...u.prevSnapshot, updatedAt: now };
          applied = true;
        }
      } else if (u.type === 'add_repayment') {
        const rep = cdState.repayments.find(r => r.id === u.targetId);
        if (rep) { rep.deleted = true; rep.updatedAt = now; applied = true; }
      } else if (u.type === 'delete_repayment') {
        const rep = cdState.repayments.find(r => r.id === u.targetId);
        if (rep) { rep.deleted = false; rep.updatedAt = now; applied = true; }
      }

      if (applied) {
        targetLog.reverted = true;
        targetLog.updatedAt = now;
        addLog('撤回操作', `撤回 ${targetLog.action}：${targetLog.summary}`, `原操作人：${targetLog.actor}`);
      }
    });

    if (applied) showToast('已撤回該筆操作');
    else showToast('找不到可撤回的目標資料');
  }

  // =========================================================================
  // 7. 新增 / 編輯賬單彈窗（修正凌晨時段判斷 + 單項平滑選取）
  // =========================================================================
  function getTimeAwarePresets() {
    const h = new Date().getHours();
    const meal = (h >= 5 && h < 11) ? '早餐'
      : (h >= 11 && h < 15) ? '午餐'
      : (h >= 15 && h < 17) ? '下午茶'
      : (h >= 17 && h < 21) ? '晚餐'
      : '宵夜';
    return [meal, '打車', '地鐵', '門票', '飲品', '零食', '雜費'];
  }

  function safeEvalCalc(expr) {
    const clean = String(expr || '').replace(/[^0-9+\-*/.()]/g, '');
    if (!clean) return NaN;
    try {
      const val = Function('"use strict";return (' + clean + ')')();
      return Number.isFinite(val) ? round2(val) : NaN;
    } catch (e) { return NaN; }
  }

  function triggerCalcKey(k) {
    const m = cdState.modal;
    const btn = document.querySelector(`.cd-calc-key[data-ck="${CSS.escape(k)}"]`);
    if (btn) {
      btn.classList.add('kbd-flash');
      setTimeout(() => btn.classList.remove('kbd-flash'), 120);
    }

    if (k === 'C') {
      m.calcExpr = '';
    } else if (k === 'BS') {
      m.calcExpr = m.calcExpr.slice(0, -1);
    } else if (k === '=' || k === 'OK') {
      const res = safeEvalCalc(m.calcExpr);
      if (!Number.isNaN(res) && res >= 0) {
        m.calcExpr = String(res);
        document.getElementById('cdExpAmountInput').value = res;
        updateSplitStatus();
        if (k === 'OK') closeCalculator();
      }
    } else {
      m.calcExpr += k;
    }
    setText('cdCalcExpr', m.calcExpr || '0');
  }

  function closeCalculator() {
    document.getElementById('cdMiniCalc')?.classList.remove('open');
    document.getElementById('btnCdCalcToggle')?.classList.remove('active');
  }

  function syncPayerCollapseUI() {
    const m = cdState.modal;
    const info = document.getElementById('cdPayerCollapsedInfo');
    const wrap = document.getElementById('cdPayerGridWrap');
    const btn = document.getElementById('btnCdPayerToggle');
    const grp = CHENGDU_ROSTER[m.payerId]?.group || '';
    const grpCls = grp === 'A' ? 'grp-a' : 'grp-b';
    if (info) {
      info.innerHTML = `
        <span class="cd-payer-collapsed-tag">${escPro(memTag(m.payerId))}</span>
        <span>${escPro(memName(m.payerId))}</span>
        <span class="cd-grp-tag ${grpCls}" style="margin-left:auto;">組 ${grp}</span>
      `;
    }
    if (wrap) wrap.classList.toggle('collapsed', !m.payerExpanded);
    if (btn) btn.classList.toggle('expanded', m.payerExpanded);
  }

  function buildExpenseModalGrids() {
    const m = cdState.modal;

    const pGrid = document.getElementById('cdPayerGrid');
    pGrid.innerHTML = ALL_CD_IDS.map(id => `
      <button type="button" class="cd-payer-pill" data-payer="${id}">
        <strong>${escPro(memTag(id))}</strong>
        <span>${escPro(memName(id))}</span>
      </button>
    `).join('');
    pGrid.querySelectorAll('.cd-payer-pill').forEach(b => b.onclick = () => {
      m.payerId = b.dataset.payer;
      if (window.innerWidth <= 900) m.payerExpanded = false;
      syncExpenseModalSelection();
    });

    const buildCol = (ids, hostId) => {
      const host = document.getElementById(hostId);
      host.innerHTML = ids.map(id => `
        <div class="cd-split-tile" data-sid="${id}">
          <span class="cd-split-tile-name">${escPro(memName(id))}</span>
          <input type="number" class="cd-split-custom-inp" data-cid="${id}" step="0.01" min="0" style="display:none;" />
        </div>
      `).join('');

      host.querySelectorAll('.cd-split-tile').forEach(tile => {
        tile.onclick = e => {
          if (e.target.tagName === 'INPUT') return;
          const id = tile.dataset.sid;
          m.selectedIds = m.selectedIds.includes(id)
            ? m.selectedIds.filter(x => x !== id)
            : [...m.selectedIds, id];
          syncExpenseModalSelection();
        };
      });

      host.querySelectorAll('.cd-split-custom-inp').forEach(inp => {
        inp.oninput = () => {
          m.customAmounts[inp.dataset.cid] = inp.value;
          updateSplitStatus();
        };
      });
    };

    buildCol(GROUP_A_IDS, 'cdSplitGroupA');
    buildCol(GROUP_B_IDS, 'cdSplitGroupB');
  }

  function syncExpenseModalSelection() {
    const m = cdState.modal;
    document.querySelectorAll('[data-exp-cur]').forEach(b => b.classList.toggle('active', b.dataset.expCur === m.currency));
    document.querySelectorAll('[data-split-mode]').forEach(b => b.classList.toggle('active', b.dataset.splitMode === m.splitMode));

    document.querySelectorAll('#cdPayerGrid .cd-payer-pill').forEach(b => {
      b.classList.toggle('selected', b.dataset.payer === m.payerId);
    });
    syncPayerCollapseUI();

    document.querySelectorAll('.cd-split-tile').forEach(tile => {
      const id = tile.dataset.sid;
      const sel = m.selectedIds.includes(id);
      tile.classList.toggle('selected', sel);
      const inp = tile.querySelector('.cd-split-custom-inp');
      if (inp) {
        const showInp = m.splitMode === 'custom' && sel;
        inp.style.display = showInp ? '' : 'none';
        if (showInp && document.activeElement !== inp) {
          inp.value = m.customAmounts[id] ?? '';
        }
      }
    });

    updateSplitStatus();
  }

  function updateSplitStatus() {
    const bar = document.getElementById('cdSplitStatus');
    const total = round2(Number(document.getElementById('cdExpAmountInput')?.value) || 0);
    const ids = cdState.modal.selectedIds;
    if (!ids.length) {
      bar.className = 'cd-split-status warn';
      bar.innerHTML = '<span>未選擇分攤對象</span><span>0 人</span>';
      return false;
    }
    if (cdState.modal.splitMode === 'equal') {
      const each = total > 0 ? round2(total / ids.length) : 0;
      bar.className = 'cd-split-status ok';
      bar.innerHTML = `<span>已選 ${ids.length} 人（均分）</span><span>每人 ${cdState.modal.currency} ${fmtAmt(each)}</span>`;
      return total > 0;
    }
    const sum = round2(ids.reduce((acc, id) => acc + (Number(cdState.modal.customAmounts[id]) || 0), 0));
    const diff = round2(total - sum);
    const ok = total > 0 && Math.abs(diff) < 0.01;
    bar.className = 'cd-split-status ' + (ok ? 'ok' : 'warn');
    bar.innerHTML = `<span>自訂合計 ${fmtAmt(sum)} / ${fmtAmt(total)}</span><span>${ok ? '金額吻合' : '差額 ' + fmtSigned(diff)}</span>`;
    return ok;
  }

  function openExpenseModal(existingExp = null, defaultPayerId = null) {
    const m = cdState.modal;
    m.calcExpr = '';
    closeCalculator();
    setText('cdCalcExpr', '0');

    const pHost = document.getElementById('cdPresetTagsHost');
    pHost.innerHTML = getTimeAwarePresets().map(t => `<button type="button" class="cd-preset-chip">${escPro(t)}</button>`).join('');
    pHost.querySelectorAll('.cd-preset-chip').forEach(b => b.onclick = () => {
      document.getElementById('cdExpTitleInput').value = b.textContent;
    });

    if (existingExp) {
      setText('cdExpModalTitle', '編輯賬單');
      m.editId = existingExp.id;
      m.currency = existingExp.currency || 'RMB';
      m.payerId = existingExp.payerId;
      m.payerExpanded = false;
      m.splitMode = existingExp.splitMode || 'equal';
      m.selectedIds = Object.keys(existingExp.splits || {});
      m.customAmounts = { ...(existingExp.splits || {}) };
      document.getElementById('cdExpTitleInput').value = existingExp.title || '';
      document.getElementById('cdExpAmountInput').value = existingExp.amount || '';
    } else {
      setText('cdExpModalTitle', '新增賬單');
      m.editId = null;
      m.currency = 'RMB';
      m.payerId = defaultPayerId || state.currentUser?.memberId || 'gennadius';
      m.payerExpanded = false;
      m.splitMode = 'equal';
      m.selectedIds = [...ALL_CD_IDS];
      m.customAmounts = {};
      document.getElementById('cdExpTitleInput').value = '';
      document.getElementById('cdExpAmountInput').value = '';
    }

    if (!document.querySelector('#cdSplitGroupA .cd-split-tile')) {
      buildExpenseModalGrids();
    }
    syncExpenseModalSelection();
    document.getElementById('cdExpenseModalBackdrop').classList.add('active');
  }

  async function saveExpenseModal() {
    const title = document.getElementById('cdExpTitleInput').value.trim();
    const amount = round2(Number(document.getElementById('cdExpAmountInput').value));
    const m = cdState.modal;
    if (!title) { showToast('請輸入項目名稱'); return; }
    if (!(amount > 0)) { showToast('請輸入有效金額'); return; }
    if (!updateSplitStatus()) { showToast('請確認分攤人數與金額總和'); return; }

    const splits = {};
    if (m.splitMode === 'equal') {
      const base = Math.floor((amount / m.selectedIds.length) * 100) / 100;
      let rem = round2(amount - base * m.selectedIds.length);
      m.selectedIds.forEach((id, idx) => {
        splits[id] = round2(base + (idx === 0 ? rem : 0));
      });
    } else {
      m.selectedIds.forEach(id => { splits[id] = round2(Number(m.customAmounts[id]) || 0); });
    }

    await pushCdCloudMerged(() => {
      const now = Date.now();
      if (m.editId) {
        const idx = cdState.expenses.findIndex(e => e.id === m.editId);
        if (idx >= 0) {
          const old = JSON.parse(JSON.stringify(cdState.expenses[idx]));
          cdState.expenses[idx] = { ...old, title, currency: m.currency, amount, payerId: m.payerId, splitMode: m.splitMode, splits, updatedAt: now };
          addLog(
            '修改賬單',
            `${title} (${m.currency} ${fmtAmt(amount)})`,
            `原：${old.title} ${old.currency} ${fmtAmt(old.amount)} → 新：${memName(m.payerId)} 付款`,
            { type: 'edit_expense', targetId: m.editId, prevSnapshot: old }
          );
        }
      } else {
        const newId = 'exp_' + now + '_' + Math.random().toString(36).slice(2, 6);
        cdState.expenses.unshift({
          id: newId,
          title, currency: m.currency, amount, payerId: m.payerId, splitMode: m.splitMode, splits,
          createdAt: now, updatedAt: now, deleted: false
        });
        addLog(
          '新增賬單',
          `${title} (${m.currency} ${fmtAmt(amount)})`,
          `${memName(m.payerId)} 付款 · ${m.selectedIds.length} 人分攤`,
          { type: 'add_expense', targetId: newId }
        );
      }
    });
    closeCalculator();
    document.getElementById('cdExpenseModalBackdrop').classList.remove('active');
    showToast('賬單已儲存');
  }

  async function deleteExpense(id) {
    const exp = cdState.expenses.find(e => e.id === id);
    if (!exp) return;
    const ok = await openConfirmModal({
      title: '確認刪除賬單',
      message: `確定刪除「${exp.title}」（${exp.currency} ${fmtAmt(exp.amount)}）？刪除後將即時重新計算淨額。`,
      confirmText: '確認刪除',
      danger: true
    });
    if (!ok) return;

    await pushCdCloudMerged(() => {
      const target = cdState.expenses.find(e => e.id === id);
      if (target) {
        target.deleted = true;
        target.updatedAt = Date.now();
        addLog(
          '刪除賬單',
          `${target.title} (${target.currency} ${fmtAmt(target.amount)})`,
          '',
          { type: 'delete_expense', targetId: target.id }
        );
      }
    });
    showToast('已刪除賬單');
  }

  // =========================================================================
  // 8. 記錄還款彈窗
  // =========================================================================
  function getDebtBetween(fromId, toId) {
    const ledger = computeLedger();
    const payee = ledger.payees.find(p => p.toId === toId);
    const debt = payee?.debtorList.find(d => d.fromId === fromId);
    return { hkd: debt ? debt.hkd : 0, rmb: debt ? debt.rmb : 0 };
  }

  function updateRepayUI() {
    const cur = cdState.repay.currency;
    document.querySelectorAll('[data-repay-cur]').forEach(b => {
      b.classList.toggle('active', b.dataset.repayCur === cur);
    });

    const fromId = document.getElementById('cdRepayFrom').value;
    const toId = document.getElementById('cdRepayTo').value;
    const debt = getDebtBetween(fromId, toId);
    const selectedCurDebt = cur === 'RMB' ? debt.rmb : debt.hkd;
    const otherCur = cur === 'RMB' ? 'HKD' : 'RMB';
    const otherCurDebt = cur === 'RMB' ? debt.hkd : debt.rmb;

    const warnEl = document.getElementById('cdRepayCurWarn');
    if (warnEl) {
      if (selectedCurDebt <= 0.005 && otherCurDebt > 0.005) {
        warnEl.textContent = `所選幣別 (${cur}) 目前無待結餘額，確認後將另計為該幣別之應收款項，不抵銷原 ${otherCur} 欠款。`;
        warnEl.classList.add('show');
      } else {
        warnEl.classList.remove('show');
      }
    }
  }

  function openRepayModal(preset = null) {
    const opts = ALL_CD_IDS.map(id => `<option value="${id}">${escPro(memName(id))}</option>`).join('');
    const fromSel = document.getElementById('cdRepayFrom');
    const toSel = document.getElementById('cdRepayTo');
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;

    fromSel.value = preset?.fromId || state.currentUser?.memberId || 'gennadius';
    toSel.value = preset?.toId || ALL_CD_IDS.find(x => x !== fromSel.value) || 'kim';
    cdState.repay.currency = preset?.currency || 'RMB';
    cdState.repay.fromSettle = !!preset?.fromSettle;
    document.getElementById('cdRepayAmount').value = preset?.amount > 0 ? fmtAmt(preset.amount) : '';
    document.getElementById('cdRepayNote').value = '';
    updateRepayUI();
    document.getElementById('cdRepayModalBackdrop').classList.add('active');
  }

  function fillRepayFullAmount() {
    const fromId = document.getElementById('cdRepayFrom').value;
    const toId = document.getElementById('cdRepayTo').value;
    const cur = cdState.repay.currency;
    const debt = getDebtBetween(fromId, toId);
    const amt = cur === 'RMB' ? debt.rmb : debt.hkd;
    if (amt > 0.005) document.getElementById('cdRepayAmount').value = fmtAmt(amt);
    else showToast('目前雙方於此幣別無應還餘額');
  }

  async function saveRepayModal() {
    const fromId = document.getElementById('cdRepayFrom').value;
    const toId = document.getElementById('cdRepayTo').value;
    const currency = cdState.repay.currency;
    const amount = round2(Number(document.getElementById('cdRepayAmount').value));
    const note = document.getElementById('cdRepayNote').value.trim();
    if (fromId === toId) { showToast('還款人與收款人不能相同'); return; }
    if (!(amount > 0)) { showToast('請輸入有效還款金額'); return; }

    await pushCdCloudMerged(() => {
      const now = Date.now();
      const newId = 'rep_' + now + '_' + Math.random().toString(36).slice(2, 6);
      cdState.repayments.unshift({
        id: newId,
        fromId, toId, currency, amount, note, createdAt: now, updatedAt: now, deleted: false
      });
      addLog(
        '記錄還款',
        `${memName(fromId)} → ${memName(toId)} (${currency} ${fmtAmt(amount)})`,
        note,
        { type: 'add_repayment', targetId: newId }
      );
    });
    document.getElementById('cdRepayModalBackdrop').classList.remove('active');
    showToast('已記錄還款');
  }

  async function deleteRepayment(id) {
    const rep = cdState.repayments.find(x => x.id === id);
    if (!rep) return;
    const ok = await openConfirmModal({
      title: '確認刪除還款記錄',
      message: `確定刪除「${memName(rep.fromId)} → ${memName(rep.toId)}」（${rep.currency} ${fmtAmt(rep.amount)}）？`,
      confirmText: '確認刪除',
      danger: true
    });
    if (!ok) return;

    await pushCdCloudMerged(() => {
      const r = cdState.repayments.find(x => x.id === id);
      if (r) {
        r.deleted = true;
        r.updatedAt = Date.now();
        addLog(
          '刪除還款',
          `${memName(r.fromId)} → ${memName(r.toId)} (${r.currency} ${fmtAmt(r.amount)})`,
          '',
          { type: 'delete_repayment', targetId: r.id }
        );
      }
    });
    showToast('已刪除還款記錄');
  }

  // =========================================================================
  // 9. 事件綁定與核心函式掛載
  // =========================================================================
  function syncChengduVisibility() {
    const allowed = isCdUser(state.currentUser);
    ['btnEntryCdFromSchedule', 'btnEntryCdFromToolbox'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = allowed ? 'flex' : 'none';
    });
    const dock = document.getElementById('cdMobileBottomDock');
    if (dock) dock.classList.toggle('visible', allowed && state.currentModule === 'chengdu');
    syncSidebarAccountPlacement();
  }

  function bindChengduEvents() {
    document.querySelectorAll('[data-cd-tab], [data-cd-nav]').forEach(btn => {
      btn.addEventListener('click', () => {
        switchCdTab(btn.dataset.cdTab || btn.dataset.cdNav);
        document.getElementById('sidebar')?.classList.remove('mobile-open');
      });
    });

    document.getElementById('btnCdToSchedule')?.addEventListener('click', () => {
      switchModule('schedule');
      document.getElementById('sidebar')?.classList.remove('mobile-open');
    });
    document.getElementById('btnCdToToolbox')?.addEventListener('click', () => {
      switchModule('toolbox');
      document.getElementById('sidebar')?.classList.remove('mobile-open');
    });

    document.getElementById('btnCdAddExp')?.addEventListener('click', () => openExpenseModal());
    document.getElementById('btnSbAddExp')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      openExpenseModal();
    });
    document.getElementById('btnSbAddRepay')?.addEventListener('click', () => {
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      openRepayModal();
    });
    document.getElementById('btnCdAddRepayInline')?.addEventListener('click', () => openRepayModal());
    document.getElementById('btnCdSync')?.addEventListener('click', () => pullCdCloud(false));

    document.getElementById('cdRefRateInput')?.addEventListener('change', e => {
      const v = Number(e.target.value);
      if (v > 0.1 && v < 10) {
        cdState.refRate = v;
        saveCdLocal();
        if (typeof CloudSync !== 'undefined') CloudSync.push(KV_CD_CFG, { refRate: v });
        renderChengduAll();
      }
    });

    const fMem = document.getElementById('cdFilterMem');
    if (fMem) {
      fMem.innerHTML = '<option value="ALL">全部成員</option>' + ALL_CD_IDS.map(id => `<option value="${id}">${escPro(memName(id))}</option>`).join('');
      fMem.addEventListener('change', renderChengduAll);
    }
    document.getElementById('cdFilterCur')?.addEventListener('change', renderChengduAll);

    // 站內確認視窗事件
    const confirmBd = document.getElementById('cdConfirmModalBackdrop');
    document.getElementById('btnCdConfirmClose').onclick = () => closeConfirmModal(false);
    document.getElementById('btnCdConfirmCancel').onclick = () => closeConfirmModal(false);
    document.getElementById('btnCdConfirmOk').onclick = () => closeConfirmModal(true);
    confirmBd.addEventListener('click', e => {
      if (e.target === confirmBd) closeConfirmModal(false);
    });

    // 賬單彈窗
    const expBd = document.getElementById('cdExpenseModalBackdrop');
    const closeExpModal = () => { closeCalculator(); expBd.classList.remove('active'); };
    document.getElementById('btnCloseCdExpModal').onclick = closeExpModal;
    document.getElementById('btnCancelCdExpModal').onclick = closeExpModal;
    document.getElementById('btnSaveCdExpModal').onclick = saveExpenseModal;
    document.getElementById('cdExpAmountInput').addEventListener('input', updateSplitStatus);

    document.getElementById('btnCdPayerToggle').onclick = () => {
      cdState.modal.payerExpanded = !cdState.modal.payerExpanded;
      syncPayerCollapseUI();
    };

    document.querySelectorAll('[data-exp-cur]').forEach(b => b.onclick = () => {
      cdState.modal.currency = b.dataset.expCur;
      syncExpenseModalSelection();
    });
    document.querySelectorAll('[data-split-mode]').forEach(b => b.onclick = () => {
      cdState.modal.splitMode = b.dataset.splitMode;
      syncExpenseModalSelection();
    });
    document.querySelectorAll('[data-cd-pick]').forEach(b => b.onclick = () => {
      const k = b.dataset.cdPick;
      if (k === 'NONE') cdState.modal.selectedIds = [];
      else cdState.modal.selectedIds = k === 'A' ? [...GROUP_A_IDS] : k === 'B' ? [...GROUP_B_IDS] : [...ALL_CD_IDS];
      syncExpenseModalSelection();
    });

    // 小計算器（按鈕 + 電腦鍵盤操控）
    document.getElementById('btnCdCalcToggle').onclick = () => {
      const box = document.getElementById('cdMiniCalc');
      const open = box.classList.toggle('open');
      document.getElementById('btnCdCalcToggle').classList.toggle('active', open);
      if (open) {
        document.getElementById('cdExpAmountInput').blur();
        if (!cdState.modal.calcExpr) {
          cdState.modal.calcExpr = document.getElementById('cdExpAmountInput').value || '';
          setText('cdCalcExpr', cdState.modal.calcExpr || '0');
        }
      }
    };
    document.getElementById('btnCloseCdCalc').onclick = closeCalculator;
    document.querySelectorAll('.cd-calc-key').forEach(btn => {
      btn.onclick = () => triggerCalcKey(btn.dataset.ck);
    });

    document.addEventListener('keydown', e => {
      if (confirmBd.classList.contains('active') && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeConfirmModal(false);
        return;
      }

      const expOpen = expBd.classList.contains('active');
      const calcOpen = document.getElementById('cdMiniCalc')?.classList.contains('open');
      if (!expOpen || !calcOpen) return;

      const activeTag = document.activeElement?.id || '';
      if (activeTag === 'cdExpTitleInput' || document.activeElement?.classList.contains('cd-split-custom-inp')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCalculator();
        return;
      }
      if (/^[0-9.+\-*/]$/.test(e.key)) {
        e.preventDefault();
        triggerCalcKey(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        triggerCalcKey('BS');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        const hasOp = /[+\-*/]/.test(cdState.modal.calcExpr.replace(/^-/, ''));
        triggerCalcKey(hasOp ? '=' : 'OK');
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Delete') {
        e.preventDefault();
        triggerCalcKey('C');
      }
    }, true);

    // 還款彈窗
    const repBd = document.getElementById('cdRepayModalBackdrop');
    document.getElementById('btnCloseCdRepayModal').onclick = () => repBd.classList.remove('active');
    document.getElementById('btnCancelCdRepayModal').onclick = () => repBd.classList.remove('active');
    document.getElementById('btnCdRepayFillAll').onclick = fillRepayFullAmount;
    document.getElementById('btnSaveCdRepayModal').onclick = saveRepayModal;
    document.getElementById('cdRepayFrom').addEventListener('change', updateRepayUI);
    document.getElementById('cdRepayTo').addEventListener('change', updateRepayUI);
    document.querySelectorAll('[data-repay-cur]').forEach(b => {
      b.onclick = () => {
        cdState.repay.currency = b.dataset.repayCur;
        updateRepayUI();
      };
    });

    [expBd, repBd].forEach(bd => bd.addEventListener('click', e => {
      if (e.target === bd) {
        if (bd === expBd) closeCalculator();
        bd.classList.remove('active');
      }
    }));

    window.addEventListener('resize', () => {
      setTimeout(syncSidebarAccountPlacement, 180);
    });
  }

  function hookCoreFunctions() {
    const origSwitch = window.switchModule;
    window.switchModule = function (moduleName) {
      const cdWs = document.getElementById('chengduWorkspace');
      const sbCd = document.getElementById('sidebarChengduBody');
      if (moduleName === 'chengdu' && isCdUser(state.currentUser)) {
        state.currentModule = 'chengdu';
        document.getElementById('scheduleWorkspace').style.display = 'none';
        document.getElementById('toolboxWorkspace').style.display = 'none';
        document.getElementById('sidebarScheduleBody').style.display = 'none';
        document.getElementById('sidebarToolboxBody').style.display = 'none';
        document.getElementById('scheduleWeekNav').style.display = 'none';
        document.getElementById('btnJumpToday').style.display = 'none';
        document.getElementById('btnOpenExportModal').style.display = 'none';
        const ed = document.getElementById('btnOpenScheduleEditor');
        if (ed) ed.style.display = 'none';
        document.getElementById('btnTimerModuleToggle')?.classList.remove('active');
        if (cdWs) cdWs.style.display = 'flex';
        if (sbCd) sbCd.style.display = 'flex';
        setText('txtBrandSub', '// 成都旅行公數');
        renderChengduAll();
        switchCdTab(cdState.tab);
      } else {
        if (cdWs) cdWs.style.display = 'none';
        if (sbCd) sbCd.style.display = 'none';
        if (typeof origSwitch === 'function') origSwitch(moduleName);
      }
      syncChengduVisibility();
    };

    const origLogin = window.handleLogin;
    window.handleLogin = function (u, p, rem) {
      const ok = origLogin(u, p, rem);
      if (ok) {
        syncChengduVisibility();
        if (isCdUser(state.currentUser)) {
          switchModule('chengdu');
          pullCdCloud(true);
        }
      }
      return ok;
    };

    const origLogout = window.handleLogout;
    window.handleLogout = function () {
      origLogout();
      syncChengduVisibility();
      if (state.currentModule === 'chengdu') switchModule('schedule');
    };
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectChengduDOM();
    loadCdLocal();
    bindChengduEvents();
    hookCoreFunctions();
    syncChengduVisibility();

    if (isCdUser(state.currentUser)) {
      switchModule('chengdu');
      pullCdCloud(true);
    }
  });
})();
