(() => {
  'use strict';

  const C = window.APP_CONFIG;
  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const sb = DEMO ? null : window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  const $app = document.getElementById('app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normPhone = (v) => {
    let d = String(v || '').replace(/\D/g, '');
    if (/^8869\d{8}$/.test(d)) d = '0' + d.slice(3);
    if (/^9\d{8}$/.test(d)) d = '0' + d;
    return d;
  };
  const isPhone = (v) => /^09\d{8}$/.test(v);
  // 看起來像身分證字號的密碼一律轉大寫，避免大小寫打錯登不進去
  const normPw = (v) => { const t = String(v || '').trim(); return /^[a-z][0-9a-d]\d{8}$/i.test(t) ? t.toUpperCase() : t; };
  const loginEmail = (phone) => `${phone}@${C.LOGIN_EMAIL_DOMAIN || 'student.yang-college.com'}`;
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
    // 測試帳號、課程表、最新消息放在 assets/demo-data.js（前後台共用）
    get accounts() { return window.DEMO_STORE.accounts; },
    get sessions() { return window.DEMO_STORE.fresh().sessions; },
    get announcements() { return window.DEMO_STORE.fresh().announcements.filter((a) => a.is_published !== false).sort((a, b) => String(b.published_on).localeCompare(String(a.published_on))); },
    enrollment: { student_no: null, status: 'active', enrolled_at: '2026-09-01' },
    certificates: [
      { id: 'c1', title: '2026 秋季 AI學習與應用實務 研修證書', issued_on: '2026-10-20', file_path: 'demo/c1.pdf' }
    ],
    handouts: [
      { id: 'h1', title: '20歲的人生不能30才開始', lecturer: '', file_path: 'demo/h1.pdf', file_size: 2183934 },
      { id: 'h2', title: '跟誰都聊得來－從句點王到哈拉王（上下）', lecturer: '李勝隆 老師', file_path: 'demo/h2.pdf', file_size: 1732461 },
      { id: 'h3', title: '目標管理學－從個人到企業一定要做的KPI', lecturer: '吳思慧 講師', file_path: 'demo/h3.pdf', file_size: 2202063 }
    ],
    lessons: [
      { id: 'l1', title: '楊智為老師專訪1－大學要參加社團嗎？', description: 'AI新世代未來企業人才培訓營', video_url: 'https://www.youtube.com/watch?v=PJ9jCZRNnuE', duration_min: null },
      { id: 'l2', title: '高中生分科考前不焦慮，按照這三個步驟，讓你拿高分', description: 'AI新世代未來企業人才培訓營', video_url: 'https://www.youtube.com/watch?v=QRWUxuf8dGo', duration_min: null }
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
    _acct(phone) { return demoData.accounts.find((a) => a.phone === (phone || this._user?.phone)); },
    hasAccount(phone) { return !!demoData.accounts.find((a) => a.phone === phone); },
    async signIn(phone, pw) {
      await sleep(400);
      const a = this._acct(phone);
      if (!a || normPw(pw) !== a.password) throw new Error('Invalid login credentials');
      this._user = { id: 'demo', phone };
      try { sessionStorage.setItem('demo_user', JSON.stringify(this._user)); } catch {}
    },
    async signOut() { this._user = null; try { sessionStorage.removeItem('demo_user'); } catch {} },
    async changePassword(pw) { await sleep(400); this._acct().password = normPw(pw); },
    async profile() { return this._acct().profile; },
    async enrollment(p) { return p.slug === 'aitc' ? demoData.enrollment : null; },
    async sessions() { return demoData.sessions; },
    async publicSessions() { return demoData.sessions.filter((x) => x.is_published !== false).sort((a, b) => (a.session_date + (a.start_time || '')).localeCompare(b.session_date + (b.start_time || ''))); },
    async session(_p, id) { return demoData.sessions.find((x) => x.id === id && x.is_published !== false) || null; },
    async announcements() { return demoData.announcements; },
    async attendance() { return this._acct().attendance; },
    async certificates() { return demoData.certificates; },
    async certUrl() { return null; },
    async handouts() { return demoData.handouts; },
    async handoutUrl() { return null; },
    async lessons() { return demoData.lessons; },
    async checkIn(sid, _token, phone) {
      await sleep(500);
      const acct = this._acct(phone);
      const sess = demoData.sessions.find((x) => x.id === sid) || demoData.sessions[6];
      const other = acct.attendance.some((a) => { const o = demoData.sessions.find((x) => x.id === a.session_id); return o && o.id !== sess.id && o.session_date === sess.session_date && o.title === sess.title; });
      if (other) throw new Error('ALREADY_OTHER_REGION');
      const already = acct.attendance.some((a) => a.session_id === sess.id);
      if (!already) acct.attendance.push({ session_id: sess.id, attended_via: '現場' });
      return { status: already ? 'already' : 'ok', project_slug: 'aitc', full_name: acct.profile.full_name, title: sess.title, session_date: sess.session_date, checked_at: new Date().toISOString(), total: acct.attendance.length };
    },
    async checkInByPhone(sid, token, phone) {
      if (!this.hasAccount(phone)) { await sleep(500); throw new Error('PHONE_NOT_FOUND'); }
      const r = await this.checkIn(sid, token, phone);
      const n = r.full_name;
      return { ...r, full_name: n.length > 2 ? n[0] + '○'.repeat(n.length - 2) + n.slice(-1) : n[0] + '○' };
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
    async signIn(phone, password) {
      const { error } = await sb.auth.signInWithPassword({ email: loginEmail(phone), password: normPw(password) });
      if (error) throw error;
    },
    async signOut() { await sb.auth.signOut(); },
    async changePassword(pw) {
      const { error } = await sb.auth.updateUser({ password: normPw(pw) });
      if (error) throw error;
    },
    async profile() { return must(await sb.from('profiles').select('full_name,phone,email,school,department,address,birthday').eq('id', this._user.id).single()); },
    async enrollment(p) { return must(await sb.from('enrollments').select('student_no,status,enrolled_at').eq('project_id', p.id).eq('user_id', this._user.id).maybeSingle()); },
    async sessions(p) { return must(await sb.from('class_sessions').select('id,session_date,title,lecturer,region,session_type,info_url').eq('project_id', p.id).order('session_date')); },
    async publicSessions(p) { return must(await sb.from('class_sessions').select('id,session_date,start_time,end_time,title,lecturer,lecturer_title,region,session_type,venue,poster_url,summary,content,signup_url,info_url').eq('project_id', p.id).eq('is_published', true).order('session_date').order('start_time')); },
    async session(p, id) { return must(await sb.from('class_sessions').select('id,session_date,start_time,end_time,title,lecturer,lecturer_title,region,session_type,venue,poster_url,summary,content,signup_url,info_url').eq('project_id', p.id).eq('id', id).eq('is_published', true).maybeSingle()); },
    async announcements(p) { return must(await sb.from('announcements').select('id,title,url,published_on').eq('project_id', p.id).eq('is_published', true).order('published_on', { ascending: false }).limit(6)); },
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
    async handouts(p) { return must(await sb.from('handouts').select('id,title,lecturer,file_path,file_size').eq('project_id', p.id).eq('is_published', true).order('sort_order').order('created_at', { ascending: false })); },
    async handoutUrl(path, title) {
      const { data, error } = await sb.storage.from('handouts').createSignedUrl(path, 300, { download: `${title}.pdf` });
      if (error) throw error;
      return data.signedUrl;
    },
    async lessons(p) { return must(await sb.from('lessons').select('id,title,description,video_url,duration_min').eq('project_id', p.id).eq('is_published', true).order('sort_order')); },
    async checkIn(sid, token) { return must(await sb.rpc('check_in', { p_session: sid, p_token: token })); },
    async checkInByPhone(sid, token, phone) { return must(await sb.rpc('check_in_by_phone', { p_session: sid, p_token: token, p_phone: phone })); }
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
  const maskEmail = (e) => { const [u, dmn] = String(e || '').split('@'); return dmn ? `${u.slice(0, 2)}＊＊＊@${dmn}` : '—'; };
  const maskBirth = (b) => (b ? `${String(b).slice(0, 4)}-＊＊-＊＊` : '—');
  const dateParts = (s) => { const [y, m, d] = String(s).split('-'); return { y, m: Number(m), d: Number(d) }; };
  const errText = (e) => {
    const m = String(e?.message || e || '');
    if (/Invalid login credentials/i.test(m)) return '手機號碼或密碼錯誤，請再試一次。';
    if (/PHONE_NOT_FOUND/.test(m)) return '查不到這個手機號碼的學員資料，請確認號碼，或向現場工作人員確認。';
    if (/Password should be|weak/i.test(m)) return '新密碼太簡單，請至少 8 個字元。';
    if (/Email not confirmed/i.test(m)) return '此帳號尚未完成 Email 驗證，請先到信箱點擊驗證連結。';
    if (/rate limit|too many/i.test(m)) return '嘗試次數太多，請稍候幾分鐘再試。';
    if (/Failed to fetch|NetworkError/i.test(m)) return '網路連線異常，請確認網路後再試。';
    if (/CHECKIN_CLOSED/.test(m)) return '目前不在報到時間，請向現場工作人員確認。';
    if (/TOKEN_EXPIRED/.test(m)) return 'QR Code 已過期，請重新掃描投影幕上最新的 QR Code。';
    if (/ALREADY_OTHER_REGION/.test(m)) return '你今天這堂課已經在其他地區報到過了，同一堂課只能報到一次。有問題請向現場工作人員確認。';
    if (/NOT_ENROLLED/.test(m)) return '你的帳號沒有加入這個課程，請向現場工作人員確認。';
    if (/SESSION_NOT_FOUND/.test(m)) return '找不到這堂課，請重新掃描 QR Code。';
    return '發生錯誤，請稍後再試，或聯絡客服。';
  };
  // 影片內嵌：支援 YouTube、Vimeo、Bunny Stream
  function videoEmbed(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:') return null;
      let id = null;
      if (/(^|\.)youtube\.com$/.test(u.hostname)) id = u.searchParams.get('v') || (u.pathname.match(/\/(embed|shorts|live)\/([\w-]{6,})/) || [])[2];
      if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
      if (id && /^[\w-]{6,}$/.test(id)) {
        // rel=0：結束後只推薦同頻道影片；iv_load_policy=3：關閉資訊卡；playsinline：iPhone 不強制跳全螢幕
        const q = new URLSearchParams({ rel: '0', iv_load_policy: '3', playsinline: '1', modestbranding: '1', origin: location.origin.startsWith('http') ? location.origin : '' });
        if (!q.get('origin')) q.delete('origin');
        return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?${q}` };
      }
      const vm = u.hostname.endsWith('vimeo.com') && u.pathname.match(/\/(?:video\/)?(\d+)(?:\/(\w+))?/);
      if (vm) return { kind: 'vimeo', src: `https://player.vimeo.com/video/${vm[1]}?${vm[2] ? `h=${vm[2]}&` : ''}title=0&byline=0&portrait=0&dnt=1` };
      if (u.hostname === 'iframe.mediadelivery.net' || u.hostname === 'player.mediadelivery.net') return { kind: 'bunny', src: u.href };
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
            ? `<a class="btn btn-primary btn-block" href="${esc(href)}">進入課程首頁</a>`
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
  const phoneField = (label = '手機號碼') => `<div class="field"><label for="phone">${label}</label>
    <input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="username" placeholder="09xxxxxxxx" maxlength="13" required></div>`;

  const TAB_NAMES = { videos: '線上課程', handouts: '電子講義', classes: '上課紀錄', certs: '證書', profile: '個人資料', overview: '學習總覽' };
  function viewLogin(p, tab) {
    return shell(`
      <section class="hero"><div class="wrap">
        <span class="tag">學員登入</span>
        <h1>${esc(p.name)}</h1>
        ${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}
      </div></section>
      <div class="wrap lift"><div class="card" style="max-width:480px;margin:0 auto">
        <h2 style="margin:0 0 6px;font-size:22px">${tab && TAB_NAMES[tab] ? `登入後即可查看「${TAB_NAMES[tab]}」` : '登入學員專區'}</h2>
        <p class="hint" style="margin:0 0 18px">帳號是報名時登記的手機號碼，密碼是身分證字號（如果改過，請用新密碼）。</p>
        <form class="form" id="authForm" novalidate>
          <div id="formMsg" role="alert"></div>
          ${phoneField('帳號（手機號碼）')}
          <div class="field"><label for="pw">密碼（身分證字號）</label>
            <input id="pw" name="pw" type="password" autocomplete="current-password" autocapitalize="characters" placeholder="例如 A123456789" required></div>
          <button class="btn btn-primary btn-block" type="submit">登入</button>
          <a class="link-btn" href="${p.slug ? `#/p/${encodeURIComponent(p.slug)}` : '#/'}">← 回到課程首頁</a>
          ${DEMO ? '<p class="msg msg-info" style="margin:0">示範模式測試帳號：12345678／0000</p>' : ''}
          <p class="hint" style="margin:0">忘記密碼或還沒開通帳號，請聯絡客服：${esc(C.ORG.email)}</p>
        </form>
      </div></div>`);
  }

  function bindLogin() {
    const form = document.getElementById('authForm');
    const msg = document.getElementById('formMsg');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      const phone = normPhone(form.phone.value);
      const pw = form.pw.value.trim();
      msg.innerHTML = '';
      if (!isPhone(phone) && !(DEMO && api.hasAccount(phone))) { msg.innerHTML = '<div class="msg msg-err">請輸入正確的手機號碼（09 開頭共 10 碼）。</div>'; return; }
      if (!pw) { msg.innerHTML = '<div class="msg msg-err">請輸入密碼。</div>'; return; }
      btn.disabled = true;
      try {
        await api.signIn(phone, pw);
        await render();
        return;
      } catch (e) {
        msg.innerHTML = `<div class="msg msg-err">${esc(errText(e))}</div>`;
      }
      btn.disabled = false;
    });
  }

  // ============ 專案公開首頁 ============
  // 這些連結指向原官網；之後要換掉可改這裡
  const SITE_LINKS = {
    aitc: {
      nav: [
        ['品牌故事', 'http://www.i-talent.com.tw/files/11-1005-265.php'],
        ['關於我們', 'http://www.i-talent.com.tw/files/11-1005-266.php'],
        ['課程介紹', 'https://www.i-talent.com.tw/files/11-1005-336.php'],
        ['專業講師', 'https://www.i-talent.com.tw/files/11-1005-355.php'],
        ['上課地點', 'https://www.i-talent.com.tw/files/11-1005-268.php'],
        ['學長姐分享', 'http://www.i-talent.com.tw/files/11-1005-388.php'],
        ['Q&A', 'http://www.i-talent.com.tw/files/11-1005-315.php']
      ],
      signup: 'http://www.i-talent.com.tw/files/11-1005-338.php',
      services: [
        ['研修證書申請', 'https://www.i-talent.com.tw/files/87-1005-57.php'],
        ['最新課程表下載', 'https://www.i-talent.com.tw/files/11-1005-292.php'],
        ['推薦函申請書', 'https://www.i-talent.com.tw/files/87-1005-207.php'],
        ['課程相關問題諮詢', 'https://www.i-talent.com.tw/files/87-1005-40.php']
      ]
    }
  };
  const REGIONS = ['台北', '台中', '高雄', '線上直播'];
  let landingRegion = '台北';
  const extA = (href, text, cls = '') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;

  async function viewProjectHome(p) {
    const [sessions, news] = await Promise.all([api.publicSessions(p), api.announcements(p)]);
    const L = SITE_LINKS[p.slug] || { nav: [], services: [] };
    const user = api.user();
    const t = today();
    const inRegion = sessions.filter((x) => (x.region || '台北') === landingRegion);
    const upcoming = inRegion.filter((x) => x.session_date >= t);
    const past = inRegion.filter((x) => x.session_date < t).reverse();
    const counts = Object.fromEntries(REGIONS.map((r) => [r, sessions.filter((x) => (x.region || '台北') === r && x.session_date >= t).length]));
    const memberBtn = (tab, icon, label, hint) => `<a class="member-btn" href="#/p/${encodeURIComponent(p.slug)}/${tab}">
        <span class="mi" aria-hidden="true">${icon}</span><span class="ml">${label}</span><span class="mh">${user ? hint : '🔒 需登入'}</span></a>`;
    const schedRow = (x) => sessionRow(x, null, `#/p/${encodeURIComponent(p.slug)}/course/${encodeURIComponent(x.id)}`);
    return shell(`
      <section class="proj-hero">
        ${p.banner_url ? `<img src="${esc(p.banner_url)}" alt="${esc(p.name)}">` : ''}
      </section>
      <div class="wrap">
        <div class="proj-head">
          <h1>${esc(p.name)}</h1>
          ${p.subtitle ? `<p class="sub">${esc(p.subtitle)}</p>` : ''}
          <div class="proj-cta">
            ${L.signup ? extA(L.signup, '我要報名 ↗', 'btn btn-green') : ''}
            <a class="btn btn-line" href="#sched" data-act="scroll" data-target="sched">看課程表</a>
          </div>
        </div>

        <nav class="chip-nav" aria-label="課程資訊">${L.nav.map(([t2, u]) => extA(u, t2, 'chip')).join('')}</nav>

        <section class="card member-card">
          <div class="member-top">
            <h2>學員專區</h2>
            ${user ? '<span class="pill pill-green">已登入</span>' : '<span class="hint">帳號：手機號碼｜密碼：身分證字號</span>'}
          </div>
          <div class="member-grid">
            ${memberBtn('videos', '▶', '線上課程', '觀看數位課程')}
            ${memberBtn('handouts', '📄', '電子講義', '下載 PDF')}
            ${memberBtn('classes', '🗓', '上課紀錄', '查詢堂數')}
            ${memberBtn('certs', '🎓', '我的證書', '下載證書')}
          </div>
          ${user ? `<a class="link-btn" href="#/p/${encodeURIComponent(p.slug)}/overview">前往我的學習總覽 →</a>` : ''}
        </section>

        <h2 class="section-title" id="sched">課程表</h2>
        <div class="region-tabs" role="tablist">${REGIONS.map((r) => `<button role="tab" class="${r === landingRegion ? 'on' : ''}" data-act="region" data-r="${r}">${r}${counts[r] ? `<small>${counts[r]}</small>` : ''}</button>`).join('')}</div>
        ${upcoming.length ? `<div class="list">${upcoming.map(schedRow).join('')}</div>` : `<div class="empty">${esc(landingRegion)}目前沒有即將開課的課程</div>`}
        ${past.length ? `<details class="past"><summary>已結束的課程（${past.length}）</summary><div class="list" style="margin-top:12px">${past.map(schedRow).join('')}</div></details>` : ''}

        ${news.length ? `<h2 class="section-title">最新消息</h2>
          <div class="card news">${news.map((n) => `<a class="news-item" href="${esc(n.url || '#')}" target="_blank" rel="noopener"><span class="nt">${esc(n.title)}</span><span class="nd">${esc(n.published_on)}</span></a>`).join('')}</div>` : ''}

        ${L.services.length ? `<h2 class="section-title">學員服務</h2>
          <div class="svc-grid">${L.services.map(([t2, u]) => extA(u, t2 + ' ↗', 'svc')).join('')}</div>` : ''}
        <div style="height:30px"></div>
      </div>`, { user });
  }

  // ============ 學員專區 ============
  const TABS = [['overview', '我的總覽'], ['classes', '上課紀錄'], ['handouts', '電子講義'], ['videos', '線上課程'], ['certs', '證書'], ['profile', '個人資料']];
  let cache = null; // { slug, data }
  let revealPI = false;

  async function loadDashboard(p) {
    if (cache && cache.slug === p.slug && cache.uid === api.user().id) return cache.data;
    const [profile, enrollment] = await Promise.all([api.profile(), api.enrollment(p)]);
    let data = { profile, enrollment };
    if (enrollment) {
      const [sessions, attendance, certificates, lessons, handouts] = await Promise.all([api.sessions(p), api.attendance(p), api.certificates(p), api.lessons(p), api.handouts(p)]);
      data = { ...data, sessions, attendance, certificates, lessons, handouts };
    }
    cache = { slug: p.slug, uid: api.user().id, data };
    return data;
  }

  const hm = (t) => (t ? String(t).slice(0, 5) : '');
  const timeRange = (s) => (s.start_time ? hm(s.start_time) + (s.end_time ? '–' + hm(s.end_time) : '') : '');
  const lecturerText = (s) => [s.lecturer, s.lecturer_title].filter(Boolean).join('｜');

  function sessionRow(s, via, href) {
    const d = dateParts(s.session_date);
    const tag = href ? 'a' : 'div';
    return `<${tag} class="row${href ? ' row-link' : ''}"${href ? ` href="${esc(href)}"` : ''}>
      <div class="date"><div class="m">${d.m}月</div><div class="d">${d.d}</div><div class="y">${esc(d.y)}</div></div>
      <div class="body"><div class="title">${esc(s.title)}</div>
        ${s.summary && href ? `<div class="summary">${esc(s.summary)}</div>` : ''}
        <div class="meta">${lecturerText(s) ? `<span>${esc(lecturerText(s))}</span>` : ''}${timeRange(s) ? `<span>${esc(timeRange(s))}</span>` : ''}${s.region ? `<span>${esc(s.region)}</span>` : ''}${s.session_type ? `<span>${esc(s.session_type)}</span>` : ''}</div></div>
      ${s.poster_url && href ? `<img class="row-thumb" src="${esc(s.poster_url)}" alt="" loading="lazy">` : ''}
      ${via ? `<div class="side"><span class="pill pill-green">${esc(via)}</span></div>` : ''}
      ${href ? '<span class="row-go" aria-hidden="true">›</span>' : ''}
    </${tag}>`;
  }

  // 行銷文案：純文字＋換行＋自動連結（不允許 HTML，避免被插入惡意程式）
  function richText(t) {
    return esc(t || '').replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .split(/\n{2,}/).map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`).join('');
  }

  async function viewCourse(p, id) {
    const s = await api.session(p, id);
    const back = `#/p/${encodeURIComponent(p.slug)}`;
    if (!s) return shell(`<div class="wrap" style="padding:30px 18px"><div class="empty">找不到這堂課，可能已下架。</div><p><a href="${back}">← 回到課程首頁</a></p></div>`);
    const d = dateParts(s.session_date);
    const wk = '日一二三四五六'[new Date(s.session_date + 'T00:00:00').getDay()];
    const L = SITE_LINKS[p.slug] || {};
    const signup = s.signup_url || L.signup;
    const ended = s.session_date < today();
    return shell(`
      <div class="wrap course-wrap">
        <a class="link-btn" href="${back}">← ${esc(p.name)}</a>
        ${s.poster_url ? `<img class="course-poster" src="${esc(s.poster_url)}" alt="${esc(s.title)}">` : ''}
        <div class="card course-card">
          <div class="course-tags">${s.session_type ? `<span class="pill pill-green">${esc(s.session_type)}</span>` : ''}${s.region ? `<span class="pill pill-gray">${esc(s.region)}</span>` : ''}${ended ? '<span class="pill pill-gray">已結束</span>' : ''}</div>
          <h1>${esc(s.title)}</h1>
          ${s.summary ? `<p class="course-summary">${esc(s.summary)}</p>` : ''}
          <div class="course-facts">
            <div><span class="k">📅 日期</span><span class="v">${esc(d.y)}/${d.m}/${d.d}（${wk}）${timeRange(s) ? ' ' + esc(timeRange(s)) : ''}</span></div>
            ${s.lecturer ? `<div><span class="k">🎤 講師</span><span class="v">${esc(s.lecturer)}${s.lecturer_title ? `<br><small>${esc(s.lecturer_title)}</small>` : ''}</span></div>` : ''}
            ${s.venue || s.region ? `<div><span class="k">📍 地點</span><span class="v">${esc(s.venue || s.region)}</span></div>` : ''}
          </div>
          ${!ended && signup ? `<a class="btn btn-green btn-block" href="${esc(signup)}" target="_blank" rel="noopener" style="margin-top:16px">我要報名 ↗</a>` : ''}
          ${s.info_url ? `<a class="btn btn-line btn-block" href="${esc(s.info_url)}" target="_blank" rel="noopener" style="margin-top:10px">課程詳細介紹 ↗</a>` : ''}
        </div>
        ${s.content ? `<div class="card course-content"><h2>課程介紹</h2>${richText(s.content)}</div>` : ''}
        <a class="btn btn-line btn-block" href="${back}" style="margin:18px 0 30px">看其他課程</a>
      </div>`, { user: api.user() });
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

  function tabClasses(p, d) {
    const map = new Map(d.attendance.map((a) => [a.session_id, a.attended_via]));
    const attended = d.sessions.filter((s) => map.has(s.id)).sort((a, b) => b.session_date.localeCompare(a.session_date));
    return `
      <div class="cls-head"><h2 class="section-title" style="margin:0">已出席 ${attended.length} 堂</h2>
        ${attended.length && !IN_LINE ? '<button class="btn btn-line" data-act="att-pdf">⬇ 下載上課紀錄（PDF）</button>' : ''}</div>
      ${attended.length && IN_LINE ? `<div class="msg msg-info line-tip">LINE 內無法下載 PDF，請改用手機瀏覽器開啟（開啟後需要再登入一次）。
        <a class="btn btn-primary btn-block" href="${esc(externalUrl())}" style="margin-top:10px">用瀏覽器開啟，下載上課紀錄</a></div>` : ''}
      ${attended.length ? `<div class="list">${attended.map((s) => sessionRow(s, map.get(s.id))).join('')}</div>` : '<div class="empty">還沒有出席紀錄</div>'}
      <p class="hint" style="margin-top:16px">出席紀錄有誤，或直播課堂數尚未登記，請聯絡客服協助更正。</p>`;
  }

  // LINE 內建瀏覽器不能列印／下載：網址加 openExternalBrowser=1 會改用手機的預設瀏覽器開啟
  const IN_LINE = /\bLine\//i.test(navigator.userAgent);
  const externalUrl = () => { const u = new URL(location.href); u.searchParams.set('openExternalBrowser', '1'); return u.href; };

  // 上課紀錄 PDF：產生一頁 A4 版面，用瀏覽器「列印 → 儲存為 PDF」
  function printAttendance(p, d) {
    const map = new Map(d.attendance.map((a) => [a.session_id, a.attended_via]));
    const list = d.sessions.filter((s) => map.has(s.id)).sort((a, b) => (a.session_date + (a.start_time || '')).localeCompare(b.session_date + (b.start_time || '')));
    const pr = d.profile || {};
    const req = p.required_sessions;
    const t = today();
    document.getElementById('printArea')?.remove();
    const el = document.createElement('div');
    el.id = 'printArea';
    el.innerHTML = `<div class="pa-head"><div class="pa-org">${esc(C.ORG?.name || C.SITE_NAME)}</div><h1>上課紀錄</h1><div class="pa-proj">${esc(p.name)}</div></div>
      <table class="pa-info"><tr><th>學員姓名</th><td>${esc(pr.full_name || '')}</td><th>學校科系</th><td>${esc([pr.school, pr.department].filter(Boolean).join(' '))}</td></tr>
        <tr><th>已出席</th><td><strong>${list.length}</strong> 堂${req ? `（結業需 ${req} 堂）` : ''}</td><th>列印日期</th><td>${esc(t)}</td></tr></table>
      <table class="pa-list"><colgroup><col style="width:6%"><col style="width:14%"><col style="width:15%"><col><col style="width:14%"><col style="width:8%"><col style="width:8%"></colgroup><thead><tr><th>#</th><th>日期</th><th>時間</th><th>課程名稱</th><th>講師</th><th>地區</th><th>方式</th></tr></thead>
        <tbody>${list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.session_date)}</td><td>${esc(timeRange(s))}</td><td>${esc(s.title)}</td><td>${esc(s.lecturer || '')}</td><td>${esc(s.region || '')}</td><td>${esc(map.get(s.id) || '')}</td></tr>`).join('')}</tbody></table>
      <p class="pa-foot">本紀錄由學員學習平台產生，內容以系統登記為準；如有疑問請洽 ${esc(C.ORG?.email || '')}</p>`;
    document.body.appendChild(el);
    const oldTitle = document.title;
    document.title = `上課紀錄_${pr.full_name || ''}_${t.replace(/-/g, '')}`;   // 存成 PDF 時的預設檔名
    const done = () => { document.title = oldTitle; el.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }

  function tabCerts(d) {
    if (!d.certificates.length) return '<h2 class="section-title">我的證書</h2><div class="empty">目前還沒有可下載的證書<br>完成課程後，主辦單位會將證書上傳到這裡。</div>';
    return `<h2 class="section-title">我的證書</h2><div class="grid grid-2">
      ${d.certificates.map((c) => `<div class="card cert">
        <h3>${esc(c.title)}</h3><div class="hint">發證日期：${esc(c.issued_on)}</div>
        <button class="btn btn-green" data-act="cert" data-path="${esc(c.file_path)}">下載證書 PDF</button>
      </div>`).join('')}</div>`;
  }

  const fmtSize = (b) => (b ? (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`) : '');
  function tabHandouts(d) {
    if (!d.handouts.length) return '<h2 class="section-title">電子講義</h2><div class="empty">目前還沒有上架的講義</div>';
    return `<h2 class="section-title">電子講義（${d.handouts.length} 份）</h2><div class="list">
      ${d.handouts.map((h) => `<div class="row handout">
        <div class="pdf-icon" aria-hidden="true">PDF</div>
        <div class="body"><div class="title">${esc(h.title)}</div>
          <div class="meta">${h.lecturer ? `<span>${esc(h.lecturer)}</span>` : ''}${h.file_size ? `<span>${fmtSize(h.file_size)}</span>` : ''}</div>
          <button class="btn btn-green btn-block" style="margin-top:10px;min-height:46px" data-act="handout" data-path="${esc(h.file_path)}" data-title="${esc(h.title)}">下載講義</button>
        </div>
      </div>`).join('')}</div>
      <p class="hint" style="margin-top:14px">講義僅供本課程學員個人學習使用，請勿轉傳或公開分享。</p>`;
  }

  function tabVideos(d, lessonId) {
    if (lessonId) {
      const l = d.lessons.find((x) => x.id === lessonId);
      if (l) {
        const v = videoEmbed(l.video_url);
        return `<button class="link-btn" data-act="back-videos">← 回到課程列表</button>
          <div class="card" style="margin-top:8px">
            ${v ? `<iframe class="player" src="${esc(v.src)}" title="${esc(l.title)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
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
      ['手機', r ? (pr.phone || '—') : maskPhone(pr.phone)],
      ['Email', r ? (pr.email || '—') : maskEmail(pr.email)],
      ['學校', pr.school || '—'],
      ['科系', pr.department || '—'],
      ['生日', r ? (pr.birthday || '—') : maskBirth(pr.birthday)],
      ['地址', r ? (pr.address || '—') : maskAddr(pr.address)]
    ];
    return `<h2 class="section-title">個人資料</h2>
      <div class="card"><div class="kv">${items.map(([k, v]) => `<div class="item"><span class="k">${k}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>
        <button class="btn btn-line btn-block" style="margin-top:14px" data-act="reveal">${r ? '隱藏完整資料' : '顯示完整資料'}</button>
      </div>
      <p class="hint" style="margin-top:14px">為保護個資，手機、Email、生日、地址預設遮蔽顯示。資料需要修改，請聯絡客服（${esc(C.ORG.email)}）。</p>
      <h2 class="section-title">修改密碼</h2>
      <form class="card form" id="pwForm" novalidate>
        <p class="hint" style="margin:0">預設密碼是身分證字號，建議改成只有你知道的密碼。</p>
        <div id="pwMsg" role="alert"></div>
        <div class="field"><label for="npw1">新密碼</label><input id="npw1" type="password" autocomplete="new-password" minlength="8"></div>
        <div class="field"><label for="npw2">再輸入一次</label><input id="npw2" type="password" autocomplete="new-password" minlength="8"></div>
        <button class="btn btn-primary btn-block" type="submit">儲存新密碼</button>
      </form>`;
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
      classes: () => tabClasses(p, d),
      certs: () => tabCerts(d),
      videos: () => tabVideos(d, sub),
      handouts: () => tabHandouts(d),
      profile: () => tabProfile(d)
    }[tab]();
    return shell(`
      <section class="hero" style="padding-bottom:30px"><div class="wrap welcome">
        <div><span class="tag">${esc(p.name)}</span><h1 style="margin:0">${esc(name)}，歡迎回來</h1>
        <p>${esc(d.profile?.school || '')}${d.profile?.department ? ' ' + esc(d.profile.department) : ''}</p></div>
      </div></section>
      <div class="wrap" style="padding-bottom:40px">
        <a class="link-btn" href="#/p/${encodeURIComponent(p.slug)}" style="display:inline-block;margin-top:10px">← 課程首頁（課程表、最新消息）</a>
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
    if (!api.user() && !pendingPhone) {
      $app.innerHTML = viewPhoneCheckin();
      bindPhoneCheckin();
      return;
    }
    $app.innerHTML = loading('正在幫你報到…');
    const phone = pendingPhone; pendingPhone = null;
    const key = sid + '/' + token + '/' + (phone || 'me');
    try {
      if (!checkinBusy || checkinBusy.key !== key) checkinBusy = { key, p: phone ? api.checkInByPhone(sid, token, phone) : api.checkIn(sid, token) };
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
        ${phone ? `<button class="btn btn-primary btn-block" data-act="retry-phone" style="margin-bottom:10px">重新輸入手機號碼</button>` : ''}
        <a class="btn btn-line btn-block" href="#/">回到首頁</a></div>`, { user: api.user() });
    }
  }

  let pendingPhone = null;
  function viewPhoneCheckin() {
    return shell(`
      <section class="hero" style="padding-bottom:56px"><div class="wrap">
        <span class="tag">課程報到</span><h1>現場報到</h1><p>輸入報名時登記的手機號碼就完成報到</p>
      </div></section>
      <div class="wrap lift"><div class="card" style="max-width:480px;margin:0 auto">
        <form class="form" id="ciForm" novalidate>
          <div id="ciMsg" role="alert"></div>
          ${phoneField()}
          <button class="btn btn-green btn-block" type="submit" style="font-size:19px">報到</button>
          ${DEMO ? '<p class="msg msg-info" style="margin:0">示範模式測試手機：12345678</p>' : ''}
          <p class="hint" style="margin:0">報到後想查堂數、看線上課程，請到學員專區登入（帳號手機號碼、密碼身分證字號）。</p>
        </form>
      </div></div>`);
  }
  function bindPhoneCheckin() {
    const f = document.getElementById('ciForm');
    f.phone.focus();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const ph = normPhone(f.phone.value);
      if (!isPhone(ph) && !(DEMO && api.hasAccount(ph))) { document.getElementById('ciMsg').innerHTML = '<div class="msg msg-err">請輸入正確的手機號碼（09 開頭共 10 碼）。</div>'; return; }
      pendingPhone = ph;
      render();
    });
  }

  // ============ 路由 ============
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
      if (!parts[2]) {
        $app.innerHTML = loading();
        const html = await viewProjectHome(p);
        if (seq === renderSeq) $app.innerHTML = html;
        return;
      }
      if (parts[2] === 'course') {
        $app.innerHTML = loading();
        const html = await viewCourse(p, parts[3]);
        if (seq === renderSeq) { $app.innerHTML = html; const t = $app.querySelector('.course-card h1'); if (t) document.title = `${t.textContent}｜${p.name}`; }
        return;
      }
      if (!api.user()) {
        $app.innerHTML = viewLogin(p, parts[2]);
        bindLogin();
        return;
      }
      $app.innerHTML = loading('正在讀取你的學習紀錄…');
      const html = await viewDashboard(p, parts[2], parts[3]);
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
    else if (act === 'retry-phone') { render(); }
    else if (act === 'region') { landingRegion = el.dataset.r; const y = window.scrollY; await render(); window.scrollTo(0, y); }
    else if (act === 'scroll') { ev.preventDefault(); document.getElementById(el.dataset.target)?.scrollIntoView({ behavior: 'smooth' }); }
    else if (act === 'reveal') { revealPI = !revealPI; render(); }
    else if (act === 'lesson') { location.hash = `#/p/${parts[1]}/videos/${encodeURIComponent(el.dataset.id)}`; }
    else if (act === 'back-videos') { location.hash = `#/p/${parts[1]}/videos`; }
    else if (act === 'handout') {
      el.disabled = true;
      try {
        const url = await api.handoutUrl(el.dataset.path, el.dataset.title);
        if (url) location.href = url; else toast('示範模式：正式上線後，這裡會下載講義 PDF');
      } catch (e) { toast(errText(e)); }
      el.disabled = false;
    }
    else if (act === 'att-pdf') {
      if (!cache?.data) return;
      const p = await api.project(parts[1]);
      if (p) { toast('在列印畫面選「儲存為 PDF」即可下載'); printAttendance(p, cache.data); }
    }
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
    cache = null; revealPI = false;
    await render();
    if (reason) toast(reason);
  }

  document.addEventListener('submit', async (ev) => {
    if (ev.target.id !== 'pwForm') return;
    ev.preventDefault();
    const a = document.getElementById('npw1').value, b = document.getElementById('npw2').value;
    const m = document.getElementById('pwMsg');
    if (a.length < 8) { m.innerHTML = '<div class="msg msg-err">新密碼至少需要 8 個字元。</div>'; return; }
    if (a !== b) { m.innerHTML = '<div class="msg msg-err">兩次輸入的密碼不一樣。</div>'; return; }
    const btn = ev.target.querySelector('button'); btn.disabled = true;
    try { await api.changePassword(a); ev.target.reset(); m.innerHTML = '<div class="msg msg-ok">密碼已更新，下次請用新密碼登入。</div>'; }
    catch (e) { m.innerHTML = `<div class="msg msg-err">${esc(errText(e))}</div>`; }
    btn.disabled = false;
  });

  window.addEventListener('hashchange', () => {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[2] !== 'profile') revealPI = false;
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
