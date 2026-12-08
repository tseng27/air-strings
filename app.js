/* 商業版外層：歌曲大廳、獎勵、錄影、會員與訂閱 */
(() => {
'use strict';
const $ = id => document.getElementById(id);

/* ---------------- 歌曲（皆為公有領域旋律，只含音符） ---------------- */
const C = [60,62,64,65,67,69,71,72];
// 簡記："60 62:2" = 兩個音，冒號後為拍數
const mel = (...phrases) => phrases.map(p => p.split(' ').map(t => { const [m, b] = t.split(':'); return [+m, b ? +b : 1]; }));
const SONGS = [
  { id:'birthday', title:'生日快樂歌', icon:'🎂', level:'入門', free:true, meter:3, pickup:1, scale:[67,69,71,72,74,76,77,79],
    phrases:mel('67:.75 67:.25 69 67 72 71:2', '67:.75 67:.25 69 67 74 72:2', '67:.75 67:.25 79 76 72 71 69', '77:.75 77:.25 76 72 74 72:2') },
  { id:'twinkle', title:'小星星', icon:'⭐', level:'入門', free:true, scale:C,
    phrases:mel('60 60 67 67 69 69 67:2', '65 65 64 64 62 62 60:2', '67 67 65 65 64 64 62:2', '67 67 65 65 64 64 62:2', '60 60 67 67 69 69 67:2', '65 65 64 64 62 62 60:2') },
  { id:'tiger', title:'兩隻老虎', icon:'🐯', level:'入門', free:true, scale:[55,60,62,64,65,67,69,72],
    phrases:mel('60 62 64 60 60 62 64 60', '64 65 67:2 64 65 67:2', '67:.5 69:.5 67:.5 65:.5 64 60 67:.5 69:.5 67:.5 65:.5 64 60', '60 55 60:2 60 55 60:2') },
  // Pro 歌曲的音符由伺服器提供給有效訂戶
  { id:'ode', title:'歡樂頌', icon:'🎻', level:'進階', free:false },
  { id:'jingle', title:'聖誕鈴聲', icon:'🔔', level:'進階', free:false },
  { id:'bee', title:'小蜜蜂', icon:'🐝', level:'進階', free:false },
];
/* ---------------- 存檔 ---------------- */
const KEY = 'air-strings-save-v1';
const blank = () => ({ xp:0, streak:0, lastDay:'', dailyDone:'', best:{}, plays:0, maxCombo:0, tutorial:false, meteor:0 });
const backend = window.AirBackend;
const isPro = () => backend.state.pro;
// 合併本機與雲端進度：取較好的紀錄
function merge(a, b) {
  const best = { ...a.best };
  for (const [id, r] of Object.entries(b.best || {}))
    best[id] = { stars:Math.max(r.stars || 0, best[id]?.stars || 0), score:Math.max(r.score || 0, best[id]?.score || 0) };
  const later = (b.lastDay || '') > a.lastDay || (b.lastDay === a.lastDay && b.streak > a.streak) ? b : a;
  const max = k => Math.max(a[k] || 0, b[k] || 0);
  return { meteor:max('meteor'), xp:max('xp'), plays:max('plays'), maxCombo:max('maxCombo'), tutorial:!!(a.tutorial || b.tutorial),
    best, streak:later.streak || 0, lastDay:later.lastDay || '',
    dailyDone:(b.dailyDone || '') > a.dailyDone ? b.dailyDone : a.dailyDone };
}
let save = blank();
try { save = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} backend.saveProgress(save); };
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('sv-SE'); };
const streakNow = () => save.lastDay === day() || save.lastDay === day(-1) ? save.streak : 0;
const playerLevel = () => Math.floor(Math.sqrt(save.xp / 100)) + 1;
function dailySong() {                       // 每日挑戰只從免費歌曲挑，不用付費也能完成
  const free = SONGS.filter(s => s.free);
  return free[[...day()].reduce((a, c) => a + c.charCodeAt(0), 0) % free.length];
}
const stars = () => Object.values(save.best).reduce((a, b) => a + b.stars, 0);
const BADGES = [
  ['🎵', '第一首歌', () => save.plays >= 1],
  ['🔥', '連擊 20', () => save.maxCombo >= 20],
  ['📅', '連續 3 天', () => save.streak >= 3],
  ['🏆', '三星演奏', () => Object.values(save.best).some(b => b.stars === 3)],
  ['🎼', '學會 3 首', () => Object.keys(save.best).length >= 3],
  ['👑', '連續 7 天', () => save.streak >= 7],
  ['☄️', '流星 5000 分', () => save.meteor >= 5000],
  ['⚡', '熱力達人（連擊 40）', () => save.maxCombo >= 40],
];

/* ---------------- 介面 ---------------- */
const style = document.createElement('style');
style.textContent = `
.sheet{position:fixed;inset:0;display:none;align-items:flex-start;justify-content:center;overflow:auto;background:#07040ee8;z-index:5;padding:24px 16px;box-sizing:border-box}
.panel{width:min(760px,100%);margin:auto;text-align:center}
.panel h2{margin:0 0 10px;letter-spacing:.08em}
.stats{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:12px}
.stats b{background:#ffffff14;border-radius:10px;padding:8px 14px;font-weight:600}
.songs{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin:14px 0}
.song{background:#ffffff0f;border:1px solid #ffffff26;border-radius:14px;padding:12px}
.song.daily{border-color:#ffd45a}
.song .ic{font-size:36px}
.song small{display:block;color:#bdb6d0;margin:4px 0 8px;min-height:1.4em}
.song button{padding:6px 14px;font-size:14px;margin:2px}
.badges{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;font-size:13px}
.badges span{padding:6px 10px;border-radius:999px;background:#ffffff10;opacity:.4}
.badges span.on{opacity:1;background:#ffd45a2e}
.plans{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:14px 0}
.plan{border:1px solid #ffffff33;border-radius:14px;padding:14px 22px;min-width:170px}
.plan strong{display:block;font-size:26px;color:#ffd45a}
.note{font-size:13px;color:#bdb6d0;line-height:1.7}
.sheet input{font:inherit;padding:9px 14px;border-radius:999px;border:1px solid #ffffff55;background:#ffffff10;color:#fff}`;
document.head.append(style);
const sheet = () => { const d = document.createElement('div'); d.className = 'sheet'; document.body.append(d); return d; };
const hub = sheet(), pay = sheet();
const btn = (label, act, extra = '') => `<button data-act="${act}" ${extra}>${label}</button>`;

function renderHub() {
  const daily = dailySong(), doneToday = save.dailyDone === day();
  const lv = playerLevel(), next = lv * lv * 100;
  hub.innerHTML = `<div class="panel"><h2>歌曲大廳</h2>
  <div class="stats"><b>Lv.${lv}　${save.xp}/${next} XP</b><b>🔥 連續 ${streakNow()} 天</b><b>⭐ ${stars()}/${SONGS.length * 3}</b><b>${isPro() ? '👑 Pro' : '免費版'}</b></div>
  <div class="note">今日挑戰：<b>${daily.title}</b>　${doneToday ? '✅ 已完成' : '完成可得雙倍經驗值'}</div>
  <p>${btn(`☄️ 流星挑戰　接星星、躲炸彈　最高 ${save.meteor}`, 'meteor', 'class="primary"')}</p>
  <div class="songs">${SONGS.map(s => {
    const best = save.best[s.id], locked = !s.free && !backend.songs.has(s.id);
    return `<div class="song ${s === daily ? 'daily' : ''}"><div class="ic">${s.icon}</div><div>${s.title}${s.free ? '' : ' 👑'}</div>
    <small>${s.level}　${best ? '⭐'.repeat(best.stars) + '　最高 ' + best.score : '尚未完成'}</small>
    ${locked ? btn('🔒 Pro 解鎖', 'pay', 'class="primary"') : btn(best ? '重新練習' : '開始學', 'learn', `data-id="${s.id}"`) + (best ? btn('🥁 節奏挑戰', 'challenge', `data-id="${s.id}" class="primary"`) : '')}</div>`;
  }).join('')}</div>
  <div class="badges">${BADGES.map(([i, n, ok]) => `<span class="${ok() ? 'on' : ''}">${i} ${n}</span>`).join('')}</div>
  <p>${btn('自由演奏', 'free')} ${btn(isPro() || backend.state.email ? '會員與訂閱' : '👑 看看 Pro', 'pay', 'class="primary"')}</p></div>`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function accountHtml() {
  const s = backend.state;
  if (!backend.enabled) return `<p class="note">${esc(backend.reason)}</p>`;
  if (!s.email) return `<p>登入後即可訂閱</p>
    <p><input id="email" type="email" placeholder="你的 Email" autocomplete="email"> ${btn('寄送登入連結', 'login', 'class="primary"')}</p>`;
  const who = `<p class="note">已登入：${esc(s.email)}　${btn('登出', 'logout')} ${btn('重新整理狀態', 'refresh')}</p>`;
  if (s.pending) return who + '<p>⏳ 開通中，請稍候…</p>';
  if (s.pro) return who + `<p>✅ Pro 使用中</p>
    ${s.status === 'past_due' ? '<p class="note">⚠️ 最近一次扣款失敗，請更新付款方式。</p>' : ''}
    ${s.cancelAt ? `<p class="note">已排定取消，可使用到 ${esc(new Date(s.cancelAt).toLocaleDateString('zh-TW'))}</p>` : ''}
    <p>${btn('管理訂閱／取消', 'manage', 'class="primary"')}</p>`;
  if (s.status === 'paused') return who + `<p>訂閱暫停中</p><p>${btn('管理訂閱', 'manage', 'class="primary"')}</p>`;
  return who + `<p>${btn('訂閱月方案', 'monthly', 'class="primary"')} ${btn('訂閱年方案', 'yearly', 'class="primary"')}</p>`;
}
function renderPay() {
  const price = backend.config.priceLabels || {};
  pay.innerHTML = `<div class="panel"><h2>👑 空中弦琴 Pro</h2>
  <p>解鎖全部歌曲　·　錄影無浮水印　·　錄影最長 5 分鐘<br><span class="note">免費版：3 首歌、每日挑戰、自由演奏、30 秒錄影</span></p>
  <div class="plans"><div class="plan">月訂閱<strong>${esc(price.monthly || '')}</strong>每月扣款</div><div class="plan">年訂閱<strong>${esc(price.yearly || '')}</strong>每年扣款</div></div>
  <p class="note">訂閱會自動續訂，可隨時在「管理訂閱」取消，取消後可用到本期結束。實際金額以結帳畫面為準。</p>
  ${accountHtml()}
  <p class="note" role="status">${esc(backend.state.error)}</p>
  <p>${btn('返回', 'closePay')}</p></div>`;
}
function openHub() {
  if (rec) stopRec();
  Air.exitGame(); renderHub(); pay.style.display = 'none'; hub.style.display = 'flex';
}
const openPay = () => { renderPay(); pay.style.display = 'flex'; };
const closeAll = () => { hub.style.display = pay.style.display = 'none'; };

addEventListener('click', e => {
  const b = e.target.closest('.sheet [data-act]');
  if (!b) return;
  const song = SONGS.find(s => s.id === b.dataset.id), act = b.dataset.act;
  if (act === 'learn' || act === 'challenge') {
    const notes = song.free ? song : backend.songs.get(song.id);
    if (!notes) return openPay();
    closeAll(); Air.startSong({ ...song, ...notes }, { tutorial:!save.tutorial, challenge:act === 'challenge' });
  } else if (act === 'free') closeAll();
  else if (act === 'meteor') { closeAll(); Air.startSong({ id:'meteor', title:'流星挑戰', icon:'☄️', mode:'meteor', scale:[60,62,64,65,67,69,71,72], phrases:[] }, {}); }
  else if (act === 'pay') openPay();
  else if (act === 'closePay') pay.style.display = 'none';
  else if (act === 'login') { const input = $('email'); if (input.value && input.reportValidity()) backend.login(input.value.trim()); }
  else if (act === 'logout') backend.logout();
  else if (act === 'refresh') backend.refresh();
  else if (act === 'manage') backend.manage();
  else if (act === 'monthly' || act === 'yearly') { b.disabled = true; backend.subscribe(act); }
});

/* ---------------- 結算 ---------------- */
function finish({ song, stars:n, score, combo }) {
  const today = day(), daily = song.id === dailySong().id && save.dailyDone !== today;
  const before = playerLevel(), had = BADGES.filter(b => b[2]());
  if (save.lastDay !== today) { save.streak = save.lastDay === day(-1) ? save.streak + 1 : 1; save.lastDay = today; }
  const gain = (50 + n * 30) * (daily ? 2 : 1);
  if (daily) save.dailyDone = today;
  const old = save.best[song.id];
  save.best[song.id] = { stars:Math.max(n, old?.stars || 0), score:Math.max(score, old?.score || 0) };
  save.xp += gain; save.plays++; save.maxCombo = Math.max(save.maxCombo, combo); store();
  const got = BADGES.filter(b => b[2]() && !had.includes(b)).map(b => b[0] + ' ' + b[1]);
  return [`+${gain} XP${daily ? '（每日挑戰雙倍）' : ''}　🔥 連續 ${save.streak} 天`,
    old && score > old.score ? '🎯 刷新個人最高分！' : '',
    playerLevel() > before ? `⬆️ 升到 Lv.${playerLevel()}！` : '',
    got.length ? '解鎖成就：' + got.join('、') : ''].filter(Boolean).join('\n');
}

// 流星挑戰結算（不計入歌曲星等）
function arcade({ score, combo }) {
  const today = day(), before = playerLevel(), had = BADGES.filter(b => b[2]()), old = save.meteor;
  if (save.lastDay !== today) { save.streak = save.lastDay === day(-1) ? save.streak + 1 : 1; save.lastDay = today; }
  const gain = Math.min(150, 20 + Math.round(score / 100));
  save.xp += gain; save.meteor = Math.max(old, score); save.maxCombo = Math.max(save.maxCombo, combo); store();
  const got = BADGES.filter(b => b[2]() && !had.includes(b)).map(b => b[0] + ' ' + b[1]);
  return [`+${gain} XP　🔥 連續 ${save.streak} 天`,
    score > old ? '🎯 刷新流星最高分！' : `距離最高分還差 ${old - score}`,
    playerLevel() > before ? `⬆️ 升到 Lv.${playerLevel()}！` : '',
    got.length ? '解鎖成就：' + got.join('、') : ''].filter(Boolean).join('\n');
}

/* ---------------- 錄影 ---------------- */
let rec = null;
function startRec() {
  if (!window.MediaRecorder) return alert('這個瀏覽器不支援錄影，請改用 Chrome 或 Edge。');
  const dest = Air.audioStream();
  const stream = new MediaStream([...Air.canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const type = ['video/mp4;codecs=avc1,mp4a', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const r = new MediaRecorder(stream, { mimeType:type, videoBitsPerSecond:6e6 }), chunks = [];
  r.ondataavailable = e => e.data.size && chunks.push(e.data);
  r.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type }));
    a.download = `air-strings-${Date.now()}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    stream.getTracks().forEach(t => t.stop()); Air.releaseStream(dest);
  };
  Air.watermark = !isPro();
  r.start(1000);
  let left = isPro() ? 300 : 30;
  const label = () => $('bRec').textContent = `⏹ 停止錄影（${left} 秒）`;
  label();
  rec = { r, timer:setInterval(() => { left--; if (left <= 0) stopRec(); else label(); }, 1000) };
}
function stopRec() {
  if (!rec) return;
  clearInterval(rec.timer); rec.r.stop(); rec = null;
  Air.watermark = false; $('bRec').textContent = '⏺ 錄影分享';
}

window.AirApp = {
  openHub, finish, arcade, merge,
  tutorialDone() { save.tutorial = true; store(); },
  blocked:() => hub.style.display === 'flex' || pay.style.display === 'flex',
};
addEventListener('DOMContentLoaded', () => {
  $('bRec').onclick = e => { e.currentTarget.blur(); rec ? stopRec() : startRec(); };
  $('bGame').onclick = e => { e.currentTarget.blur(); openHub(); };
  backend.init(
    () => {
      if (hub.style.display === 'flex') renderHub();
      if (pay.style.display === 'flex') { const typed = $('email')?.value; renderPay(); if (typed && $('email')) $('email').value = typed; }
    },
    remote => {
      const merged = merge(save, remote);
      const differs = JSON.stringify(merged) !== JSON.stringify(merge(blank(), remote));
      save = merged;
      try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
      if (differs) backend.saveProgress(save);
    });
});
})();
