/* 登入、訂閱與雲端進度。未填設定時停用，遊戲其他功能照常。 */
(() => {
'use strict';
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const PADDLE_JS = 'https://cdn.paddle.com/paddle/v2/paddle.js';
const PRO = ['active', 'trialing', 'past_due'];
const MESSAGES = {
  already_subscribed:'你已經有訂閱了，請用「管理訂閱」處理。',
  not_logged_in:'登入已過期，請重新登入。',
  no_subscription:'找不到訂閱紀錄。',
};

const loadScript = src => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => fail(new Error('無法載入 ' + src));
  document.head.append(s);
});

function createAirBackend(config = {}, deps = {}) {
  const loc = deps.location || location;
  const wait = deps.wait || (ms => new Promise(r => setTimeout(r, ms)));
  const configured = !!(config.supabaseUrl && config.supabaseAnonKey && config.paddleClientToken);
  const reason = !configured ? '訂閱尚未開放。' : loc.protocol === 'file:' ? '登入與訂閱需要用網站網址開啟。' : '';
  const empty = () => ({ email:'', pro:false, status:'', cancelAt:'', pending:false, error:'' });
  const state = empty(), songs = new Map();
  let db, paddle, user = null, changed = () => {}, onProgress = () => {}, generation = 0;
  const emit = () => changed();

  async function refresh() {
    if (!db) return;
    const mine = ++generation;
    try {
      const { data:{ session } } = await db.auth.getSession();
      const who = session?.user || null;
      const next = empty(), found = new Map();
      next.pending = state.pending;
      let progress = null;
      if (who) {
        next.email = who.email;
        const subs = await db.from('subscriptions').select('status,scheduled_change,occurred_at').order('occurred_at', { ascending:false });
        if (subs.error) throw subs.error;
        const sub = subs.data.find(s => PRO.includes(s.status)) || subs.data[0];
        next.status = sub?.status || '';
        next.pro = PRO.includes(next.status);
        next.cancelAt = sub?.scheduled_change?.action === 'cancel' ? sub.scheduled_change.effective_at : '';
        if (next.pro) {
          const list = await db.from('pro_songs').select('id,data');
          if (list.error) throw list.error;
          for (const row of list.data) found.set(row.id, row.data);
        }
        const saved = await db.from('progress').select('data').maybeSingle();
        if (saved.error) throw saved.error;
        progress = saved.data?.data || {};
      }
      if (mine !== generation) return;          // 已有較新的查詢
      user = who; songs.clear(); found.forEach((v, k) => songs.set(k, v));
      Object.assign(state, next);
      if (progress) onProgress(progress);
    } catch (err) {
      console.error(err);
      if (mine === generation) state.error = '目前無法連線到會員服務，請稍後再試。';
    }
    emit();
  }

  async function waitForPro() {
    state.pending = true; emit();
    for (let i = 0; i < 30 && !state.pro; i++) { await wait(2000); await refresh(); }
    state.pending = false;
    if (!state.pro) state.error = '付款處理中，稍後按「重新整理狀態」即可。請勿重複付款。';
    emit();
  }

  async function call(name, body) {
    const { data, error } = await db.functions.invoke(name, { body });
    if (!error) return data;
    const code = await error.context?.json?.().then(j => j.error).catch(() => null);
    throw new Error(MESSAGES[code] || '操作失敗，請稍後再試。');
  }

  async function guard(fn) {
    state.error = '';
    try { await fn(); } catch (err) { console.error(err); state.error = err.message; }
    emit();
  }

  return {
    enabled:!reason, reason, state, songs, config,
    refresh,
    async init(listener, progressListener) {
      changed = listener; onProgress = progressListener;
      if (reason) return;
      await guard(async () => {
        const lib = deps.supabase || (await loadScript(SUPABASE_JS), window.supabase);
        db = lib.createClient(config.supabaseUrl, config.supabaseAnonKey);
        paddle = deps.paddle || (await loadScript(PADDLE_JS), window.Paddle);
        if (config.paddleEnv !== 'production') paddle.Environment.set('sandbox');
        paddle.Initialize({ token:config.paddleClientToken,
          eventCallback:e => { if (e.name === 'checkout.completed' && !state.pending) waitForPro(); } });
        // 回呼中不可直接呼叫其他 Supabase 方法，延後執行
        db.auth.onAuthStateChange(() => setTimeout(refresh, 0));
        await refresh();
      });
    },
    login:email => guard(async () => {
      const { error } = await db.auth.signInWithOtp({ email, options:{ emailRedirectTo:loc.origin + loc.pathname } });
      if (error) throw new Error('寄送失敗，請確認 Email 或稍後再試。');
      state.error = '登入連結已寄出，請到信箱點開。';
    }),
    logout:() => guard(async () => { await db.auth.signOut(); await refresh(); }),
    subscribe:plan => guard(async () => {
      if (!user) throw new Error('請先登入。');
      if (state.pending) throw new Error('付款處理中，請稍候。');
      const { transactionId } = await call('create-checkout', { plan });
      paddle.Checkout.open({ transactionId });
    }),
    manage:() => guard(async () => {
      const { url } = await call('portal-session', {});
      loc.assign(url);
    }),
    async saveProgress(data) {
      if (!db || !user) return;
      const { error } = await db.from('progress').upsert({ user_id:user.id, data, updated_at:new Date().toISOString() });
      if (error) console.error(error);
    },
  };
}

window.createAirBackend = createAirBackend;
window.AirBackend = createAirBackend(window.AIR_CONFIG, window.AirBackendDeps);
})();
