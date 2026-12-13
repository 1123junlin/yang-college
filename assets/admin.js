(() => {
  'use strict';

  const C = window.APP_CONFIG;
  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const sb = DEMO ? null : window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  const $app = document.getElementById('app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const must = ({ data, error }) => { if (error) throw error; return data; };
  const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const errText = (e) => {
    const m = String(e?.message || e || '');
    if (/Invalid login credentials/i.test(m)) return 'Email 或密碼錯誤。';
    if (/FORBIDDEN|permission denied|row-level security/i.test(m)) return '這個帳號沒有管理權限。';
    if (/Failed to fetch|NetworkError/i.test(m)) return '網路連線異常，請確認網路後再試。';
    return '發生錯誤：' + m;
  };

  // ============ 示範資料 ============
  const demo = (() => {
    const t = today();
    const students = [
      ['u1', '王小明', 'AITC-2026-018'], ['u2', '林怡君', 'AITC-2026-002'], ['u3', '陳冠宇', 'AITC-2026-005'],
      ['u4', '張雅婷', 'AITC-2026-007'], ['u5', '李承翰', 'AITC-2026-011'], ['u6', '黃詩涵', 'AITC-2026-013'],
      ['u7', '吳柏翰', 'AITC-2026-021'], ['u8', '劉家瑜', 'AITC-2026-024']
    ].map(([user_id, full_name, student_no]) => ({ user_id, full_name, student_no }));
    return {
      projects: [{ id: 'p1', slug: 'aitc', name: 'AI新世代未來企業人才培訓營' }],
      sessions: [
        { id: 's10', project_id: 'p1', session_date: t, start_time: '09:30', title: 'MBTI自我人格分析(上)', lecturer: '陳致遠 老師', region: '台北', session_type: '實務演練', checkin_open_until: null },
        { id: 's11', project_id: 'p1', session_date: t, start_time: '13:30', title: 'MBTI自我人格分析(下)', lecturer: '陳致遠 老師', region: '台北', session_type: '實務演練', checkin_open_until: null },
        { id: 's9', project_id: 'p1', session_date: '2026-11-29', start_time: '09:30', title: '團隊溝通與衝突管理', lecturer: '楊迺仁 老師', region: '台北', session_type: '實務演練', checkin_open_until: null },
        { id: 's12', project_id: 'p1', session_date: '2027-01-10', start_time: '09:30', title: '台上表達實務技巧(上)', lecturer: '王東明 老師', region: '台北', session_type: '實務演練', checkin_open_until: null }
      ],
      students,
      attendance: { s10: [{ user_id: 'u2', attended_via: '現場', checked_at: new Date(Date.now() - 6e5).toISOString() }] }
    };
  })();

  // ============ 資料存取 ============
  const api = DEMO ? {
    _user: null,
    async init() { try { this._user = JSON.parse(sessionStorage.getItem('demo_admin') || 'null'); } catch {} },
    user() { return this._user; },
    async signIn(email) { await sleep(300); this._user = { id: 'admin', email }; try { sessionStorage.setItem('demo_admin', JSON.stringify(this._user)); } catch {} },
    async signOut() { this._user = null; try { sessionStorage.removeItem('demo_admin'); } catch {} },
    async isAdmin() { return true; },
    async projects() { return demo.projects; },
    async sessions(pid) { return demo.sessions.filter((s) => s.project_id === pid).sort((a, b) => b.session_date.localeCompare(a.session_date)); },
    async addSession(row) { const s = { id: 'n' + Date.now(), checkin_open_until: null, ...row }; demo.sessions.push(s); return s; },
    async students() { return demo.students; },
    async attendance(sid) { return demo.attendance[sid] || []; },
    async mark(sid, uid, on) {
      const list = demo.attendance[sid] = demo.attendance[sid] || [];
      const i = list.findIndex((a) => a.user_id === uid);
      if (on && i < 0) list.push({ user_id: uid, attended_via: '補課', checked_at: new Date().toISOString() });
      if (!on && i >= 0) list.splice(i, 1);
    },
    async open(sid, mins) { const s = demo.sessions.find((x) => x.id === sid); s.checkin_open_until = new Date(Date.now() + mins * 6e4).toISOString(); },
    async close(sid) { demo.sessions.find((x) => x.id === sid).checkin_open_until = null; },
    async token(sid) {
      const s = demo.sessions.find((x) => x.id === sid);
      const slot = Math.floor(Date.now() / 20000);
      const open = !!s.checkin_open_until && new Date(s.checkin_open_until) > new Date();
      // 示範：開放後每次刷新隨機多一位學員報到
      if (open && Math.random() < 0.35) {
        const list = demo.attendance[sid] = demo.attendance[sid] || [];
        const next = demo.students.find((st) => !list.some((a) => a.user_id === st.user_id));
        if (next) list.push({ user_id: next.user_id, attended_via: '現場', checked_at: new Date().toISOString() });
      }
      return { token: 'demo' + (slot % 1000), refresh_at: new Date((slot + 1) * 20000).toISOString(), open_until: s.checkin_open_until, is_open: open, count: (demo.attendance[sid] || []).length };
    }
  } : {
    _user: null,
    async init() { const { data } = await sb.auth.getSession(); this._user = data.session?.user || null; },
    user() { return this._user; },
    async signIn(email, password) { const { data, error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; this._user = data.user; },
    async signOut() { await sb.auth.signOut(); this._user = null; },
    async isAdmin() { return must(await sb.rpc('is_admin')) === true; },
    async projects() { return must(await sb.from('projects').select('id,slug,name').eq('portal_enabled', true).order('sort_order')); },
    async sessions(pid) { return must(await sb.from('class_sessions').select('id,project_id,session_date,start_time,title,lecturer,region,session_type,checkin_open_until').eq('project_id', pid).order('session_date', { ascending: false }).order('start_time', { ascending: true })); },
    async addSession(row) { return must(await sb.from('class_sessions').insert(row).select('id,project_id,session_date,start_time,title,lecturer,region,session_type,checkin_open_until').single()); },
    async students(pid) {
      const rows = must(await sb.from('enrollments').select('user_id,student_no,status,profiles(full_name)').eq('project_id', pid).neq('status', 'paused'));
      return rows.map((r) => ({ user_id: r.user_id, student_no: r.student_no, full_name: r.profiles?.full_name || '(未填姓名)' }))
        .sort((a, b) => String(a.student_no || '').localeCompare(String(b.student_no || '')));
    },
    async attendance(sid) { return must(await sb.from('attendance').select('user_id,attended_via,checked_at').eq('session_id', sid)); },
    async mark(sid, uid, on) {
      if (on) must(await sb.from('attendance').upsert({ session_id: sid, user_id: uid, attended_via: '補課' }, { onConflict: 'session_id,user_id', ignoreDuplicates: true }));
      else must(await sb.from('attendance').delete().eq('session_id', sid).eq('user_id', uid));
    },
    async open(sid, mins) { must(await sb.rpc('admin_open_checkin', { p_session: sid, p_minutes: mins })); },
    async close(sid) { must(await sb.rpc('admin_close_checkin', { p_session: sid })); },
    async token(sid) { return must(await sb.rpc('admin_checkin_token', { p_session: sid })); }
  };

  // ============ 狀態 ============
  const st = { projects: [], pid: null, sessions: [], sid: null, students: [], att: [], tok: null, filter: '', projector: false };
  let poll = null;

  const checkinUrl = (sid, token) => new URL('./', location.href).href.replace(/[#?].*$/, '') + `#/checkin/${encodeURIComponent(sid)}/${encodeURIComponent(token)}`;
  function qrSvg(text) {
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  }

  function shell(inner) {
    return `${DEMO ? '<div class="demo-bar">目前是<strong>示範模式</strong>：資料是假的，開放報到後會模擬學員陸續掃碼。</div>' : ''}
      <header class="topbar"><div class="wrap">
        <a class="brand" href="admin.html"><span class="dot"></span>${esc(C.SITE_NAME)}<span class="admin-badge">行政後台</span></a>
        ${api.user() ? '<div class="user"><button class="btn-ghost" data-act="logout">登出</button></div>' : ''}
      </div></header>
      <main class="wrap" style="padding-bottom:40px">${inner}</main>`;
  }

  // ---------- 登入 ----------
  function viewLogin(msg = '') {
    $app.innerHTML = shell(`<div class="card" style="max-width:460px;margin:28px auto">
      <h1 style="margin:0 0 6px;font-size:24px">行政後台登入</h1>
      <p class="hint" style="margin:0 0 16px">只有管理員帳號可以使用。</p>
      <form class="form" id="f" novalidate>
        <div id="m">${msg}</div>
        <div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="username" required></div>
        <div class="field"><label for="pw">密碼</label><input id="pw" type="password" autocomplete="current-password" required></div>
        <button class="btn btn-primary btn-block" type="submit">登入</button>
        ${DEMO ? '<p class="msg msg-info" style="margin:0">示範模式：輸入任意 Email 和密碼即可登入。</p>' : ''}
      </form></div>`);
    const f = document.getElementById('f');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = f.querySelector('button'); b.disabled = true;
      try {
        await api.signIn(f.email.value.trim(), f.pw.value);
        if (!(await api.isAdmin())) { await api.signOut(); viewLogin('<div class="msg msg-err">這個帳號沒有管理權限。</div>'); return; }
        await boot();
      } catch (err) { document.getElementById('m').innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
    });
  }

  // ---------- 場次列表 ----------
  function viewSessions() {
    stopPoll();
    const t = today();
    const rows = st.sessions.map((s) => {
      const open = s.checkin_open_until && new Date(s.checkin_open_until) > new Date();
      const [y, m, d] = s.session_date.split('-');
      return `<button class="row sess-row ${s.session_date === t ? 'today' : ''}" data-act="pick" data-id="${esc(s.id)}">
        <div class="date"><div class="m">${Number(m)}月</div><div class="d">${Number(d)}</div><div class="y">${esc(y)}</div></div>
        <div class="body"><div class="title">${esc(s.title)}</div>
          <div class="meta">${s.start_time ? `<span>${esc(String(s.start_time).slice(0, 5))}</span>` : ''}${s.lecturer ? `<span>${esc(s.lecturer)}</span>` : ''}${s.region ? `<span>${esc(s.region)}</span>` : ''}</div></div>
        <div class="side">${open ? '<span class="pill pill-open">報到中</span>' : (s.session_date === t ? '<span class="pill pill-today">今天</span>' : '')}</div>
      </button>`;
    }).join('');
    $app.innerHTML = shell(`
      <div class="toolbar">
        <select id="proj" aria-label="專案">${st.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === st.pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      </div>
      <h2 class="section-title">選擇要報到的場次</h2>
      ${rows ? `<div class="list">${rows}</div>` : '<div class="empty">這個專案還沒有場次</div>'}
      <h2 class="section-title">新增場次</h2>
      <form class="card form" id="addForm">
        <div class="grid grid-2">
          <div class="field"><label for="a_date">日期</label><input id="a_date" type="date" required value="${t}"></div>
          <div class="field"><label for="a_time">開始時間</label><input id="a_time" type="time" value="09:30"></div>
        </div>
        <div class="field"><label for="a_title">課程名稱</label><input id="a_title" required placeholder="例如：台上表達實務技巧(上)"></div>
        <div class="grid grid-2">
          <div class="field"><label for="a_lect">講師</label><input id="a_lect" placeholder="例如：王東明 老師"></div>
          <div class="field"><label for="a_region">地區</label><input id="a_region" placeholder="台北／台中／高雄／線上直播"></div>
        </div>
        <div class="field"><label for="a_type">活動類型</label><input id="a_type" placeholder="實務演練／大師講座"></div>
        <button class="btn btn-green btn-block" type="submit">新增場次</button>
      </form>`);
    document.getElementById('proj').addEventListener('change', async (e) => { st.pid = e.target.value; await loadSessions(); viewSessions(); });
    document.getElementById('addForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      if (!v('a_date') || !v('a_title')) { toast('請填日期和課程名稱'); return; }
      try {
        await api.addSession({ project_id: st.pid, session_date: v('a_date'), start_time: v('a_time') || null, title: v('a_title'), lecturer: v('a_lect') || null, region: v('a_region') || null, session_type: v('a_type') || null });
        toast('已新增場次'); await loadSessions(); viewSessions();
      } catch (err) { toast(errText(err)); }
    });
  }

  // ---------- 報到控制台 ----------
  function sessionById(id) { return st.sessions.find((s) => s.id === id); }

  function renderConsole() {
    const s = sessionById(st.sid);
    if (!s) { viewSessions(); return; }
    const tok = st.tok;
    const open = tok?.is_open;
    const attMap = new Map(st.att.map((a) => [a.user_id, a]));
    const q = st.filter.toLowerCase();
    const list = st.students.filter((x) => !q || (x.full_name + (x.student_no || '')).toLowerCase().includes(q));
    const present = st.students.filter((x) => attMap.has(x.user_id)).length;

    if (st.projector && open) {
      $app.innerHTML = `<div class="projector">
        <button class="btn-ghost p-close" data-act="proj-off">關閉投影模式</button>
        <h2>${esc(s.title)}</h2>
        <div class="p-sub">${esc(s.session_date)}${s.lecturer ? `｜${esc(s.lecturer)}` : ''}</div>
        <div class="qr">${qrSvg(checkinUrl(s.id, tok.token))}</div>
        <div class="p-count">已報到 <strong>${tok.count}</strong> 人</div>
        <div class="p-hint">打開手機相機掃描 QR Code，登入後自動完成報到</div>
      </div>`;
      return;
    }

    $app.innerHTML = shell(`
      <div class="toolbar"><button class="link-btn" data-act="back">← 回到場次列表</button></div>
      <div class="card" style="margin-bottom:16px">
        <div class="hint">${esc(s.session_date)}${s.start_time ? ' ' + esc(String(s.start_time).slice(0, 5)) : ''}${s.region ? '｜' + esc(s.region) : ''}</div>
        <h1 style="margin:2px 0 0;font-size:24px">${esc(s.title)}</h1>
        ${s.lecturer ? `<div class="hint">${esc(s.lecturer)}</div>` : ''}
      </div>
      <div class="console">
        <div class="card qr-box">
          <div class="label">已報到</div>
          <div class="count-big">${tok ? tok.count : '–'} <small style="font-size:18px;color:var(--ink-3)">/ ${st.students.length} 人</small></div>
          ${open
            ? `<div class="qr">${qrSvg(checkinUrl(s.id, tok.token))}</div>
               <div class="hint">QR Code 每 20 秒自動更換｜開放到 ${esc(fmtTime(tok.open_until))}</div>
               <div class="btn-row" style="margin-top:14px">
                 <button class="btn btn-primary" data-act="proj-on">投影模式（全螢幕）</button>
                 <button class="btn btn-red" data-act="close">結束報到</button>
               </div>`
            : `<div class="qr-closed">報到尚未開放<br>按下面的按鈕開始</div>
               <div class="btn-row">
                 <select id="mins" aria-label="開放時間"><option value="60">開放 1 小時</option><option value="120">開放 2 小時</option><option value="180" selected>開放 3 小時</option><option value="300">開放 5 小時</option></select>
                 <button class="btn btn-green" data-act="open">開放報到</button>
               </div>`}
        </div>
        <div class="card">
          <h2 style="margin:0 0 10px;font-size:20px">學員名單（${present}/${st.students.length}）</h2>
          <input class="stu-search" id="flt" placeholder="搜尋姓名或學號" value="${esc(st.filter)}">
          <div>${list.map((x) => {
            const a = attMap.get(x.user_id);
            return `<div class="stu"><div><div class="nm">${esc(x.full_name)}</div>
                <div class="sub">${esc(x.student_no || '')}${a ? `｜${esc(a.attended_via)} ${esc(fmtTime(a.checked_at))}` : ''}</div></div>
              ${a ? `<button class="btn btn-line" data-act="unmark" data-uid="${esc(x.user_id)}">✓ 已報到</button>`
                  : `<button class="btn btn-green" data-act="mark" data-uid="${esc(x.user_id)}">手動報到</button>`}</div>`;
          }).join('') || '<div class="hint" style="padding:12px 0">沒有符合的學員</div>'}</div>
        </div>
      </div>`);
    const flt = document.getElementById('flt');
    flt.addEventListener('input', () => { st.filter = flt.value; const pos = flt.selectionStart; renderConsole(); const n = document.getElementById('flt'); n.focus(); n.setSelectionRange(pos, pos); });
  }

  async function refreshConsole(full) {
    const sid = st.sid;
    try {
      const prevCount = st.tok?.count;
      st.tok = await api.token(sid);
      if (full || st.tok.count !== prevCount) st.att = await api.attendance(sid);
      if (sid !== st.sid) return;
      const typing = document.activeElement && document.activeElement.id === 'flt';
      if (!typing || st.projector) renderConsole();
    } catch (e) { toast(errText(e)); }
  }

  function startPoll() {
    stopPoll();
    poll = setInterval(() => { if (st.sid) refreshConsole(false); }, 4000);
  }
  function stopPoll() { clearInterval(poll); poll = null; }

  async function openConsole(sid) {
    st.sid = sid; st.filter = ''; st.projector = false; st.tok = null;
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    st.students = await api.students(st.pid);
    await refreshConsole(true);
    startPoll();
  }

  async function loadSessions() {
    const t = today();
    const rank = (x) => (x.session_date === t ? 0 : x.session_date > t ? 1 : 2);
    st.sessions = (await api.sessions(st.pid)).slice().sort((a, b) => {
      const r = rank(a) - rank(b); if (r) return r;
      if (rank(a) === 2) return b.session_date.localeCompare(a.session_date);
      return a.session_date.localeCompare(b.session_date) || String(a.start_time || '').localeCompare(String(b.start_time || ''));
    });
  }

  // ---------- 事件 ----------
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    try {
      if (act === 'logout') { stopPoll(); await api.signOut(); viewLogin(); }
      else if (act === 'pick') { await openConsole(el.dataset.id); }
      else if (act === 'back') { st.sid = null; await loadSessions(); viewSessions(); }
      else if (act === 'open') { el.disabled = true; await api.open(st.sid, Number(document.getElementById('mins').value)); await refreshConsole(true); toast('已開放報到'); }
      else if (act === 'close') { if (!window.confirm('確定要結束報到嗎？結束後學員就不能再掃碼。')) return; await api.close(st.sid); st.projector = false; await refreshConsole(true); toast('已結束報到'); }
      else if (act === 'proj-on') { st.projector = true; renderConsole(); try { await document.documentElement.requestFullscreen?.(); } catch {} }
      else if (act === 'proj-off') { st.projector = false; try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {} renderConsole(); }
      else if (act === 'mark' || act === 'unmark') { if (act === 'unmark' && !window.confirm('要取消這位學員的報到紀錄嗎？')) return; el.disabled = true; await api.mark(st.sid, el.dataset.uid, act === 'mark'); await refreshConsole(true); }
    } catch (e) { toast(errText(e)); el.disabled = false; }
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && st.projector) { st.projector = false; renderConsole(); } });

  async function boot() {
    st.projects = await api.projects();
    if (!st.projects.length) { $app.innerHTML = shell('<div class="empty" style="margin-top:28px">還沒有開放學習專區的專案</div>'); return; }
    st.pid = st.pid || st.projects[0].id;
    await loadSessions();
    viewSessions();
  }

  (async () => {
    try {
      await api.init();
      if (!api.user()) { viewLogin(); return; }
      if (!(await api.isAdmin())) { await api.signOut(); viewLogin('<div class="msg msg-err">這個帳號沒有管理權限。</div>'); return; }
      await boot();
    } catch (e) { console.error(e); $app.innerHTML = shell(`<div class="msg msg-err" style="margin-top:28px">${esc(errText(e))}</div>`); }
  })();
})();
