// 這裡只能放可公開的值。API 金鑰、通知密鑰、service role 金鑰一律放後端密鑰設定。
window.AIR_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  paddleEnv: 'sandbox',          // 正式上線改為 'production'
  paddleClientToken: '',         // 沙盒的 token 以 test_ 開頭
  priceLabels: { monthly: 'NT$149', yearly: 'NT$990' },   // 需與 Paddle 後台價格一致
};
