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

  const normPhone = (v) => { let d = String(v || '').replace(/\D/g, ''); if (/^8869\d{8}$/.test(d)) d = '0' + d.slice(3); if (/^9\d{8}$/.test(d)) d = '0' + d; return d; };
  const normPw = (v) => { const t = String(v || '').trim(); return /^[a-z][0-9a-d]\d{8}$/i.test(t) ? t.toUpperCase() : t; };
  function resizeImage(file, maxW, quality, out) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { reject(new Error('BAD_IMAGE')); return; }
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        if (out === 'dataurl') resolve(c.toDataURL('image/jpeg', quality)); else c.toBlob((b) => (b ? resolve(b) : reject(new Error('BAD_IMAGE'))), 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('BAD_IMAGE')); };
      img.src = url;
    });
  }

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const errText = (e) => {
    const m = String(e?.message || e || '');
    if (/Invalid login credentials/i.test(m)) return '帳號或密碼錯誤。';
    if (/FORBIDDEN|permission denied|row-level security/i.test(m)) return '這個帳號沒有權限做這件事。';
    if (/Failed to fetch|NetworkError/i.test(m)) return '網路連線異常，請確認網路後再試。';
    if (/BAD_IMAGE/.test(m)) return '圖片格式不支援，請用 JPG、PNG 或 WebP';
    if (/STORAGE_FULL/.test(m)) return '示範模式的瀏覽器空間已滿，請刪掉幾張宣傳圖片再試';
    if (/BAD_PHONE/.test(m)) return '手機號碼格式不對（09 開頭共 10 碼）';
    if (/PHONE_TAKEN/.test(m)) return '這支手機已經是其他學員的帳號';
    if (/PASSWORD_TOO_SHORT/.test(m)) return '新密碼至少 6 個字元';
    if (/FORBIDDEN_STAFF_ACCOUNT/.test(m)) return '助教不能修改管理員或其他助教的手機和密碼';
    if (/STUDENT_NOT_FOUND/.test(m)) return '找不到這位學員，請重新整理';
    if (/BAD_NATIONAL_ID/.test(m)) return '身分證字號格式不對';
    if (/NATIONAL_ID_REQUIRED/.test(m)) return '新學員必須填身分證字號（當作初始密碼）';
    if (/NAME_REQUIRED/.test(m)) return '姓名必填';
    if (/ALREADY_OTHER_REGION/.test(m)) return '這位學員今天這堂課已經在其他地區報到過，同一堂課只能報到一次';
    if (/IS_ADMIN/.test(m)) return '這個手機號碼是管理員帳號，不能改成助教';
    if (/PHONE_NOT_FOUND/.test(m)) return '找不到這個手機號碼的帳號';
    return '發生錯誤：' + m;
  };

  // ============ 示範資料 ============
  const demo = (() => {
    const t = today();
    const students = [
      ['u1', '王小明', 'AITC-2026-018'], ['u2', '林怡君', 'AITC-2026-002'], ['u3', '陳冠宇', 'AITC-2026-005'],
      ['u4', '張雅婷', 'AITC-2026-007'], ['u5', '李承翰', 'AITC-2026-011'], ['u6', '黃詩涵', 'AITC-2026-013'],
      ['u7', '吳柏翰', 'AITC-2026-021'], ['u8', '劉家瑜', 'AITC-2026-024']
    ].map(([user_id, full_name, student_no], i) => ({ user_id, full_name, student_no, phone: '09' + String(11000000 + i * 1234567).padStart(8, '0') }));
    Object.assign(students[0], { full_name: '簡郡慧', phone: '12345678', email: '', school: '清華大學', department: '教育學系' });
    students.push({ user_id: 'u9', full_name: '賴俊燐', student_no: null, phone: '0911433360', email: 'oth.1123junlin@gmail.com', school: '高雄應用科技大學', department: '機械工程系' });
    students.push({ user_id: 'u10', full_name: '吳正淳', student_no: null, phone: '0922310001', email: '', school: '台大', department: '化工' },
      { user_id: 'u11', full_name: '孫培嚴', student_no: null, phone: '0922310002', email: '', school: '高科大', department: '化工' },
      { user_id: 'u12', full_name: '鄭文景', student_no: null, phone: '0922310003', email: '', school: '景文科大', department: '機械系' });
    return {
      projects: [{ id: 'p1', slug: 'aitc', name: 'AI新世代未來企業人才培訓營', tuition_fee: 9800, fee_label: '兩年' }],
      get sessions() { return window.DEMO_STORE.fresh().sessions; },
      get announcements() { return window.DEMO_STORE.fresh().announcements; },
      students,
      handouts: [
        { id: 'h1', project_id: 'p1', title: '20歲的人生不能30才開始', lecturer: '', file_size: 2183934, is_published: true },
        { id: 'h2', project_id: 'p1', title: '跟誰都聊得來－從句點王到哈拉王（上下）', lecturer: '李勝隆 老師', file_size: 1732461, is_published: true },
        { id: 'h3', project_id: 'p1', title: '目標管理學－從個人到企業一定要做的KPI', lecturer: '吳思慧 講師', file_size: 2202063, is_published: true }
      ],
      lessons: [
        { id: 'l1', project_id: 'p1', title: '楊智為老師專訪1－大學要參加社團嗎？', description: 'AI新世代未來企業人才培訓營', video_url: 'https://www.youtube.com/watch?v=PJ9jCZRNnuE', is_published: true },
        { id: 'l2', project_id: 'p1', title: '高中生分科考前不焦慮，按照這三個步驟，讓你拿高分', description: 'AI新世代未來企業人才培訓營', video_url: 'https://www.youtube.com/watch?v=QRWUxuf8dGo', is_published: true }
      ],
      attendance: { s10: [{ user_id: 'u2', attended_via: '現場', checked_at: new Date(Date.now() - 6e5).toISOString() }] },
      payments: [
        ['u1', '訂金', 300, '2026-09-02', '匯款', '12345', '簡郡慧'], ['u1', '尾款', 9500, '2026-09-20', '匯款', '12345', '邱玉珠'],
        ['u2', '訂金', 300, '2026-12-10', '匯款', '88021', '簡郡慧'],
        ['u3', '全額', 9800, '2026-09-05', '刷卡', '', '邱玉珠'],
        ['u5', '訂金', 300, '2026-12-13', '現金', '', '邱玉珠'],
        ['u6', '訂金', 300, '2026-10-01', '匯款', '55301', '簡郡慧'], ['u6', '其他', 4000, '2026-11-01', '匯款', '55301', '簡郡慧'],
        ['u8', '全額', 9800, '2026-09-01', '匯款', '70412', '楊智為'],
        ['u10', '訂金', 300, '2026-12-14', '匯款', '31007', '簡郡慧'],
        ['u11', '全額', 9800, '2026-12-01', '匯款', '42118', '邱玉珠'],
        ['u12', '訂金', 300, '2026-11-20', '現金', '', '簡郡慧'], ['u12', '尾款', 9500, '2026-12-05', '匯款', '66520', '邱玉珠']
      ].map(([user_id, item, amount, paid_on, method, last5, by], i) => ({ id: 'pay' + i, user_id, project_id: 'p1', item, amount, paid_on, method, account_last5: last5 || null, note: item === '其他' ? '分期第 2 期' : null, created_name: by, created_at: paid_on + 'T10:00:00+08:00', updated_name: null, updated_at: null })),
      staff: [{ user_id: 'admin1', full_name: '楊智為', phone: '12345678', role: 'admin' }, { user_id: 'st1', full_name: '簡郡慧', phone: '12345678', role: 'staff' }, { user_id: 'st2', full_name: '邱玉珠', phone: '12345678', role: 'staff' }]
    };
  })();

  // ============ 資料存取 ============
  const api = DEMO ? {
    _user: null,
    async init() { try { this._user = JSON.parse(sessionStorage.getItem('demo_admin') || 'null'); } catch {} },
    user() { return this._user; },
    async signIn(id, pw) {
      await sleep(300);
      const a = window.DEMO_STORE.accounts.find((x) => x.phone === normPhone(id));
      if (!a || normPw(pw) !== a.password) throw new Error('Invalid login credentials');
      this._user = { id: 'admin', phone: a.phone, admin: !!a.admin, name: a.profile.full_name, role: a.personas ? null : (a.admin ? 'admin' : 'student'), personas: a.personas || null };
      try { sessionStorage.setItem('demo_admin', JSON.stringify(this._user)); } catch {}
    },
    needPersona() { return !!this._user?.personas && !this._user.role; },
    setPersona(p) { Object.assign(this._user, { role: p.role, name: p.name }); try { sessionStorage.setItem('demo_admin', JSON.stringify(this._user)); } catch {} },
    async role() { return this._user?.role || null; },
    myName() { return this._user?.name || ''; },
    async payments(pid) { return demo.payments.filter((x) => x.project_id === pid); },
    async savePayment(row, id) {
      await sleep(150);
      const me = this.myName();
      if (id) Object.assign(demo.payments.find((x) => x.id === id), row, { updated_name: me, updated_at: new Date().toISOString() });
      else demo.payments.push({ id: 'pay' + Date.now(), ...row, created_name: me, created_at: new Date().toISOString(), updated_name: null, updated_at: null });
    },
    async deletePayment(id) { demo.payments = demo.payments.filter((x) => x.id !== id); },
    async staffList() { return demo.staff; },
    async setStaff(phone, name, _nid, on) {
      await sleep(150);
      const ex = demo.staff.find((x) => x.phone === phone && x.full_name === name);
      if (ex?.role === 'admin') throw new Error('IS_ADMIN');
      if (on && !ex) demo.staff.push({ user_id: 'st' + Date.now(), full_name: name, phone, role: 'staff' });
      if (!on) demo.staff = demo.staff.filter((x) => x !== ex);
    },
    async signOut() { this._user = null; try { sessionStorage.removeItem('demo_admin'); } catch {} },
    async saveSession(row, id) {
      const store = window.DEMO_STORE.fresh();
      if (id) Object.assign(store.sessions.find((x) => x.id === id), row);
      else store.sessions.push({ id: 'n' + Date.now(), checkin_open_until: null, info_url: null, ...row });
      if (!window.DEMO_STORE.save()) throw new Error('STORAGE_FULL');
    },
    async deleteSession(id) { const store = window.DEMO_STORE.fresh(); store.sessions = store.sessions.filter((x) => x.id !== id); window.DEMO_STORE.save(); },
    async uploadPoster(_slug, file) { return await resizeImage(file, 1000, 0.8, 'dataurl'); },
    async newsList() { return this._newsSorted(); },
    _newsSorted() { return window.DEMO_STORE.fresh().announcements.slice().sort((a, b) => String(b.published_on).localeCompare(String(a.published_on))); },
    async saveNews(row, id) {
      const store = window.DEMO_STORE.fresh();
      if (id) Object.assign(store.announcements.find((x) => x.id === id), row);
      else store.announcements.push({ id: 'a' + Date.now(), project_id: 'p1', is_published: true, ...row });
      window.DEMO_STORE.save();
    },
    async deleteNews(id) { const store = window.DEMO_STORE.fresh(); store.announcements = store.announcements.filter((x) => x.id !== id); window.DEMO_STORE.save(); },
    async projects() { return demo.projects; },
    async sessions(pid) { return demo.sessions.filter((s) => s.project_id === pid).sort((a, b) => b.session_date.localeCompare(a.session_date)); },
    async students() { return demo.students; },
    async roster() {
      return demo.students.map((x) => ({ email: '', school: '示範大學', department: '企業管理系', birthday: null, address: null, enrolled_at: '2026-09-01', ...x }));
    },
    async projectAttendance() {
      const out = [];
      Object.entries(demo.attendance).forEach(([sid, list]) => {
        const sess = demo.sessions.find((x) => x.id === sid);
        list.forEach((a) => out.push({ ...a, session_id: sid, title: sess?.title || '', session_date: sess?.session_date || '' }));
      });
      // 示範：每位學員給幾筆歷史出席
      demo.students.forEach((st2, i) => { for (let k = 0; k < (i % 4) + 3; k++) out.push({ user_id: st2.user_id, attended_via: k % 3 ? '現場' : '直播', checked_at: `2026-1${k % 2}-0${k + 1}T09:3${k}:00+08:00`, session_id: 'h' + k, title: ['創意思考與提案技巧(上)', '創意思考與提案技巧(下)', '職涯認知與實務(上)', '職涯認知與實務(下)', 'DISC性格特質分析(上)', 'DISC性格特質分析(下)'][k], session_date: ['2026-11-15', '2026-11-15', '2026-11-22', '2026-11-22', '2026-12-06', '2026-12-06'][k] }); });
      return out;
    },
    async handouts(pid) { return demo.handouts.filter((h) => h.project_id === pid); },
    async lessons(pid) { return demo.lessons.filter((l) => l.project_id === pid); },
    async addLesson(row) { demo.lessons.push({ id: 'l' + Date.now(), is_published: true, ...row }); },
    async setLessonPublished(id, on) { demo.lessons.find((l) => l.id === id).is_published = on; },
    async deleteLesson(id) { demo.lessons = demo.lessons.filter((l) => l.id !== id); },
    async uploadHandout(pid, _slug, file, title, lecturer) { await sleep(600); demo.handouts.unshift({ id: 'h' + Date.now(), project_id: pid, title, lecturer, file_size: file.size, is_published: true }); },
    async setHandoutPublished(id, on) { demo.handouts.find((h) => h.id === id).is_published = on; },
    async deleteHandout(id) { demo.handouts = demo.handouts.filter((h) => h.id !== id); },
    async updateStudent(r) {
      await sleep(250);
      const x = demo.students.find((y) => y.user_id === r.p_user);
      if (!x) throw new Error('STUDENT_NOT_FOUND');
      if (demo.students.some((y) => y.phone === r.p_phone && y.user_id !== r.p_user)) throw new Error('PHONE_TAKEN');
      Object.assign(x, { full_name: r.p_full_name, phone: r.p_phone, email: r.p_email || '', school: r.p_school || '', department: r.p_department || '', birthday: r.p_birthday || null, address: r.p_address || null });
      return { user_id: x.user_id };
    },
    async upsertStudent(r) {
      await sleep(150);
      const ex = demo.students.find((x) => x.phone === r.p_phone);
      if (!ex && !r.p_national_id) throw new Error('NATIONAL_ID_REQUIRED');
      const info = Object.fromEntries(Object.entries({ email: r.p_email, school: r.p_school, department: r.p_department }).filter(([, v]) => v));
      if (ex) { Object.assign(ex, { full_name: r.p_full_name }, info); return { created: false, user_id: ex.user_id }; }
      const user_id = 'u' + Date.now() + Math.random();
      demo.students.push({ user_id, full_name: r.p_full_name, phone: r.p_phone, ...info });
      return { created: true, user_id };
    },
    async attendance(sid) { return demo.attendance[sid] || []; },
    async mark(sid, uid, on) {
      if (on) {
        const me = demo.sessions.find((x) => x.id === sid);
        const dup = demo.sessions.some((x) => x.id !== sid && x.session_date === me.session_date && x.title === me.title && (demo.attendance[x.id] || []).some((a) => a.user_id === uid));
        if (dup) throw new Error('ALREADY_OTHER_REGION');
      }
      const list = demo.attendance[sid] = demo.attendance[sid] || [];
      const i = list.findIndex((a) => a.user_id === uid);
      if (on && i < 0) list.push({ user_id: uid, attended_via: '補課', checked_at: new Date().toISOString() });
      if (!on && i >= 0) list.splice(i, 1);
    },
    async open(sid, mins) { const s = demo.sessions.find((x) => x.id === sid); s.checkin_open_until = new Date(Date.now() + mins * 6e4).toISOString(); window.DEMO_STORE.save(); },
    async close(sid) { demo.sessions.find((x) => x.id === sid).checkin_open_until = null; window.DEMO_STORE.save(); },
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
    async signIn(id, password) {
      // 帳號可輸入 Email，或學員帳號的手機號碼
      const email = id.includes('@') ? id : `${normPhone(id)}@${C.LOGIN_EMAIL_DOMAIN || 'student.yang-college.com'}`;
      const { data, error } = await sb.auth.signInWithPassword({ email, password: normPw(password) });
      if (error) throw error; this._user = data.user;
    },
    async signOut() { await sb.auth.signOut(); this._user = null; },
    needPersona() { return false; },
    async role() { return must(await sb.rpc('my_role')) || null; },
    async projects() { return must(await sb.from('projects').select('id,slug,name,tuition_fee,fee_label').eq('portal_enabled', true).order('sort_order')); },
    async payments(pid) {
      const out = []; const size = 1000;
      for (let from = 0; ; from += size) {
        const rows = must(await sb.from('payments').select('id,user_id,project_id,item,amount,paid_on,method,account_last5,note,created_at,updated_at,creator:profiles!payments_created_by_fkey(full_name),editor:profiles!payments_updated_by_fkey(full_name)').eq('project_id', pid).order('paid_on').range(from, from + size - 1));
        rows.forEach((r) => out.push({ ...r, created_name: r.creator ? (r.creator.full_name || '管理員') : '', updated_name: r.editor ? (r.editor.full_name || '管理員') : null }));
        if (rows.length < size) break;
      }
      return out;
    },
    async savePayment(row, id) {
      if (id) must(await sb.from('payments').update(row).eq('id', id));
      else must(await sb.from('payments').insert(row));
    },
    async deletePayment(id) { must(await sb.from('payments').delete().eq('id', id)); },
    async staffList() { return must(await sb.rpc('admin_list_staff')); },
    async setStaff(phone, name, nid, on) { must(await sb.rpc('admin_set_staff', { p_phone: phone, p_full_name: name, p_national_id: nid || null, p_enable: on })); },
    async sessions(pid) { return must(await sb.from('class_sessions').select('id,project_id,session_date,start_time,end_time,title,lecturer,lecturer_title,region,session_type,venue,poster_url,summary,content,signup_url,info_url,is_published,checkin_open_until').eq('project_id', pid).order('session_date', { ascending: false }).order('start_time', { ascending: true })); },
    async saveSession(row, id) {
      if (id) must(await sb.from('class_sessions').update(row).eq('id', id));
      else must(await sb.from('class_sessions').insert(row));
    },
    async deleteSession(id) { must(await sb.from('class_sessions').delete().eq('id', id)); },
    async uploadPoster(slug, file) {
      const blob = await resizeImage(file, 1600, 0.85, 'blob');
      const path = `${slug}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (up.error) throw up.error;
      return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    },
    async newsList(pid) { return must(await sb.from('announcements').select('id,title,url,published_on,is_published').eq('project_id', pid).order('published_on', { ascending: false })); },
    async saveNews(row, id) {
      if (id) must(await sb.from('announcements').update(row).eq('id', id));
      else must(await sb.from('announcements').insert(row));
    },
    async deleteNews(id) { must(await sb.from('announcements').delete().eq('id', id)); },
    async students(pid) {
      const rows = must(await sb.from('enrollments').select('user_id,student_no,status,profiles(full_name,login_phone)').eq('project_id', pid).neq('status', 'paused'));
      return rows.map((r) => ({ user_id: r.user_id, student_no: r.student_no, full_name: r.profiles?.full_name || '(未填姓名)', phone: r.profiles?.login_phone || '' }))
        .sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'zh-Hant'));
    },
    async attendance(sid) { return must(await sb.from('attendance').select('user_id,attended_via,checked_at').eq('session_id', sid)); },
    async upsertStudent(r) { return must(await sb.rpc('admin_upsert_student', r)); },
    async updateStudent(r) { return must(await sb.rpc('admin_update_student', r)); },
    async roster(pid) {
      const rows = must(await sb.from('enrollments').select('user_id,student_no,status,enrolled_at,profiles(full_name,login_phone,email,school,department,birthday,address)').eq('project_id', pid));
      return rows.map((r) => ({ user_id: r.user_id, student_no: r.student_no, status: r.status, enrolled_at: r.enrolled_at, full_name: r.profiles?.full_name || '', phone: r.profiles?.login_phone || '', email: r.profiles?.email || '', school: r.profiles?.school || '', department: r.profiles?.department || '', birthday: r.profiles?.birthday || '', address: r.profiles?.address || '' }));
    },
    async projectAttendance(pid) {
      const out = []; const size = 1000;
      for (let from = 0; ; from += size) {
        const rows = must(await sb.from('attendance').select('user_id,attended_via,checked_at,session_id,class_sessions!inner(project_id,title,session_date)').eq('class_sessions.project_id', pid).range(from, from + size - 1));
        rows.forEach((r) => out.push({ user_id: r.user_id, attended_via: r.attended_via, checked_at: r.checked_at, session_id: r.session_id, title: r.class_sessions.title, session_date: r.class_sessions.session_date }));
        if (rows.length < size) break;
      }
      return out;
    },
    async handouts(pid) { return must(await sb.from('handouts').select('id,project_id,title,lecturer,file_path,file_size,is_published').eq('project_id', pid).order('sort_order').order('created_at', { ascending: false })); },
    async uploadHandout(pid, slug, file, title, lecturer) {
      const path = `${slug}/${crypto.randomUUID()}.pdf`;
      const up = await sb.storage.from('handouts').upload(path, file, { contentType: 'application/pdf', upsert: false });
      if (up.error) throw up.error;
      const ins = await sb.from('handouts').insert({ project_id: pid, title, lecturer: lecturer || null, file_path: path, file_size: file.size });
      if (ins.error) { await sb.storage.from('handouts').remove([path]); throw ins.error; }
    },
    async lessons(pid) { return must(await sb.from('lessons').select('id,project_id,title,description,video_url,is_published,sort_order').eq('project_id', pid).order('sort_order')); },
    async addLesson(row) { must(await sb.from('lessons').insert(row)); },
    async setLessonPublished(id, on) { must(await sb.from('lessons').update({ is_published: on }).eq('id', id)); },
    async deleteLesson(id) { must(await sb.from('lessons').delete().eq('id', id)); },
    async setHandoutPublished(id, on) { must(await sb.from('handouts').update({ is_published: on }).eq('id', id)); },
    async deleteHandout(id) {
      const h = must(await sb.from('handouts').select('file_path').eq('id', id).single());
      must(await sb.from('handouts').delete().eq('id', id));
      await sb.storage.from('handouts').remove([h.file_path]);
    },
    async mark(sid, uid, on) {
      if (on) must(await sb.from('attendance').upsert({ session_id: sid, user_id: uid, attended_via: '補課' }, { onConflict: 'session_id,user_id', ignoreDuplicates: true }));
      else must(await sb.from('attendance').delete().eq('session_id', sid).eq('user_id', uid));
    },
    async open(sid, mins) { must(await sb.rpc('admin_open_checkin', { p_session: sid, p_minutes: mins })); },
    async close(sid) { must(await sb.rpc('admin_close_checkin', { p_session: sid })); },
    async token(sid) { return must(await sb.rpc('admin_checkin_token', { p_session: sid })); }
  };

  // ============ 狀態 ============
  const st = { view: 'sessions', role: null, projects: [], pid: null, sessions: [], sid: null, students: [], att: [], tok: null, filter: '', projector: false };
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
        ${api.user() ? `<div class="user">${st.role ? `<span class="role-tag">${DEMO && api.myName() ? esc(api.myName()) + '｜' : ''}${st.role === 'admin' ? '管理員' : '助教'}</span>` : ''}${DEMO && api.user()?.personas && st.role ? '<button class="btn-ghost" data-act="persona-switch">切換身分</button>' : ''}<button class="btn-ghost" data-act="logout">登出</button></div>` : ''}
      </div></header>
      <main class="wrap" style="padding-bottom:40px">${inner}</main>`;
  }

  // ---------- 登入 ----------
  function viewLogin(msg = '') {
    $app.innerHTML = shell(`<div class="card" style="max-width:460px;margin:28px auto">
      <h1 style="margin:0 0 6px;font-size:24px">行政後台登入</h1>
      <p class="hint" style="margin:0 0 16px">只有管理員和助教帳號可以使用。</p>
      <form class="form" id="f" novalidate>
        <div id="m">${msg}</div>
        <div class="field"><label for="email">帳號（手機號碼或 Email）</label><input id="email" autocomplete="username" required></div>
        <div class="field"><label for="pw">密碼</label><input id="pw" type="password" autocomplete="current-password" required></div>
        <button class="btn btn-primary btn-block" type="submit">登入</button>
        ${DEMO ? '<p class="msg msg-info" style="margin:0">示範模式測試帳號：12345678／0000<br>登入後可選擇楊智為（管理員）、簡郡慧或邱玉珠（助教）</p>' : ''}
      </form></div>`);
    const f = document.getElementById('f');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = f.querySelector('button'); b.disabled = true;
      try {
        await api.signIn(f.email.value.trim(), f.pw.value);
        await afterLogin();
      } catch (err) { document.getElementById('m').innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
    });
  }

  // ---------- 場次列表 ----------
  // 這台電腦選的地區會記住（例如高雄現場的電腦一直停在「高雄」）
  const loadRegion = () => { try { return localStorage.getItem('yc_admin_region') || ''; } catch { return ''; } };
  const saveRegion = (r) => { try { localStorage.setItem('yc_admin_region', r); } catch {} };
  function viewSessions() {
    stopPoll();
    const t = today();
    if (st.region === undefined) st.region = loadRegion();
    const regions = [...new Set([...REGIONS, ...st.sessions.map((x) => x.region).filter(Boolean)])];
    if (st.region && !regions.includes(st.region)) st.region = '';
    const shown = st.sessions.filter((x) => !st.region || x.region === st.region);
    const rows = shown.map((s) => {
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
      ${topToolbar()}
      <div class="seg region-seg" aria-label="地區">
        ${['', ...regions].map((r) => `<button class="${st.region === r ? 'on' : ''}" data-act="region" data-r="${esc(r)}">${r ? esc(r) : '全部地區'}</button>`).join('')}
      </div>
      <h2 class="section-title">選擇要開放報到的場次${st.region ? `（${esc(st.region)}）` : ''}</h2>
      ${rows ? `<div class="list">${rows}</div>` : `<div class="empty">${st.region ? `${esc(st.region)}沒有場次` : '這個專案還沒有場次'}</div>`}
      <p class="hint">要新增或修改課程，請到「課程資訊」。</p>`);
    bindTopToolbar();
  }

  // ---------- 課程資訊（上架課程、最新消息）----------
  const REGIONS = ['台北', '台中', '高雄', '線上直播'];
  const TYPES = ['實務演練', '大師講座', '直播課', '工作坊'];
  const sitePage = (hash) => new URL('./', location.href).href.replace(/[#?].*$/, '') + hash;
  let editing = null;   // 正在編輯的課程（null＝列表）

  async function viewCourses() {
    stopPoll(); st.view = 'courses'; editing = null;
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    await loadSessions();
    const news = await api.newsList(st.pid);
    const proj = st.projects.find((p) => p.id === st.pid);
    const t = today();
    const up = st.sessions.filter((x) => x.session_date >= t).sort((a, b) => (a.session_date + (a.start_time || '')).localeCompare(b.session_date + (b.start_time || '')));
    const past = st.sessions.filter((x) => x.session_date < t).sort((a, b) => b.session_date.localeCompare(a.session_date));
    const row = (x) => {
      const [y, m, d] = x.session_date.split('-');
      return `<button class="row sess-row course-row" data-act="course-edit" data-id="${esc(x.id)}">
        <div class="date"><div class="m">${Number(m)}月</div><div class="d">${Number(d)}</div><div class="y">${esc(y)}</div></div>
        <div class="body"><div class="title">${esc(x.title)}</div>
          <div class="meta">${x.start_time ? `<span>${esc(String(x.start_time).slice(0, 5))}</span>` : ''}${x.lecturer ? `<span>${esc(x.lecturer)}</span>` : ''}${x.region ? `<span>${esc(x.region)}</span>` : ''}</div>
          <div class="meta" style="margin-top:6px">${x.is_published === false ? '<span class="pill pill-gray">未上架</span>' : '<span class="pill pill-green">上架中</span>'}${x.poster_url ? '<span class="pill pill-gray">🖼 有宣傳圖</span>' : ''}${x.content ? '<span class="pill pill-gray">📝 有文案</span>' : ''}</div></div>
        ${x.poster_url ? `<img class="c-thumb" src="${esc(x.poster_url)}" alt="">` : ''}
      </button>`;
    };
    $app.innerHTML = shell(`
      ${topToolbar()}
      <div class="btn-row" style="justify-content:flex-start;margin:4px 0 6px">
        <button class="btn btn-green" data-act="course-new">＋ 新增課程</button>
        <a class="btn btn-line" href="${esc(sitePage('#/p/' + encodeURIComponent(proj?.slug || '')))}" target="_blank" rel="noopener">看前台課程首頁 ↗</a>
      </div>
      <h2 class="section-title">即將開課（${up.length}）</h2>
      ${up.length ? `<div class="list">${up.map(row).join('')}</div>` : '<div class="empty">沒有即將開課的課程</div>'}
      ${past.length ? `<details class="past" style="margin-top:14px"><summary>已結束的課程（${past.length}）</summary><div class="list" style="margin-top:10px">${past.map(row).join('')}</div></details>` : ''}

      <h2 class="section-title">最新消息</h2>
      <form class="card form" id="newsForm">
        <div class="grid grid-2">
          <div class="field"><label for="n_title">標題 *</label><input id="n_title" placeholder="例如：【公告】1/10 台北課程異動"></div>
          <div class="field"><label for="n_url">連結</label><input id="n_url" placeholder="https://…（可留空）"></div>
        </div>
        <div class="field"><label for="n_date">日期</label><input id="n_date" type="date" value="${t}"></div>
        <button class="btn btn-primary btn-block" type="submit">發布消息</button>
      </form>
      <div class="card" style="margin-top:12px">${news.map((n) => `<div class="stu"><div style="min-width:0"><div class="nm">${esc(n.title)}</div>
          <div class="sub">${esc(n.published_on)}${n.url ? '｜有連結' : ''}${n.is_published === false ? '｜已下架' : ''}</div></div>
          <div style="display:flex;gap:6px;flex:0 0 auto">
            <button class="btn btn-line" data-act="news-toggle" data-id="${esc(n.id)}" data-on="${n.is_published === false ? '1' : '0'}">${n.is_published === false ? '上架' : '下架'}</button>
            <button class="btn btn-red" data-act="news-del" data-id="${esc(n.id)}">刪除</button></div></div>`).join('') || '<div class="hint">還沒有消息</div>'}</div>`);
    bindTopToolbar();
    document.getElementById('newsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('n_title').value.trim();
      const url = document.getElementById('n_url').value.trim();
      if (!title) { toast('請填消息標題'); return; }
      if (url && !/^https?:\/\//.test(url)) { toast('連結要以 http:// 或 https:// 開頭'); return; }
      try { await api.saveNews({ project_id: st.pid, title, url: url || null, published_on: document.getElementById('n_date').value || today() }); toast('已發布'); await viewCourses(); }
      catch (err) { toast(errText(err)); }
    });
  }

  function courseEditor(x) {
    const v = (k) => esc(x?.[k] ?? '');
    const isNew = !x;
    editing = { id: x?.id || null, poster_url: x?.poster_url || null };
    const proj = st.projects.find((p) => p.id === st.pid);
    $app.innerHTML = shell(`
      <div class="toolbar"><button class="link-btn" data-act="view-courses">← 回到課程列表</button></div>
      <h1 style="font-size:24px;margin:4px 0 14px">${isNew ? '新增課程' : '編輯課程'}</h1>
      <form class="form" id="cForm" novalidate>
        <div id="cMsg" role="alert"></div>
        <div class="grid grid-2 editor">
          <div class="card form">
            <h3 class="ed-h">基本資料</h3>
            <label class="switch"><input type="checkbox" id="c_pub" ${x?.is_published === false ? '' : 'checked'}> 上架（前台看得到）</label>
            <div class="field"><label for="c_title">課程名稱 *</label><input id="c_title" value="${v('title')}" placeholder="例如：台上表達實務技巧(上)"></div>
            <div class="field"><label for="c_summary">一句話簡介</label><input id="c_summary" value="${v('summary')}" maxlength="60" placeholder="顯示在課程表上，60 字內"></div>
            <div class="field"><label for="c_date">日期 *</label><input id="c_date" type="date" value="${v('session_date') || today()}"></div>
            <div class="grid grid-2">
              <div class="field"><label for="c_start">開始時間</label><input id="c_start" type="time" value="${esc(String(x?.start_time || '09:30').slice(0, 5))}"></div>
              <div class="field"><label for="c_end">結束時間</label><input id="c_end" type="time" value="${esc(String(x?.end_time || '').slice(0, 5))}"></div>
            </div>
            <div class="grid grid-2">
              <div class="field"><label for="c_region">地區</label><select id="c_region">${REGIONS.map((r) => `<option ${((x?.region) || '台北') === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
              <div class="field"><label for="c_type">活動類型</label><input id="c_type" list="typeList" value="${v('session_type') || '實務演練'}"><datalist id="typeList">${TYPES.map((t2) => `<option value="${t2}">`).join('')}</datalist></div>
            </div>
            <div class="field"><label for="c_venue">上課地點</label><input id="c_venue" value="${v('venue')}" placeholder="例如：台北市中正區○○路○號 3F 教室"></div>
            <h3 class="ed-h">講師</h3>
            <div class="grid grid-2">
              <div class="field"><label for="c_lect">講師名稱</label><input id="c_lect" value="${v('lecturer')}" placeholder="例如：王東明 老師"></div>
              <div class="field"><label for="c_ltitle">講師頭銜</label><input id="c_ltitle" value="${v('lecturer_title')}" placeholder="例如：京城創藝 創意行銷總監"></div>
            </div>
            <h3 class="ed-h">連結</h3>
            <div class="field"><label for="c_signup">報名連結</label><input id="c_signup" value="${v('signup_url')}" placeholder="https://…（留空＝使用預設報名頁）"></div>
            <div class="field"><label for="c_info">詳細介紹連結</label><input id="c_info" value="${v('info_url')}" placeholder="https://…（可留空）"></div>
          </div>
          <div class="card form">
            <h3 class="ed-h">宣傳圖片</h3>
            <div id="posterBox">${posterPreview(editing.poster_url)}</div>
            <input id="c_poster" type="file" accept="image/jpeg,image/png,image/webp" style="padding:10px;border:1.5px dashed #cfd0dc;border-radius:12px">
            <p class="hint" style="margin:0">JPG／PNG／WebP，會自動壓縮。建議橫式 1200×630 或直式海報。</p>
            <h3 class="ed-h">行銷文案</h3>
            <textarea id="c_content" rows="14" class="ed-text" placeholder="課程特色、你會學到什麼、適合誰…&#10;&#10;空一行＝分段；**文字**＝粗體；網址會自動變成連結">${v('content')}</textarea>
          </div>
        </div>
        <div class="ed-actions">
          <button class="btn btn-green" type="submit">${isNew ? '新增並儲存' : '儲存變更'}</button>
          ${isNew ? '' : `<a class="btn btn-line" href="${esc(sitePage('#/p/' + encodeURIComponent(proj?.slug || '') + '/course/' + encodeURIComponent(x.id)))}" target="_blank" rel="noopener">預覽前台 ↗</a>
          <button class="btn btn-red" type="button" data-act="course-del" data-id="${esc(x.id)}">刪除課程</button>`}
        </div>
      </form>`);
    document.getElementById('c_poster').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const box = document.getElementById('posterBox');
      if (f.size > 15 * 1048576) { toast('圖片太大（超過 15MB）'); return; }
      box.innerHTML = '<div class="hint">圖片處理中…</div>';
      try { editing.poster_url = await api.uploadPoster(proj?.slug || 'aitc', f); box.innerHTML = posterPreview(editing.poster_url); }
      catch (err) { box.innerHTML = posterPreview(editing.poster_url); toast(errText(err)); }
      e.target.value = '';
    });
    document.getElementById('cForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const g = (id) => document.getElementById(id).value.trim();
      const m = document.getElementById('cMsg');
      const urlOk = (u) => !u || /^https?:\/\//.test(u);
      if (!g('c_title')) { m.innerHTML = '<div class="msg msg-err">課程名稱必填</div>'; window.scrollTo(0, 0); return; }
      if (!g('c_date')) { m.innerHTML = '<div class="msg msg-err">日期必填</div>'; window.scrollTo(0, 0); return; }
      if (!urlOk(g('c_signup')) || !urlOk(g('c_info'))) { m.innerHTML = '<div class="msg msg-err">連結要以 http:// 或 https:// 開頭</div>'; window.scrollTo(0, 0); return; }
      const row = {
        project_id: st.pid, is_published: document.getElementById('c_pub').checked,
        title: g('c_title'), summary: g('c_summary') || null, session_date: g('c_date'),
        start_time: g('c_start') || null, end_time: g('c_end') || null, region: g('c_region'), session_type: g('c_type') || null,
        venue: g('c_venue') || null, lecturer: g('c_lect') || null, lecturer_title: g('c_ltitle') || null,
        signup_url: g('c_signup') || null, info_url: g('c_info') || null,
        poster_url: editing.poster_url || null, content: document.getElementById('c_content').value.trim() || null
      };
      const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
      try { await api.saveSession(row, editing.id); toast(editing.id ? '已儲存' : '已新增課程'); await viewCourses(); }
      catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; window.scrollTo(0, 0); }
    });
    window.scrollTo(0, 0);
  }
  const posterPreview = (u) => (u ? `<img class="poster-prev" src="${esc(u)}" alt="宣傳圖片預覽"><button type="button" class="link-btn" data-act="poster-rm">移除圖片</button>` : '<div class="poster-empty">尚未上傳宣傳圖片</div>');

  function topToolbar() {
    return `<div class="toolbar">
        <select id="proj" aria-label="專案">${st.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === st.pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <div class="seg">
          <button class="${st.view === 'courses' ? 'on' : ''}" data-act="view-courses">課程資訊</button>
          <button class="${st.view === 'sessions' ? 'on' : ''}" data-act="view-sessions">場次報到</button>
          <button class="${st.view === 'students' ? 'on' : ''}" data-act="view-students">學員管理</button>
          <button class="${st.view === 'payments' ? 'on' : ''}" data-act="view-payments">繳費管理</button>
          <button class="${st.view === 'handouts' ? 'on' : ''}" data-act="view-handouts">電子講義</button>
          <button class="${st.view === 'lessons' ? 'on' : ''}" data-act="view-lessons">線上課程</button>
        </div>
      </div>`;
  }
  function bindTopToolbar() {
    document.getElementById('proj').addEventListener('change', async (e) => {
      st.pid = e.target.value;
      if (st.view === 'courses') { await viewCourses(); } else if (st.view === 'payments') { await viewPayments(); } else if (st.view === 'students') { await viewStudents(); } else if (st.view === 'handouts') { await viewHandouts(); } else if (st.view === 'lessons') { await viewLessons(); } else { await loadSessions(); viewSessions(); }
    });
  }

  // ---------- 學員管理 ----------
  const CSV_COLS = ['手機', '身分證字號', '姓名', 'Email', '學校', '科系', '生日', '地址'];
  function toRpcRow(c, slug) {
    const bd = String(c[6] || '').trim().replace(/[/.]/g, '-');
    return {
      p_phone: normPhone(c[0]), p_national_id: String(c[1] || '').trim().toUpperCase(), p_full_name: String(c[2] || '').trim(),
      p_email: c[3] || null, p_school: c[4] || null, p_department: c[5] || null,
      p_birthday: /^\d{4}-\d{1,2}-\d{1,2}$/.test(bd) ? bd : null, p_address: c[7] || null,
      p_project_slug: slug, p_student_no: null
    };
  }

  // ---------- CSV 批次匯入 ----------
  // 標題名稱對照（欄位順序可以隨意，認得常見寫法）
  const CSV_ALIASES = {
    手機: ['手機', '手機號碼', '電話', '行動電話', 'phone', 'mobile'],
    身分證字號: ['身分證字號', '身分證', '身份證字號', '身份證', '密碼', 'id'],
    姓名: ['姓名', '名字', 'name'],
    Email: ['email', 'e-mail', '電子郵件', '信箱'],
    學校: ['學校', 'school'],
    科系: ['科系', '系所', '系別', 'department'],
    生日: ['生日', '出生日期', 'birthday'],
    地址: ['地址', '通訊地址', 'address']
  };
  const TEMPLATE_ROWS = [
    ['0912345678', 'A123456789', '範例-王小明', 'ming@example.com', '國立台灣大學', '資訊管理學系', '2004-05-20', '台北市大安區羅斯福路四段1號'],
    ['0987654321', 'B223456789', '範例-林小美', '', '國立清華大學', '教育學系', '2005/3/8', '']
  ];

  // 解析 CSV（支援雙引號、欄位內逗號與換行；也接受 Excel 直接複製貼上的 Tab 分隔）
  function parseDelimited(text) {
    text = text.replace(/^\ufeff/, '');
    const firstLine = text.split(/\r?\n/, 1)[0] || '';
    const delim = firstLine.includes('\t') ? '\t' : (firstLine.split(';').length > firstLine.split(',').length ? ';' : ',');
    const rows = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
  }

  // Excel（台灣版 Windows）存的 CSV 常是 Big5，先試 UTF-8，不行就用 Big5
  async function readCsvFile(file) {
    const buf = await file.arrayBuffer();
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch { return new TextDecoder('big5').decode(buf); }
  }

  // 依標題列對應欄位；沒有標題列就照範本的欄位順序
  function mapCsvRows(rows) {
    if (!rows.length) return { data: [], hasHeader: false, missing: [] };
    const norm = (h) => String(h).toLowerCase().replace(/[\s*＊()（）]/g, '');
    const head = rows[0].map(norm);
    const idx = {};
    Object.entries(CSV_ALIASES).forEach(([key, names]) => {
      const i = head.findIndex((h) => names.some((n) => h === norm(n)));
      if (i >= 0) idx[key] = i;
    });
    const hasHeader = idx.手機 !== undefined || idx.姓名 !== undefined;
    const pick = (r) => CSV_COLS.map((k, pos) => (hasHeader ? (idx[k] !== undefined ? r[idx[k]] : '') : r[pos]) || '');
    const missing = hasHeader ? ['手機', '姓名'].filter((k) => idx[k] === undefined) : [];
    return { data: (hasHeader ? rows.slice(1) : rows).map(pick), hasHeader, missing };
  }

  // 每一列先檢查，匯入前給人看
  function checkImportRows(data, slug) {
    const seen = new Map();
    return data.map((c, i) => {
      const r = toRpcRow(c, slug);
      const line = i + 2;
      let err = '';
      if (/^範例/.test(r.p_full_name)) err = 'SKIP';
      else if (!r.p_full_name) err = '姓名必填';
      else if (!/^09\d{8}$/.test(r.p_phone)) err = `手機號碼格式不對（${c[0] || '空白'}）`;
      else if (r.p_national_id && !/^[A-Z][0-9A-D]\d{8}$/.test(r.p_national_id)) err = '身分證字號格式不對';
      else if (c[6] && !r.p_birthday) err = `生日格式看不懂（${c[6]}），請用 2004-05-20`;
      else if (seen.has(r.p_phone)) err = `手機號碼和第 ${seen.get(r.p_phone)} 列重複`;
      if (!err) seen.set(r.p_phone, line);
      return { line, cols: c, row: r, err };
    });
  }

  function previewHtml(items) {
    const good = items.filter((x) => !x.err), bad = items.filter((x) => x.err && x.err !== 'SKIP'), skip = items.filter((x) => x.err === 'SKIP');
    return `<div class="imp-sum">
        <span class="pill pill-green">可匯入 ${good.length} 筆</span>
        ${bad.length ? `<span class="pill pill-red">有問題 ${bad.length} 筆</span>` : ''}
        ${skip.length ? `<span class="pill pill-gray">範例列略過 ${skip.length} 筆</span>` : ''}
      </div>
      <div class="imp-table-wrap"><table class="imp-table">
        <thead><tr><th>列</th><th>姓名</th><th>手機</th><th>身分證</th><th>學校／科系</th><th>狀態</th></tr></thead>
        <tbody>${items.slice(0, 300).map((x) => `<tr class="${x.err === 'SKIP' ? 'skip' : x.err ? 'bad' : ''}">
          <td>${x.line}</td><td>${esc(x.row.p_full_name || '—')}</td><td>${esc(x.row.p_phone || '—')}</td>
          <td>${x.row.p_national_id ? esc(x.row.p_national_id.slice(0, 2)) + '＊＊＊＊＊' + esc(x.row.p_national_id.slice(-2)) : '<span class="hint">不改密碼</span>'}</td>
          <td>${esc([x.row.p_school, x.row.p_department].filter(Boolean).join(' ') || '—')}</td>
          <td>${x.err === 'SKIP' ? '範例，略過' : x.err ? `⚠ ${esc(x.err)}` : '✓'}</td></tr>`).join('')}</tbody>
      </table></div>
      ${items.length > 300 ? `<p class="hint">只顯示前 300 列，共 ${items.length} 列。</p>` : ''}
      <p class="hint" style="margin:6px 0 0">同一支手機已經是學員的話，會更新他的資料；身分證字號留空就不會改密碼。</p>
      <div class="btn-row" style="justify-content:flex-start;margin-top:10px">
        <button type="button" class="btn btn-green" data-act="imp-go" ${good.length ? '' : 'disabled'}>確認匯入 ${good.length} 筆${bad.length ? '（有問題的先略過）' : ''}</button>
        <button type="button" class="btn btn-line" data-act="imp-cancel">取消</button>
      </div>`;
  }

  let pendingImport = null;   // { items, slug }

  async function runImport() {
    const { items, slug } = pendingImport;
    const out = document.getElementById('bulkMsg');
    const todo = items.filter((x) => !x.err);
    const fails = items.filter((x) => x.err && x.err !== 'SKIP').map((x) => ({ ...x }));
    let ok = 0, created = 0;
    document.getElementById('impPreview').innerHTML = '';
    for (let i = 0; i < todo.length; i++) {
      out.innerHTML = `<div class="msg msg-info">匯入中… ${i + 1} / ${todo.length}（請勿關閉頁面）</div>`;
      try { const r = await api.upsertStudent(todo[i].row); ok++; if (r?.created) created++; }
      catch (err) { fails.push({ ...todo[i], err: errText(err) }); }
    }
    pendingImport = null;
    st.lastImportFails = fails;
    await viewStudents();
    document.getElementById('bulkMsg').innerHTML = `<div class="msg ${fails.length ? 'msg-err' : 'msg-ok'}">
      匯入完成：成功 ${ok} 筆（新增 ${created}、更新 ${ok - created}）${fails.length ? `，失敗 ${fails.length} 筆` : ''}
      ${fails.length ? `<div style="margin-top:6px">${fails.slice(0, 20).map((x) => `第 ${x.line} 列（${esc(x.row.p_full_name || x.cols[0] || '')}）：${esc(x.err)}`).join('<br>')}${fails.length > 20 ? '<br>…' : ''}</div>
        <button type="button" class="btn btn-line" style="margin-top:10px" data-act="imp-fails">⬇ 下載失敗清單 CSV（修正後可再上傳）</button>` : ''}</div>`;
  }

  async function viewStudents() {
    stopPoll(); st.view = 'students';
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    await loadPeople();
    const proj = st.projects.find((p) => p.id === st.pid);
    $app.innerHTML = shell(`
      ${topToolbar()}
      <div class="grid grid-2">
        <div>
          <h2 class="section-title">新增／更新學員</h2>
          <form class="card form" id="stuForm" autocomplete="off">
            <div id="stuMsg" role="alert"></div>
            <div class="grid grid-2">
              <div class="field"><label for="s_phone">手機號碼（登入帳號）*</label><input id="s_phone" type="tel" inputmode="numeric" placeholder="09xxxxxxxx"></div>
              <div class="field"><label for="s_id">身分證字號（初始密碼）</label><input id="s_id" autocapitalize="characters" autocomplete="off" placeholder="新學員必填"></div>
            </div>
            <div class="field"><label for="s_name">姓名 *</label><input id="s_name"></div>
            <div class="field"><label for="s_email">Email</label><input id="s_email" type="email"></div>
            <div class="grid grid-2">
              <div class="field"><label for="s_school">學校</label><input id="s_school"></div>
              <div class="field"><label for="s_dept">科系</label><input id="s_dept"></div>
            </div>
            <div class="grid grid-2">
              <div class="field"><label for="s_bd">生日</label><input id="s_bd" type="date"></div>
              <div class="field"><label for="s_addr">地址</label><input id="s_addr"></div>
            </div>
            <details class="pay-first"><summary>同時登記繳費（選填）</summary>
              ${payFields(null, 's')}
            </details>
            <p class="hint" style="margin:0">同一支手機已存在時會更新資料；身分證字號留空就不會改密碼。</p>
            <button class="btn btn-green btn-block" type="submit">儲存學員</button>
          </form>

          <h2 class="section-title">批次匯入</h2>
          <form class="card form" id="bulkForm">
            <ol class="imp-steps">
              <li>下載範本，用 Excel 或 Google 試算表填好（<strong>手機、姓名</strong>必填，新學員要填<strong>身分證字號</strong>當初始密碼）</li>
              <li>存成 CSV 後上傳，先預覽檢查，確認後再匯入</li>
            </ol>
            <button type="button" class="btn btn-line btn-block" data-act="csv-template">⬇ 下載學員匯入範本 CSV</button>
            <label class="imp-drop" id="impDrop">
              <input type="file" id="impFile" accept=".csv,text/csv,.txt">
              <span class="imp-ic" aria-hidden="true">📄</span>
              <span><strong>選擇 CSV 檔案</strong><br><span class="hint">或把檔案拖曳到這裡</span></span>
            </label>
            <details class="imp-paste"><summary>或從 Excel 直接複製貼上</summary>
              <textarea id="bulk" rows="6" placeholder="連同標題列一起複製貼上即可"></textarea>
              <button type="button" class="btn btn-line btn-block" data-act="imp-paste" style="margin-top:8px">預覽貼上的資料</button>
            </details>
            <div id="bulkMsg"></div>
            <div id="impPreview"></div>
            <p class="hint" style="margin:0">欄位：${CSV_COLS.join('、')}。有標題列時順序不拘；Excel 存成「CSV」或「CSV UTF-8」都可以。名字以「範例」開頭的列會自動略過。</p>
          </form>
        </div>
        <div>
          <h2 class="section-title">學員查詢（${st.roster.length} 人）</h2>
          <div class="btn-row" style="justify-content:flex-start;margin-bottom:10px">
            <button class="btn btn-line" data-act="csv-roster">⬇ 匯出學員名單 CSV</button>
            <button class="btn btn-line" data-act="csv-att">⬇ 匯出出席明細 CSV</button>
          </div>
          <input class="stu-search" id="rq" placeholder="搜尋姓名、手機、學校、科系">
          <div class="card" id="rosterList"></div>
          <div id="stuDetail"></div>
        </div>
      </div>`);
    bindTopToolbar();
    const rq = document.getElementById('rq');
    const drawRoster = () => {
      const q = rq.value.trim().toLowerCase();
      const list = st.roster.filter((x) => !q || [x.full_name, x.phone, x.school, x.department].join(' ').toLowerCase().includes(q));
      document.getElementById('rosterList').innerHTML = list.slice(0, 200).map((x) => `<button class="stu stu-btn" data-act="stu-detail" data-uid="${esc(x.user_id)}">
          <div><div class="nm">${esc(x.full_name || '(未填姓名)')}</div><div class="sub">${esc(x.phone)}${x.school ? '｜' + esc(x.school) : ''}${x.department ? ' ' + esc(x.department) : ''}</div></div>
          <span class="pills">${payPill(x.user_id)}<span class="pill pill-green">${x.count} 堂</span></span></button>`).join('') || '<div class="hint">沒有符合的學員</div>';
    };
    rq.addEventListener('input', drawRoster); drawRoster();
    bindPayFields('s', null);
    const slug = proj?.slug || 'aitc';
    document.getElementById('stuForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      const m = document.getElementById('stuMsg');
      const row = toRpcRow([v('s_phone'), v('s_id'), v('s_name'), v('s_email'), v('s_school'), v('s_dept'), v('s_bd'), v('s_addr')], slug);
      if (!/^09\d{8}$/.test(row.p_phone)) { m.innerHTML = '<div class="msg msg-err">手機號碼格式不對（09 開頭共 10 碼）</div>'; return; }
      if (!row.p_full_name) { m.innerHTML = '<div class="msg msg-err">姓名必填</div>'; return; }
      const pay = readPayFields('s');
      if (pay.error) { m.innerHTML = `<div class="msg msg-err">${esc(pay.error)}</div>`; return; }
      const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
      try {
        const r = await api.upsertStudent(row);
        if (pay.row) {
          try { await api.savePayment({ ...pay.row, user_id: r.user_id, project_id: st.pid }); }
          catch (err2) { toast('學員已儲存，但繳費登記失敗：' + errText(err2)); await viewStudents(); return; }
        }
        toast((r.created ? '已新增學員' : '已更新學員資料') + (pay.row ? '，並登記繳費' : ''));
        await viewStudents();
      } catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
    });
    const startPreview = (text, source) => {
      const out = document.getElementById('bulkMsg');
      const { data, hasHeader, missing } = mapCsvRows(parseDelimited(text));
      if (missing.length) { out.innerHTML = `<div class="msg msg-err">${esc(source)}的標題列找不到「${missing.join('、')}」欄位，請用範本的標題。</div>`; return; }
      if (!data.length) { out.innerHTML = `<div class="msg msg-err">${esc(source)}裡沒有學員資料。</div>`; return; }
      if (data.length > 2000) { out.innerHTML = '<div class="msg msg-err">一次最多匯入 2000 筆，請分批上傳。</div>'; return; }
      pendingImport = { items: checkImportRows(data, slug), slug };
      out.innerHTML = `<div class="msg msg-info">已讀取${esc(source)}：${data.length} 列${hasHeader ? '' : '（沒有標題列，照範本欄位順序讀取）'}，請確認下方預覽。</div>`;
      document.getElementById('impPreview').innerHTML = previewHtml(pendingImport.items);
      document.getElementById('impPreview').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const loadFile = async (f) => {
      if (!f) return;
      if (f.size > 5 * 1048576) { document.getElementById('bulkMsg').innerHTML = '<div class="msg msg-err">檔案太大（超過 5MB）</div>'; return; }
      if (/\.xlsx?$/i.test(f.name)) { document.getElementById('bulkMsg').innerHTML = '<div class="msg msg-err">這是 Excel 檔，請在 Excel 選「另存新檔」→ 檔案類型選「CSV UTF-8」再上傳。</div>'; return; }
      try { startPreview(await readCsvFile(f), `「${f.name}」`); }
      catch (err) { document.getElementById('bulkMsg').innerHTML = `<div class="msg msg-err">讀不到檔案：${esc(errText(err))}</div>`; }
    };
    document.getElementById('impFile').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
    const drop = document.getElementById('impDrop');
    ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
    drop.addEventListener('drop', (e) => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });
    document.getElementById('bulkForm').addEventListener('submit', (e) => e.preventDefault());
    st._pastePreview = () => {
      const t = document.getElementById('bulk').value;
      if (!t.trim()) { toast('請先貼上資料'); return; }
      startPreview(t, '貼上的資料');
    };
  }

  function showStudentDetail(uid) {
    const x = st.roster.find((r) => r.user_id === uid); if (!x) return;
    st.detailUid = uid;
    const list = st.projAtt.filter((a) => a.user_id === uid).sort((a, b) => String(b.session_date).localeCompare(String(a.session_date)));
    const kv = [['姓名', x.full_name], ['手機（帳號）', x.phone], ['Email', x.email], ['學校', x.school], ['科系', x.department], ['生日', x.birthday], ['地址', x.address], ['加入日期', x.enrolled_at]];
    const el = document.getElementById('stuDetail');
    const p = paySummary(uid);
    const pays = st.payments.filter((y) => y.user_id === uid).sort((a, b) => String(b.paid_on).localeCompare(String(a.paid_on)));
    const req = st.projects.find((y) => y.id === st.pid)?.required_sessions;
    el.innerHTML = `<div class="card" style="margin-top:14px;border-top:6px solid var(--purple-500)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="margin:0;font-size:20px">${esc(x.full_name)}</h3>
        <button class="link-btn" data-act="stu-close">關閉</button></div>
      <div class="sum-row">
        <div class="sum-box"><div class="k">繳費狀況</div><div class="v">${payPill(uid)}</div><div class="s">已繳 ${money(p.paid)}${p.fee ? `／應繳 ${money(p.fee)}` : ''}</div></div>
        <div class="sum-box"><div class="k">上課狀況</div><div class="v"><strong>${list.length}</strong> 堂</div><div class="s">${req ? `結業需 ${req} 堂` : (list[0] ? `最近：${esc(list[0].session_date)}` : '尚未上課')}</div></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 6px"><h4 style="margin:0">繳費紀錄</h4>
        <button class="btn btn-green btn-sm" data-act="pay-new" data-uid="${esc(uid)}">＋ 登記繳費</button></div>
      ${pays.map(payRow).join('') || '<div class="hint">尚無繳費紀錄</div>'}
      <div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 6px"><h4 style="margin:0">基本資料</h4>
        <button class="btn btn-line btn-sm" data-act="stu-edit" data-uid="${esc(uid)}">✏️ 編輯資料</button></div>
      <div id="stuInfo"><div class="kv">${kv.map(([k, v]) => `<div class="item"><span class="k">${k}</span><span class="v">${esc(v || '—')}</span></div>`).join('')}</div></div>
      <h4 style="margin:16px 0 6px">上課紀錄</h4>
      ${list.map((a) => `<div class="stu"><div><div class="nm" style="font-weight:600">${esc(a.title)}</div><div class="sub">${esc(a.session_date)}｜${esc(a.attended_via)}</div></div></div>`).join('') || '<div class="hint">尚無出席紀錄</div>'}
    </div>`;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function studentEditForm(uid) {
    const x = st.roster.find((r) => r.user_id === uid); if (!x) return;
    const box = document.getElementById('stuInfo');
    const v = (k) => esc(x[k] || '');
    box.innerHTML = `<form class="form stu-edit" id="seForm" novalidate>
      <div id="seMsg" role="alert"></div>
      <div class="field"><label for="se_name">姓名 *</label><input id="se_name" value="${v('full_name')}"></div>
      <div class="field"><label for="se_phone">手機（登入帳號）*</label><input id="se_phone" type="tel" inputmode="numeric" value="${v('phone')}">
        <div class="hint" style="margin-top:4px">改手機＝改登入帳號，學員之後要用新手機登入</div></div>
      <div class="field"><label for="se_email">Email</label><input id="se_email" type="email" value="${v('email')}"></div>
      <div class="grid grid-2">
        <div class="field"><label for="se_school">學校</label><input id="se_school" value="${v('school')}"></div>
        <div class="field"><label for="se_dept">科系</label><input id="se_dept" value="${v('department')}"></div>
      </div>
      <div class="field"><label for="se_bd">生日</label><input id="se_bd" type="date" value="${v('birthday')}"></div>
      <div class="field"><label for="se_addr">地址</label><input id="se_addr" value="${v('address')}"></div>
      <details class="se-pw"><summary>重設密碼（選填）</summary>
        <div class="field" style="margin-top:8px"><label for="se_pw">新密碼</label><input id="se_pw" autocomplete="off" autocapitalize="characters" placeholder="例如學員的身分證字號；留空＝不改">
        <div class="hint" style="margin-top:4px">學員忘記密碼時使用，至少 6 個字元</div></div>
      </details>
      <div class="btn-row" style="justify-content:flex-start">
        <button class="btn btn-green" type="submit">儲存修改</button>
        <button class="btn btn-line" type="button" data-act="stu-edit-cancel" data-uid="${esc(uid)}">取消</button>
      </div>
    </form>`;
    document.getElementById('se_name').focus();
    document.getElementById('seForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const g = (id) => document.getElementById(id).value.trim();
      const m = document.getElementById('seMsg');
      const phone = normPhone(g('se_phone'));
      const pw = normPw(g('se_pw'));
      if (!g('se_name')) { m.innerHTML = '<div class="msg msg-err">姓名必填</div>'; return; }
      if (!/^09\d{8}$/.test(phone) && !(DEMO && phone === x.phone)) { m.innerHTML = '<div class="msg msg-err">手機號碼格式不對（09 開頭共 10 碼）</div>'; return; }
      if (g('se_email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g('se_email'))) { m.innerHTML = '<div class="msg msg-err">Email 格式不對</div>'; return; }
      if (pw && pw.length < 6) { m.innerHTML = '<div class="msg msg-err">新密碼至少 6 個字元</div>'; return; }
      if (phone !== x.phone && !window.confirm(`確定把 ${x.full_name} 的手機（登入帳號）從 ${x.phone} 改成 ${phone} 嗎？\n學員之後要用新手機登入。`)) return;
      const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
      try {
        await api.updateStudent({ p_user: uid, p_phone: phone, p_full_name: g('se_name'), p_email: g('se_email') || null, p_school: g('se_school') || null,
          p_department: g('se_dept') || null, p_birthday: g('se_bd') || null, p_address: g('se_addr') || null, p_reset_password: pw || null });
        toast('已儲存學員資料' + (pw ? '，並重設密碼' : ''));
        await refreshPeopleView(uid);
      } catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
    });
  }

  function downloadCsv(name, header, rows) {
    const cell = (v) => { const t = String(v ?? ''); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const csv = '\ufeff' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const stamp = () => today().replace(/-/g, '');

  // ---------- 繳費 ----------
  const PAY_ITEMS = ['訂金', '尾款', '全額', '其他'];
  const PAY_METHODS = ['匯款', '現金', '刷卡', '其他'];
  const DEPOSIT = 300;
  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US');
  const curFee = () => st.projects.find((p) => p.id === st.pid)?.tuition_fee || null;

  // 學員名單＋出席＋繳費（學員管理、繳費管理共用）
  async function loadPeople() {
    const [roster, att, pays] = await Promise.all([api.roster(st.pid), api.projectAttendance(st.pid), api.payments(st.pid)]);
    st.roster = roster; st.projAtt = att; st.payments = pays;
    const cnt = {}; att.forEach((a) => { cnt[a.user_id] = (cnt[a.user_id] || 0) + 1; });
    st.roster.forEach((r) => { r.count = cnt[r.user_id] || 0; });
    st.roster.sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'zh-Hant'));
  }

  function paySummary(uid) {
    const list = st.payments.filter((x) => x.user_id === uid);
    const paid = list.reduce((n, x) => n + Number(x.amount || 0), 0);
    const fee = curFee();
    let status = 'none';
    if (paid > 0) status = !fee ? 'partial' : paid > fee ? 'over' : paid === fee ? 'done' : 'partial';
    const last = list.map((x) => x.paid_on).sort().pop() || null;
    return { paid, fee, owe: fee ? Math.max(0, fee - paid) : 0, status, count: list.length, last, depositOnly: list.length > 0 && list.every((x) => x.item === '訂金') };
  }
  function payPill(uid) {
    const p = paySummary(uid);
    if (p.status === 'none') return '<span class="pill pill-red">未繳費</span>';
    if (p.status === 'done') return '<span class="pill pill-green">已繳清</span>';
    if (p.status === 'over') return `<span class="pill pill-blue">溢繳 ${money(p.paid - p.fee)}</span>`;
    if (!p.fee) return `<span class="pill pill-gray">已繳 ${money(p.paid)}</span>`;
    return `<span class="pill pill-orange">${p.depositOnly ? '已付訂金・' : ''}欠 ${money(p.owe)}</span>`;
  }
  function payRow(y) {
    const by = `${y.created_name ? '登記：' + esc(y.created_name) : ''}${y.updated_name ? `｜修改：${esc(y.updated_name)} ${esc(new Date(y.updated_at).toLocaleDateString('zh-TW'))}` : ''}`;
    return `<div class="stu pay-row"><div style="min-width:0">
        <div class="nm">${esc(y.item)} ${money(y.amount)}</div>
        <div class="sub">${esc(y.paid_on)}｜${esc(y.method)}${y.account_last5 ? `（後五碼 ${esc(y.account_last5)}）` : ''}${y.note ? '｜' + esc(y.note) : ''}</div>
        ${by ? `<div class="sub">${by}</div>` : ''}</div>
      <div style="display:flex;gap:6px;flex:0 0 auto">
        <button class="btn btn-line" data-act="pay-edit" data-id="${esc(y.id)}">修改</button>
        <button class="btn btn-red" data-act="pay-del" data-id="${esc(y.id)}">刪除</button>
      </div></div>`;
  }

  // 繳費欄位（新增學員表單、登記繳費視窗共用）；k＝欄位 id 前綴
  function payFields(y, k) {
    const sel = (id, opts, v) => `<select id="${k}_${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    return `<div class="grid grid-2">
        <div class="field"><label for="${k}_item">項目</label>${sel('item', PAY_ITEMS, y?.item || '訂金')}</div>
        <div class="field"><label for="${k}_amt">金額（元）</label><input id="${k}_amt" type="number" inputmode="numeric" min="1" step="1" value="${y ? esc(y.amount) : ''}" placeholder="${k === 's' ? '留空＝不登記繳費' : ''}"></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label for="${k}_date">繳費日期</label><input id="${k}_date" type="date" value="${esc(y?.paid_on || today())}"></div>
        <div class="field"><label for="${k}_method">付款方式</label>${sel('method', PAY_METHODS, y?.method || '匯款')}</div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label for="${k}_last5">匯款帳號後五碼</label><input id="${k}_last5" inputmode="numeric" maxlength="5" value="${esc(y?.account_last5 || '')}"></div>
        <div class="field"><label for="${k}_note">備註</label><input id="${k}_note" value="${esc(y?.note || '')}" placeholder="例如：早鳥、分期第 2 期"></div>
      </div>`;
  }
  // 選項目時自動帶金額：訂金 300、尾款＝尚欠、全額＝應繳（自己改過金額就不再自動帶）
  function bindPayFields(k, uid) {
    const item = document.getElementById(k + '_item'); const amt = document.getElementById(k + '_amt');
    if (!item) return;
    let touched = !!amt.value;
    amt.addEventListener('input', () => { touched = true; });
    item.addEventListener('change', () => {
      if (touched && amt.value) return;
      const u = typeof uid === 'function' ? uid() : uid;
      const fee = curFee(); const owe = u ? paySummary(u).owe : fee;
      const v = { 訂金: DEPOSIT, 尾款: owe || '', 全額: fee || '' }[item.value];
      amt.value = v ?? ''; touched = false;
    });
    if (k !== 's' && !amt.value) item.dispatchEvent(new Event('change'));
  }
  function readPayFields(k) {
    const g = (id) => document.getElementById(`${k}_${id}`).value.trim();
    const raw = g('amt');
    if (k === 's' && !raw) return { row: null };
    const amount = Number(raw);
    if (!Number.isInteger(amount) || amount <= 0) return { error: '繳費金額要填正整數' };
    if (!g('date')) return { error: '請填繳費日期' };
    const last5 = g('last5');
    if (last5 && !/^\d{5}$/.test(last5)) return { error: '匯款帳號後五碼要是 5 位數字' };
    return { row: { item: g('item'), amount, paid_on: g('date'), method: g('method'), account_last5: last5 || null, note: g('note') || null } };
  }

  // 登記／修改繳費的視窗
  function openPayModal(y, uid) {
    const pickUid = uid || y?.user_id || null;
    const who = pickUid ? st.roster.find((r) => r.user_id === pickUid) : null;
    const box = document.createElement('div');
    box.className = 'modal-bg';
    box.innerHTML = `<form class="modal card form" id="payForm" novalidate>
      <h2 style="margin:0;font-size:22px">${y ? '修改繳費' : '登記繳費'}</h2>
      <div id="payMsg" role="alert"></div>
      ${who ? `<div class="msg msg-info" style="margin:0"><strong>${esc(who.full_name)}</strong>　${esc(who.phone)}<br>已繳 ${money(paySummary(who.user_id).paid)}${curFee() ? `／應繳 ${money(curFee())}` : ''}</div>`
        : `<div class="field"><label for="m_who">學員（輸入姓名或手機）*</label><input id="m_who" list="whoList" autocomplete="off" placeholder="例如：王小明 或 0912…">
           <datalist id="whoList">${st.roster.map((r) => `<option value="${esc(r.full_name)}｜${esc(r.phone)}">`).join('')}</datalist>
           <p class="hint" style="margin:4px 0 0">新報名的學員，請先到「學員管理」新增（可在同一張表單一起登記繳費）。</p></div>`}
      ${payFields(y, 'm')}
      <div class="btn-row" style="justify-content:stretch">
        <button class="btn btn-line" type="button" data-act="modal-close" style="flex:1">取消</button>
        <button class="btn btn-green" type="submit" style="flex:2">${y ? '儲存修改' : '登記'}</button>
      </div>
    </form>`;
    document.body.appendChild(box);
    const findWho = () => {
      if (pickUid) return pickUid;
      const v = document.getElementById('m_who').value.trim(); if (!v) return null;
      const ph = normPhone(v.split('｜').pop());
      const hit = st.roster.filter((r) => r.phone === ph || `${r.full_name}｜${r.phone}` === v || r.full_name === v);
      return hit.length === 1 ? hit[0].user_id : null;
    };
    bindPayFields('m', findWho);
    (document.getElementById('m_who') || document.getElementById('m_amt')).focus();
    document.getElementById('payForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const m = document.getElementById('payMsg');
      const u = findWho();
      if (!u) { m.innerHTML = '<div class="msg msg-err">找不到這位學員（同名時請用手機號碼選）</div>'; return; }
      const r = readPayFields('m');
      if (r.error) { m.innerHTML = `<div class="msg msg-err">${esc(r.error)}</div>`; return; }
      const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
      try {
        await api.savePayment(y ? r.row : { ...r.row, user_id: u, project_id: st.pid }, y?.id);
        box.remove(); toast(y ? '已儲存修改' : '已登記繳費');
        await refreshPeopleView(u);
      } catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
    });
  }
  async function refreshPeopleView(uid) {
    if (st.view === 'payments') await viewPayments(); else await viewStudents();
    if (uid && document.getElementById('stuDetail')) showStudentDetail(uid);
  }

  async function viewPayments() {
    stopPoll(); st.view = 'payments';
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    await loadPeople();
    const proj = st.projects.find((p) => p.id === st.pid);
    const fee = curFee();
    const sums = st.roster.map((r) => ({ r, p: paySummary(r.user_id) }));
    const n = (s2) => sums.filter((x) => x.p.status === s2).length;
    const owe = sums.reduce((t, x) => t + x.p.owe, 0);
    const got = st.payments.reduce((t, x) => t + Number(x.amount || 0), 0);
    const recent = st.payments.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 15);
    const byId = Object.fromEntries(st.roster.map((r) => [r.user_id, r]));
    st.payFilter = st.payFilter || 'all';
    $app.innerHTML = shell(`
      ${topToolbar()}
      <div class="stat-grid">
        <div class="card stat"><div class="k">應繳金額${proj?.fee_label ? '（' + esc(proj.fee_label) + '）' : ''}</div><div class="v">${fee ? money(fee) : '未設定'}</div><div class="s">目前已收 ${money(got)}</div></div>
        <div class="card stat"><div class="k">已繳清</div><div class="v">${n('done') + n('over')} 人</div><div class="s">共 ${st.roster.length} 位學員</div></div>
        <div class="card stat"><div class="k">尚有欠款</div><div class="v">${n('partial')} 人</div><div class="s">${fee ? '欠款合計 ' + money(owe - n('none') * fee) : ''}</div></div>
        <div class="card stat"><div class="k">未繳費</div><div class="v">${n('none')} 人</div><div class="s">尚未登記任何繳費</div></div>
      </div>
      <div class="btn-row" style="justify-content:flex-start;margin:14px 0 6px">
        <button class="btn btn-green" data-act="pay-new">＋ 登記繳費</button>
        <button class="btn btn-line" data-act="csv-paysum">⬇ 匯出繳費總表 CSV</button>
        <button class="btn btn-line" data-act="csv-paylist">⬇ 匯出繳費明細 CSV</button>
      </div>
      <div class="grid grid-2">
        <div>
          <h2 class="section-title">學員繳費狀況</h2>
          <div class="seg seg-4" id="payFilter">
            ${[['all', '全部'], ['partial', '尚有欠款'], ['none', '未繳費'], ['done', '已繳清']].map(([k, t]) => `<button class="${st.payFilter === k ? 'on' : ''}" data-act="pay-filter" data-k="${k}">${t}</button>`).join('')}
          </div>
          <input class="stu-search" id="pq" placeholder="搜尋姓名或手機" style="margin-top:10px">
          <div class="card" id="payList"></div>
          <div id="stuDetail"></div>
        </div>
        <div>
          <h2 class="section-title">最近登記的繳費</h2>
          <div class="card">${recent.map((y) => `<button class="stu stu-btn" data-act="stu-detail" data-uid="${esc(y.user_id)}">
              <div style="min-width:0"><div class="nm">${esc(byId[y.user_id]?.full_name || '(已移除的學員)')}　${esc(y.item)} ${money(y.amount)}</div>
              <div class="sub">${esc(y.paid_on)}｜${esc(y.method)}${y.created_name ? '｜' + esc(y.created_name) + ' 登記' : ''}</div></div></button>`).join('') || '<div class="hint">還沒有繳費紀錄</div>'}</div>
          ${isOwner() ? '<h2 class="section-title">助教帳號</h2><div id="staffBox" class="card"><div class="hint">載入中…</div></div>' : ''}
        </div>
      </div>`);
    bindTopToolbar();
    const pq = document.getElementById('pq');
    const draw = () => {
      const q = pq.value.trim().toLowerCase();
      const f = st.payFilter;
      const list = sums.filter(({ r, p }) => (f === 'all' || p.status === f || (f === 'done' && p.status === 'over')) && (!q || `${r.full_name} ${r.phone}`.toLowerCase().includes(q)));
      document.getElementById('payList').innerHTML = list.slice(0, 300).map(({ r, p }) => `<button class="stu stu-btn" data-act="stu-detail" data-uid="${esc(r.user_id)}">
          <div><div class="nm">${esc(r.full_name || '(未填姓名)')}</div><div class="sub">${esc(r.phone)}｜已繳 ${money(p.paid)}${p.last ? '｜' + esc(p.last) : ''}</div></div>
          ${payPill(r.user_id)}</button>`).join('') || '<div class="hint">沒有符合的學員</div>';
    };
    st.drawPayList = draw;
    pq.addEventListener('input', draw); draw();
    if (isOwner()) drawStaff();
  }

  async function drawStaff() {
    const box = document.getElementById('staffBox'); if (!box) return;
    try {
      const list = await api.staffList();
      box.innerHTML = `${list.map((x) => `<div class="stu"><div><div class="nm">${esc(x.full_name || '(未填姓名)')}</div><div class="sub">${esc(x.phone || 'Email 帳號')}｜${x.role === 'admin' ? '管理員' : '助教'}</div></div>
          ${x.role === 'staff' ? `<button class="btn btn-red" data-act="staff-off" data-phone="${esc(x.phone)}" data-name="${esc(x.full_name)}">停用</button>` : ''}</div>`).join('')}
        <form class="form" id="staffForm" style="margin-top:12px" autocomplete="off">
          <h3 class="ed-h" style="margin:0">新增助教</h3>
          <div id="staffMsg"></div>
          <div class="grid grid-2">
            <div class="field"><label for="t_phone">手機號碼（帳號）</label><input id="t_phone" type="tel" inputmode="numeric" placeholder="09xxxxxxxx"></div>
            <div class="field"><label for="t_name">姓名</label><input id="t_name"></div>
          </div>
          <div class="field"><label for="t_id">身分證字號（初始密碼）</label><input id="t_id" autocapitalize="characters" placeholder="新帳號必填；已是學員可留空"></div>
          <p class="hint" style="margin:0">助教的後台權限和管理員相同；只有管理員能開通或停用助教帳號。</p>
          <button class="btn btn-primary btn-block" type="submit">開通助教帳號</button>
        </form>`;
      document.getElementById('staffForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = (id) => document.getElementById(id).value.trim();
        const m = document.getElementById('staffMsg');
        const phone = normPhone(v('t_phone'));
        if (!/^09\d{8}$/.test(phone)) { m.innerHTML = '<div class="msg msg-err">手機號碼格式不對（09 開頭共 10 碼）</div>'; return; }
        if (!v('t_name')) { m.innerHTML = '<div class="msg msg-err">姓名必填</div>'; return; }
        const nid = v('t_id').toUpperCase();
        if (nid && !/^[A-Z][0-9A-D]\d{8}$/.test(nid)) { m.innerHTML = '<div class="msg msg-err">身分證字號格式不對</div>'; return; }
        const b = e.target.querySelector('button'); b.disabled = true;
        try { await api.setStaff(phone, v('t_name'), nid, true); toast('已開通助教帳號'); await drawStaff(); }
        catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; b.disabled = false; }
      });
    } catch (err) { box.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; }
  }

  // ---------- 電子講義 ----------
  const fmtSize = (b) => (b ? (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`) : '');
  async function viewHandouts() {
    stopPoll(); st.view = 'handouts';
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    const list = await api.handouts(st.pid);
    const proj = st.projects.find((p) => p.id === st.pid);
    $app.innerHTML = shell(`
      ${topToolbar()}
      <div class="grid grid-2">
        <div>
          <h2 class="section-title">上傳講義</h2>
          <form class="card form" id="hoForm">
            <div id="hoMsg" role="alert"></div>
            <div class="field"><label for="h_file">PDF 檔案（可一次選多個）</label><input id="h_file" type="file" accept="application/pdf" multiple style="padding:10px"></div>
            <div class="field"><label for="h_title">講義名稱</label><input id="h_title" placeholder="留空＝使用檔名"></div>
            <div class="field"><label for="h_lect">講師</label><input id="h_lect" placeholder="例如：李勝隆 老師"></div>
            <p class="hint" style="margin:0">上傳後，${esc(proj?.name || '')} 的學員登入就能在「電子講義」下載。單檔上限 50MB。</p>
            <button class="btn btn-green btn-block" type="submit">上傳</button>
          </form>
        </div>
        <div>
          <h2 class="section-title">已上傳（${list.length} 份）</h2>
          <div class="card">${list.map((h) => `<div class="stu"><div><div class="nm">${esc(h.title)}</div>
              <div class="sub">${esc(h.lecturer || '—')}｜${fmtSize(h.file_size)}｜${h.is_published ? '上架中' : '已下架'}</div></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                <button class="btn btn-line" data-act="ho-toggle" data-id="${esc(h.id)}" data-on="${h.is_published ? '0' : '1'}">${h.is_published ? '下架' : '上架'}</button>
                <button class="btn btn-red" data-act="ho-del" data-id="${esc(h.id)}">刪除</button>
              </div></div>`).join('') || '<div class="hint">還沒有講義</div>'}</div>
        </div>
      </div>`);
    bindTopToolbar();
    document.getElementById('hoForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const files = [...document.getElementById('h_file').files];
      const m = document.getElementById('hoMsg');
      if (!files.length) { m.innerHTML = '<div class="msg msg-err">請選擇 PDF 檔案</div>'; return; }
      const bad = files.find((f) => f.type !== 'application/pdf' || f.size > 52428800);
      if (bad) { m.innerHTML = `<div class="msg msg-err">${esc(bad.name)} 不是 PDF 或超過 50MB</div>`; return; }
      const title = document.getElementById('h_title').value.trim();
      const lect = document.getElementById('h_lect').value.trim();
      const b = e.target.querySelector('button'); b.disabled = true;
      let ok = 0; const fails = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        m.innerHTML = `<div class="msg msg-info">上傳中… ${i + 1} / ${files.length}：${esc(f.name)}</div>`;
        const t = (files.length === 1 && title) ? title : f.name.replace(/\.pdf$/i, '').replace(/^[_\s]+/, '');
        try { await api.uploadHandout(st.pid, proj?.slug || 'aitc', f, t, lect); ok++; }
        catch (err) { fails.push(`${f.name}：${errText(err)}`); }
      }
      await viewHandouts();
      if (fails.length) document.getElementById('hoMsg').innerHTML = `<div class="msg msg-err">成功 ${ok} 份，失敗 ${fails.length} 份<br>${fails.map(esc).join('<br>')}</div>`;
      else toast(`已上傳 ${ok} 份講義`);
    });
  }

  // ---------- 線上課程 ----------
  const isVideoUrl = (v) => /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com|iframe\.mediadelivery\.net|player\.mediadelivery\.net)\//.test(v);
  async function viewLessons() {
    stopPoll(); st.view = 'lessons';
    $app.innerHTML = shell('<div class="loading"><div class="spinner"></div>載入中…</div>');
    const list = await api.lessons(st.pid);
    $app.innerHTML = shell(`
      ${topToolbar()}
      <div class="grid grid-2">
        <div>
          <h2 class="section-title">新增影片</h2>
          <form class="card form" id="lsForm">
            <div id="lsMsg" role="alert"></div>
            <div class="field"><label for="l_url">影片網址 *</label><input id="l_url" placeholder="YouTube／Vimeo／Bunny Stream 網址"></div>
            <div class="field"><label for="l_title">標題 *</label><input id="l_title"></div>
            <div class="field"><label for="l_desc">說明（講師、課程名稱）</label><input id="l_desc"></div>
            <div class="field"><label for="l_min">片長（分鐘）</label><input id="l_min" type="number" min="1" inputmode="numeric"></div>
            <p class="hint" style="margin:0">YouTube 影片建議設為「不公開」，外人搜尋不到，學員在學習平台內觀看。</p>
            <button class="btn btn-green btn-block" type="submit">新增影片</button>
          </form>
        </div>
        <div>
          <h2 class="section-title">影片清單（${list.length} 部）</h2>
          <div class="card">${list.map((l) => `<div class="stu"><div style="min-width:0"><div class="nm">${esc(l.title)}</div>
              <div class="sub" style="word-break:break-all">${esc(l.description || '')}｜${l.is_published ? '上架中' : '已下架'}</div></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:0 0 auto">
                <button class="btn btn-line" data-act="ls-toggle" data-id="${esc(l.id)}" data-on="${l.is_published ? '0' : '1'}">${l.is_published ? '下架' : '上架'}</button>
                <button class="btn btn-red" data-act="ls-del" data-id="${esc(l.id)}">刪除</button>
              </div></div>`).join('') || '<div class="hint">還沒有影片</div>'}</div>
        </div>
      </div>`);
    bindTopToolbar();
    document.getElementById('lsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      const m = document.getElementById('lsMsg');
      if (!isVideoUrl(v('l_url'))) { m.innerHTML = '<div class="msg msg-err">請貼上 YouTube、Vimeo 或 Bunny Stream 的影片網址</div>'; return; }
      if (!v('l_title')) { m.innerHTML = '<div class="msg msg-err">標題必填</div>'; return; }
      try {
        await api.addLesson({ project_id: st.pid, title: v('l_title'), description: v('l_desc') || null, video_url: v('l_url'), duration_min: Number(v('l_min')) || null, sort_order: list.length + 1 });
        toast('已新增影片'); await viewLessons();
      } catch (err) { m.innerHTML = `<div class="msg msg-err">${esc(errText(err))}</div>`; }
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
    const list = st.students.filter((x) => !q || (x.full_name + (x.phone || '')).toLowerCase().includes(q));
    const present = st.students.filter((x) => attMap.has(x.user_id)).length;

    if (st.projector && open) {
      $app.innerHTML = `<div class="projector">
        <button class="btn-ghost p-close" data-act="proj-off">關閉投影模式</button>
        <h2>${esc(s.title)}</h2>
        <div class="p-sub">${s.region ? `【${esc(s.region)}】` : ''}${esc(s.session_date)}${s.lecturer ? `｜${esc(s.lecturer)}` : ''}</div>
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
          <input class="stu-search" id="flt" placeholder="搜尋姓名或手機" value="${esc(st.filter)}">
          <div>${list.map((x) => {
            const a = attMap.get(x.user_id);
            return `<div class="stu"><div><div class="nm">${esc(x.full_name)}</div>
                <div class="sub">${x.phone ? `手機末三碼 ${esc(x.phone.slice(-3))}` : ''}${a ? `｜${esc(a.attended_via)} ${esc(fmtTime(a.checked_at))}` : ''}</div></div>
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
      if (act === 'logout') { stopPoll(); await api.signOut(); st.role = null; st.view = 'sessions'; history.replaceState(null, '', location.pathname + location.search); viewLogin(); }
      else if (act === 'pick') { await openConsole(el.dataset.id); }
      else if (act === 'view-students') { await navTo('students'); }
      else if (act === 'view-courses') { await navTo('courses'); }
      else if (act === 'course-new') { courseEditor(null); }
      else if (act === 'course-edit') { courseEditor(st.sessions.find((x) => x.id === el.dataset.id)); }
      else if (act === 'poster-rm') { editing.poster_url = null; document.getElementById('posterBox').innerHTML = posterPreview(null); }
      else if (act === 'course-del') { if (!window.confirm('確定要刪除這堂課嗎？\n這堂課的出席紀錄也會一起刪除，無法復原。\n（只是暫時不想顯示的話，請改用「上架」開關。）')) return; await api.deleteSession(el.dataset.id); toast('已刪除'); await viewCourses(); }
      else if (act === 'news-toggle') { await api.saveNews({ is_published: el.dataset.on === '1' }, el.dataset.id); await viewCourses(); }
      else if (act === 'news-del') { if (!window.confirm('確定要刪除這則消息嗎？')) return; await api.deleteNews(el.dataset.id); await viewCourses(); }
      else if (act === 'csv-template') {
        downloadCsv('學員匯入範本.csv', CSV_COLS, TEMPLATE_ROWS);
      }
      else if (act === 'imp-paste') { st._pastePreview && st._pastePreview(); }
      else if (act === 'imp-cancel') { pendingImport = null; document.getElementById('impPreview').innerHTML = ''; document.getElementById('bulkMsg').innerHTML = ''; }
      else if (act === 'imp-go') { if (!pendingImport) return; el.disabled = true; await runImport(); }
      else if (act === 'imp-fails') {
        const f = st.lastImportFails || [];
        downloadCsv(`匯入失敗清單_${stamp()}.csv`, [...CSV_COLS, '失敗原因'], f.map((x) => [...x.cols, x.err]));
      }
      else if (act === 'stu-detail') { showStudentDetail(el.dataset.uid); }
      else if (act === 'stu-edit') { studentEditForm(el.dataset.uid); }
      else if (act === 'stu-edit-cancel') { showStudentDetail(el.dataset.uid); }
      else if (act === 'stu-close') { st.detailUid = null; document.getElementById('stuDetail').innerHTML = ''; }
      else if (act === 'persona') { api.setPersona(api.user().personas[Number(el.dataset.i)]); await afterLogin(); }
      else if (act === 'persona-switch') { api.setPersona({ role: null, name: '' }); st.role = null; st.view = 'sessions'; viewPersona(); }
      else if (act === 'view-payments') { await navTo('payments'); }
      else if (act === 'pay-filter') { st.payFilter = el.dataset.k; document.querySelectorAll('#payFilter button').forEach((b) => b.classList.toggle('on', b === el)); st.drawPayList?.(); }
      else if (act === 'pay-new') { openPayModal(null, el.dataset.uid || null); }
      else if (act === 'pay-edit') { openPayModal(st.payments.find((y) => y.id === el.dataset.id)); }
      else if (act === 'pay-del') {
        const y = st.payments.find((z) => z.id === el.dataset.id);
        if (!window.confirm(`確定要刪除這筆繳費嗎？\n${y.item} ${money(y.amount)}（${y.paid_on}）\n刪除前的內容會留在修改紀錄中。`)) return;
        await api.deletePayment(y.id); toast('已刪除'); await refreshPeopleView(y.user_id);
      }
      else if (act === 'modal-close') { el.closest('.modal-bg')?.remove(); }
      else if (act === 'staff-off') { if (!window.confirm(`要停用 ${el.dataset.name} 的助教權限嗎？（帳號會變回一般學員）`)) return; await api.setStaff(el.dataset.phone, el.dataset.name, null, false); toast('已停用'); await drawStaff(); }
      else if (act === 'csv-paysum') {
        const slug = st.projects.find((p) => p.id === st.pid)?.slug || 'project';
        const label = { none: '未繳費', partial: '尚有欠款', done: '已繳清', over: '溢繳' };
        downloadCsv(`繳費總表_${slug}_${stamp()}.csv`, ['姓名', '手機', '應繳', '已繳', '尚欠', '狀態', '繳費筆數', '最近繳費日', '已上課堂數'],
          st.roster.map((r) => { const p = paySummary(r.user_id); return [r.full_name, r.phone, p.fee || '', p.paid, p.owe, label[p.status], p.count, p.last || '', r.count]; }));
      }
      else if (act === 'csv-paylist') {
        const slug = st.projects.find((p) => p.id === st.pid)?.slug || 'project';
        const by = Object.fromEntries(st.roster.map((x) => [x.user_id, x]));
        downloadCsv(`繳費明細_${slug}_${stamp()}.csv`, ['繳費日期', '姓名', '手機', '項目', '金額', '付款方式', '匯款後五碼', '備註', '登記人', '最後修改人'],
          st.payments.slice().sort((a, b) => String(a.paid_on).localeCompare(String(b.paid_on))).map((y) => { const x = by[y.user_id] || {}; return [y.paid_on, x.full_name, x.phone, y.item, y.amount, y.method, y.account_last5 || '', y.note || '', y.created_name || '', y.updated_name || '']; }));
      }
      else if (act === 'csv-roster') {
        const slug = st.projects.find((p) => p.id === st.pid)?.slug || 'project';
        downloadCsv(`學員名單_${slug}_${stamp()}.csv`, ['姓名', '手機', 'Email', '學校', '科系', '生日', '地址', '加入日期', '已上課堂數'],
          st.roster.map((x) => [x.full_name, x.phone, x.email, x.school, x.department, x.birthday, x.address, x.enrolled_at, x.count]));
      }
      else if (act === 'csv-att') {
        const slug = st.projects.find((p) => p.id === st.pid)?.slug || 'project';
        const by = Object.fromEntries(st.roster.map((x) => [x.user_id, x]));
        downloadCsv(`出席明細_${slug}_${stamp()}.csv`, ['上課日期', '課程', '姓名', '手機', '報到方式', '報到時間'],
          st.projAtt.slice().sort((a, b) => String(a.session_date).localeCompare(String(b.session_date))).map((a) => { const x = by[a.user_id] || {}; return [a.session_date, a.title, x.full_name, x.phone, a.attended_via, a.checked_at ? new Date(a.checked_at).toLocaleString('zh-TW', { hour12: false }) : '']; }));
      }
      else if (act === 'view-handouts') { await navTo('handouts'); }
      else if (act === 'view-lessons') { await navTo('lessons'); }
      else if (act === 'ls-toggle') { await api.setLessonPublished(el.dataset.id, el.dataset.on === '1'); await viewLessons(); }
      else if (act === 'ls-del') { if (!window.confirm('確定要刪除這部影片嗎？')) return; await api.deleteLesson(el.dataset.id); await viewLessons(); toast('已刪除'); }
      else if (act === 'ho-toggle') { await api.setHandoutPublished(el.dataset.id, el.dataset.on === '1'); await viewHandouts(); }
      else if (act === 'ho-del') { if (!window.confirm('確定要刪除這份講義嗎？學員將無法再下載。')) return; await api.deleteHandout(el.dataset.id); await viewHandouts(); toast('已刪除'); }
      else if (act === 'view-sessions') { await navTo('sessions'); }
      else if (act === 'region') { st.region = el.dataset.r; saveRegion(st.region); viewSessions(); }
      else if (act === 'back') { st.sid = null; await loadSessions(); viewSessions(); }
      else if (act === 'open') { el.disabled = true; await api.open(st.sid, Number(document.getElementById('mins').value)); await refreshConsole(true); toast('已開放報到'); }
      else if (act === 'close') { if (!window.confirm('確定要結束報到嗎？結束後學員就不能再掃碼。')) return; await api.close(st.sid); st.projector = false; await refreshConsole(true); toast('已結束報到'); }
      else if (act === 'proj-on') { st.projector = true; renderConsole(); try { await document.documentElement.requestFullscreen?.(); } catch {} }
      else if (act === 'proj-off') { st.projector = false; try { if (document.fullscreenElement) await document.exitFullscreen(); } catch {} renderConsole(); }
      else if (act === 'mark' || act === 'unmark') { if (act === 'unmark' && !window.confirm('要取消這位學員的報到紀錄嗎？')) return; el.disabled = true; await api.mark(st.sid, el.dataset.uid, act === 'mark'); await refreshConsole(true); }
    } catch (e) { toast(errText(e)); el.disabled = false; }
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && st.projector) { st.projector = false; renderConsole(); } });

  // 登入後：確認身分（管理員／助教），示範模式先選測試身分
  async function afterLogin() {
    if (api.needPersona()) { viewPersona(); return; }
    st.role = await api.role();
    if (st.role !== 'admin' && st.role !== 'staff') { await api.signOut(); st.role = null; viewLogin('<div class="msg msg-err">這個帳號沒有後台權限。</div>'); return; }
    await boot();
  }
  function viewPersona() {
    const list = api.user().personas;
    $app.innerHTML = shell(`<div class="card" style="max-width:460px;margin:28px auto">
      <h1 style="margin:0 0 6px;font-size:24px">選擇測試身分</h1>
      <p class="hint" style="margin:0 0 16px">示範模式三人共用一組帳號，請選擇要用誰的身分登入。</p>
      <div class="form">${list.map((p, i) => `<button class="btn ${p.role === 'admin' ? 'btn-primary' : 'btn-line'} btn-block" data-act="persona" data-i="${i}">${esc(p.name)}（${p.role === 'admin' ? '管理員' : '助教'}）</button>`).join('')}</div>
    </div>`);
  }
  const isAdmin = () => st.role === 'admin' || st.role === 'staff';   // 可以用後台（管理員、助教權限相同）
  const isOwner = () => st.role === 'admin';                          // 只有管理員：控管助教帳號

  async function boot() {
    st.projects = await api.projects();
    if (!st.projects.length) { $app.innerHTML = shell('<div class="empty" style="margin-top:28px">還沒有開放學習專區的專案</div>'); return; }
    st.pid = st.pid || st.projects[0].id;
    await route();
  }

  // ---------- 分頁網址：admin.html#/payments 等 ----------
  // 重新整理會停在同一頁，網址也可以加書籤或傳給別人（對方仍需登入）
  const ROUTES = {
    courses: () => viewCourses(),
    sessions: async () => { st.view = 'sessions'; st.sid = null; await loadSessions(); viewSessions(); },
    students: () => viewStudents(),
    payments: () => viewPayments(),
    handouts: () => viewHandouts(),
    lessons: () => viewLessons()
  };
  const canView = (v) => !!ROUTES[v] && isAdmin();
  const hashView = () => (location.hash.match(/^#\/([a-z]+)/) || [])[1] || '';
  async function route() {
    let v = hashView();
    if (!canView(v)) {
      v = 'sessions';
      history.replaceState(null, '', '#/' + v);
    }
    await ROUTES[v]();
  }
  async function navTo(v) {
    if (hashView() === v) await route();      // 同一頁：重新載入
    else location.hash = '#/' + v;            // 換頁：交給 hashchange
  }
  window.addEventListener('hashchange', async () => {
    if (!st.role || !st.projects.length) return;   // 還沒登入
    try { await route(); } catch (e) { toast(errText(e)); }
  });

  (async () => {
    try {
      await api.init();
      if (!api.user()) { viewLogin(); return; }
      await afterLogin();
    } catch (e) { console.error(e); $app.innerHTML = shell(`<div class="msg msg-err" style="margin-top:28px">${esc(errText(e))}</div>`); }
  })();
})();
