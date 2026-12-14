// =========================================================
// 示範模式的共用資料（前台、後台共用）
// 只在 config.js 沒填 Supabase 時使用；
// 後台上架的課程、消息會存在「這台瀏覽器」的 localStorage，前台立刻看得到。
// 正式接上 Supabase 後，這個檔案不會被用到。
// =========================================================
window.DEMO_STORE = (() => {
  const KEY = 'yc_demo_content_v3';
  const SIGNUP = 'http://www.i-talent.com.tw/files/11-1005-338.php';

  // 測試帳號（假資料）：三人共用一組帳密 12345678／0000
  // 前台學員專區以「簡郡慧」顯示；登入行政後台時再選身分（楊智為＝管理員，簡郡慧、邱玉珠＝助教）
  const accounts = [
    { phone: '12345678', password: '0000', admin: true,
      personas: [{ name: '楊智為', role: 'admin' }, { name: '簡郡慧', role: 'staff' }, { name: '邱玉珠', role: 'staff' }],
      profile: { full_name: '簡郡慧', phone: '12345678', email: null, school: '清華大學', department: '教育學系', address: null, birthday: null },
      attendance: [['s3', '現場'], ['s4', '現場']] },
    // 學員帳號（只能登入前台學員專區）
    { phone: '0911433360', password: 'N000000000', admin: false,
      profile: { full_name: '賴俊燐', phone: '0911433360', email: 'oth.1123junlin@gmail.com', school: '高雄應用科技大學', department: '機械工程系', address: null, birthday: null },
      attendance: [['s1', '現場'], ['s2', '現場'], ['s3', '現場'], ['s4', '現場'], ['s5', '補課'], ['s6', '現場']] }
  ].map((a) => ({ ...a, attendance: a.attendance.map(([session_id, attended_via]) => ({ session_id, attended_via })) }));

  const S = (id, date, start, end, title, lecturer, lecturer_title, type, summary) => ({
    id, project_id: 'p1', session_date: date, start_time: start, end_time: end, title, lecturer, lecturer_title,
    region: '台北', session_type: type, venue: null, poster_url: null, summary: summary || null, content: null,
    signup_url: SIGNUP, info_url: null, is_published: true, checkin_open_until: null
  });

  // 同一堂課在其他地區同時開課（示範三地同步）
  const R = (base, id, region) => ({ ...base, id, region });
  const defaults = () => ({
    sessions: [
      S('s1', '2026-11-15', '09:30', '12:30', '創意思考與提案技巧(上)', '吳佳臻 老師', '台灣青年社會服務推展協會講師', '實務演練'),
      S('s2', '2026-11-15', '13:30', '16:30', '創意思考與提案技巧(下)', '吳佳臻 老師', '台灣青年社會服務推展協會講師', '實務演練'),
      S('s3', '2026-11-22', '09:30', '12:30', '職涯認知與實務(上)－找到自己想要的出路', '楊智為 老師', '勤智企管顧問有限公司 總經理', '大師講座'),
      S('s4', '2026-11-22', '13:30', '16:30', '職涯認知與實務(下)－職場存活最重要的三件事', '楊智為 老師', '勤智企管顧問有限公司 總經理', '大師講座'),
      S('s5', '2026-12-06', '09:30', '12:30', 'DISC性格特質分析(上)－原來我是這樣的人', '羅懿芬 老師', '卓越華人訓練團隊 執行總監', '實務演練'),
      S('s6', '2026-12-06', '13:30', '16:30', 'DISC性格特質分析(下)－原來我是這樣的人', '羅懿芬 老師', '卓越華人訓練團隊 執行總監', '實務演練'),
      S('s10', '2026-12-13', '09:30', '12:30', 'MBTI自我人格分析(上)－拒絕內耗，看見自己的優勢與內在超能力', '陳致遠 老師', '瑞星管理顧問股份有限公司 副理', '實務演練', '用 MBTI 認識自己的天賦與盲點，不再內耗'),
      S('s11', '2026-12-13', '13:30', '16:30', 'MBTI自我人格分析(下)－拒絕內耗，看見自己的優勢與內在超能力', '陳致遠 老師', '瑞星管理顧問股份有限公司 副理', '實務演練', '把性格優勢用在團隊合作與職涯選擇'),
      S('s12', '2027-01-10', '09:30', '12:30', '台上表達實務技巧(上)', '王東明 老師', '京城創藝 創意行銷總監', '實務演練'),
      S('s13', '2027-01-10', '13:30', '16:30', '台上表達實務技巧(下)', '王東明 老師', '京城創藝 創意行銷總監', '實務演練'),
      S('s14', '2027-01-24', '09:30', '12:30', '表達能力理論與技巧(上)', '楊迺仁 老師', '世新大學口語傳播系 講師', '大師講座'),
      S('s15', '2027-01-24', '13:30', '16:30', '表達能力理論與技巧(下)', '楊迺仁 老師', '世新大學口語傳播系 講師', '大師講座'),
      S('s16', '2027-02-14', '09:30', '12:30', 'KPI目標管理實務(上)－掌握KPI邏輯，累積你的職場競爭力', '吳思慧 老師', '職涯財富教練', '實務演練'),
      S('s17', '2027-02-14', '13:30', '16:30', 'KPI目標管理實務(下)－掌握KPI邏輯，累積你的職場競爭力', '吳思慧 老師', '職涯財富教練', '實務演練')
    ].flatMap((x) => (['s10', 's11', 's12', 's13'].includes(x.id)
      ? [x, R(x, x.id + 'tc', '台中'), R(x, x.id + 'ks', '高雄')] : [x])),
    announcements: [
      { id: 'a1', project_id: 'p1', title: '【最新公告】AI新世代未來企業人才培訓營 2026年9月-2027年2月全台課程表', url: 'https://www.i-talent.com.tw/files/11-1005-374.php', published_on: '2026-07-10', is_published: true },
      { id: 'a2', project_id: 'p1', title: '【公告】11/15(日)台北課程異動訊息', url: 'https://www.i-talent.com.tw/files/11-1005-306.php', published_on: '2026-10-27', is_published: true },
      { id: 'a3', project_id: 'p1', title: '【學員服務】讓學長姐來為你領路', url: 'http://www.i-talent.com.tw/files/11-1005-388.php', published_on: '2024-03-16', is_published: true }
    ]
  });

  let cache = null;
  function load() {
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { cache = null; }
    if (!cache || !Array.isArray(cache.sessions)) cache = defaults();
    return cache;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cache)); return true; }
    catch { return false; }   // 圖片太多時可能超過瀏覽器容量
  }
  function reset() { cache = defaults(); try { localStorage.removeItem(KEY); } catch {} }
  // 另一個分頁（例如後台）改了資料，這邊重新讀取
  window.addEventListener('storage', (e) => { if (e.key === KEY) cache = null; });

  return { accounts, load, save, reset, fresh() { cache = null; return load(); } };
})();
