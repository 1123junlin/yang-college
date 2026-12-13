// =========================================================
// 網站設定：架好 Supabase 後，把下面兩個值填進去就會切換成正式模式
// 留空時是「示範模式」，用假資料預覽畫面
// （anon key 本來就是公開用的金鑰，放在前端沒問題；
//   真正保護資料的是資料庫的 RLS 權限。
//   千萬不要把 service_role key 放進這裡！）
// =========================================================
window.APP_CONFIG = {
  SITE_NAME: '學員學習平台',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // 手機號碼登入用的內部帳號網域（要和 supabase/05_phone_login.sql 的 _login_domain() 一致，不會寄信）
  LOGIN_EMAIL_DOMAIN: 'student.yang-college.com',

  // 閒置多久自動登出（分鐘）
  IDLE_MINUTES: 30,

  ORG: {
    name: '勤智企管顧問有限公司',
    email: 'yangemc@e-yang.org.tw',
    phones: [['台北', '02-2321-1233'], ['台中', '04-2360-7790']],
    hours: '週一至週五 10:00–18:00',
    privacyUrl: 'https://www.i-talent.com.tw/files/13-1005-3427.php'
  }
};
