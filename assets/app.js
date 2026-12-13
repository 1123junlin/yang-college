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

  // ============ 示範資料（沒填 Supabase 設定時使用）============
  const demoData = {
    projects: [
      { id: 'p1', slug: 'aitc', name: 'AI新世代未來企業人才培訓營', subtitle: '自信驅動力・職場優勢力・溝通表達力', description: '學員可查詢上課堂數、下載證書、觀看線上課程，實體課可用手機掃碼報到。', external_url: 'https://www.i-talent.com.tw/files/11-1005-306.php', banner_url: 'assets/banners/aitc.jpg', portal_enabled: true, required_sessions: 20 },
      { id: 'p2', slug: 'nhp', name: 'NHP卓越生命體驗營', subtitle: '深沉感動 完美學習', external_url: 'http://www.i-talent.com.tw/files/11-1005-340.php', banner_url: 'assets/banners/nhp.jpg', portal_enabled: false },
      { id: 'p3', slug: 'digital', name: '數位課程學習專區', subtitle: '線上學習 隨選隨看', external_url: 'https://www.i-talent.com.tw/files/11-1005-384.php', banner_url: 'assets/banners/digital.jpg', portal_enabled: false },
      { id: 'p4', slug: 'freshman', name: '大學新鮮人領航營', subtitle: '暑假高三升大一新生限定', external_url: 'https://www.ytca.org.tw/2026universitycamp.html', banner_url: 'assets/banners/freshman.jpg', portal_enabled: false },
      { id: 'p5', slug: 'etiquette', name: '兒童禮儀班', subtitle: '「教養」是孩子一生的資產', external_url: 'https://www.i-talent.com.tw/files/13-1005-4154.php', banner_url: 'assets/banners/etiquette.jpg', portal_enabled: false },
      { id: 'p6', slug: 'manager', name: '未來經理人培育計畫', subtitle: '打造自己 成為職場MVP', external_url: 'https://www.i-talent.com.tw/files/11-1005-375.php', banner_url: 'assets/banners/ipro.jpg', portal_enabled: false }
    ],
    profile: { full_name: '王小明', phone: '0912345678', department: '資訊管理系', address: '台北市大安區復興南路一段100號5樓', birthday: '2004-05-20' },
    enrollment: { student_no: 'AITC-2026-018', status: 'active', enrolled_at: '2026-09-01' },
    sessions: [
      ['s1', '2026-09-13', '開訓典禮與職場競爭力導論', '楊智為 老師', '台北', '大師講座'],
      ['s2', '2026-09-27', '時間管理與目標設定(上)', '陳致遠 老師', '台北', '實務演練'],
      ['s3', '2026-09-27', '時間管理與目標設定(下)', '陳致遠 老師', '台北', '實務演練'],
      ['s4', '2026-10-11', 'AI學習與應用實務(上)', '鍾婷 老師', '線上直播', '直播課'],
      ['s5', '2026-10-11', 'AI學習與應用實務(下)', '鍾婷 老師', '線上直播', '直播課'],
      ['s6', '2026-10-25', '職場簡報設計技巧(上)', '王東明 老師', '台北', '實務演練'],
      ['s7', '2026-10-25', '職場簡報設計技巧(下)', '王東明 老師', '台北', '實務演練'],
      ['s8', '2026-11-15', '愛情社會學(上)', '孫中興 老師', '台北', '大師講座'],
      ['s9', '2026-11-29', '團隊溝通與衝突管理', '楊迺仁 老師', '台北', '實務演練'],
      ['s10', '2026-12-13', 'MBTI自我人格分析(上)', '陳致遠 老師', '台北', '實務演練'],
      ['s11', '2026-12-13', 'MBTI自我人格分析(下)', '陳致遠 老師', '台北', '實務演練'],
      ['s12', '2027-01-10', '台上表達實務技巧(上)', '王東明 老師', '台北', '實務演練'],
      ['s13', '2027-01-10', '台上表達實務技巧(下)', '王東明 老師', '台北', '實務演練'],
      ['s14', '2027-01-24', '表達能力理論與技巧(上)', '楊迺仁 老師', '台北', '大師講座']
    ].map(([id, session_date, title, lecturer, region, session_type]) => ({ id, session_date, title, lecturer, region, session_type })),
    attendance: [['s1', '現場'], ['s2', '現場'], ['s3', '現場'], ['s4', '直播'], ['s5', '直播'], ['s6', '現場'], ['s7', '現場'], ['s8', '補課'], ['s9', '現場']]
      .map(([session_id, attended_via]) => ({ session_id, attended_via })),
    certificates: [
      { id: 'c1', title: '2026 秋季 AI學習與應用實務 研修證書', issued_on: '2026-10-20', file_path: 'demo/c1.pdf' }
    ],
    lessons: [
      { id: 'l1', title: 'AI學習與應用實務(上)', description: '鍾婷 老師｜直播課重播', video_url: '', duration_min: 90 },
      { id: 'l2', title: 'AI學習與應用實務(下)', description: '鍾婷 老師｜直播課重播', video_url: '', duration_min: 85 },
      { id: 'l3', title: '愛情社會學(上)', description: '孫中興 老師｜大師講座精華', video_url: '', duration_min: 60 }
    ]
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ============ 資料存取層 ============
  const demoApi = {
    _user: null,
    async init() { try { this._user = JSON.parse(sessionStorage.getItem('demo_user') || 'null'); } catch { this._user = null; } },
    user() { return this._user; },
    async projects() { return demoData.projects; },
    async project(slug) { return demoData.projects.find((p) => p.slug === slug) || null; },
    async signIn(email, pw) {
      await sleep(400);
      if (!email || !pw) throw new Error('請輸入 Email 與密碼');
      this._user = { id: 'demo', email };
      try { sessionStorage.setItem('demo_user', JSON.stringify(this._user)); } catch {}
    },
    async signOut() { this._user = null; try { sessionStorage.removeItem('demo_user'); } catch {} },
    async resetPassword() { await sleep(400); },
    async profile() { return demoData.profile; },
    async enrollment(p) { return p.slug === 'aitc' ? demoData.enrollment : null; },
    async sessions() { return demoData.sessions; },
    async attendance() { return demoData.attendance; },
    async certificates() { return demoData.certificates; },
    async certUrl() { return null; },
    async lessons() { return demoData.lessons; },
    async checkIn(sid) {
      await sleep(500);
      const sess = demoData.sessions.find((x) => x.id === sid) || demoData.sessions[9];
      const already = demoData.attendance.some((a) => a.session_id === sess.id);
      if (!already) demoData.attendance.push({ session_id: sess.id, attended_via: '現場' });
      return { status: already ? 'already' : 'ok', project_slug: 'aitc', full_name: demoData.profile.full_name, title: sess.title, session_date: sess.session_date, checked_at: new Date().toISOString(), total: demoData.attendance.length };
    }
  };

  const must = ({ data, error }) => { if (error) throw error; return data; };
  const PROJECT_COLS = 'id,slug,name,subtitle,description,external_url,banner_url,portal_enabled,required_sessions';

  const realApi = {
    _user: null,
    async init() {
      const { data } = await sb.auth.getSession();
      this._user = data.session?.user || null;
      sb.auth.onAuthStateChange((_e, session) => {
        const was = !!this._user;
        this._user = session?.user || null;
        if (was && !this._user) render();
      });
    },
    user() { return this._user; },
    async projects() { return must(await sb.from('projects').select(PROJECT_COLS).eq('is_active', true).order('sort_order')); },
    async project(slug) { return must(await sb.from('projects').select(PROJECT_COLS).eq('slug', slug).maybeSingle()); },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signOut() { await sb.auth.signOut(); },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('reset.html', location.href).href });
      if (error) throw error;
    },
    async profile() { return must(await sb.from('profiles').select('full_name,phone,department,address,birthday').eq('id', this._user.id).single()); },
    async enrollment(p) { return must(await sb.from('enrollments').select('student_no,status,enrolled_at').eq('project_id', p.id).eq('user_id', this._user.id).maybeSingle()); },
    async sessions(p) { return must(await sb.from('class_sessions').select('id,session_date,title,lecturer,region,session_type').eq('project_id', p.id).order('session_date')); },
    async attendance(p) {
      const rows = must(await sb.from('attendance').select('session_id,attended_via,class_sessions!inner(project_id)').eq('user_id', this._user.id).eq('class_sessions.project_id', p.id));
      return rows.map((r) => ({ session_id: r.session_id, attended_via: r.attended_via }));
    },
    async certificates(p) { return must(await sb.from('certificates').select('id,title,issued_on,file_path').eq('project_id', p.id).eq('user_id', this._user.id).order('issued_on', { ascending: false })); },
    async certUrl(path) {
      const { data, error } = await sb.storage.from('certificates').createSignedUrl(path, 60, { download: true });
      if (error) throw error;
      return data.signedUrl;
    },
    async lessons(p) { return must(await sb.from('lessons').select('id,title,description,video_url,duration_min').eq('project_id', p.id).eq('is_published', true).order('sort_order')); },
    async checkIn(sid, token) { return must(await sb.rpc('check_in', { p_session: sid, p_token: token })); }
  };

  const api = DEMO ? demoApi : realApi;

  // ============ 小工具 ============
  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  const maskPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 7 ? `${d.slice(0, 4)}-***-${d.slice(-3)}` : (p ? '***' : '—'); };
  const maskAddr = (a) => (a ? `${String(a).slice(0, 6)}＊＊＊＊` : '—');
  const maskBirth = (b) => (b ? `${String(b).slice(0, 4)}-＊＊-＊＊` : '—');
  const dateParts = (s) => { const [y, m, d] = String(s).split('-'); return { y, m: Number(m), d: Number(d) }; };
  const errText = (e) => {
    const m = String(e?.message || e || '');
    if (/Invalid login credentials/i.test(m)) return 'Email 或密碼錯誤，請再試一次。';
    if (/Email not confirmed/i.test(m)) return '此帳號尚未完成 Email 驗證，請先到信箱點擊驗證連結。';
    if (/rate limit|too many/i.test(m)) return '嘗試次數太多，請稍候幾分鐘再試。';
    if (/Failed to fetch|NetworkError/i.test(m)) return '網路連線異常，請確認網路後再試。';
    if (/CHECKIN_CLOSED/.test(m)) return '目前不在報到時間，請向現場工作人員確認。';
    if (/TOKEN_EXPIRED/.test(m)) return 'QR Code 已過期，請重新掃描投影幕上最新的 QR Code。';
    if (/NOT_ENROLLED/.test(m)) return '你的帳號沒有加入這個課程，請向現場工作人員確認。';
    if (/SESSION_NOT_FOUND/.test(m)) return '找不到這堂課，請重新掃描 QR Code。';
    return '發生錯誤，請稍後再試，或聯絡客服。';
  };
  function videoEmbed(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:') return null;
      let id = null;
      if (/(^|\.)youtube\.com$/.test(u.hostname)) id = u.searchParams.get('v') || (u.pathname.match(/\/(embed|shorts|live)\/([\w-]{6,})/) || [])[2];
      if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
      if (id && /^[\w-]{6,}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
      const vm = u.hostname.endsWith('vimeo.com') && u.pathname.match(/\/(\d+)(?:\/(\w+))?/);
      if (vm) return `https://player.vimeo.com/video/${vm[1]}${vm[2] ? `?h=${vm[2]}` : ''}`;
    } catch {}
    return null;
  }

  // ============ 外框 ============
  function shell(inner, { user } = {}) {
    const o = C.ORG;
    return `
      ${DEMO ? '<div class="demo-bar">目前是<strong>示範模式</strong>，畫面上都是假資料；填好 Supabase 設定後就會連到正式資料庫。</div>' : ''}
      <header class="topbar"><div class="wrap">
        <a class="brand" href="#/"><span class="dot"></span>${esc(C.SITE_NAME)}</a>
        ${user ? `<div class="user"><button class="btn-ghost" data-act="logout">登出</button></div>` : ''}
      </div></header>
      <main>${inner}</main>
      <footer><div class="wrap cols">
        <div><strong>${esc(o.name)}</strong><br>客服時間：${esc(o.hours)}<br>
          ${o.phones.map(([k, v]) => `${esc(k)} <a href="tel:${esc(v.replace(/-/g, ''))}">${esc(v)}</a>`).join('　')}</div>
        <div>電郵：<a href="mailto:${esc(o.email)}">${esc(o.email)}</a><br>
          <a href="${esc(o.privacyUrl)}" target="_blank" rel="noopener">隱私權政策</a></div>
      </div></footer>`;
  }
  const loading = (t = '載入中…') => shell(`<div class="loading"><div class="spinner"></div>${esc(t)}</div>`);

  // ============ 入口頁 ============
  async function viewPortal() {
    const projects = await api.projects();
    const cards = projects.map((p) => {
      const href = p.portal_enabled ? `#/p/${encodeURIComponent(p.slug)}` : (p.external_url || '');
      const ext = !p.portal_enabled && href ? ' target="_blank" rel="noopener"' : '';
      const img = p.banner_url
        ? `<a class="banner" href="${esc(href)}"${ext}><img src="${esc(p.banner_url)}" alt="${esc(p.name)}" loading="lazy"></a>`
        : `<div class="banner-text"><h3>${esc(p.name)}</h3>${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}</div>`;
      return `
      <article class="card project-card ${p.portal_enabled ? 'open' : ''}">
        ${img}
        <div class="pc-body">
          <div class="pc-head">${p.portal_enabled ? '<span class="pill pill-green">學員專區開放中</span>' : '<span class="pill pill-gray">活動官網</span>'}
            <span class="pc-name">${esc(p.name)}</span></div>
          ${p.portal_enabled && p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
          ${p.portal_enabled
            ? `<a class="btn btn-primary btn-block" href="${esc(href)}">進入學習專區</a>`
            : (href ? `<a class="btn btn-line btn-block" href="${esc(href)}"${ext}>前往活動官網 ↗</a>` : '')}
        </div>
      </article>`;
    }).join('');
    return shell(`
      <section class="hero"><div class="wrap">
        <span class="tag">學員專區</span>
        <h1>${esc(C.SITE_NAME)}</h1>
        <p>選擇你參加的專案，登入後可以查詢上課堂數、下載證書、觀看線上課程。</p>
      </div></section>
      <div class="wrap lift"><div class="grid grid-2 portal-grid">${cards}</div></div>`, { user: api.user() });
  }

  // ============ 登入頁 ============
  function viewLogin(p, mode = 'login', notice = '') {
    const isReset = mode === 'reset';
    return shell(`
      <section class="hero"><div class="wrap">
        <span class="tag">學員登入</span>
        <h1>${esc(p.name)}</h1>
        ${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}
      </div></section>
      <div class="wrap lift"><div class="card" style="max-width:480px;margin:0 auto">
        <h2 style="margin:0 0 6px;font-size:22px">${isReset ? '忘記密碼' : '登入學員專區'}</h2>
        <p class="hint" style="margin:0 0 18px">${isReset ? '輸入報名時的 Email，我們會寄出重設密碼的連結。' : '請使用報名時登記的 Email 登入。'}</p>
        <form class="form" id="authForm" novalidate>
          ${notice}
          <div id="formMsg" role="alert"></div>
          <div class="field"><label for="email">Email</label>
            <input id="email" name="email" type="email" autocomplete="username" inputmode="email" required></div>
          ${isReset ? '' : `<div class="field"><label for="pw">密碼</label>
            <input id="pw" name="pw" type="password" autocomplete="current-password" required></div>`}
          <button class="btn btn-primary btn-block" type="submit">${isReset ? '寄送重設連結' : '登入'}</button>
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
            <button type="button" class="link-btn" data-act="${isReset ? 'mode-login' : 'mode-reset'}">${isReset ? '← 回到登入' : '忘記密碼？'}</button>
            <a class="link-btn" href="#/">回到專案列表</a>
          </div>
          ${DEMO && !isReset ? '<p class="msg msg-info" style="margin:0">示範模式：輸入任意 Email 和密碼即可登入。</p>' : ''}
          <p class="hint" style="margin:0">還沒有帳號？帳號由主辦單位統一開通，請聯絡客服。</p>
        </form>
      </div></div>`);
  }

  function bindLogin(p, mode) {
    const form = document.getElementById('authForm');
    const msg = document.getElementById('formMsg');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      const email = form.email.value.trim();
      msg.innerHTML = '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.innerHTML = '<div class="msg msg-err">請輸入正確的 Email。</div>'; return; }
      btn.disabled = true;
      try {
        if (mode === 'reset') {
          await api.resetPassword(email);
          msg.innerHTML = '<div class="msg msg-ok">如果這個 Email 有註冊，重設密碼信已寄出，請到信箱收信（也請看一下垃圾信件匣）。</div>';
        } else {
          await api.signIn(email, form.pw.value);
          await render();
          return;
        }
      } catch (e) {
        msg.innerHTML = `<div class="msg msg-err">${esc(errText(e))}</div>`;
      }
      btn.disabled = false;
    });
  }

  // ============ 學員專區 ============
  const TABS = [['overview', '總覽'], ['classes', '上課紀錄'], ['certs', '證書'], ['videos', '線上課程'], ['profile', '個人資料']];
  let cache = null; // { slug, data }
  let revealPI = false;

  async function loadDashboard(p) {
    if (cache && cache.slug === p.slug && cache.uid === api.user().id) return cache.data;
    const [profile, enrollment] = await Promise.all([api.profile(), api.enrollment(p)]);
    let data = { profile, enrollment };
    if (enrollment) {
      const [sessions, attendance, certificates, lessons] = await Promise.all([api.sessions(p), api.attendance(p), api.certificates(p), api.lessons(p)]);
      data = { ...data, sessions, attendance, certificates, lessons };
    }
    cache = { slug: p.slug, uid: api.user().id, data };
    return data;
  }

  function sessionRow(s, via) {
    const d = dateParts(s.session_date);
    return `<div class="row">
      <div class="date"><div class="m">${d.m}月</div><div class="d">${d.d}</div><div class="y">${esc(d.y)}</div></div>
      <div class="body"><div class="title">${esc(s.title)}</div>
        <div class="meta">${s.lecturer ? `<span>${esc(s.lecturer)}</span>` : ''}${s.region ? `<span>${esc(s.region)}</span>` : ''}${s.session_type ? `<span>${esc(s.session_type)}</span>` : ''}</div></div>
      ${via ? `<div class="side"><span class="pill pill-green">${esc(via)}</span></div>` : ''}
    </div>`;
  }

  function tabOverview(p, d) {
    const attendedIds = new Set(d.attendance.map((a) => a.session_id));
    const count = attendedIds.size;
    const req = p.required_sessions;
    const pct = req ? Math.min(100, Math.round((count / req) * 100)) : null;
    const upcoming = d.sessions.filter((s) => s.session_date >= today()).slice(0, 3);
    return `
      <div class="grid grid-stats">
        <div class="card stat"><div class="label">已上課堂數</div>
          <div class="num">${count}<small>${req ? `/ ${req} 堂` : '堂'}</small></div>
          ${req ? `<div class="bar" aria-label="完成度 ${pct}%"><span style="width:${pct}%"></span></div>
            <div class="hint" style="margin-top:6px">${count >= req ? '已達結業堂數 🎉' : `還差 ${req - count} 堂達到結業標準`}</div>` : ''}
        </div>
        <div class="card stat"><div class="label">我的證書</div><div class="num">${d.certificates.length}<small>張</small></div></div>
        <div class="card stat"><div class="label">線上課程</div><div class="num">${d.lessons.length}<small>部</small></div></div>
      </div>
      <div class="msg msg-info" style="margin-top:16px">📱 實體課報到：到場後用手機相機掃描投影幕上的 QR Code，就會自動登記出席。建議上課前先登入一次，掃碼會更快。</div>
      <h2 class="section-title">近期課程</h2>
      ${upcoming.length ? `<div class="list">${upcoming.map((s) => sessionRow(s)).join('')}</div>` : '<div class="empty">目前沒有排定的課程</div>'}`;
  }

  function tabClasses(d) {
    const map = new Map(d.attendance.map((a) => [a.session_id, a.attended_via]));
    const attended = d.sessions.filter((s) => map.has(s.id)).sort((a, b) => b.session_date.localeCompare(a.session_date));
    return `
      <h2 class="section-title">已出席 ${attended.length} 堂</h2>
      ${attended.length ? `<div class="list">${attended.map((s) => sessionRow(s, map.get(s.id))).join('')}</div>` : '<div class="empty">還沒有出席紀錄</div>'}
      <p class="hint" style="margin-top:16px">出席紀錄有誤，或直播課堂數尚未登記，請聯絡客服協助更正。</p>`;
  }

  function tabCerts(d) {
    if (!d.certificates.length) return '<h2 class="section-title">我的證書</h2><div class="empty">目前還沒有可下載的證書<br>完成課程後，主辦單位會將證書上傳到這裡。</div>';
    return `<h2 class="section-title">我的證書</h2><div class="grid grid-2">
      ${d.certificates.map((c) => `<div class="card cert">
        <h3>${esc(c.title)}</h3><div class="hint">發證日期：${esc(c.issued_on)}</div>
        <button class="btn btn-green" data-act="cert" data-path="${esc(c.file_path)}">下載證書 PDF</button>
      </div>`).join('')}</div>`;
  }

  function tabVideos(d, lessonId) {
    if (lessonId) {
      const l = d.lessons.find((x) => x.id === lessonId);
      if (l) {
        const src = videoEmbed(l.video_url);
        return `<button class="link-btn" data-act="back-videos">← 回到課程列表</button>
          <div class="card" style="margin-top:8px">
            ${src ? `<iframe class="player" src="${esc(src)}" title="${esc(l.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
              : `<div class="player-ph">${DEMO ? '示範模式：正式上線後，影片會在這裡播放' : '影片暫時無法播放，請聯絡客服'}</div>`}
            <h2 style="margin:16px 0 4px;font-size:22px">${esc(l.title)}</h2>
            <div class="hint">${esc(l.description || '')}${l.duration_min ? `｜約 ${l.duration_min} 分鐘` : ''}</div>
          </div>`;
      }
    }
    if (!d.lessons.length) return '<h2 class="section-title">線上課程</h2><div class="empty">目前還沒有上架的線上課程</div>';
    return `<h2 class="section-title">線上課程</h2><div class="grid grid-2">
      ${d.lessons.map((l) => `<button class="card lesson" data-act="lesson" data-id="${esc(l.id)}">
        <div class="thumb"><span class="play" aria-hidden="true"></span></div>
        <h3>${esc(l.title)}</h3>
        <div class="hint">${esc(l.description || '')}${l.duration_min ? `｜約 ${l.duration_min} 分鐘` : ''}</div>
      </button>`).join('')}</div>`;
  }

  function tabProfile(d) {
    const pr = d.profile || {};
    const r = revealPI;
    const items = [
      ['姓名', pr.full_name || '—'],
      ['學號', d.enrollment?.student_no || '—'],
      ['手機', r ? (pr.phone || '—') : maskPhone(pr.phone)],
      ['科系', pr.department || '—'],
      ['生日', r ? (pr.birthday || '—') : maskBirth(pr.birthday)],
      ['地址', r ? (pr.address || '—') : maskAddr(pr.address)]
    ];
    return `<h2 class="section-title">個人資料</h2>
      <div class="card"><div class="kv">${items.map(([k, v]) => `<div class="item"><span class="k">${k}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>
        <button class="btn btn-line btn-block" style="margin-top:14px" data-act="reveal">${r ? '隱藏完整資料' : '顯示完整資料'}</button>
      </div>
      <p class="hint" style="margin-top:14px">為保護個資，手機、生日、地址預設遮蔽顯示。資料需要修改，請聯絡客服（${esc(C.ORG.email)}）。</p>`;
  }

  async function viewDashboard(p, tab, sub) {
    const d = await loadDashboard(p);
    const name = d.profile?.full_name || '同學';
    if (!d.enrollment) {
      return shell(`<section class="hero"><div class="wrap"><h1>${esc(p.name)}</h1></div></section>
        <div class="wrap lift"><div class="card" style="max-width:560px;margin:0 auto;text-align:center">
          <h2 style="margin-top:0">尚未加入此專案</h2>
          <p>${esc(name)}，你的帳號目前沒有加入「${esc(p.name)}」。如果你已經報名，請聯絡客服協助開通。</p>
          <a class="btn btn-primary" href="#/">回到專案列表</a>
        </div></div>`, { user: api.user() });
    }
    if (!TABS.some(([k]) => k === tab)) tab = 'overview';
    const body = {
      overview: () => tabOverview(p, d),
      classes: () => tabClasses(d),
      certs: () => tabCerts(d),
      videos: () => tabVideos(d, sub),
      profile: () => tabProfile(d)
    }[tab]();
    return shell(`
      <section class="hero" style="padding-bottom:30px"><div class="wrap welcome">
        <div><span class="tag">${esc(p.name)}</span><h1 style="margin:0">${esc(name)}，歡迎回來</h1>
        <p>學號 ${esc(d.enrollment.student_no || '—')}</p></div>
      </div></section>
      <div class="wrap" style="padding-bottom:40px">
        <nav class="tabs" aria-label="學員專區">
          ${TABS.map(([k, t]) => `<a class="tab ${k === tab ? 'active' : ''}" href="#/p/${encodeURIComponent(p.slug)}/${k}">${t}</a>`).join('')}
        </nav>
        ${body}
      </div>`, { user: api.user() });
  }

  // ============ 掃碼報到 ============
  let lastCheckin = null;
  let checkinBusy = null;
  let clockTimer = null;

  function viewCheckinResult(r) {
    const ok = r.status === 'ok';
    const t = new Date(r.checked_at);
    const hhmm = t.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
    return shell(`
      <div class="wrap" style="padding:28px 18px 40px">
        <div class="card checkin-card ${ok ? 'ok' : 'already'}">
          <div class="big-check" aria-hidden="true">✓</div>
          <h1>${ok ? '報到成功' : '你已經報到過了'}</h1>
          <div class="ci-name">${esc(r.full_name || '')}</div>
          <div class="ci-title">${esc(r.title)}</div>
          <div class="ci-meta">${esc(r.session_date)}｜報到時間 ${esc(hhmm)}</div>
          <div class="live-clock" id="liveClock"></div>
          <div class="ci-total">累計已上課 <strong>${Number(r.total) || 0}</strong> 堂</div>
        </div>
        <p class="hint" style="text-align:center">如需現場確認，請出示這個畫面給工作人員（下方時間會即時跳動）。</p>
        ${r.project_slug ? `<a class="btn btn-primary btn-block" href="#/p/${encodeURIComponent(r.project_slug)}">前往學員專區</a>` : ''}
      </div>`, { user: api.user() });
  }

  function startClock() {
    clearInterval(clockTimer);
    const tick = () => {
      const el = document.getElementById('liveClock');
      if (!el) { clearInterval(clockTimer); return; }
      el.textContent = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    };
    tick(); clockTimer = setInterval(tick, 1000);
  }

  async function routeCheckin(parts, seq) {
    document.title = `課程報到｜${C.SITE_NAME}`;
    if (parts[1] === 'result') {
      if (!lastCheckin) { location.replace('#/'); return; }
      $app.innerHTML = viewCheckinResult(lastCheckin); startClock(); return;
    }
    const sid = parts[1], token = parts[2];
    if (!sid || !token) { location.replace('#/'); return; }
    if (!api.user()) {
      $app.innerHTML = viewLogin({ name: '課程報到', subtitle: '請先登入，登入後會自動完成報到' }, loginMode);
      bindLogin(null, loginMode);
      return;
    }
    $app.innerHTML = loading('正在幫你報到…');
    const key = sid + '/' + token;
    try {
      if (!checkinBusy || checkinBusy.key !== key) checkinBusy = { key, p: api.checkIn(sid, token) };
      const r = await checkinBusy.p;
      if (seq !== renderSeq) return;
      lastCheckin = r; cache = null;
      location.replace('#/checkin/result');   // 把驗證碼從網址列移除
    } catch (e) {
      checkinBusy = null;
      if (seq !== renderSeq) return;
      $app.innerHTML = shell(`<div class="wrap" style="padding:28px 18px 40px">
        <div class="card checkin-card fail"><div class="big-check" aria-hidden="true">!</div>
          <h1>報到沒有成功</h1><p style="font-size:18px">${esc(errText(e))}</p></div>
        <a class="btn btn-line btn-block" href="#/">回到首頁</a></div>`, { user: api.user() });
    }
  }

  // ============ 路由 ============
  let loginMode = 'login';
  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    try {
      if (parts[0] === 'checkin') { await routeCheckin(parts, seq); return; }
      if (parts[0] !== 'p' || !parts[1]) {
        $app.innerHTML = loading();
        const html = await viewPortal();
        if (seq === renderSeq) { $app.innerHTML = html; document.title = C.SITE_NAME; }
        return;
      }
      const p = await api.project(parts[1]);
      if (seq !== renderSeq) return;
      if (!p || !p.portal_enabled) { location.hash = '#/'; return; }
      document.title = `${p.name}｜${C.SITE_NAME}`;
      if (!api.user()) {
        $app.innerHTML = viewLogin(p, loginMode);
        bindLogin(p, loginMode);
        return;
      }
      $app.innerHTML = loading('正在讀取你的學習紀錄…');
      const html = await viewDashboard(p, parts[2] || 'overview', parts[3]);
      if (seq === renderSeq) { $app.innerHTML = html; }
    } catch (e) {
      console.error(e);
      if (seq === renderSeq) $app.innerHTML = shell(`<div class="wrap" style="padding:40px 18px"><div class="msg msg-err">${esc(errText(e))}</div><p><a href="#/">回到首頁</a></p></div>`);
    }
  }

  // ============ 事件 ============
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (act === 'logout') { await doLogout(); }
    else if (act === 'mode-reset' || act === 'mode-login') { loginMode = act === 'mode-reset' ? 'reset' : 'login'; render(); }
    else if (act === 'reveal') { revealPI = !revealPI; render(); }
    else if (act === 'lesson') { location.hash = `#/p/${parts[1]}/videos/${encodeURIComponent(el.dataset.id)}`; }
    else if (act === 'back-videos') { location.hash = `#/p/${parts[1]}/videos`; }
    else if (act === 'cert') {
      el.disabled = true;
      try {
        const url = await api.certUrl(el.dataset.path);
        if (url) location.href = url; else toast('示範模式：正式上線後，這裡會下載證書 PDF');
      } catch (e) { toast(errText(e)); }
      el.disabled = false;
    }
  });

  async function doLogout(reason) {
    await api.signOut();
    cache = null; revealPI = false; loginMode = 'login';
    await render();
    if (reason) toast(reason);
  }

  window.addEventListener('hashchange', () => {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[2] !== 'profile') revealPI = false;
    loginMode = 'login';
    render();
    window.scrollTo(0, 0);
  });

  // 閒置自動登出
  let idleTimer;
  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (api.user()) doLogout('閒置太久，已為你自動登出'); }, (C.IDLE_MINUTES || 30) * 60 * 1000);
  }
  ['click', 'keydown', 'touchstart', 'scroll'].forEach((e) => window.addEventListener(e, resetIdle, { passive: true }));

  (async () => {
    try { await api.init(); } catch (e) { console.error(e); }
    resetIdle();
    render();
  })();
})();
