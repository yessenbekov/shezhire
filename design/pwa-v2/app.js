/* Шежіре PWA design board: vanilla JS, one createApp() instance per phone frame. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const G = { lang: store.get('sh.lang', 'ru'), pref: store.get('sh.pref', 'dark') };
const apps = [];
const t = (k, v) => { let s = L[G.lang][k] ?? L.ru[k] ?? k; if (v) for (const x in v) s = s.replaceAll(`{${x}}`, v[x]); return s; };
const ic = (n, v = 'regular', s = 24, c = '') => { const e = window.ICONS[n]; if (!e) { console.warn('icon?', n); return ''; } return `<svg class="ic ${c}" width="${s}" height="${s}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${e[v] || e.regular}</svg>`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hi = (text, q) => { if (!q) return esc(text); const i = text.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.length))}</mark>${esc(text.slice(i + q.length))}`; };
const pct = (n, tot) => (n / tot * 100).toFixed(1).replace('.', ',') + '%';

/* ───────── pieces ───────── */
const img = (k, cls = '') => `<img class="${cls}" src="${IMG[k]}" alt="" loading="lazy" decoding="async">`;
const avatar = (h, cls = '') => h.photo ? `<span class="av ${cls}">${img(h.photo)}</span>` : `<span class="av ${h.sex} ${cls}">${ic('horse', 'fill', cls === 'sm' ? 22 : 26)}</span>`;
const hero = (h, pos, ht = 380) => `<div class="hero" style="--h:${ht}px;--pos:${pos || '50% 30%'}">${h && h.photo ? img(h.photo) : `<div class="fb" style="--c:var(--${h ? (h.sex === 'f' ? 'female' : 'male') : 'male'})">${ic('horse', 'fill', 132)}</div>`}</div>`;
const gbtn = (a, i, lk = 'a_back') => `<button class="gbtn" data-a="${a}" aria-label="${t(lk)}">${ic(i, 'bold', 22)}</button>`;
const sexTag = h => `<span class="tag" style="background:color-mix(in srgb,var(--${h.sex === 'f' ? 'female' : 'male'}) 18%,var(--s3))">${ic('gender-' + (h.sex === 'f' ? 'female' : 'male'), 'bold', 14)}&nbsp;${t('sex_' + h.sex)}</span>`;

const horseRow = (h, q = '') => {
  const nm = h.name ? hi(h.name, q) : `<span class="mut">${t('unnamed')}</span>`;
  const cross = h.sire && h.dam ? `<span class="cross">${h.sire} × ${h.dam}</span>` : '';
  const right = h.status ? `<span class="st">${t('st_' + h.status)}</span>` : h.photo ? `<span class="av sm">${img(h.photo)}</span>` : ic('caret-right', 'regular', 20, 'mut');
  return `<button class="row ${h.status ? 'dim' : ''}" data-a="go" data-r="horse" data-id="${h.id}">
    <span class="plate ${h.sex}">${hi(h.id, q)}</span>
    <span style="min-width:0"><span class="nm"><span>${nm}</span>${h.lead ? ic('crown-simple', 'fill', 17, 'lead') : ''}</span>
    <span class="meta"><span class="tag">${ageName(h)}</span><span>${ageText(h, G.lang)}</span>${cross}</span></span>${right}</button>`;
};

const herdRow = hd => `<button class="herd-row" data-a="go" data-r="herd" data-id="${hd.id}">
  <span class="av ${hd.avatar ? '' : 'm'}">${hd.avatar ? img(hd.avatar) : ic('horse', 'fill', 26)}</span>
  <span><div class="nm">${hd.name}</div><div class="lc">${ic('map-pin', 'regular', 15)}${hd.loc}</div></span>
  <span class="cn"><span class="num">${hd.n}</span><small>${t('head')}</small></span></button>`;

const tabBtn = (act, r, i, label) => `<button class="tab" ${act === r ? 'aria-current="page"' : ''} data-a="tab" data-r="${r}">${ic(i, act === r ? 'fill' : 'regular', 26)}<span>${label}</span></button>`;
const dock = act => `<nav class="dock" aria-label="Main">${tabBtn(act, 'herds', 'horse', t('tab_herds'))}${tabBtn(act, 'search', 'magnifying-glass', t('tab_search'))}
  <button class="fab" data-a="go" data-r="add" aria-label="${t('add')}">${ic('plus', 'bold', 28)}</button>${tabBtn(act, 'reports', 'chart-bar', t('tab_reports'))}${tabBtn(act, 'profile', 'user-circle', t('tab_profile'))}</nav>`;

const parentRow = (p, sex) => {
  if (!p) return `<button class="prow unk ${sex}" data-a="noop"><span class="av ${sex}">${ic('plus', 'bold', 24)}</span><span><div class="k">${ic('gender-' + (sex === 'f' ? 'female' : 'male'), 'bold', 14)}${t(sex === 'f' ? 'mother' : 'father')}</div><div class="nm mut">${t('add_anc')}</div></span></button>`;
  const gp = [p.sire && H(p.sire), p.dam && H(p.dam)].map(x => x ? x.name || x.id : '?').join(' × ');
  return `<button class="prow ${sex}" data-a="go" data-r="horse" data-id="${p.id}">${avatar(p)}
    <span style="min-width:0"><div class="k">${ic('gender-' + (sex === 'f' ? 'female' : 'male'), 'bold', 14)}${t(sex === 'f' ? 'mother' : 'father')}</div>
    <div class="nm">${p.name || t('unnamed')}<span class="plate xs ${sex}">${p.id}</span></div><div class="gp">${gp}</div></span>${ic('caret-right', 'regular', 20, 'mut')}</button>`;
};

/* ───────── sheets and toasts ───────── */
const sheets = {
  install: () => `<div class="scrim" data-a="close"></div><div class="sheet"><div class="grab"></div>
    <div style="display:flex;gap:16px;align-items:center"><div class="appicon">Ш</div><h3>${t('ins_t')}</h3></div>
    <p class="sub2" style="margin-top:16px">${t('ins_s')}</p>
    <div class="benefits">${[['cloud-slash', 'ins_1'], ['lightning', 'ins_2'], ['device-mobile', 'ins_3']].map(([i, k]) => `<div>${ic(i, 'bold', 24)}${t(k)}</div>`).join('')}</div>
    <div style="display:grid;gap:6px"><button class="btn primary block" data-a="close">${t('ins_go')}</button><button class="btn ghost block" data-a="close">${t('ins_later')}</button></div></div>`,
  ios: () => `<div class="scrim" data-a="close"></div><div class="sheet"><div class="grab"></div>
    <div style="display:flex;gap:16px;align-items:center"><div class="appicon">Ш</div><h3>${t('ios_t')}</h3></div>
    <div class="steps">${[['export', 'ios_1'], ['plus-circle', 'ios_2'], ['check-circle', 'ios_3']].map(([i, k]) => `<div>${ic(i, 'bold', 26)}<span>${t(k)}</span></div>`).join('')}</div>
    <div class="pointer">${ic('caret-down', 'bold', 30)}</div></div>`,
  queue: st => `<div class="scrim" data-a="close"></div><div class="sheet"><div class="grab"></div><h3>${t('q_t')}</h3>
    <div style="margin:10px 0 6px">
      <div class="q"><span class="qi">${ic('clock', 'regular', 22)}</span><span><div class="t">${t('q1')}</div><div class="d">${t('q_pending')}</div></span><span></span></div>
      <div class="q sync"><span class="qi">${ic('spinner-gap', 'bold', 22, 'spin')}</span><span><div class="t">${t('q2')}</div><div class="d">${t('q_sync')}</div></span><span></span></div>
      <div class="q fail"><span class="qi">${ic('warning', 'fill', 22)}</span><span><div class="t">${t('q3')}</div><div class="d">${t('q_fail')}</div></span><span></span>
        <div class="qa"><button class="btn alt xs" data-a="noop">${ic('arrow-clockwise', 'bold', 18)}${t('q_retry')}</button><button class="btn ghost xs danger" data-a="noop">${ic('trash', 'regular', 18)}${t('q_drop')}</button></div></div>
    </div>
    <button class="btn primary block" ${st.off ? 'disabled' : ''} data-a="close">${st.off ? ic('wifi-slash', 'bold', 20) + t('q_nonet') : t('q_now')}</button></div>`
};
const toasts = {
  update: () => `<div class="toast">${ic('sparkle', 'fill', 22)}<span class="t">${t('upd_t')}</span><button class="b" data-a="close">${t('upd_go')}</button></div>`,
  saved: st => `<div class="toast bottom">${ic('check-circle', 'fill', 24)}<span class="t">${st.off ? t('saved_off') : t('saved')}</span></div>`
};

/* ───────── screens ───────── */
const R = {};
R.splash = () => `<div class="screen splash"><div class="appicon xl">Ш</div><div class="wm">Шежіре</div><div class="tg">${t('tagline')}</div></div>`;

R.welcome = st => `<div class="screen welcome ${st.cls}"><div class="photo">${img('steppe')}</div>
  <div class="brand"><span class="mark">Ш</span>Шежіре</div>
  <div class="panel stag"><h1 style="--i:0">${t('w_title')}</h1><p class="lead" style="--i:1">${t('w_sub')}</p>
  <div class="stack" style="--i:2"><button class="btn primary block" data-a="tab" data-r="herds">${t('w_start')}${ic('arrow-right', 'bold', 22)}</button>
  <button class="btn alt block" data-a="tab" data-r="herds">${ic('google-logo', 'bold', 22)}${t('w_google')}</button>
  <button class="btn ghost block" data-a="go" data-r="login">${t('w_have')}</button></div></div></div>`;

R.login = st => `<div class="screen ${st.cls}"><div class="scroll"><div class="stag">
  <div class="navbar" style="--i:0">${gbtn('back', 'caret-left')}<span></span><span style="width:46px"></span></div>
  <h1 class="h1" style="--i:1">${t('l_title')}</h1><p class="sub2" style="--i:1;margin:8px 0 26px">${t('l_sub')}</p>
  <div style="display:grid;gap:18px;--i:2">
    <div class="field"><label>${t('l_email')}</label><input class="input focus" type="email" value="nurlan@example.com" autocomplete="off"></div>
    <div class="field"><label>${t('l_pass')} <small>${t('l_pass_h')}</small></label><input class="input" type="password" value="••••••••••"></div>
    <button class="btn primary block" data-a="tab" data-r="herds" style="margin-top:6px">${t('l_btn')}</button></div>
  <div class="divider" style="--i:3">${t('l_or')}</div>
  <button class="btn alt block" data-a="tab" data-r="herds" style="--i:3">${ic('google-logo', 'bold', 22)}${t('w_google')}</button>
  <p class="sub2" style="text-align:center;margin-top:26px;--i:4">${t('l_noacc')} <button class="link" data-a="back" style="display:inline-flex;min-height:0">${t('l_reg')}</button></p></div></div></div>`;

const herdsTop = st => `<div class="top" style="--i:0"><div><div class="sub2">${t('hello')}</div><h1 class="h1" style="margin-top:2px">${t('tab_herds')}</h1></div>
  <button class="syncchip ${st.off ? 'off' : ''}" data-a="sheet" data-s="queue">${ic(st.off ? 'cloud-slash' : 'cloud-check', 'fill', 20)}${st.off ? t('sync_off') : t('sync_ok')}</button></div>`;
R.herds = st => {
  let body;
  if (st.state === 'loading') {
    const r = `<div style="display:flex;gap:14px;align-items:center;padding:12px 0"><div class="sk" style="width:56px;height:56px;border-radius:20px"></div><div style="flex:1"><div class="sk" style="width:60%;height:18px"></div><div class="sk" style="width:40%;height:14px;margin-top:9px"></div></div><div class="sk" style="width:40px;height:30px"></div></div>`;
    body = `<div class="top"><div><div class="sk" style="width:120px;height:16px"></div><div class="sk" style="width:170px;height:34px;margin-top:10px"></div></div><div class="sk" style="width:128px;height:38px;border-radius:99px"></div></div>
      <div class="stats"><div class="sk" style="width:150px;height:62px"></div><div class="sk" style="width:92px;height:62px;margin-left:22px"></div></div>
      <div class="sk" style="height:232px;border-radius:28px;margin-top:22px"></div><div class="sk" style="width:170px;height:22px;margin:30px 0 12px"></div>${r.repeat(4)}`;
  } else if (st.state === 'empty') {
    body = `${herdsTop(st)}<div class="empty" style="margin-top:36px"><div class="ring">${ic('horse', 'fill', 46)}</div><h3>${t('em_t')}</h3><p>${t('em_s')}</p><button class="btn primary" style="margin-top:14px" data-a="noop">${ic('plus', 'bold', 22)}${t('em_btn')}</button></div>`;
  } else if (st.state === 'error') {
    body = `${herdsTop(st)}<div class="empty" style="margin-top:36px"><div class="ring bad">${ic('cloud-slash', 'fill', 46)}</div><h3>${t('err_t')}</h3><p>${t('err_s')}</p>
      <div style="display:grid;gap:8px;margin-top:14px;width:100%"><button class="btn primary block" data-a="state" data-v="ok">${ic('arrow-clockwise', 'bold', 22)}${t('err_retry')}</button><button class="btn alt block" data-a="state" data-v="ok">${t('err_cache')}</button></div></div>`;
  } else {
    body = `${herdsTop(st)}
    ${st.off ? `<button class="banner" data-a="sheet" data-s="queue" style="margin-top:16px;margin-bottom:0;--i:1">${ic('wifi-slash', 'fill', 22)}<span class="t">${t('off_b')}</span><span class="n">${t('off_n')}</span></button>` : ''}
    <div class="stats" style="--i:1"><div><div class="num big">1&nbsp;086</div><div class="lbl">${t('st_horses')}</div></div>
      <div class="side"><div><span class="num">24</span><div class="lbl">${t('st_herds')}</div></div><div><span class="num">41</span><div class="lbl">${t('st_foals')}</div></div></div></div>
    <button class="feat" style="--i:2" data-a="go" data-r="herd" data-id="north">${img('meadow')}
      <span class="in"><span><span class="nm">${HERDS[0].name}</span><span class="lc">${ic('map-pin', 'fill', 16)}${HERDS[0].loc}</span></span><span class="cnt"><span class="num">${HERDS[0].n}</span><small>${t('head')}</small></span></span></button>
    <div class="sec" style="--i:3"><h2 class="h2">${t('all_herds')}&nbsp;&nbsp;<span class="num mut" style="font-size:23px">24</span></h2></div>
    <div class="list" style="--i:4">${HERDS.slice(1).map(herdRow).join('')}</div>`;
  }
  return `<div class="screen ${st.cls}"><div class="scroll"><div class="stag">${body}</div></div></div>`;
};

R.herd = (st, c) => {
  const hd = HERDS.find(x => x.id === c.p.id) || HERDS[0], lead = H('19/7');
  const fl = { all: () => true, m: h => h.sex === 'm' && !h.status, f: h => h.sex === 'f' && !h.status, foal: h => ageOf(h) <= 0, other: h => !!h.status };
  const rows = HORSES.filter(h => h.herd === 'north' && fl[st.filter](h)).sort((a, b) => (b.lead ? 1 : 0) - (a.lead ? 1 : 0) || (!!a.status - !!b.status) || b.y - a.y);
  const counts = { all: 112, m: 9, f: 61, foal: 24, other: 18 };
  return `<div class="screen ${st.cls}"><div class="topbtns">${gbtn('back', 'caret-left')}<div class="g">${gbtn('noop', 'dots-three-vertical', 'a_more')}</div></div>
  <div class="scroll flush">${hero(lead, '50% 24%', 380)}
  <div class="pad" style="margin-top:-96px;position:relative;z-index:3"><div class="stag"><h1 class="h1" style="font-size:37px;--i:0">${hd.name}</h1>
    <div class="herd-meta" style="--i:0"><span>${ic('map-pin', 'fill', 17)}${hd.loc}</span><span><span class="num" style="font-size:26px;color:var(--tx)">${hd.n}</span>${t('head')}</span></div>
    <button class="card leadcard" style="--i:1" data-a="go" data-r="horse" data-id="19/7"><span class="av" style="width:68px;height:68px">${img('tarlan')}</span>
      <span><div class="k">${ic('crown-simple', 'fill', 15)}${t('lead_k')}</div><div class="nm">${lead.name}</div><div style="display:flex;align-items:center;gap:9px"><span class="plate xs m">${lead.id}</span><span class="tag">${ageName(lead)}</span><span class="sub2" style="font-size:14px">${ageText(lead, G.lang)}</span></div></span>${ic('caret-right', 'regular', 20, 'mut')}</button>
    <div class="chips" style="margin-top:22px;--i:2">${Object.keys(counts).map(k => `<button class="chip" aria-pressed="${st.filter === k}" data-a="filter" data-k="${k}">${t('f_' + k)} <b>${counts[k]}</b></button>`).join('')}</div>
    <div style="margin-top:8px;--i:3">${rows.map(h => horseRow(h)).join('')}</div>
    ${st.filter === 'all' ? `<button class="btn alt block" style="margin-top:14px;--i:4" data-a="noop">${t('more_n', { n: 101 })}</button>` : ''}</div></div></div></div>`;
};

R.horse = (st, c) => {
  const h = H(c.p.id) || H('20/22'), sire = h.sire && H(h.sire), dam = h.dam && H(h.dam);
  const kids = HORSES.filter(x => x.sire === h.id || x.dam === h.id).sort((a, b) => a.y - b.y);
  const hd = HERDS[0];
  return `<div class="screen ${st.cls}"><div class="topbtns">${gbtn('back', 'caret-left')}<div class="g">${gbtn('noop', 'share-fat', 'a_share')}${gbtn('noop', 'pencil-simple', 'a_edit')}</div></div>
  <div class="scroll flush">${hero(h, h.id === '20/22' ? '50% 22%' : '50% 30%', 400)}
  <div class="horse-top stag"><div class="bigplate ${h.sex}" style="--i:0"><span>${h.id}</span><span class="sexdot">${ic('gender-' + (h.sex === 'f' ? 'female' : 'male'), 'bold', 18)}</span></div>
    <h1 class="h1" style="margin-top:18px;font-size:36px;--i:1">${h.name || `<span class="mut">${t('unnamed')}</span>`}</h1>
    <div style="display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap;--i:1">${sexTag(h)}${ageName(h) !== t('sex_' + h.sex) ? `<span class="tag">${ageName(h)}</span>` : ''}<span class="sub2">${ageText(h, G.lang)}</span>${h.lead ? `<span class="tag" style="background:var(--accent-soft);color:var(--accent-tx)">${ic('crown-simple', 'fill', 14)}&nbsp;${t('lead_k')}</span>` : ''}</div>
    <dl class="facts" style="--i:2"><div><dt>${t('color')}</dt><dd>${h.color || '-'}</dd></div><div><dt>${t('breed')}</dt><dd>${h.breed || '-'}</dd></div><div><dt>${t('born')}</dt><dd class="num" style="font-size:26px">${h.y}</dd></div>
      <div><dt>${t('herd')}</dt><dd><button class="link" style="min-height:0;font-size:18px" data-a="go" data-r="herd" data-id="north">${hd.name}</button></dd></div></dl>
    <div class="sec" style="--i:3"><h2 class="h2">${t('pedigree')}</h2><button class="link" data-a="go" data-r="tree" data-id="${h.id}">${t('full_tree')}${ic('caret-right', 'bold', 16)}</button></div>
    <div class="card" style="overflow:hidden;--i:3">${parentRow(sire, 'm')}${parentRow(dam, 'f')}</div>
    ${kids.length ? `<div class="sec" style="--i:4"><h2 class="h2">${t('offspring')}&nbsp;&nbsp;<span class="num mut" style="font-size:23px">${kids.length}</span></h2></div>
    <div class="hscroll" style="--i:4">${kids.map(k => `<button class="oc" data-a="go" data-r="horse" data-id="${k.id}"><div class="ph">${k.photo ? img(k.photo) : ic('horse', 'fill', 46)}</div><div class="b num">${k.id}</div><div class="n">${k.name || t('unnamed')}</div><div class="t">${ageName(k)}</div></button>`).join('')}</div>` : ''}
    ${h.note ? `<div class="sec" style="--i:5"><h2 class="h2">${t('note')}</h2></div><div class="note" style="--i:5">${t('note_t')}</div>` : ''}
    <div class="sec" style="--i:6"><h2 class="h2">${t('status')}</h2></div>
    <div class="list" style="--i:6"><button class="li" data-a="noop"><span class="ico" style="color:var(--ok)">${ic('check-circle', 'fill', 22)}</span><span class="grow lt">${t('alive')}</span>${ic('caret-right', 'regular', 20, 'mut')}</button></div></div></div></div>`;
};

function treeHTML(st, rootId) {
  const D = st.gen, nodes = [];
  const rec = (id, g, i) => { const h = id ? H(id) : null; nodes.push({ g, i, id, h }); if (g + 1 < D && h) { rec(h.sire || null, g + 1, 2 * i); rec(h.dam || null, g + 1, 2 * i + 1); } };
  rec(rootId, 0, 0);
  const NW = 104, NH = 60, GX = 22, CH = 2 ** (D - 1) * (D === 3 ? 100 : 74), W = D * NW + (D - 1) * GX;
  const pos = n => ({ x: n.g * (NW + GX), y: (n.i + .5) * (CH / 2 ** n.g) - NH / 2 });
  const key = {}; nodes.forEach(n => key[n.g + '_' + n.i] = n);
  const paths = nodes.filter(n => n.g > 0).map(n => { const a = pos(key[(n.g - 1) + '_' + (n.i >> 1)]), b = pos(n), x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, mx = (x1 + x2) / 2; return `<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}"/>`; }).join('');
  const els = nodes.map(n => { const p = pos(n), s = `left:${p.x}px;top:${p.y}px;--g:${n.g}`;
    return n.h ? `<button class="node ${n.h.sex} ${n.g === 0 ? 'self' : ''}" style="${s}" data-a="go" data-r="horse" data-id="${n.h.id}"><span class="b">${n.h.id}</span><span class="n">${n.h.name || t('unnamed')}</span></button>`
      : `<button class="node unk" style="${s}" data-a="noop">${ic('plus-circle', 'regular', 20)}${t('add_anc')}</button>`; }).join('');
  return `<div class="canvas" style="width:${W}px;height:${CH}px"><svg class="links" width="${W}" height="${CH}">${paths}</svg>${els}</div>`;
}
R.tree = (st, c) => {
  const h = H(c.p.id) || H('23/19');
  return `<div class="screen ${st.cls}"><div class="pad" style="padding-top:58px"><div class="navbar" style="margin-bottom:14px">${gbtn('back', 'caret-left')}
    <div class="ttl">${t('tree_t')}<div class="sub2" style="font-size:13.5px;font-weight:500">${h.name || t('unnamed')} <span class="num" style="font-size:16px">${h.id}</span></div></div>${gbtn('noop', 'export', 'a_share')}</div>
    <div class="seg app" style="margin-bottom:12px"><button data-a="gen" data-g="3" aria-pressed="${st.gen === 3}">${t('gen3')}</button><button data-a="gen" data-g="4" aria-pressed="${st.gen === 4}">${t('gen4')}</button></div></div>
    <div class="treewrap" id="tw">${treeHTML(st, h.id)}</div></div>`;
};

const builderHTML = st => {
  const b = st.brand, std = b.mode === 'std', txt = std ? `${String(b.y).padStart(2, '0')}/${b.n}` : (b.custom || '-'), sex = std ? (b.n % 2 ? 'm' : 'f') : 'm';
  return `<div class="bigplate ${std ? sex : 'm'}" id="bp">${esc(txt)}</div>
    ${std ? `<span class="sexline ${sex}">${ic('gender-' + (sex === 'f' ? 'female' : 'male'), 'bold', 18)}${t('auto_' + sex)}</span>
      <div class="steppers">${[['y', 'year', String(b.y).padStart(2, '0')], ['n', 'no', b.n]].map(([f, l, v]) => `<div class="stepper"><span>${t(l)}</span><div class="ctl"><button data-a="step" data-f="${f}" data-d="-1" aria-label="-">${ic('minus', 'bold', 20)}</button><span class="num">${v}</span><button data-a="step" data-f="${f}" data-d="1" aria-label="+">${ic('plus', 'bold', 20)}</button></div></div>`).join('')}</div>`
    : `<div class="field" style="width:100%;text-align:left"><input class="input" id="cust" value="${esc(b.custom)}" placeholder="${t('cust_ph')}" maxlength="14" autocomplete="off"></div>`}`;
};
R.add = st => `<div class="screen ${st.cls}"><div class="scroll" style="padding-bottom:150px"><div class="stag">
  <div class="navbar" style="--i:0">${gbtn('back', 'x', 'a_close')}<div class="ttl">${t('add_t')}</div><span style="width:46px"></span></div>
  <div class="seg app" style="--i:0;margin-bottom:14px"><button data-a="mode" data-m="std" aria-pressed="${st.brand.mode === 'std'}">${t('b_std')}</button><button data-a="mode" data-m="custom" aria-pressed="${st.brand.mode === 'custom'}">${t('b_custom')}</button></div>
  <div class="card builder" id="builder" style="--i:1">${builderHTML(st)}</div>
  <div style="display:grid;gap:18px;margin-top:22px;--i:2">
    <div class="field"><label>${t('name_l')} <small>${t('opt')}</small></label><input class="input" autocomplete="off"></div>
    <button class="pick" data-a="noop">${avatar(H('19/7'), 'sm')}<span><div class="k">${t('father')}</div><div class="v">Тарлан&nbsp;&nbsp;<span class="cross">19/7</span></div></span>${ic('caret-down', 'bold', 18, 'mut')}</button>
    <button class="pick" data-a="noop"><span class="av sm f">${ic('horse', 'fill', 22)}</span><span><div class="k">${t('mother')}</div><div class="v mut">${t('pick')}</div></span>${ic('caret-down', 'bold', 18, 'mut')}</button>
    <button class="pick" data-a="noop"><span class="av sm" style="color:var(--tx2)">${ic('map-pin', 'fill', 22)}</span><span><div class="k">${t('herd')}</div><div class="v">${HERDS[0].name}</div></span>${ic('caret-down', 'bold', 18, 'mut')}</button>
    <button class="photo-add" data-a="noop">${ic('camera', 'regular', 30)}${t('photo_add')}</button></div></div></div>
  <div class="cta-bar"><button class="btn primary block" data-a="save">${ic('stamp', 'fill', 24)}${t('save')}</button></div></div>`;

const searchResults = st => {
  if (!st.q) return `<div class="sec"><h2 class="h2">${t('s_recent')}</h2></div><div class="list">${['26/35', 'Тарлан', 'Нұра бойы'].map(q => `<button class="li" data-a="pick" data-q="${q}"><span class="ico">${ic('clock-counter-clockwise', 'regular', 22)}</span><span class="grow lt">${q}</span>${ic('arrow-up-right', 'regular', 20, 'mut')}</button>`).join('')}</div>`;
  const q = st.q.toLowerCase(), res = HORSES.filter(h => [h.id, h.name, h.breed, h.color].filter(Boolean).join(' ').toLowerCase().includes(q));
  if (!res.length) return `<div class="empty" style="margin-top:20px"><div class="ring">${ic('magnifying-glass', 'bold', 40)}</div><h3>${t('s_empty_t')}</h3><p>${t('s_empty_d', { q: esc(st.q) })}</p><button class="btn alt" style="margin-top:12px" data-a="go" data-r="add">${ic('plus', 'bold', 20)}${t('s_add')}</button></div>`;
  return `<div class="sec"><h2 class="h2">${t('s_found')}&nbsp;&nbsp;<span class="num mut" style="font-size:23px">${res.length}</span></h2></div><div>${res.map(h => horseRow(h, st.q)).join('')}</div>`;
};
R.search = st => `<div class="screen ${st.cls}"><div class="scroll"><div class="stag"><h1 class="h1" style="--i:0">${t('tab_search')}</h1>
  <div class="sfield" style="margin-top:16px;--i:1"><input class="input" id="q" value="${esc(st.q)}" placeholder="${t('s_ph')}" autocomplete="off" inputmode="search" enterkeyhint="search">${ic('magnifying-glass', 'bold', 22)}${st.q ? `<button class="clr" data-a="clear" aria-label="clear">${ic('x', 'bold', 20)}</button>` : ''}</div>
  <div id="res" style="--i:2">${searchResults(st)}</div></div></div></div>`;

R.reports = st => {
  const ages = [['Құлын', 41], ['Тай', 58], ['Жабағы', 63], ['Дөнен', 71], ['Тобылғы', 66], ['Бесті', 80], [t('r_adult'), 707]], tot = 1086, o = [1, .88, .76, .65, .55, .45, .27];
  const births = [[19, 52], [20, 61], [21, 48], [22, 69], [23, 74], [24, 66], [25, 83], [26, 41]];
  return `<div class="screen ${st.cls}"><div class="scroll"><div class="stag"><h1 class="h1" style="--i:0">${t('r_t')}</h1>
  <div style="margin-top:14px;--i:0"><button class="chip" data-a="noop">${t('all_herds')}${ic('caret-down', 'bold', 16)}</button></div>
  <div class="card" style="padding:22px 20px 14px;margin-top:20px;--i:1"><h2 class="h2">${t('r_age')}</h2>
    <div class="stackbar">${ages.map(([, n], i) => `<i style="--f:${n};--o:${o[i]}"></i>`).join('')}</div>
    <div class="leg">${ages.map(([nm, n], i) => `<div><i style="--o:${o[i]}"></i><span>${nm}</span><span class="num">${n}</span><small>${pct(n, tot)}</small></div>`).join('')}</div></div>
  <div class="card" style="padding:22px 20px 18px;margin-top:14px;--i:2"><h2 class="h2">${t('r_births')}</h2>
    <div class="bars">${births.map(([y, v], k) => `<div class="b ${y === 26 ? 'cur' : ''}"><span class="num">${v}</span><i style="--h:${v * 1.35}px;--k:${k}"></i><small>${y}</small></div>`).join('')}</div></div>
  <button class="btn alt block" style="margin-top:16px;--i:3" data-a="noop">${ic('file-pdf', 'regular', 22)}${t('r_pdf')}</button></div></div></div>`;
};

R.profile = st => {
  const seg = (a, items, cur) => `<div class="seg app">${items.map(([v, l]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  const li = (i, ttl, d, a, extra = '') => `<button class="li" ${a}><span class="ico">${ic(i, 'regular', 22)}</span><span class="grow"><div class="lt">${ttl}</div><div class="ld">${d}</div></span>${extra}${ic('caret-right', 'regular', 20, 'mut')}</button>`;
  return `<div class="screen ${st.cls}"><div class="scroll"><div class="stag"><h1 class="h1" style="--i:0;margin-bottom:22px">${t('p_t')}</h1>
  <div class="me" style="--i:1"><div class="ava">Н</div><div><div class="nm">Нұрлан Оспанов</div><div class="em">nurlan@example.com</div></div></div>
  <div class="grp" style="--i:2"><h4>${t('p_sec1')}</h4><div class="card" style="padding:16px;display:grid;gap:16px">
    <div style="display:grid;gap:9px"><span class="sub2" style="font-weight:650">${t('p_lang')}</span>${seg('lang', [['kk', 'Қазақша'], ['ru', 'Русский']], G.lang)}</div>
    <div style="display:grid;gap:9px"><span class="sub2" style="font-weight:650">${t('p_theme')}</span>${seg('pref', [['system', t('t_sys')], ['light', t('t_light')], ['dark', t('t_dark')]], G.pref)}</div></div></div>
  <div class="grp" style="--i:3"><h4>${t('p_sec2')}</h4><div class="list">
    ${li('scroll', t('p_ages'), t('p_ages_d'), 'data-a="noop"')}${li('cloud-arrow-up', t('p_off'), t('p_off_d'), 'data-a="sheet" data-s="queue"', '<span class="pill-n">3</span>')}${li('device-mobile', t('p_ins'), t('p_ins_d'), 'data-a="sheet" data-s="install"')}</div></div>
  <button class="btn danger block" style="margin-top:22px;--i:4" data-a="tab" data-r="welcome">${ic('sign-out', 'regular', 22)}${t('p_out')}</button></div></div></div>`;
};

/* ───────── app instance ───────── */
const NO_DOCK = ['splash', 'welcome', 'login', 'add'], HERO_SB = ['welcome', 'herd', 'horse'], ACTIVE = { herd: 'herds', horse: 'herds', tree: 'herds' };
function createApp(root, opt = {}) {
  const S = { stack: (opt.stack || [[opt.route || 'herds', opt.params || {}]]).map(([r, p]) => ({ r, p: p || {} })), sheet: opt.sheet || null, toast: opt.toast || null, state: opt.state || 'ok', off: !!opt.off,
    filter: 'all', gen: 4, q: opt.q ?? '', brand: { mode: 'std', y: 26, n: 36, custom: 'АБ-7' }, dir: 'fade', keep: false, stamp: false, cls: '' };
  const cur = () => S.stack[S.stack.length - 1];
  const keep = () => { S.keep = true; render(); };
  const push = (r, p = {}) => { S.stack.push({ r, p }); S.dir = 'fwd'; S.keep = false; S.sheet = null; render(); };
  const tabTo = r => { S.stack = [{ r, p: {} }]; S.dir = 'fade'; S.keep = false; S.sheet = null; S.toast = null; render(); };
  const back = () => { if (S.stack.length > 1) { S.stack.pop(); S.dir = 'back'; S.keep = false; S.sheet = null; render(); } else if (cur().r === 'login') tabTo('welcome'); else if (cur().r === 'add') tabTo('herds'); };
  function render() {
    const c = cur(), prev = $('.scroll', root) || $('.treewrap', root), top = S.keep && prev ? prev.scrollTop : 0, left = S.keep && prev ? prev.scrollLeft : 0;
    S.cls = S.keep ? 'noanim' : S.dir;
    const body = R[c.r](S, c), act = ACTIVE[c.r] || c.r;
    root.innerHTML = `<div class="island"></div><div class="sb ${HERO_SB.includes(c.r) ? 'on-photo' : ''}"><span>9:41</span><span class="sbi">${ic('cell-signal-full', 'fill', 18)}${ic(S.off ? 'wifi-slash' : 'wifi-high', 'bold', 18)}${ic('battery-full', 'fill', 25)}</span></div>
      ${body}${NO_DOCK.includes(c.r) ? '' : dock(act)}${S.sheet ? sheets[S.sheet](S) : ''}${S.toast ? toasts[S.toast](S) : ''}
      ${S.stamp ? `<div class="stamp"><div class="bigplate ${S.brand.mode === 'std' ? (S.brand.n % 2 ? 'm' : 'f') : 'm'}">${esc(S.brand.mode === 'std' ? `${String(S.brand.y).padStart(2, '0')}/${S.brand.n}` : S.brand.custom)}</div></div>` : ''}`;
    const sc = $('.scroll', root) || $('.treewrap', root); if (sc) { sc.scrollTop = top; sc.scrollLeft = left; }
    const sb = $('.sb', root);
    if (sc && sb && HERO_SB.includes(c.r) && c.r !== 'welcome') { const scr = $('.screen', root), f = () => { const top = sc.scrollTop < 190; sb.classList.toggle('on-photo', top); scr.classList.toggle('stuck', !top); }; sc.addEventListener('scroll', f, { passive: true }); f(); }
  }
  const A = {
    go: d => push(d.r, { id: d.id }), tab: d => tabTo(d.r), back, noop: () => {},
    sheet: d => { S.sheet = d.s; keep(); }, close: () => { S.sheet = null; S.toast = null; keep(); },
    filter: d => { S.filter = d.k; keep(); }, gen: d => { S.gen = +d.g; keep(); }, state: d => { S.state = d.v; keep(); },
    lang: d => setLang(d.v), pref: d => setPref(d.v), clear: () => { S.q = ''; keep(); setTimeout(() => $('#q', root)?.focus(), 0); }, pick: d => { S.q = d.q; keep(); },
    mode: d => { S.brand.mode = d.m; keep(); },
    step: d => { const b = S.brand, v = +d.d; if (d.f === 'y') b.y = (b.y + v + 100) % 100; else b.n = Math.max(1, b.n + v); refreshBuilder(); },
    save: () => { S.stamp = true; S.keep = true; render(); setTimeout(() => { S.stamp = false; S.stack = [{ r: 'herds', p: {} }]; S.dir = 'fade'; S.keep = false; S.toast = 'saved'; render(); setTimeout(() => { if (S.toast === 'saved') { S.toast = null; keep(); } }, 3400); }, 1500); }
  };
  const refreshBuilder = () => { const b = $('#builder', root); if (b) { b.innerHTML = builderHTML(S); } };
  root.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || !root.contains(el)) return; const f = A[el.dataset.a]; if (f) f(el.dataset, el); });
  root.addEventListener('input', e => {
    if (e.target.id === 'q') { S.q = e.target.value; $('#res', root).innerHTML = searchResults(S); const w = $('.sfield', root), x = $('.clr', w); if (S.q && !x) w.insertAdjacentHTML('beforeend', `<button class="clr" data-a="clear" aria-label="clear">${ic('x', 'bold', 20)}</button>`); else if (!S.q && x) x.remove(); }
    if (e.target.id === 'cust') { S.brand.custom = e.target.value; $('#bp', root).textContent = S.brand.custom || '-'; }
  });
  const api = { S, render: () => { S.keep = true; render(); }, setOff: v => { S.off = v; S.keep = true; render(); } };
  apps.push(api); render();
  if (opt.auto) setTimeout(() => { if (cur().r === 'splash') tabTo('welcome'); }, 1700);
  return api;
}

/* ───────── board ───────── */
const FR = {
  splash: { route: 'splash' }, welcome: { route: 'welcome' }, login: { route: 'login' }, herds: { route: 'herds' },
  herd: { stack: [['herds'], ['herd', { id: 'north' }]] },
  horse: { stack: [['herds'], ['herd', { id: 'north' }], ['horse', { id: '20/22' }]] },
  tree: { stack: [['herds'], ['herd', { id: 'north' }], ['horse', { id: '23/19' }], ['tree', { id: '23/19' }]] },
  add: { stack: [['herds'], ['add']] }, search: { route: 'search', q: 'Қара' }, reports: { route: 'reports' }, profile: { route: 'profile' },
  ins_a: { route: 'herds', sheet: 'install' }, ins_i: { route: 'herds', sheet: 'ios' }, off: { route: 'herds', off: true, sheet: 'queue' },
  upd: { route: 'herds', toast: 'update' }, load: { route: 'herds', state: 'loading' }, empty: { route: 'herds', state: 'empty' }, err: { route: 'herds', state: 'error' }
};
const GROUPS = { auth: ['splash', 'welcome', 'login'], core: ['herds', 'herd', 'horse', 'tree'], act: ['add', 'search', 'reports', 'profile'], pwa: ['ins_a', 'ins_i', 'off', 'upd', 'load', 'empty', 'err'] };

const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const th = G.pref === 'system' ? (mq.matches ? 'dark' : 'light') : G.pref;
  document.documentElement.dataset.theme = th;
  $('meta[name=theme-color]')?.setAttribute('content', th === 'dark' ? '#0B1113' : '#F2F5F3');
  $$('[data-th]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.th === th)));
}
function applyI18n() {
  document.documentElement.lang = G.lang; document.title = t('b_title');
  $$('[data-i]').forEach(el => { el.innerHTML = t(el.dataset.i); });
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === G.lang)));
  $$('[data-net]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.net === 'off') === !!proto?.S.off)));
}
const rerender = () => { applyI18n(); apps.forEach(a => a.render()); buildDS(); };
function setLang(v) { G.lang = v; store.set('sh.lang', v); rerender(); }
function setPref(v) { G.pref = v; store.set('sh.pref', v); applyTheme(); apps.forEach(a => a.render()); }
mq.addEventListener?.('change', () => { if (G.pref === 'system') applyTheme(); });

function buildBoard() {
  Object.entries(GROUPS).forEach(([g, keys]) => {
    const host = $(`[data-group=${g}]`); if (!host) return;
    host.innerHTML = keys.map(k => `<figure class="cell"><div class="device" data-frame="${k}"></div><figcaption><span data-i="c_${k}"></span><small data-i="c_${k}_d"></small></figcaption></figure>`).join('');
  });
  $$('[data-frame]').forEach(el => { const o = FR[el.dataset.frame]; if (o) createApp(el, o); });
}
function buildDS() {
  const host = $('#ds'); if (!host) return;
  const sw = (n, v, d, l) => `<div class="sw" style="background:var(${v});color:var(${['--tx', '--tx2', '--tx3'].includes(v) ? '--bg' : ['--accent', '--male', '--female', '--ok', '--bad'].includes(v) ? '--on-accent' : '--tx'})">${n}<small>${d} / ${l}</small></div>`;
  const icons = ['horse', 'tree-structure', 'magnifying-glass', 'chart-bar', 'user-circle', 'crown-simple', 'gender-male', 'gender-female', 'cloud-check', 'cloud-slash', 'wifi-slash', 'export', 'certificate', 'stamp', 'camera', 'map-pin', 'calendar', 'file-pdf', 'translate', 'moon', 'sun', 'device-mobile', 'download-simple', 'sparkle'];
  host.innerHTML = `
  <section class="c7"><h3>${t('ds_colors')}</h3><p class="sub2" style="margin:-8px 0 16px">${t('ds_colors_d')}</p><div class="sws">
    ${sw('Фон', '--bg', '#0B1113', '#F2F5F3')}${sw('Surface 1', '--s1', '#121B1E', '#FBFCFB')}${sw('Surface 2', '--s2', '#19252A', '#E8EDEA')}${sw('Surface 3', '--s3', '#213036', '#DAE2DE')}
    ${sw('Text', '--tx', '#EEF2EF', '#0F1A17')}${sw('Text 2', '--tx2', '#A9B7B3', '#44564F')}${sw('Text 3', '--tx3', '#7C8E87', '#5A6D65')}${sw('Accent', '--accent', '#FF7A38', '#C74712')}
    ${sw(t('sex_m'), '--male', '#6BB9E6', '#1F78B4')}${sw(t('sex_f'), '--female', '#EE8FB4', '#C2417C')}${sw('OK', '--ok', '#5CC59A', '#1E8E63')}${sw('Error', '--bad', '#F2555F', '#C62D38')}</div></section>
  <section class="c5"><h3>${t('ds_type')}</h3><p class="sub2" style="margin:-8px 0 16px">${t('ds_type_d')}</p><div class="tp">
    <div class="r"><span style="font-size:46px;font-weight:830;letter-spacing:-.03em;line-height:1">Шежіре</span><small>Golos Text 830</small></div>
    <div class="r"><span class="num" style="font-size:78px;line-height:.9;color:var(--accent-tx);font-weight:900">23/19</span><small>Big Shoulders 900</small></div>
    <div class="r"><span style="font-size:20px;font-weight:720">Әр жылқының шежіресі</span><small>20 / 720</small></div>
    <div class="r"><span style="font-size:16.5px">Ә Ғ Қ Ң Ө Ұ Ү Һ І ә ғ қ ң ө ұ ү һ і</span><small>16.5 / 450</small></div></div></section>
  <section class="c4"><h3>${t('ds_shape')}</h3><div class="rad"><div style="width:84px;height:84px;border-radius:12px">12</div><div style="width:84px;height:84px;border-radius:20px">20</div><div style="width:84px;height:84px;border-radius:28px">28</div><div style="width:120px;height:56px;border-radius:99px">pill</div></div></section>
  <section class="c8"><h3>${t('ds_ctrl')}</h3><div class="demo" style="margin-bottom:18px"><button class="btn primary">${t('save')}</button><button class="btn alt">${t('ins_later')}</button><button class="btn ghost">${t('w_have')}</button><button class="btn danger">${t('q_drop')}</button><button class="btn primary" disabled>${t('q_nonet')}</button></div>
    <div class="demo" style="margin-bottom:18px"><button class="chip" aria-pressed="true">${t('f_all')} <b>112</b></button><button class="chip">${t('f_m')} <b>9</b></button><button class="chip">${t('f_f')} <b>61</b></button><span class="plate m">19/7</span><span class="plate f">20/22</span><span class="plate xs m">23/19</span><span class="tag">${t('f_foal')}</span><span class="st">${t('st_sold')}</span></div>
    <div class="demo"><div class="field" style="width:200px"><label>${t('l_email')}</label><input class="input" value="nurlan@example.com"></div><div class="field" style="width:200px"><label>${t('l_pass')}</label><input class="input focus" value="••••"></div><div class="field" style="width:200px"><label>${t('l_pass')}</label><input class="input err" value="123"><span class="help err">${t('l_pass_h')}</span></div></div></section>
  <section class="c6"><h3>${t('ds_icons')}</h3><div class="icons">${icons.map(n => `<span title="${n}">${ic(n, 'regular', 26)}</span>`).join('')}</div></section>
  <section class="c6"><h3>${t('ds_motion')}</h3><div style="display:flex;gap:22px;align-items:center;flex-wrap:wrap"><div id="stampDemo" style="position:relative;display:grid;place-items:center;width:230px;height:150px;border-radius:var(--r-md);background:var(--s2)"><div class="bigplate m" style="background:var(--s1);animation:press .72s cubic-bezier(.2,.9,.2,1) both">26/35</div></div>
    <div style="flex:1;min-width:200px"><p class="sub2" style="margin-bottom:12px"><b style="color:var(--tx)">${t('ds_stamp')}.</b> ${t('ds_stamp_d')}</p><button class="btn alt sm" id="replay">${ic('arrow-clockwise', 'bold', 18)}${t('ds_replay')}</button><p class="sub2" style="margin-top:14px;font-size:14px">${t('ds_press')}</p></div></div></section>`;
  $('#replay')?.addEventListener('click', () => { const p = $('#stampDemo .bigplate'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = 'press .72s cubic-bezier(.2,.9,.2,1) both'; });
}

let proto;
function init() {
  const mode = () => document.documentElement.classList.toggle('app-mode', /[?&]app\b/.test(location.search) || innerWidth < 460);
  mode(); addEventListener('resize', mode);
  Object.values(IMG).forEach(src => { new Image().src = src; });
  applyTheme(); buildBoard();
  proto = createApp($('#protoDevice'), { route: 'splash', auto: true });
  applyI18n(); buildDS();
  const fit = () => { const box = $('.proto-box'); if (!box) return; const s = Math.min(1, (innerHeight - 150) / 880); box.style.transform = `scale(${s})`; box.style.height = `${880 * s}px`; };
  addEventListener('resize', fit); fit();
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-th],[data-lang],[data-view],[data-net],[data-replay-proto]'); if (!b) return;
    if (b.dataset.th) setPref(b.dataset.th);
    if (b.dataset.lang) setLang(b.dataset.lang);
    if (b.dataset.net) { proto.setOff(b.dataset.net === 'off'); applyI18n(); }
    if (b.dataset.view) { document.body.dataset.view = b.dataset.view; $$('[data-view]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.view === b.dataset.view))); if (b.dataset.view === 'proto') fit(); scrollTo(0, 0); }
  });
}
init();
})();
