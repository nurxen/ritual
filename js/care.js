// Sección Cuidado: portada con accesos y páginas (rutinas, IPL, tinte, calendarios, inventario, perfumes, looks, viaje, guía)
import {
  S, itemsOf, addItem, saveItem, deleteItem, careStatus, markCareDone, iplBlock, lastWorkout, products,
  productExpiry, routineProducts, checkRoutine, tagsFromIngredients, settings, saveSettings, catByKey, getVal, setVal,
  pStatus, pArea, shoppingList, refillBought, refillSkip, lipsPlan, lipTriggers, cureLips, scrubBlock, postIpl, streak,
  training, trainingOn, iplDays, bodyPlan, outDays,
} from './store.js';
import { esc, $, $$, icon, toast, sheet, closeSheet, confirmBox, today, addDays, diffDays, fmtShort, relDay, eur, formData, num, imageToDataUrl, linkSource, bindCover } from './ui.js';
import {
  SAMPLE_PRODUCTS, SAMPLE_PERFUMES, SAMPLE_COMBOS, PERFUME_MOMENTS, TAG_LABELS, GUIDE, SOURCES, POST_GYM_PROTOCOL,
  CARE_CATALOG, CARE_GROUPS, CARE_GROUP_COLORS, DYE_TYPES, DYE_PLACES, STATUS, AREAS, MAKEUP_SUBS, DOW_SHORT, LIP_TRIGGERS,
} from './data.js';
import { topbar, rerender } from './app.js';
import { edCard, edNote, bindEd, setAt, isEditing } from './edit.js';
import { TIMER_KINDS, suggestTimer, fmtShortSec, startTimer } from './timers.js';

// Botón ⏱ para cualquier elemento con temporizador (producto, calendario o tinte)
export const timerBtn = (id, sec, cls = 'tiny') => sec ? `<button type="button" class="btn ${cls} timer-btn" data-tmr="${id}">⏱ ${fmtShortSec(sec)}</button>` : '';
const timerFields = d => `<h3 class="mt">Temporizador</h3>
      <p class="small muted" style="margin-top:-4px">Para no dejarlo ni mucho ni poco: lo arrancas con ⏱ y te avisa al terminar.</p>
      <div class="grid3"><label class="field"><span>Minutos</span><input type="number" min="0" name="tMin" value="${d.timerSec ? Math.floor(d.timerSec / 60) : ''}"></label>
        <label class="field"><span>Segundos</span><input type="number" min="0" max="59" name="tSec" value="${d.timerSec ? d.timerSec % 60 : ''}"></label>
        <label class="field"><span>Para</span><select name="timerKind">${Object.entries(TIMER_KINDS).map(([k, v]) => `<option value="${k}" ${(d.timerKind || 'on') === k ? 'selected' : ''}>${v.l}</option>`).join('')}</select></label></div>
      <label class="field"><span>Al terminar, recuérdame…</span><input name="timerAfter" value="${esc(d.timerAfter || '')}" placeholder="Retira y aplica la hidratante"></label>
      <div class="row gap wrap" id="tSug"></div>`;
const readTimer = f => { const s = (Number(f.tMin) || 0) * 60 + (Number(f.tSec) || 0); const o = { timerSec: s || null, timerKind: f.timerKind || 'on', timerAfter: f.timerAfter || '' }; delete f.tMin; delete f.tSec; return o; };
const bindTimerSuggest = (body, d) => {
  const sg = suggestTimer(d); const box = $('#tSug', body); if (!box) return;
  if (sg && !d.timerSec) { box.innerHTML = `<button type="button" class="chip small" id="useSug">Sugerido: ${fmtShortSec(sg.sec)} · ${TIMER_KINDS[sg.kind].l.toLowerCase()}</button>`;
    $('#useSug', body).onclick = () => { $('[name=tMin]', body).value = Math.floor(sg.sec / 60); $('[name=tSec]', body).value = sg.sec % 60; $('[name=timerKind]', body).value = sg.kind; if (!$('[name=timerAfter]', body).value) $('[name=timerAfter]', body).value = sg.after; box.innerHTML = ''; }; }
};

const PAGES = {
  rutinas: { t: 'Rutinas', e: '🫧', c: '#F2A9BC', d: 'Mañana, noche y post-Box' },
  labios: { t: 'Labios', e: '👄', c: '#EFA3AE', d: 'Plan para curarlos y cortar el hábito' },
  ipl: { t: 'IPL', e: '✨', c: '#D3AEE6', d: 'Philips Lumea por zonas' },
  tinte: { t: 'Tinte', e: '🎨', c: '#E8B796', d: 'Color, raíces e historial' },
  calendarios: { t: 'Calendarios', e: '🗓️', c: '#96D1CC', d: 'Mascarillas, brochas, uñas…' },
  inventario: { t: 'Inventario', e: '🧴', c: '#D6CFC6', d: 'Caducidad, compra y gasto' },
  perfumes: { t: 'Perfumes', e: '🌸', c: '#EFA3AE', d: 'Biblioteca y layering' },
  looks: { t: 'Looks', e: '💄', c: '#F2CF7E', d: 'Maquillaje guardado' },
  unas: { t: 'Uñas', e: '💅', c: '#C98A8B', d: 'Colores por temporada, tu kit y el paso a paso' },
  estilo: { t: 'Estilo', e: '🎨', c: '#C7735F', d: 'Tus colores, reglas y carpetas' },
  peinados: { t: 'Peinados', e: '💇‍♀️', c: '#E8B796', d: 'Los que ves y los que te haces, en un sitio' },
  viaje: { t: 'Viajes', e: '🧳', c: '#A7BCEB', d: 'Maleta, neceser y botiquín para ir marcando' },
  guia: { t: 'Guía', e: '📖', c: '#A8C99A', d: 'Consejos de dermatólogos' },
};

export function renderCare(view, sub, sub2) {
  if (!PAGES[sub]) return hub(view);
  const P = PAGES[sub];
  view.innerHTML = `${topbar()}
    <a class="back" href="#/cuidado">${icon('left')} Cuidado</a>
    <div class="page-banner" style="--c:${P.c}"><h1>${P.t}</h1><p>${P.d}</p></div>
    <div id="careBody" style="--c:${P.c}"></div>`;
  const body = $('#careBody', view);
  ({ rutinas, labios, ipl, tinte, calendarios, inventario, perfumes, looks, unas, estilo, peinados, viaje, guia })[sub](body, sub2);
}

function hub(view) {
  const am = catByKey('am_routine'); const pm = catByKey('pm_routine');
  const zones = itemsOf('care').filter(i => i.data.group === 'ipl');
  const zDue = zones.filter(z => careStatus(z).due).length;
  const block = iplBlock().length;
  const care = itemsOf('care').filter(i => !['ipl', 'tinte'].includes(i.data.group));
  const cDue = care.filter(i => careStatus(i).due).length;
  const exp = products().filter(p => (productExpiry(p)?.days ?? 999) <= 30).length;
  const dyes = itemsOf('dye').sort((a, b) => b.data.day.localeCompare(a.data.day));
  const roots = itemsOf('care').find(i => i.data.key === 'dye_roots');
  const status = {
    rutinas: am || pm ? `Mañana ${am && getVal(am.id, today()) ? '✓' : '·'}  Noche ${pm && getVal(pm.id, today()) ? '✓' : '·'}` : `${products().length} productos`,
    ipl: zones.length ? (zDue ? (block ? 'Toca, pero hoy no' : `${zDue} zonas tocan`) : 'Al día') : 'Sin zonas',
    tinte: dyes.length ? `Último ${relDay(dyes[0].data.day)}` : 'Sin registros',
    calendarios: cDue ? `${cDue} pendientes` : `${care.length} activos`,
    inventario: exp ? `${exp} caducan pronto` : `${products().filter(p => !p.data.finished).length} en uso`,
    perfumes: `${itemsOf('perfume').length} perfumes`,
    looks: `${itemsOf('combo').filter(c => c.data.type === 'look').length} looks`,
    unas: (() => { const n = itemsOf('care').find(i => i.data.key === 'nails'); return n && careStatus(n).next ? `Manicura ${careStatus(n).due ? 'toca ya' : relDay(careStatus(n).next)}` : 'Colores y paso a paso'; })(),
    estilo: settings().style ? settings().style.season : 'Tu paleta y reglas',
    peinados: (() => { const h = itemsOf('hairdo'); const p = h.filter(x => !x.data.tried).length; return h.length ? `${h.length - p} míos · ${p} por probar` : 'Guarda los que te gustan'; })(),
    viaje: tripStatus(),
    guia: (() => { const mine = itemsOf('guide').map(i => i.data); const hid = new Set(mine.flatMap(x => [].concat(x.replaces || []))); return `${mine.length + GUIDE.filter(g => !hid.has(g.id)).length} temas`; })(),
    labios: lipStatusText(),
  };
  const shop = shoppingList();
  status.inventario = exp ? `${exp} caducan pronto` : shop.wish.length ? `${shop.wish.length} por comprar` : status.inventario;
  const badge = { ipl: zDue, calendarios: cDue, inventario: exp, tinte: roots && careStatus(roots).due ? 1 : 0 };
  const { top, rest } = careLayout();
  const tileH = (k, cls = '') => `<a class="hub-tile ${cls}" href="#/cuidado/${k}" style="--c:${PAGES[k].c}">
      ${badge[k] ? `<span class="h-badge">${badge[k]}</span>` : ''}<span class="h-emoji">${PAGES[k].e}</span><b>${PAGES[k].t}</b><span>${status[k]}</span></a>`;
  const rowH = k => `<a class="hub-row" href="#/cuidado/${k}" style="--c:${PAGES[k].c}"><span class="h-emoji">${PAGES[k].e}</span>
      <span class="grow"><b>${PAGES[k].t}</b><span>${status[k]}</span></span>${badge[k] ? `<span class="h-badge">${badge[k]}</span>` : ''}${icon('right')}</a>`;
  view.innerHTML = `${topbar()}
    <div class="page-title"><h1>Cuidado</h1></div>
    <div class="hub">${top.map((k, i) => tileH(k, i === 0 || (top.length % 2 === 0 && i === top.length - 1) ? 'wide' : '')).join('')}</div>
    ${rest.length ? `<div class="section-head"><h2>Para consultar</h2></div><div class="card hub-list">${rest.map(rowH).join('')}</div>` : ''}
    <button class="link-btn mt" id="hubEdit">${icon('edit')} Ordenar y ocultar secciones</button>`;
  $('#hubEdit', view).onclick = hubEditor;
}
// Qué secciones van arriba (uso diario), cuáles abajo (consultar) y cuáles ocultas. Se guarda por perfil.
const DEF_TOP = ['rutinas', 'ipl', 'inventario', 'calendarios', 'peinados', 'unas'];
function careLayout() {
  const L = settings().careLayout || {};
  const hidden = new Set(L.hidden || []);
  const top = (L.top || DEF_TOP).filter(k => PAGES[k] && !hidden.has(k));
  const order = L.rest || [];
  const rest = Object.keys(PAGES).filter(k => !top.includes(k) && !hidden.has(k))
    .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return { top, rest, hidden: [...hidden] };
}
function hubEditor() {
  const L = careLayout();
  const state = {}; L.top.forEach(k => state[k] = 'top'); L.rest.forEach(k => state[k] = 'rest'); L.hidden.forEach(k => state[k] = 'hidden');
  let order = [...L.top, ...L.rest, ...L.hidden];
  const draw = body => {
    body.innerHTML = `<p class="small muted">Arriba van en grande; "Consultar" en una lista corta debajo. Usa las flechas para ordenar.</p>
      <div class="ed-list">${order.map((k, i) => `<div class="hub-ed"><span class="h-emoji">${PAGES[k].e}</span><b class="grow">${PAGES[k].t}</b>
        <span class="mini-seg">${[['top', 'Arriba'], ['rest', 'Consultar'], ['hidden', 'Oculta']].map(([v, l]) => `<button class="${state[k] === v ? 'on' : ''}" data-hk="${k}" data-hv="${v}">${l}</button>`).join('')}</span>
        <span class="hub-arrows"><button data-hup="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">${icon('up')}</button><button data-hdown="${i}" ${i === order.length - 1 ? 'disabled' : ''} aria-label="Bajar">${icon('down')}</button></span></div>`).join('')}</div>
      <button class="btn primary block mt" id="hubOk">Guardar</button>`;
    $$('[data-hk]', body).forEach(b => b.onclick = () => { state[b.dataset.hk] = b.dataset.hv; draw(body); });
    $$('[data-hup]', body).forEach(b => b.onclick = () => { const i = Number(b.dataset.hup); [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(body); });
    $$('[data-hdown]', body).forEach(b => b.onclick = () => { const i = Number(b.dataset.hdown); [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(body); });
    $('#hubOk', body).onclick = async () => {
      await saveSettings({ careLayout: { top: order.filter(k => state[k] === 'top'), rest: order.filter(k => state[k] === 'rest'), hidden: order.filter(k => state[k] === 'hidden') } });
      closeSheet(); rerender();
    };
  };
  sheet('Secciones de Cuidado', '<div id="hubEd"></div>', body => draw($('#hubEd', body)));
}

// ------------------------------------------------------------------ RUTINAS
const DOW_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
let rDay = null;
function stepHtml(p, slot) {
  const d = p.data; const later = d.startAt && d.startAt > today(); const wish = pStatus(p) === 'wish' || later;
  const tag = d.onlyIfMakeup ? ' <span class="pill accent">💄 si te has maquillado</span>' : d.optional ? ' <span class="pill">Opcional</span>' : '';
  const days = slot === 'pm' ? d.pmDays : d.amDays;
  return `<li><span class="grow"><b>${esc(d.type || '')}</b>${tag}${later ? ` <span class="pill accent">🗓 desde el ${Number(d.startAt.slice(8))}/${Number(d.startAt.slice(5, 7))}</span>` : wish ? ' <span class="pill accent">🛒 por comprar</span>' : ''}<br>
    ${esc(d.name)}${d.brand ? ` <span class="muted small">${esc(d.brand)}</span>` : ''}
    ${wish && d.meanwhile ? `<br><span class="small muted">Mientras tanto: ${esc(d.meanwhile)}</span>` : ''}
    ${Array.isArray(days) && days.length ? `<br><span class="small" style="color:var(--c-ink)">${days.length} ${slot === 'pm' ? 'noches' : 'días'} por semana</span>` : ''}
    ${d.note ? `<details class="small muted"><summary>Cómo usarlo</summary>${esc(d.note)}</details>` : ''}
    ${d.timerSec ? `<div class="mt-s">${timerBtn(p.id, d.timerSec)} <span class="small muted">${esc((d.timerLabel || TIMER_KINDS[d.timerKind || 'on'].l).toLowerCase())}</span></div>` : ''}</span></li>`;
}
// ¿Le toca a este cuidado ese día? (misma cuenta que la tabla de 7 días)
function careOnDay(it, day) {
  if (!it.data.last) return false;
  const st = careStatus(it); const start = st.next < today() ? today() : st.next;
  const n = diffDays(day, start); const iv = Number(it.data.interval) || 7;
  return n >= 0 && n % iv === 0;
}
// Paso de cuidado (p. ej. mascarilla) metido en la rutina de la noche que le toca
function careStepHtml(it, viewDay) {
  const masks = products().filter(p => p.data.area === 'Cuidado facial' && /mascarilla/i.test(p.data.type || '') && !p.data.finished && !['drop', 'wish'].includes(pStatus(p)) && !/paquete|recambio/i.test(p.data.name));
  const isToday = viewDay === today();
  return `<li class="care-step"><span class="grow"><b>${esc(it.data.icon || '')} ${esc(it.data.name)}</b> <span class="pill accent">${isToday ? 'toca esta noche' : 'toca ese día'}</span><br>
    ${masks.length ? `<span class="small">Con: ${masks.map(m => esc(m.data.brand ? `${m.data.brand} (${m.data.name})` : m.data.name)).join(' o ')}</span><br>` : ''}
    <span class="small muted">Después del tónico y antes de la crema. Retírala antes de que se seque, extiende lo que sobre y sella con la crema.</span>
    <div class="row gap mt-s">${timerBtn(it.id, it.data.timerSec)}${isToday ? `<button class="btn tiny" data-carestep="${it.id}">Hecho</button>` : ''}</div></span></li>`;
}
function rutinas(root) {
  const has = products().length > 0;
  const dow = rDay ?? new Date().getDay();
  const notes = settings().routineNotes || {};
  const mode = settings().routineMode || 'completa';
  const mkd = settings().makeupDay;
  const madeUp = mkd?.day === today() ? !!mkd.on : null;
  const viewDay = addDays(today(), (dow - new Date().getDay() + 7) % 7);
  const careTonight = itemsOf('care').filter(i => i.data.group === 'piel' && careOnDay(i, viewDay));
  // Inserta los cuidados de piel de ese día (mascarilla…) en la noche, justo después del tónico
  const withCare = (slot, htmls, list) => {
    if (slot !== 'pm' || !careTonight.length) return htmls.join('');
    let at = list.map(p => /t[oó]nico/i.test(p.data.type || '')).lastIndexOf(true) + 1;
    if (at === 0) at = list.findIndex(p => /crema|hidratante/i.test(p.data.type || '')); if (at < 0) at = htmls.length;
    const out = htmls.slice(); out.splice(at, 0, ...careTonight.map(it => careStepHtml(it, viewDay)));
    return out.join('');
  };
  const block = (slot, title, catKey) => {
    const all = routineProducts(slot, dow);
    const list = all.filter(p => !(mode === 'esencial' && p.data.optional) && !(slot === 'pm' && p.data.onlyIfMakeup && madeUp === false));
    const hidden = all.length - list.length;
    const rules = checkRoutine(slot);
    const cat = catByKey(catKey);
    const done = cat && getVal(cat.id, today());
    return `<section class="card">
      <div class="row between"><h3>${title}</h3>${cat && rDay === null ? `<button class="btn tiny ${done ? 'primary' : 'ghost'}" data-done="${cat.id}">${done ? '✓ Hecha' : 'Marcar hecha'}</button>` : ''}</div>
      ${notes[slot] ? `<p class="small muted">${esc(notes[slot])}</p>` : ''}
      ${slot === 'pm' && all.some(p => p.data.onlyIfMakeup) ? `<div class="chips mb"><span class="small" style="font-weight:700;align-self:center">¿Te has maquillado hoy?</span>
        <button class="chip small ${madeUp === true ? 'on' : ''}" data-mk="1">💄 Sí</button><button class="chip small ${madeUp === false ? 'on' : ''}" data-mk="0">No</button></div>` : ''}
      ${list.length ? `<ol class="steps">${withCare(slot, list.map(p => stepHtml(p, slot)), list)}</ol>` : '<p class="muted small">Sin productos asignados a esta rutina.</p>'}
      ${hidden ? `<p class="small muted">${hidden} paso${hidden > 1 ? 's' : ''} oculto${hidden > 1 ? 's' : ''}${mode === 'esencial' ? ' (opcionales)' : ''}${slot === 'pm' && madeUp === false ? ': sin maquillaje basta con una limpieza' : ''}.</p>` : ''}
      ${rules.length ? rules.map(r => `<p class="note ${r.level}">${r.level === 'warn' ? '⚠️' : 'ℹ️'} ${esc(r.msg)}</p>`).join('')
        : list.length ? '<p class="note ok">✓ Rutina compatible: sin combinaciones irritantes.</p>' : ''}
    </section>`;
  };
  // Semana: qué productos con días van cada noche
  const rot = products().filter(p => !p.data.finished && !['drop', 'pause'].includes(pStatus(p)) && (p.data.slot === 'pm' || p.data.slot === 'both') && Array.isArray(p.data.pmDays) && p.data.pmDays.length);
  const order = [1, 2, 3, 4, 5, 6, 0];
  root.innerHTML = `
    ${!has ? `<div class="card empty"><p>Aún no tienes productos.</p>
      <button class="btn primary" id="loadSample">Cargar la lista de productos de ejemplo</button></div>` : ''}
    <div class="seg">${[['completa', 'Completa'], ['esencial', 'Solo lo esencial']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-mode="${k}">${l}</button>`).join('')}</div>
    <div class="chips rail mb">${order.map(n => `<button class="chip ${n === dow ? 'on' : ''}" data-dow="${n}">${n === new Date().getDay() ? 'Hoy' : DOW_LONG[n].slice(0, 3)}</button>`).join('')}</div>
    ${rDay !== null && rDay !== new Date().getDay() ? `<p class="small muted">Viendo la rutina del ${DOW_LONG[dow]}.</p>` : ''}
    ${block('am', '☀️ Mañana', 'am_routine')}
    ${block('pm', '🌙 Noche', 'pm_routine')}
    ${weekGrid(rot, order)}
    <section class="card"><h3>🏋️ Protocolo post-Box</h3><ol class="steps">${POST_GYM_PROTOCOL.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>
    <p class="muted small center">Para cambiar el orden, los días o la rutina de un producto, edítalo en <a href="#/cuidado/inventario">Inventario</a>.</p>`;
  $('#loadSample', root)?.addEventListener('click', loadSamples);
  $$('[data-mode]', root).forEach(b => b.onclick = async () => { await saveSettings({ routineMode: b.dataset.mode }); rerender(); });
  $$('[data-mk]', root).forEach(b => b.onclick = async () => {
    const on = b.dataset.mk === '1';
    await saveSettings({ makeupDay: madeUp === on ? null : { day: today(), on } }); rerender();
  });
  $$('[data-dow]', root).forEach(b => b.onclick = () => { const n = Number(b.dataset.dow); rDay = n === new Date().getDay() ? null : n; rerender(); });
  $$('[data-carestep]', root).forEach(b => b.onclick = async () => { await markCareDone(S.items.find(i => i.id === b.dataset.carestep)); toast('Registrado'); rerender(); });
  $$('[data-done]', root).forEach(b => b.onclick = async () => {
    const id = b.dataset.done; await setVal(id, !getVal(id, today()), today()); rerender();
  });
}

// "Tu semana": productos que van por noches + cuidados semanales colocados según cuándo los hiciste
function weekGrid(rot, order) {
  // Próximos 7 días empezando hoy (así siempre ves lo que viene)
  const t = today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i));
  const dowOf = d => new Date(d + 'T12:00').getDay();
  const bp = bodyPlan();
  const weekly = itemsOf('care').filter(i => i.data.group !== 'ipl' && !(i.data.key === 'body_scrub' && bp.scrubs.length) && i.data.last && Number(i.data.interval) <= 14 && ['piel', 'pelo', 'cuerpo'].includes(i.data.group));
  const careDays = it => {
    const st = careStatus(it); const out = new Set();
    let d = st.next < t ? t : st.next;
    while (d <= days[6]) { if (d >= days[0]) out.add(d); d = addDays(d, Number(it.data.interval) || 7); }
    return out;
  };
  const coming = products().filter(p => (pStatus(p) === 'wish' || (p.data.startAt && p.data.startAt > today())) && (p.data.slot === 'pm' || p.data.slot === 'both') && !(p.data.pmDays || []).length);
  const tr = training();
  if (!rot.length && !weekly.length && !tr.length) return '';
  const cell = (on, col, isToday) => `<span style="height:22px;border-radius:7px;background:${on ? col : 'var(--soft)'};${isToday ? 'outline:2px solid var(--ink);outline-offset:-2px' : ''}"></span>`;
  const head = `<span></span>${days.map(d => `<b class="center" style="${d === t ? 'color:var(--c-ink)' : ''}">${d === t ? 'Hoy' : DOW_SHORT[dowOf(d)]}</b>`).join('')}`;
  const short = s => { s = s.replace(/ \(.*\)/, ''); return s.length > 22 ? s.slice(0, 21) + '…' : s; };
  const label = (txt, sub) => `<span class="wk-label">${txt}${sub ? `<small>${sub}</small>` : ''}</span>`;
  return `<section class="card"><h3>Tus próximos 7 días</h3>
    <div class="wk-grid">${head}
      ${rot.length ? `<span class="wk-sec">Noches</span>` : ''}
      ${rot.map(p => label(esc(short(p.data.brand || p.data.name)), p.data.startAt && p.data.startAt > today() ? `🗓 desde el ${Number(p.data.startAt.slice(8))}/${Number(p.data.startAt.slice(5, 7))}` : pStatus(p) === 'wish' ? '🛒 cuando llegue' : '') + days.map(d => cell(p.data.pmDays.includes(dowOf(d)), 'var(--c)', d === t)).join('')).join('')}
      <span class="wk-sec">Cuerpo y depilación</span>
      ${tr.length ? `${label('🏋️ Entreno', [...new Set(tr.map(x => x.time))].join(' / '))}${days.map(d => cell(!!trainingOn(d), '#9CCFB5', d === t)).join('')}` : ''}
      ${outDays().length ? `${label('🥂 Salir')}${days.map(d => cell(outDays().includes(dowOf(d)), '#E8C979', d === t)).join('')}` : ''}
      ${[['shave', '🪒 Rasurar', '#EDC2A8'], ['ipltest', '🧪 Prueba IPL', '#D3AEE6'], ['ipl', '✨ IPL', '#B78FD6'], ['scrub', '🧽 Exfoliar', '#E9A98A']].filter(([k]) => bp.items.some(e => e.kind === k && e.day <= days[6])).map(([k, l, col]) => label(l, k === 'ipl' ? (bp.items.find(e => e.kind === k)?.time ? 'noche' : '') : '') + days.map(d => cell(bp.items.some(e => e.kind === k && e.day === d), col, d === t)).join('')).join('')}
      ${weekly.length ? `<span class="wk-sec">Cuidados</span>` : ''}
      ${weekly.map(it => { const ds = careDays(it); return label(`${esc(it.data.icon || '')} ${esc(short(it.data.name))}`) + days.map(d => cell(ds.has(d), CARE_GROUP_COLORS[it.data.group] || 'var(--c)', d === t)).join(''); }).join('')}
    </div>
    ${bodyWhy(bp, days[6])}
    ${coming.length ? `<p class="small muted mt-s">Se incorporan: ${coming.map(p => `<b>${esc(p.data.brand || p.data.name)}</b> ${p.data.startAt && p.data.startAt > today() ? `desde el ${Number(p.data.startAt.slice(8))}/${Number(p.data.startAt.slice(5, 7))} ` : pStatus(p) === 'wish' ? 'cuando llegue ' : ''}${p.data.onlyIfMakeup ? '(noches que te maquilles)' : '(cada noche)'}`).join(', ')}.</p>` : ''}
    <p class="small muted">Los cuidados se recolocan solos según el día que los marques como hechos.</p></section>`;
}

// Lista con el porqué de cada día del cuerpo
const DOWN = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const dayLbl = d => d === today() ? 'Hoy' : d === addDays(today(), 1) ? 'Mañana' : `${DOWN[new Date(d + 'T12:00').getDay()]} ${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
function bodyWhy(bp, until) {
  const list = bp.items.filter(e => e.day <= until);
  if (!list.length) return '';
  return `<details class="why mt-s"><summary class="small"><b>Por qué estos días</b></summary><ul class="tips small">${list.map(e => `<li><b>${dayLbl(e.day)} · ${e.icon} ${esc(e.title)}${e.time ? ` · desde las ${e.time}` : ''} · ${e.min} min.</b> ${esc(e.why)}</li>`).join('')}</ul>
    <p class="small muted">Reglas: IPL 12 h después de entrenar; después, 24 h sin sudar ni desodorante o perfume en la zona; exfoliante nunca 48 h antes ni después del IPL; rasurar la víspera. Si cambias tus entrenos o tus días de salir (Mi perfil), todo se recoloca solo.</p></details>`;
}

// ------------------------------------------------------------------ LABIOS
function lipStatusText() {
  const lp = lipsPlan(); if (!lp) return 'Sin activar';
  if (lp.cured) return 'Curados ✨';
  const cat = catByKey('lips');
  return `Día ${diffDays(today(), lp.start) + 1}${cat ? ` · racha ${streak(cat)}` : ''}`;
}
function labios(root) {
  const lp = lipsPlan();
  if (!lp) {
    root.innerHTML = `<div class="card empty"><p>Un plan de 2–3 semanas para curar los labios y dejar de morderlos o arrancarlos: registro de impulsos, bálsamo como “tic” y pausa de los productos que resecan.</p>
      <button class="btn color" id="startLips">Empezar el plan</button></div>`;
    $('#startLips', root).onclick = async () => {
      await saveSettings({ lips: { start: today(), cured: false } });
      if (!catByKey('lips')) { const { applyTemplate } = await import('./store.js'); await applyTemplate(['lips'], []); }
      rerender();
    };
    return;
  }
  const cat = catByKey('lips');
  const dayN = diffDays(today(), lp.start) + 1;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today(), -6 + i));
  const trig = lipTriggers();
  const wk = trig.filter(t => diffDays(today(), t.data.day) < 7);
  const stopped = wk.filter(t => t.data.outcome === 'frenado').length;
  const top = Object.entries(wk.reduce((a, t) => ({ ...a, [t.data.where]: (a[t.data.where] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const lipsP = products().filter(p => p.data.sub === 'Labios' || /labi|lip|b[aá]lsamo|gloss/i.test(`${p.data.type} ${p.data.name}`));
  const now = lipsP.filter(p => ['keep', 'use', 'useup'].includes(pStatus(p)) && !p.data.finished);
  const paused = lipsP.filter(p => pStatus(p) === 'pause');
  const todayDone = cat && getVal(cat.id, today());
  const DOWS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  root.innerHTML = `
    <section class="card plan">
      <div class="row between"><h2>${lp.cured ? 'Labios curados' : `Día ${dayN}`}</h2><span class="small" style="color:#C9C3BC">${lp.cured ? `desde el ${fmtShort(lp.curedAt)}` : 'meta: 14–21 días sin tocarlos'}</span></div>
      ${cat ? `<div style="display:flex;gap:6px;margin:14px 0 8px">${week.map(d => {
        const ok = getVal(cat.id, d);
        return `<div style="flex:1;text-align:center"><div style="height:34px;border-radius:10px;background:${ok ? '#AED6A4' : 'rgba(255,255,255,.1)'};display:grid;place-items:center;color:#3A3734;font-weight:800">${ok ? '✓' : ''}</div><span style="font-size:11px;color:#C9C3BC">${DOWS[parseInt(new Date(d + 'T12:00').getDay())]}</span></div>`;
      }).join('')}</div>
      <button class="btn block" id="lipToday" style="background:${todayDone ? '#AED6A4' : '#F3F0EB'};color:#3A3734">${todayDone ? '✓ Hoy no los he tocado' : 'Hoy no me he tocado los labios'}</button>
      <p class="note-line">Racha: ${streak(cat)} días. Si un día fallas, no pasa nada: mañana vuelves a empezar.</p>` : ''}
    </section>

    <div class="section-head"><h2>¿Has notado el impulso?</h2></div>
    <p class="small muted" style="margin-top:-6px">Apúntalo: solo con fijarte ya lo haces menos.</p>
    <div class="chips">${LIP_TRIGGERS.map(([k, l]) => `<button class="chip" data-trig="${k}">${l}</button>`).join('')}</div>
    ${wk.length ? `<div class="kpis mt"><div><b>${wk.length}</b><span>impulsos esta semana</span></div><div><b>${stopped}</b><span>frenados</span></div><div><b>${top ? esc((LIP_TRIGGERS.find(x => x[0] === top[0]) || ['', top[0]])[1].split(' ')[0]) : '—'}</b><span>${top ? 'situación más repetida' : ''}</span></div></div>` : ''}

    <section class="card mt"><h3>Cuando notes el impulso</h3>
      <ol class="steps">
        <li>Ponte bálsamo en vez de tocar la piel: se ablanda y deja de “pedirte” que la arranques.</li>
        <li>Junta los labios suavemente, apriétalos un poco y respira.</li>
        <li>Ten algo en las manos, o mastica chicle sin azúcar.</li>
        <li>¿Un pellejo? No lo arranques: bálsamo y, como mucho, cortaúñas limpio.</li>
      </ol></section>

    <section class="card"><h3>Día y noche</h3>
      <p class="small"><b>De día:</b> bálsamo reparador sin perfume, varias veces. <b>De noche:</b> capa gruesa de vaselina o Aquaphor (está en tu rutina de noche).</p>
      <p class="small"><b>Evita:</b> mentol, alcanfor o sabor (tipo Carmex), exfoliantes labiales y mates de larga duración. Bebe agua de sobra los días de CrossFit.</p>
    </section>

    ${now.length ? `<div class="section-head"><h2>Usa ahora</h2></div><div class="card list">${now.map(p => `<div class="li"><span>${STATUS[pStatus(p)].e}</span><span class="grow">${esc(p.data.name)} <span class="small muted">${esc(p.data.brand || '')}</span></span></div>`).join('')}</div>` : ''}
    ${paused.length ? `<div class="section-head"><h2>En pausa</h2><span class="small muted">${paused.length}</span></div><div class="card list">${paused.map(p => `<div class="li"><span>⏸️</span><span class="grow">${esc(p.data.name)} <span class="small muted">${esc(p.data.brand || '')}</span><br><span class="small muted">Al curarse: ${STATUS[p.data.afterCure || 'use'].l.toLowerCase()}</span></span></div>`).join('')}</div>` : ''}
    ${!lp.cured ? '<button class="btn ghost block mt" id="cured">Mis labios ya están curados</button>' : ''}
    <p class="small muted mt">Si cuesta mucho cortarlo, un psicólogo especializado en estos hábitos funciona muy bien. Si una herida por dentro no se cura en 2–3 semanas, consulta al médico o al dentista. <a href="#/cuidado/guia/p-labios">Guía completa</a></p>`;
  $('#lipToday', root)?.addEventListener('click', async () => { await setVal(cat.id, !todayDone, today()); if (!todayDone) toast('Un día más ✨'); rerender(); });
  $$('[data-trig]', root).forEach(b => b.onclick = () => sheet('¿Qué ha pasado?', `<div class="stack">
      <button class="btn color block" data-out="frenado" style="--c:#A8C99A">Lo he frenado (bálsamo, respirar…)</button>
      <button class="btn ghost block" data-out="tocado">Me los he tocado</button></div>`, body => {
    $$('[data-out]', body).forEach(x => x.onclick = async () => {
      await addItem('liptrigger', { day: today(), at: new Date().toISOString(), where: b.dataset.trig, outcome: x.dataset.out });
      closeSheet(); toast(x.dataset.out === 'frenado' ? '¡Bien frenado!' : 'Apuntado. Bálsamo y seguimos'); rerender();
    });
  }));
  $('#cured', root)?.addEventListener('click', async () => {
    if (await confirmBox(`Los ${paused.length} productos en pausa pasarán a su estado final (gastar o reponer).`, 'Están curados')) { await cureLips(); toast('¡Labios curados! ✨'); rerender(); }
  });
}

async function loadSamples() {
  for (const p of SAMPLE_PRODUCTS) await addItem('product', { ...p, openedAt: null, price: null, finished: false, low: false });
  if (!itemsOf('perfume').length) for (const p of SAMPLE_PERFUMES) await addItem('perfume', p);
  if (!itemsOf('combo').length) for (const c of SAMPLE_COMBOS) await addItem('combo', c);
  toast('Productos cargados ✨'); rerender();
}

// ------------------------------------------------------------------ IPL
function ipl(root) {
  const zones = itemsOf('care').filter(i => i.data.group === 'ipl');
  const block = iplBlock();
  const lw = lastWorkout();
  const s = settings();
  const nextDue = zones.map(z => careStatus(z)).filter(x => x.next).sort((a, b) => a.next.localeCompare(b.next))[0];
  root.innerHTML = `
    <section class="card ipl-status ${block.length ? 'blocked' : 'ok'}">
      <div class="row gap center">${block.length ? icon('lock', 'big') : '<span class="big-emoji">✨</span>'}
        <div><h2>${block.length ? 'Hoy no es buen momento' : 'Puedes hacer IPL'}</h2>
        <p class="small">Philips Lumea 9000, ${zones.length} zonas</p></div></div>
      ${block.map(b => `<p class="note warn">${esc(b.msg)}</p>`).join('')}
      ${lw ? `<p class="small">Último entreno registrado: ${lw.toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</p>` : ''}
    </section>

    ${(() => { const s1 = bodyPlan().items.filter(e => ['ipl', 'ipltest', 'shave'].includes(e.kind)).slice(0, 4); return s1.length ? `<section class="card">
      <h3>Tu plan</h3>
      <div class="list">${s1.map(e => `<div class="plan-row"><b>${dayLbl(e.day)}${e.time ? ` · ${e.time}` : ''}</b><span>${e.icon} ${esc(e.title)} · ${e.min} min</span><span class="small muted">${esc(e.why)}</span></div>`).join('')}</div>
    </section>` : ''; })()}
    ${training().length ? `<section class="card">
      <h3>Tus mejores noches para IPL</h3>
      <div class="ipl-days">${iplDays(7).map(d => `<span class="ipl-day ${d.level}"><b>${d.day === today() ? 'Hoy' : DOW_SHORT[new Date(d.day + 'T12:00').getDay()]}</b><small>${d.day.slice(8)}</small>${d.train ? `<small>🏋️ ${esc(d.train.time || '')}</small>` : '<small>—</small>'}</span>`).join('')}</div>
      <p class="small muted mt-s"><b class="lvl best">●</b> Ideal: ni entreno ese día ni al siguiente. <b class="lvl ok">●</b> Vale: 12 h entre entreno e IPL. <b class="lvl no">●</b> Mejor no. Tu horario se cambia en Mi perfil.</p>
    </section>` : ''}
    <section class="card">
      <h3>Planifica entreno + IPL</h3>
      <ul class="tips">
        <li><b>El día de IPL:</b> entrena por la mañana y haz el IPL por la noche, con al menos 12 h entre medias. O descansa ese día.</li>
        <li><b>La víspera:</b> rasura las zonas para que la piel no esté recién irritada.</li>
        <li><b>El día después:</b> entreno suave o descanso; evita sauna y agua muy caliente.</li>
        <li><b>Exfoliación corporal:</b> deja 48 h antes y después del IPL. La app te avisa.</li>
        <li><b>Después:</b> crema sin perfume. 24 h sin desodorante, perfume ni bruma en la zona; 48 h sin exfoliante; SPF si va al sol.</li>
        <li><b>Sol:</b> protege las zonas tratadas, sobre todo las primeras 48 h.</li>
      </ul>
      ${(() => { const n = bodyPlan().items.find(e => e.kind === 'ipl'); return n ? `<p class="small">Próxima sesión: <b>${dayLbl(n.day)} a las ${n.time}</b> (más abajo, el porqué)</p>` : nextDue ? `<p class="small">Próxima sesión: <b>${nextDue.next <= today() ? 'ya toca' : fmtShort(nextDue.next)}</b></p>` : ''; })()}
    </section>

    <div class="section-head"><h2>Zonas</h2></div>
    <div class="zones">${zones.map(z => {
      const st = careStatus(z); const d = z.data;
      const total = d.phase === 'mantenimiento' ? 8 : 4;
      const n = d.phase === 'mantenimiento' ? Math.max(0, (d.sessions || 0) - 4) : (d.sessions || 0);
      return `<div class="zone ${st.tone}">
        <div class="row between"><b>${esc(d.name)}</b><span class="pill ${st.tone}">${esc(st.label)}</span></div>
        <p class="small muted">${esc(d.head || '')} · ${d.phase === 'mantenimiento' ? 'Mantenimiento (cada 4 sem.)' : 'Fase inicial (cada 2 sem.)'}</p>
        <div class="dots">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
        <p class="small">Última: ${d.last ? `${fmtShort(d.last)} (${relDay(d.last)})` : '—'}</p>
        <div class="row gap wrap mt-s">
          <button class="btn tiny ${block.length ? 'ghost' : 'primary'}" data-ipl="${z.id}">Sesión hecha hoy</button>
          <button class="btn tiny ghost" data-ipledit="${z.id}">Editar</button>
        </div></div>`;
    }).join('') || '<p class="muted">No tienes zonas IPL. Añádelas en Calendarios.</p>'}</div>

    <section class="card">
      <h3>Checklist antes de empezar</h3>
      <div class="list" id="preList">${[
        'No he entrenado en las últimas 12 h',
        'Zona rasurada (o cera hace +24 h)',
        'Piel limpia y seca: sin cremas, desodorante ni perfume',
        'Cristal y cabezal limpios',
        'Sin sol directo sin protección en 4 semanas',
        'Prueba de piel hecha si retomo tras el verano o tras sol',
      ].map((t, i) => `<label class="check-row"><input type="checkbox" data-pre="${i}"><span class="grow">${t}</span></label>`).join('')}</div>
      <p class="small muted mt-s">Después: limpia el cristal y el cabezal antes de guardarla.</p>
    </section>

    <section class="card">
      <h3>Sol y bronceado</h3>
      <p class="small muted">Si tomas el sol sin protección en las zonas, Philips recomienda esperar 4 semanas antes de retomar (2 semanas tras autobronceador).</p>
      <div class="grid2">
        <label class="field"><span>Último sol sin protección</span><input type="date" id="lastSun" value="${s.lastSun || ''}"></label>
        <label class="field"><span>Último autobronceador</span><input type="date" id="lastTan" value="${s.lastSelfTan || ''}"></label>
      </div>
    </section>
    <p class="small muted center">Fuentes: <a href="${SOURCES.lumea_freq.u}" target="_blank" rel="noopener">${esc(SOURCES.lumea_freq.t)}</a> · <a href="${SOURCES.lumea_prep.u}" target="_blank" rel="noopener">${esc(SOURCES.lumea_prep.t)}</a></p>`;

  $$('[data-ipl]', root).forEach(b => b.onclick = async () => {
    const z = S.items.find(i => i.id === b.dataset.ipl);
    if (block.length && !confirm('La app no lo recomienda ahora mismo. ¿Registrar igualmente?')) return;
    await markCareDone(z); toast(`IPL ${z.data.name} registrada`); rerender();
  });
  $$('[data-ipledit]', root).forEach(b => b.onclick = () => iplEdit(S.items.find(i => i.id === b.dataset.ipledit)));
  $('#lastSun', root).onchange = e => saveSettings({ lastSun: e.target.value || null }).then(rerender);
  $('#lastTan', root).onchange = e => saveSettings({ lastSelfTan: e.target.value || null }).then(rerender);
}

function iplEdit(z) {
  const d = z.data;
  sheet(`IPL · ${d.name}`, `
    <div class="stack">
      <label class="field"><span>Nombre de la zona</span><input name="name" value="${esc(d.name)}"></label>
      <label class="field"><span>Cabezal</span><input name="head" value="${esc(d.head || '')}"></label>
      <label class="field"><span>Fase</span><select name="phase" class="input">
        <option value="inicial" ${d.phase !== 'mantenimiento' ? 'selected' : ''}>Inicial (cada 2 semanas)</option>
        <option value="mantenimiento" ${d.phase === 'mantenimiento' ? 'selected' : ''}>Mantenimiento (cada 4 semanas)</option></select></label>
      <div class="grid2">
        <label class="field"><span>Sesiones hechas</span><input type="number" name="sessions" value="${d.sessions || 0}"></label>
        <label class="field"><span>Última sesión</span><input type="date" name="last" value="${d.last || ''}"></label>
      </div>
      <button class="btn ghost" id="restart">Reiniciar fase inicial</button>
      <div class="row gap"><button class="btn danger ghost" id="del">${icon('trash')}</button><button class="btn primary grow" id="save">Guardar</button></div>
    </div>`, body => {
    $('#save', body).onclick = async () => { const f = formData(body); await saveItem(z, { ...f, last: f.last || null }); closeSheet(); rerender(); };
    $('#restart', body).onclick = async () => { await saveItem(z, { phase: 'inicial', sessions: 0, last: null }); closeSheet(); toast('Fase inicial reiniciada'); rerender(); };
    $('#del', body).onclick = async () => { if (await confirmBox(`Borrar la zona ${d.name}`)) { await deleteItem(z); rerender(); } };
  });
}

// ------------------------------------------------------------------ CALENDARIOS
function calendarios(root) {
  const all = itemsOf('care');
  const groups = [...new Set(all.map(i => i.data.group))];
  const missing = CARE_CATALOG.filter(c => !all.some(i => i.data.key === c.key));
  root.innerHTML = `
    ${groups.map(g => `<div class="section-head"><h2>${esc(CARE_GROUPS[g] || g)}</h2></div><div class="card list">${all.filter(i => i.data.group === g).map(i => {
      const st = careStatus(i);
      return `<div class="care-row"><span class="ci">${esc(i.data.icon || '•')}</span>
        <div class="grow"><div class="row between gap" style="align-items:flex-start"><b>${esc(i.data.name)}</b><span class="pill ${st.tone}">${esc(st.label)}</span></div>
        <div class="small muted">${i.data.group === 'ipl' ? (i.data.phase === 'mantenimiento' ? 'cada 4 semanas' : 'cada 2 semanas') : `cada ${i.data.interval} días`} · última ${i.data.last ? fmtShort(i.data.last) : '—'}</div>
        ${i.data.tip ? `<details class="small muted"><summary>Consejo</summary>${esc(i.data.tip)}</details>` : ''}
        <div class="row gap mt-s">${i.data.group === 'ipl' ? '<a class="btn tiny ghost" href="#/cuidado/ipl">Ver IPL</a>' : `<button class="btn tiny" data-ok="${i.id}">${icon('check')} ${st.unset ? 'Hecho hoy (empezar)' : 'Hecho hoy'}</button>`}
        ${timerBtn(i.id, i.data.timerSec)}
        <button class="btn tiny ghost" data-ed="${i.id}">${icon('edit')} Editar</button></div></div></div>`;
    }).join('')}</div>`).join('') || '<p class="muted">Sin calendarios todavía.</p>'}
    <div class="row gap mt"><button class="btn primary grow" id="addCare">${icon('plus')} Nuevo calendario</button></div>
    ${missing.length ? `<div class="section-head"><h2>Sugerencias</h2></div><div class="chips wrap">${missing.map(c => `<button class="chip" data-add="${c.key}">${c.icon} ${esc(c.name)}</button>`).join('')}</div>` : ''}`;
  $$('[data-ok]', root).forEach(b => b.onclick = async () => {
    const it = S.items.find(i => i.id === b.dataset.ok);
    const blk = it.data.key === 'body_scrub' ? scrubBlock() : null;
    if (blk && !(await confirmBox(blk, 'Registrar igualmente'))) return;
    await markCareDone(it); toast('Registrado'); rerender();
  });
  $$('[data-ed]', root).forEach(b => b.onclick = () => {
    const it = S.items.find(i => i.id === b.dataset.ed);
    it.data.group === 'ipl' ? iplEdit(it) : careEdit(it);
  });
  $('#addCare', root).onclick = () => careEdit(null);
  $$('[data-add]', root).forEach(b => b.onclick = async () => {
    const c = CARE_CATALOG.find(x => x.key === b.dataset.add);
    await addItem('care', c.group === 'ipl'
      ? { key: c.key, group: 'ipl', name: c.name, icon: c.icon, head: c.head, phase: 'inicial', sessions: 0, interval: 14, last: null }
      : { key: c.key, group: c.group, name: c.name, icon: c.icon, interval: c.interval, last: null, tip: c.tip || '' });
    rerender();
  });
}

function careEdit(it) {
  const d = it?.data || { name: '', icon: '✨', group: 'piel', interval: 7, last: null };
  sheet(it ? 'Editar calendario' : 'Nuevo calendario', `
    <div class="stack">
      <div class="grid-icon"><label class="field"><span>Icono</span><input name="icon" maxlength="4" value="${esc(d.icon)}"></label>
      <label class="field"><span>Nombre</span><input name="name" value="${esc(d.name)}" placeholder="Pre-poo, mascarilla de arcilla…"></label></div>
      <label class="field"><span>Grupo</span><select name="group" class="input">${Object.entries(CARE_GROUPS).filter(([k]) => k !== 'ipl').map(([k, v]) => `<option value="${k}" ${d.group === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="grid2"><label class="field"><span>Cada (días)</span><input type="number" name="interval" value="${d.interval}"></label>
      <label class="field"><span>Última vez</span><input type="date" name="last" value="${d.last || ''}"></label></div>
      <label class="field"><span>Nota / consejo</span><input name="tip" value="${esc(d.tip || '')}"></label>
      ${timerFields(d)}
      <div class="row gap">${it ? `<button class="btn danger ghost" id="del">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="save">Guardar</button></div>
    </div>`, body => {
    bindTimerSuggest(body, { ...d, type: d.name });
    $('#save', body).onclick = async () => {
      const f = formData(body); if (!f.name) return toast('Ponle un nombre');
      const tm = readTimer(f);
      const data = { ...f, ...tm, interval: f.interval || 7, last: f.last || null };
      it ? await saveItem(it, data) : await addItem('care', data);
      closeSheet(); rerender();
    };
    $('#del', body)?.addEventListener('click', async () => { if (await confirmBox(`Borrar "${d.name}"`)) { await deleteItem(it); rerender(); } });
  });
}

// ------------------------------------------------------------------ INVENTARIO
let invTab = 'productos'; let invStatus = 'all'; let invArea = 'all'; let invQuery = ''; const invOpen = new Set();
function inventario(root) {
  const list = products();
  const counts = Object.fromEntries(Object.keys(STATUS).map(k => [k, list.filter(p => pStatus(p) === k && !p.data.finished).length]));
  const shop = shoppingList();
  const noBuy = settings().noBuy || [];
  const check = list.filter(p => !p.data.finished && !p.data.unopened && pStatus(p) !== 'wish' && !/desmaquill|remover/i.test(`${p.data.type} ${p.data.name}`) && /m[aá]scara|gloss|lip oil|aceite labial|larga duraci|tinte|labial l[ií]quido/i.test(`${p.data.type} ${p.data.name}`) && (!p.data.openedAt || (productExpiry(p)?.days ?? 1) < 0));
  root.innerHTML = `
    <div class="seg">${[['productos', 'Mis productos'], ['compra', `Compra${shop.wish.length + shop.refill.length + shop.ask.length ? ` (${shop.wish.length + shop.refill.length + shop.ask.length})` : ''}`], ['gasto', 'Gasto']].map(([k, l]) => `<button class="${invTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="invBody"></div>`;
  const body = $('#invBody', root);
  $$('[data-tab]', root).forEach(b => b.onclick = () => { invTab = b.dataset.tab; rerender(); });

  if (invTab === 'compra') {
    const byStore = {};
    shop.wish.forEach(p => { (byStore[p.data.store || 'Sin tienda'] ||= []).push(p); });
    const total = shop.wish.reduce((a, p) => a + (Number(p.data.price) || 0), 0);
    body.innerHTML = `
      ${Object.keys(byStore).length ? Object.entries(byStore).map(([st, ps]) => `<div class="section-head"><h2>🛒 ${esc(st)}</h2><span class="small muted">${ps.length}</span></div>
        <div class="card list">${ps.map(p => `<div class="li"><button class="grow" data-pe="${p.id}" style="text-align:left"><b>${esc(p.data.name)}</b> <span class="small muted">${esc(p.data.brand || '')}</span>
          ${p.data.note ? `<br><span class="small muted">${esc(p.data.note.length > 80 ? p.data.note.slice(0, 80) + '…' : p.data.note)}</span>` : ''}</button>
          ${p.data.price ? `<span class="small" style="font-weight:700">${p.data.priceEst ? '≈ ' : ''}${eur(p.data.price)}</span>` : ''}
          <button class="icon-btn" data-pe="${p.id}" aria-label="Editar">${icon('edit')}</button>
          <button class="btn tiny" data-bought="${p.id}">Comprado</button></div>`).join('')}</div>`).join('')
        : '<div class="card empty"><p>No tienes nada pendiente de comprar.</p></div>'}
      ${total ? `<p class="small muted">Total aproximado: <b>${eur(total)}</b>. Toca un producto para editarlo o borrarlo.</p>` : ''}
      <button class="btn ghost block mt-s" id="addWish">${icon('plus')} Añadir a la lista</button>
      ${shop.refill.length ? `<div class="section-head"><h2>Reponer</h2><span class="small muted">${shop.refill.length}</span></div>
        <p class="small muted" style="margin-top:-6px">Cuando lo compres, pulsa Comprado: sale de aquí y el bote nuevo entra en tu inventario.</p>
        <div class="card list">${shop.refill.map(x => `<div class="li"><span>${STATUS[pStatus(x.p)].e}</span><div class="grow"><b>${esc(x.what)}</b><br><span class="small muted">${x.why}: ${esc(x.p.data.name)}</span></div>
          <button class="btn tiny" data-refill="${x.p.id}">Comprado</button><button class="icon-btn" data-skip="${x.p.id}" aria-label="Quitar de Reponer">${icon('x')}</button></div>`).join('')}</div>` : ''}
      ${shop.ask.length ? `<div class="section-head"><h2>¿Lo repones?</h2></div><p class="small muted" style="margin-top:-6px">Se están acabando y aún no has decidido.</p>
        <div class="card list">${shop.ask.map(p => `<div class="li"><div class="grow"><b>${esc(p.data.name)}</b> <span class="small muted">${esc(p.data.brand || '')}</span></div>
          <button class="btn tiny" data-ask="${p.id}" data-v="keep">✅ Sí</button><button class="btn tiny ghost" data-ask="${p.id}" data-v="useup">🟡 No</button></div>`).join('')}</div>` : ''}
      ${noBuy.length ? `<div class="section-head"><h2>No comprar</h2></div><section class="card" style="--c:#EFA3AE"><ul class="tips">${noBuy.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <button class="btn tiny ghost" id="editNoBuy">Editar lista</button></section>` : '<button class="btn tiny ghost" id="editNoBuy">Añadir lista de “no comprar”</button>'}`;
    $$('[data-ask]', body).forEach(b => b.onclick = async () => {
      await saveItem(S.items.find(i => i.id === b.dataset.ask), { status: b.dataset.v });
      toast(b.dataset.v === 'keep' ? 'Pasa a Reponer' : 'Lo gastas y no lo repones'); rerender();
    });
    $$('[data-refill]', body).forEach(b => b.onclick = () => {
      const p = S.items.find(i => i.id === b.dataset.refill);
      if (p.data.finished) { refillBought(p, true).then(() => { toast('Bote nuevo en tu inventario'); rerender(); }); return; }
      sheet('¿Y el que tienes ahora?', `<div class="stack">
        <button class="btn primary block" data-old="keep">Lo sigo usando hasta acabarlo</button>
        <button class="btn ghost block" data-old="done">Ya está acabado o lo he tirado</button>
        <p class="small muted">El nuevo queda en tu inventario sin abrir. Pon la fecha cuando lo abras.</p></div>`, sb => {
        $$('[data-old]', sb).forEach(x => x.onclick = async () => { await refillBought(p, x.dataset.old === 'done'); closeSheet(); toast('Bote nuevo en tu inventario'); rerender(); });
      });
    });
    $$('[data-skip]', body).forEach(b => b.onclick = () => {
      const p = S.items.find(i => i.id === b.dataset.skip);
      sheet('Quitar de Reponer', `<div class="stack">
        <button class="btn ghost block" data-mode="enough">Aún me queda: recuérdamelo en 2 semanas</button>
        <button class="btn ghost block" data-mode="never">No lo voy a reponer</button>
        <button class="btn ghost block" data-mode="edit">Editar el producto (fecha, estado…)</button></div>`, sb => {
        $$('[data-mode]', sb).forEach(x => x.onclick = async () => {
          if (x.dataset.mode === 'edit') return productEdit(p);
          await refillSkip(p, x.dataset.mode); closeSheet(); toast('Quitado de Reponer'); rerender();
        });
      });
    });
    $('#addWish', body)?.addEventListener('click', () => productEdit(null, { status: 'wish' }));
    $$('[data-pe]', body).forEach(b => b.onclick = () => productEdit(S.items.find(i => i.id === b.dataset.pe)));
    $$('[data-bought]', body).forEach(b => b.onclick = async () => {
      const p = S.items.find(i => i.id === b.dataset.bought);
      await saveItem(p, { status: p.data.onBuy || 'keep', boughtAt: today() });
      toast('¡A tu neceser! Apunta la fecha cuando lo abras'); rerender();
    });
    $('#editNoBuy', body)?.addEventListener('click', () => sheet('No comprar', `<label class="field"><span>Una cosa por línea</span><textarea class="input" rows="10" id="nb">${esc(noBuy.join('\n'))}</textarea></label><button class="btn primary block mt" id="ok">Guardar</button>`, sb => {
      $('#ok', sb).onclick = async () => { await saveSettings({ noBuy: $('#nb', sb).value.split('\n').map(x => x.trim()).filter(Boolean) }); closeSheet(); rerender(); };
    }));
    return;
  }

  if (invTab === 'gasto') {
    const month = today().slice(0, 7);
    const bought = p => pStatus(p) !== 'wish' && ((p.data.boughtAt || '').startsWith(month) || (!p.data.priceEst && !p.data.boughtAt && (p.data.openedAt || '').startsWith(month)));
    const spentMonth = list.filter(bought).reduce((a, p) => a + (Number(p.data.price) || 0), 0);
    const done = list.filter(p => p.data.finished);
    const owned = list.filter(p => !p.data.finished && !['wish', 'drop'].includes(pStatus(p)));
    const realDone = done.filter(p => p.data.price && p.data.openedAt && p.data.finishedAt && !['drop', 'pause'].includes(pStatus(p)) && diffDays(p.data.finishedAt, p.data.openedAt) < 730);
    const val = ps => ps.reduce((a, p) => a + (Number(p.data.price) || 0), 0);
    const byS = k => owned.filter(p => pStatus(p) === k);
    body.innerHTML = `<section class="card"><h3>Lo que tienes ahora</h3>
      <div class="kpis money"><div><b>≈${Math.round(val(owned))} €</b><span>en total</span></div><div><b>≈${Math.round(val(byS('useup')))} €</b><span>🟡 por gastar</span></div><div><b>≈${Math.round(val(byS('pause')))} €</b><span>⏸️ en pausa</span></div></div>
      <p class="small muted">Valor aproximado de tus ${owned.length} productos (los precios con ≈ son estimados; puedes corregirlos en cada producto). Gastar antes de comprar es ahorro directo.</p></section>
      <section class="card"><p>Comprado este mes: <b>${eur(spentMonth)}</b></p>
      ${realDone.map(p => {
        const days = Math.max(1, diffDays(p.data.finishedAt, p.data.openedAt));
        return `<p class="small">${esc(p.data.name)}: duró ${days} días · <b>${eur(p.data.price / days * 30)}/mes</b></p>`;
      }).join('') || '<p class="small muted">Cuando marques un producto como terminado (con precio y fecha de apertura), verás cuánto te cuesta al mes y podrás comparar marcas.</p>'}</section>
      ${done.length ? `<div class="section-head"><h2>Terminados</h2></div><div class="card list">${done.map(p => `<button class="li" data-p="${p.id}"><span class="grow">${esc(p.data.name)}</span><span class="small muted">${fmtShort(p.data.finishedAt)}</span></button>`).join('')}</div>` : ''}`;
    $$('[data-p]', body).forEach(b => b.onclick = () => productEdit(S.items.find(i => i.id === b.dataset.p)));
    return;
  }

  const filtered = list.filter(p => !p.data.finished && pStatus(p) !== 'wish' && (invStatus === 'all' || pStatus(p) === invStatus) && (invArea === 'all' || pArea(p) === invArea));
  const areas = AREAS.filter(a => list.some(p => pArea(p) === a && !p.data.finished && pStatus(p) !== 'wish'));
  const row = p => {
    const e = productExpiry(p); const st = STATUS[pStatus(p)];
    const exp = !e ? '' : e.days < 0 ? '<span class="pill warn">Caducado</span>' : e.days <= 30 ? `<span class="pill accent">${e.days} d</span>` : '';
    return `<button class="li prod" data-p="${p.id}"><span class="stat" title="${st.d}" style="--c:${st.c}">${st.e}</span><div class="grow"><div>${esc(p.data.name)}</div>
      <div class="small muted">${[p.data.brand, p.data.type].filter(Boolean).map(esc).join(', ')}${p.data.low ? ' · <b>casi vacío</b>' : ''}${p.data.timerSec ? ` · ⏱ ${fmtShortSec(p.data.timerSec)}` : ''}${p.data.price ? ` · ${p.data.priceEst ? '≈' : ''}${eur(p.data.price)}` : ''}</div>
      ${p.data.note ? `<div class="small" style="color:var(--ink-2);margin-top:2px">${esc(p.data.note.length > 90 ? p.data.note.slice(0, 90) + '…' : p.data.note)}</div>` : ''}</div>${exp}</button>`;
  };
  const norm = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const groupsFor = q => {
  const groups = [];
  const fl = q ? filtered.filter(p => norm(`${p.data.name} ${p.data.brand || ''} ${p.data.type || ''}`).includes(norm(q))) : filtered;
  for (const a of (invArea === 'all' ? AREAS : [invArea])) {
    const ps = fl.filter(p => pArea(p) === a);
    if (!ps.length) continue;
    if (a === 'Maquillaje') {
      for (const sub of [...MAKEUP_SUBS, '']) {
        const sp = ps.filter(p => (p.data.sub || '') === sub || (sub === '' && !MAKEUP_SUBS.includes(p.data.sub)));
        if (sp.length) groups.push([`Maquillaje${sub ? ' · ' + sub : ''}`, sp]);
      }
    } else groups.push([a, ps]);
  }
  return groups;
  };
  const listHtml = () => {
    const groups = groupsFor(invQuery);
    const auto = invQuery || invStatus !== 'all' || invArea !== 'all' || groups.length === 1;
    const sum = ps => Object.keys(STATUS).map(k => { const n = ps.filter(p => pStatus(p) === k).length; return n ? `${STATUS[k].e}${n}` : ''; }).filter(Boolean).join(' ');
    return groups.map(([t, ps]) => `<details class="grp" data-g="${esc(t)}" ${auto || invOpen.has(t) ? 'open' : ''}><summary><span class="grow"><b>${esc(t)}</b></span><span class="small muted">${sum(ps)}</span><span class="pill">${ps.length}</span></summary>
      <div class="card list">${ps.map(row).join('')}</div></details>`).join('')
      || '<div class="card empty mt"><p>No hay productos con este filtro.</p></div>';
  };
  const bindList = el => {
    $$('[data-p]', el).forEach(b => b.onclick = () => productEdit(S.items.find(i => i.id === b.dataset.p)));
    // solo recordamos lo que abres o cierras tú (no lo que se abre solo al buscar)
    $$('details.grp > summary', el).forEach(s => s.addEventListener('click', () => setTimeout(() => { const d = s.parentElement; d.open ? invOpen.add(d.dataset.g) : invOpen.delete(d.dataset.g); }, 0)));
  };
  body.innerHTML = `
    <div class="row gap"><button class="btn primary grow" id="addP">${icon('plus')} Producto</button><button class="btn ghost" id="scanP">${icon('scan')} Escanear</button></div>
    ${check.length ? `<section class="card flat mt" style="--c:#EFA3AE"><h3>🧹 Revisa la higiene (${check.length})</h3><p class="small">Máscaras: fuera a los 3–6 meses de abrirlas. Glosses y labiales líquidos: fuera si llevan más de un año. Estos no tienen fecha de apertura o ya han caducado.</p>
      <button class="btn small color" id="hyg" style="--c:#EFA3AE">Revisarlos uno a uno</button></section>` : ''}
    ${(() => { const all = list.filter(p => pStatus(p) === 'useup'); const gone = all.filter(p => p.data.finished).length;
      return all.length ? `<section class="card mt"><div class="row between"><h3>🟡 Gastando lo que tienes</h3><b>${gone}/${all.length}</b></div><div class="bar big" style="--c:#F2CF7E"><i style="width:${gone / all.length * 100}%"></i></div>
        <p class="small muted mt-s">Marca “Terminado” cada vez que acabes uno. Cuando la barra llegue al final, tu neceser será solo de los buenos.</p></section>` : ''; })()}
    <div class="chips rail mt">${[['all', `Todos ${list.filter(p => !p.data.finished && pStatus(p) !== 'wish').length}`], ...Object.entries(STATUS).filter(([k]) => k !== 'wish' && counts[k]).map(([k, v]) => [k, `${v.e} ${v.l} ${counts[k]}`])]
      .map(([k, l]) => `<button class="chip ${invStatus === k ? 'on' : ''}" data-st="${k}">${l}</button>`).join('')}</div>
    <div class="chips rail mt-s">${['all', ...areas].map(a => `<button class="chip small ${invArea === a ? 'on' : ''}" data-ar="${esc(a)}">${a === 'all' ? 'Todas las zonas' : esc(a)}</button>`).join('')}</div>
    ${invStatus !== 'all' ? `<p class="small muted mt-s">${STATUS[invStatus].d}.</p>` : ''}
    <input class="input mt" id="invQ" type="search" placeholder="Buscar producto o marca" value="${esc(invQuery)}" autocomplete="off">
    <p class="small muted mt-s">Toca una zona para desplegarla.</p>
    <div id="invList">${listHtml()}</div>
    ${!list.length ? `<div class="card empty mt"><button class="btn ghost" id="loadSample">Cargar productos de ejemplo</button></div>` : ''}`;
  $('#hyg', body)?.addEventListener('click', () => hygieneSheet(check));
  bindList($('#invList', body));
  $('#invQ', body).oninput = e => { invQuery = e.target.value; const el = $('#invList', body); el.innerHTML = listHtml(); bindList(el); };
  $('#addP', body).onclick = () => productEdit(null);
  $('#scanP', body).onclick = () => scanBarcode();
  $('#loadSample', body)?.addEventListener('click', loadSamples);
  $$('[data-st]', body).forEach(b => b.onclick = () => { invStatus = b.dataset.st; rerender(); });
  $$('[data-ar]', body).forEach(b => b.onclick = () => { invArea = b.dataset.ar; rerender(); });
}

function hygieneSheet(list) {
  sheet('Revisa la higiene', `<p class="small muted">Pon cuándo lo abriste (aproximado vale). Si no lo sabes y tiene pinta de llevar más de un año, o huele a cera o a rancio, tíralo.</p>
    <div class="list">${list.map(p => `<div class="li" style="flex-wrap:wrap" data-h="${p.id}"><div class="grow" style="min-width:60%"><b>${esc(p.data.name)}</b> <span class="small muted">${esc(p.data.brand || '')}</span></div>
      <input type="month" class="input" style="width:150px" data-month value="${p.data.openedAt ? p.data.openedAt.slice(0, 7) : ''}" aria-label="Mes de apertura">
      <div class="chips" style="width:100%"><button class="chip small" data-act="new">Sin abrir</button><button class="chip small" data-act="bin">🗑️ Lo tiro</button></div></div>`).join('')}</div>
    <button class="btn primary block mt" id="hygOk">Guardar</button>`, body => {
    const acts = {};
    $$('[data-act]', body).forEach(b => b.onclick = () => {
      const id = b.closest('[data-h]').dataset.h; const a = b.dataset.act;
      acts[id] = acts[id] === a ? null : a;
      $$('[data-act]', b.closest('[data-h]')).forEach(x => x.classList.toggle('on', acts[id] === x.dataset.act));
    });
    $('#hygOk', body).onclick = async () => {
      for (const row of $$('[data-h]', body)) {
        const p = S.items.find(i => i.id === row.dataset.h); const a = acts[p.id]; const m = $('[data-month]', row).value;
        if (a === 'bin') await saveItem(p, { finished: true, finishedAt: today(), status: 'drop', refilled: true });
        else if (a === 'new') await saveItem(p, { unopened: true });
        else if (m) await saveItem(p, { openedAt: `${m}-01`, unopened: false });
      }
      closeSheet(); toast('Revisado'); rerender();
    };
  });
}

function productEdit(p, prefill = {}) {
  const d = { slot: 'none', step: 5, tags: [], leaveOn: true, pao: 12, status: 'use', ...(p?.data || {}), ...prefill };
  const dayPick = (name, sel) => `<div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(n => `<label class="chip check small"><input type="checkbox" name="${name}" data-multi="1" value="${n}" ${(sel || []).includes(n) ? 'checked' : ''}>${DOW_SHORT[n]}</label>`).join('')}</div>`;
  sheet(p ? 'Editar producto' : 'Nuevo producto', `
    <div class="stack">
      <label class="field"><span>Nombre</span><input name="name" value="${esc(d.name || '')}"></label>
      <div class="grid2"><label class="field"><span>Marca</span><input name="brand" value="${esc(d.brand || '')}"></label>
      <label class="field"><span>Tipo</span><input name="type" list="ptypes" value="${esc(d.type || '')}"></label></div>
      <datalist id="ptypes">${['Limpiador', 'Aceite limpiador', 'Tónico', 'Sérum', 'Hidratante', 'Contorno de ojos', 'Protector solar', 'Crema de noche', 'Oclusivo', 'Exfoliante', 'Mascarilla', 'Skin tint', 'Corrector', 'Polvos', 'Colorete en crema', 'Iluminador líquido', 'Máscara', 'Gel de cejas', 'Bálsamo', 'Gloss', 'Corporal', 'Champú', 'Gel', 'Uñas'].map(t => `<option value="${t}">`).join('')}</datalist>
      <div class="field"><span>Estado</span><div class="chips">${Object.entries(STATUS).map(([k, v]) => `<label class="chip check"><input type="radio" name="status" value="${k}" ${d.status === k ? 'checked' : ''}>${v.e} ${v.l}</label>`).join('')}</div></div>
      <div class="grid2"><label class="field"><span>Zona</span><select name="area">${AREAS.map(a => `<option ${(d.area || pArea({ data: d })) === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
      <label class="field"><span>Grupo (maquillaje)</span><select name="sub"><option value="">—</option>${MAKEUP_SUBS.map(a => `<option ${d.sub === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div>
      <label class="field"><span>Cómo usarlo / notas</span><textarea class="input" name="note" rows="3">${esc(d.note || '')}</textarea></label>
      <label class="field"><span>Cuando se acabe, comprar</span><input name="replaceWith" value="${esc(d.replaceWith || '')}" placeholder="El mismo, u otro producto"></label>
      <h3 class="mt">Rutina</h3>
      <div class="grid2"><label class="field"><span>Rutina</span><select name="slot">
        ${[['none', 'Ninguna'], ['am', 'Mañana'], ['pm', 'Noche'], ['both', 'Mañana y noche']].map(([k, l]) => `<option value="${k}" ${d.slot === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Orden (1 = primero)</span><input type="number" name="step" value="${d.step ?? 5}"></label></div>
      <div class="field"><span>Mañanas que toca (ninguno marcado = todas)</span>${dayPick('amDays', d.amDays)}</div>
      <div class="field"><span>Noches que toca (ninguno marcado = todas)</span>${dayPick('pmDays', d.pmDays)}</div>
      <div class="field"><span>Ingredientes clave</span><div class="chips">${Object.entries(TAG_LABELS).map(([k, l]) => `<label class="chip check small"><input type="checkbox" name="tags" data-multi="1" value="${k}" ${d.tags?.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
      <label class="check-row"><input type="checkbox" name="leaveOn" ${d.leaveOn ? 'checked' : ''}><span>Se deja puesto (no se aclara)</span></label>
      ${timerFields(d)}
      ${d.timerSec ? `<div>${timerBtn(p?.id || '', d.timerSec, 'small')}</div>` : ''}
      <h3 class="mt">Caducidad y compra</h3>
      <div class="grid3"><label class="field"><span>Abierto el</span><input type="date" name="openedAt" value="${d.openedAt || ''}"></label>
      <label class="field"><span>PAO (meses)</span><input type="number" name="pao" value="${d.pao ?? ''}"></label>
      <label class="field"><span>Precio €${d.priceEst ? ' (≈ estimado)' : ''}</span><input type="number" step="0.01" name="price" value="${d.price ?? ''}"></label></div>
      <div class="grid2"><label class="field"><span>Tienda</span><input name="store" list="stores" value="${esc(d.store || '')}"></label>
      <label class="field"><span>Enlace</span><input name="url" type="url" value="${esc(d.url || '')}" placeholder="https://…"></label></div>
      <datalist id="stores"><option value="Primor"><option value="Mercadona"><option value="Druni"><option value="Farmacia"><option value="Online"></datalist>
      ${d.ingredients ? `<details><summary class="small">Ingredientes (INCI)</summary><p class="small muted">${esc(d.ingredients)}</p></details>` : ''}
      <div class="row gap wrap"><label class="check-row"><input type="checkbox" name="low" ${d.low ? 'checked' : ''}><span>Casi vacío</span></label>
      <label class="check-row"><input type="checkbox" name="finished" ${d.finished ? 'checked' : ''}><span>Terminado</span></label>
      <label class="check-row"><input type="checkbox" name="mini" ${d.mini ? 'checked' : ''}><span>Tengo versión mini</span></label></div>
      <div class="row gap">${p ? `<button class="btn danger ghost" id="del" aria-label="Borrar">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="save">Guardar</button></div>
    </div>`, body => {
    bindTimerSuggest(body, d);
    $('#save', body).onclick = async () => {
      const f = formData(body); if (!f.name) return toast('Ponle un nombre');
      const radio = $('[name=status]:checked', body);
      const days = k => (f[k] || []).map(Number);
      const tm = readTimer(f);
      const data = { ...f, ...tm, unopened: f.openedAt ? false : !!d.unopened, status: radio ? radio.value : 'use', amDays: days('amDays'), pmDays: days('pmDays'), tags: f.tags || [], openedAt: f.openedAt || null, ingredients: d.ingredients || '', barcode: d.barcode || '' };
      if (f.finished && !d.finished) data.finishedAt = today();
      if (!f.finished) data.finishedAt = null;
      if (Number(f.price) !== Number(d.price)) data.priceEst = false;
      else data.priceEst = !!d.priceEst;
      if (f.price && !d.boughtAt && !d.priceEst && data.status !== 'wish') data.boughtAt = f.openedAt || today();
      p ? await saveItem(p, data) : await addItem('product', data);
      closeSheet(); toast('Guardado'); rerender();
    };
    $('#del', body)?.addEventListener('click', async () => { if (await confirmBox(`Se borrará "${d.name}".`)) { await deleteItem(p); rerender(); } });
  });
}

// Escáner de código de barras + Open Beauty Facts
async function lookupBarcode(code) {
  try {
    const r = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,ingredients_text,product_name_es`);
    const j = await r.json();
    if (j.status !== 1) return null;
    const pr = j.product;
    return { name: pr.product_name_es || pr.product_name || '', brand: (pr.brands || '').split(',')[0], ingredients: pr.ingredients_text || '', tags: tagsFromIngredients(pr.ingredients_text || '') };
  } catch { return null; }
}
function loadScript(src) {
  return new Promise((res, rej) => { if (window.Html5Qrcode) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
function scanBarcode() {
  let scanner = null;
  sheet('Escanear producto', `
    <div id="reader" class="reader"></div>
    <p class="small muted">Apunta al código de barras del bote. Los datos vienen de Open Beauty Facts (base de datos abierta); si no está, rellénalo a mano.</p>
    <label class="field"><span>O escribe el código</span><input id="codeIn" inputmode="numeric"></label>
    <button class="btn primary block" id="codeOk">Buscar</button>`, async body => {
    const found = async code => {
      try { await scanner?.stop(); } catch { /* nada */ }
      toast('Buscando…');
      const info = await lookupBarcode(code);
      if (!info) toast('No está en la base de datos: rellénalo a mano');
      productEdit(null, { barcode: code, ...(info || {}) });
    };
    $('#codeOk', body).onclick = () => { const c = $('#codeIn', body).value.trim(); if (c) found(c); };
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js');
      scanner = new window.Html5Qrcode('reader');
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 120 } }, code => found(code));
      const obs = new MutationObserver(() => { if (!document.body.contains(body)) { scanner.stop().catch(() => {}); obs.disconnect(); } });
      obs.observe(document.body, { childList: true });
    } catch { $('#reader', body).innerHTML = '<p class="muted small">No se pudo abrir la cámara. Escribe el código.</p>'; }
  });
}

// ------------------------------------------------------------------ PERFUMES
let pMoment = 'Todos';
function perfumes(root) {
  const list = itemsOf('perfume');
  const combos = itemsOf('combo').filter(c => c.data.type === 'layering');
  const filtered = pMoment === 'Todos' ? list : list.filter(p => (p.data.moments || []).includes(pMoment));
  root.innerHTML = `
    <div class="chips scroll">${['Todos', ...PERFUME_MOMENTS].map(m => `<button class="chip ${m === pMoment ? 'on' : ''}" data-m="${m}">${m}</button>`).join('')}</div>
    <div class="perfumes">${filtered.map(p => `<button class="perfume" data-pf="${p.id}">
      <span class="pf-role">${esc(p.data.role || '')}</span><b>${esc(p.data.name)}</b>
      <span class="small muted">${esc(p.data.family || '')}</span>
      <span class="chips">${(p.data.moments || []).map(m => `<span class="chip small on">${esc(m)}</span>`).join('')}</span>
      ${p.data.note ? `<span class="small">${esc(p.data.note)}</span>` : ''}</button>`).join('') || '<p class="muted">Sin perfumes en este momento.</p>'}</div>
    <button class="btn ghost block mt" id="addPf">${icon('plus')} Perfume</button>
    <div class="section-head"><h2>Combos de layering</h2></div>
    ${combos.map(comboCard).join('') || '<p class="muted">Aún no hay combos.</p>'}
    <button class="btn ghost block" data-newcombo="layering">${icon('plus')} Combo de layering</button>
    <p class="small muted mt">Truco: el perfume dura más sobre piel hidratada. Pulveriza en cuello, nuca y detrás de las rodillas, sin frotar.</p>`;
  $$('[data-m]', root).forEach(b => b.onclick = () => { pMoment = b.dataset.m; rerender(); });
  $$('[data-pf]', root).forEach(b => b.onclick = () => perfumeEdit(S.items.find(i => i.id === b.dataset.pf)));
  $('#addPf', root).onclick = () => perfumeEdit(null);
  bindCombos(root);
  if (!list.length && !combos.length) root.insertAdjacentHTML('afterbegin', `<div class="card empty"><button class="btn primary" id="ls2">Cargar mis perfumes y combos de ejemplo</button></div>`);
  $('#ls2', root)?.addEventListener('click', async () => {
    for (const p of SAMPLE_PERFUMES) await addItem('perfume', p);
    if (!itemsOf('combo').length) for (const c of SAMPLE_COMBOS) await addItem('combo', c);
    rerender();
  });
}
function perfumeEdit(p) {
  const d = p?.data || { moments: [] };
  sheet(p ? 'Editar perfume' : 'Nuevo perfume', `
    <div class="stack">
      <label class="field"><span>Nombre</span><input name="name" value="${esc(d.name || '')}"></label>
      <div class="grid2"><label class="field"><span>Marca</span><input name="brand" value="${esc(d.brand || '')}"></label>
      <label class="field"><span>Papel</span><input name="role" list="roles" value="${esc(d.role || '')}"></label></div>
      <datalist id="roles"><option value="Signature"><option value="Diario / dupe"><option value="Fresco"><option value="Bruma"></datalist>
      <label class="field"><span>Familia olfativa</span><input name="family" list="fams" value="${esc(d.family || '')}"></label>
      <datalist id="fams">${['Floral', 'Floral amaderada', 'Oriental floral', 'Ámbar / oriental', 'Cítrica', 'Fresca / acuática', 'Gourmand', 'Chipre', 'Amaderada', 'Almizclada limpia'].map(f => `<option value="${f}">`).join('')}</datalist>
      <div class="field"><span>Momentos</span><div class="chips wrap">${PERFUME_MOMENTS.map(m => `<label class="chip check"><input type="checkbox" name="moments" data-multi="1" value="${m}" ${d.moments?.includes(m) ? 'checked' : ''}>${m}</label>`).join('')}</div></div>
      <label class="field"><span>Nota</span><input name="note" value="${esc(d.note || '')}"></label>
      <div class="row gap">${p ? `<button class="btn danger ghost" id="del">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="save">Guardar</button></div>
    </div>`, body => {
    $('#save', body).onclick = async () => { const f = formData(body); if (!f.name) return; p ? await saveItem(p, f) : await addItem('perfume', f); closeSheet(); rerender(); };
    $('#del', body)?.addEventListener('click', async () => { if (await confirmBox(`Borrar "${d.name}"`)) { await deleteItem(p); rerender(); } });
  });
}

// ------------------------------------------------------------------ LOOKS / COMBOS
function comboCard(c) {
  return `<div class="card combo"><div class="row between"><h3>${esc(c.data.name)}</h3><button class="icon-btn" data-combo="${c.id}">${icon('edit')}</button></div>
    <ol class="steps">${(c.data.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>${c.data.notes ? `<p class="small muted">${esc(c.data.notes)}</p>` : ''}</div>`;
}
function bindCombos(root) {
  $$('[data-combo]', root).forEach(b => b.onclick = () => comboEdit(S.items.find(i => i.id === b.dataset.combo)));
  $$('[data-newcombo]', root).forEach(b => b.onclick = () => comboEdit(null, b.dataset.newcombo));
}
function comboEdit(c, type) {
  const d = c?.data || { type, steps: [] };
  sheet(c ? 'Editar' : (d.type === 'look' ? 'Nuevo look' : 'Nuevo combo'), `
    <div class="stack">
      <label class="field"><span>Nombre</span><input name="name" value="${esc(d.name || '')}"></label>
      <label class="field"><span>Pasos (uno por línea)</span><textarea name="steps" rows="6" class="input">${esc((d.steps || []).join('\n'))}</textarea></label>
      <label class="field"><span>Notas</span><input name="notes" value="${esc(d.notes || '')}"></label>
      <div class="row gap">${c ? `<button class="btn danger ghost" id="del">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="save">Guardar</button></div>
    </div>`, body => {
    $('#save', body).onclick = async () => {
      const f = formData(body); if (!f.name) return;
      const data = { type: d.type, name: f.name, notes: f.notes, steps: f.steps.split('\n').map(s => s.trim()).filter(Boolean) };
      c ? await saveItem(c, data) : await addItem('combo', data); closeSheet(); rerender();
    };
    $('#del', body)?.addEventListener('click', async () => { if (await confirmBox(`Borrar "${d.name}"`)) { await deleteItem(c); rerender(); } });
  });
}
const LOOK_TIPS = ['Piel jugosa: hidratante + SPF, corrector solo donde haga falta.', 'Cejas peinadas hacia arriba con gel transparente.', 'Colorete en crema y bálsamo labial.', 'Uñas cortas, neutras y cutículas hidratadas.', 'Sleek bun para ir rápida, pero alterna con peinados flojos para no tirar del pelo.'];
function looks(root) {
  const list = itemsOf('combo').filter(c => c.data.type === 'look');
  root.innerHTML = `${list.map(comboCard).join('') || '<div class="card empty"><button class="btn primary" id="ls3">Cargar looks de ejemplo</button></div>'}
    <button class="btn ghost block" data-newcombo="look">${icon('plus')} Nuevo look</button>
    ${edCard({ title: 'Clean girl, en corto', path: ['looksTips'], def: LOOK_TIPS, fields: T_S, wrap: 'ul', row: x => esc(x), cls: 'mt' })}`;
  bindEd(root);
  bindCombos(root);
  $('#ls3', root)?.addEventListener('click', async () => { for (const c of SAMPLE_COMBOS.filter(x => x.type === 'look')) await addItem('combo', c); rerender(); });
}

// ------------------------------------------------------------------ UÑAS
const T_N = { i: 0, l: 'Nombre' }; const T_D = i => ({ i, l: 'Para qué / notas', t: 'area' }); const T_C = i => ({ i, l: 'Colores', t: 'colors' });
const T_S = [{ i: null, l: 'Texto', t: 'area' }];
const rowND = ([n, d]) => `<div class="combo-row"><span class="grow"><b>${esc(n)}</b>${d ? `<br><span class="small muted">${esc(d)}</span>` : ''}</span></div>`;
const seasonNow = () => { const m = new Date().getMonth(); return m === 11 || m <= 1 ? 'Invierno y Navidad' : m <= 4 ? 'Primavera' : m <= 8 ? 'Verano' : 'Otoño'; };
function unas(root) {
  const g = settings().nailsGuide;
  if (!g) { root.innerHTML = '<div class="card empty"><p>Aún no hay guía de uñas para este perfil.</p></div>'; return; }
  const cur = seasonNow();
  const care = itemsOf('care').find(i => i.data.key === 'nails');
  const ss = g.seasons || [];
  const s = ss.find(x => x[0] === cur); const a = ss[0];
  root.innerHTML = `
    <section class="card plan"><span class="small" style="color:#CFC7BE;letter-spacing:.08em;text-transform:uppercase">Ahora toca</span>
      <h2 style="color:#F3F0EB;margin:2px 0 6px">${cur}</h2>
      ${s ? `<div class="row gap" style="align-items:center">${strip(s[2] || [])}<span class="small" style="color:#CFC7BE">${esc(s[1] || '')}</span></div>` : ''}
      ${a && a !== s ? `<div class="row gap mt-s" style="align-items:center">${strip(a[2] || [])}<span class="small" style="color:#CFC7BE">${esc(a[0])}: ${esc(a[1] || '')}</span></div>` : ''}
      ${care ? `<p class="small mt-s" style="color:#CFC7BE">Manicura: ${careStatus(care).due ? '<b style="color:#F3F0EB">toca ya</b>' : `próxima ${relDay(careStatus(care).next)}`}</p>` : ''}
    </section>
    <div class="row gap" style="margin-bottom:14px">${timerBtnRaw(30, 'Mini lámpara')}${timerBtnRaw(60, 'Lámpara grande')}</div>
    ${edCard({ title: 'Paso a paso', path: ['nailsGuide', 'steps'], fields: [{ i: 0, l: 'Paso' }, T_D(1)], wrap: 'ol', add: 'Añadir paso',
      row: ([t, d]) => `<b>${esc(t)}</b>${d ? `<br><span class="small muted">${esc(d)}</span>` : ''}` })}
    ${edCard({ title: 'Tu kit: qué usar para qué', path: ['nailsGuide', 'kit'], fields: [T_N, T_D(1)], row: rowND, add: 'Añadir al kit' })}
    ${edCard({ title: 'Colores por temporada', path: ['nailsGuide', 'seasons'], fields: [{ i: 0, l: 'Temporada' }, T_D(1), T_C(2)], add: 'Añadir temporada',
      row: ([n, d, cs]) => `<div class="combo-row">${strip(cs || [])}<span class="grow"><b>${esc(n)}</b>${n === cur ? ' <span class="pill accent">ahora</span>' : ''}<br><span class="small muted">${esc(d || '')}</span></span></div>` })}
    ${edCard({ title: 'La francesa', path: ['nailsGuide', 'french'], fields: T_S, wrap: 'ul', row: x => esc(x) })}
    <section class="card"><h3>Notas</h3>${edNote(['nailsGuide', 'shape'], 'Forma', '', 'small')}${edNote(['nailsGuide', 'avoid'], 'Colores a evitar')}${edNote(['nailsGuide', 'safety'], 'Seguridad')}</section>`;
  $$('[data-rawtmr]', root).forEach(b => b.onclick = () => startTimer({ label: b.dataset.label, sec: Number(b.dataset.rawtmr), kind: 'wait', after: 'Listo.' }));
  bindEd(root);
}
const timerBtnRaw = (sec, label) => `<button class="btn small ghost grow" style="white-space:nowrap" data-rawtmr="${sec}" data-label="${esc(label)}">⏱ ${esc(label)} ${sec} s</button>`;

// ------------------------------------------------------------------ ESTILO (colores, reglas, carpetas, compras)
let styleTab = 'compras';
const swatch = (n, hex, sub = '') => `<div class="sw"><i style="background:${hex}"></i><b>${esc(n)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
const strip = cs => `<span class="strip">${(cs || []).map(c => `<i style="background:${c}"></i>`).join('')}</span>`;
const rowStrip = ([n, d, cs]) => `<div class="combo-row">${strip(cs)}<span class="grow"><b>${esc(n)}</b>${d ? `<br><span class="small muted">${esc(d)}</span>` : ''}</span></div>`;
let showBought = false;
function estilo(root) {
  const st = settings().style;
  if (!st) { root.innerHTML = '<div class="card empty"><p>Aún no hay un análisis de color para este perfil.</p></div>'; return; }
  const tabs = [['compras', 'Compras'], ['colores', 'Colores'], ['reglas', 'Reglas'], ['carpetas', 'Carpetas']];
  const sl = (title, key, extra = {}) => edCard({ title, path: ['style', ...key], fields: T_S, wrap: 'ul', row: x => esc(x), ...extra });
  const wl = st.wishlist || [];
  const pend = wl.map((x, i) => [x, i]).filter(([x]) => !x[2]);
  const got = wl.map((x, i) => [x, i]).filter(([x]) => x[2]);
  const body = {
    compras: () => `
      <section class="card"><div class="card-head"><h3>Lo que te falta</h3><span class="small muted">${pend.length}</span></div>
        <p class="small muted">Márcalo cuando lo compres. Lo de arriba es lo más importante.</p>
        <div class="list">${pend.map(([[n, d], i]) => `<div class="combo-row wish"><button class="wish-c" data-wbuy="${i}" aria-label="Comprado"></button><button class="grow wish-t" data-wedit="${i}"><b>${esc(n)}</b>${d ? `<br><span class="small muted">${esc(d)}</span>` : ''}</button></div>`).join('') || '<p class="small muted">¡Nada pendiente! 🎉</p>'}</div>
        <button class="btn ghost block mt-s" id="wAdd">${icon('plus')} Añadir algo que te falta</button>
        ${got.length ? `<button class="link-btn mt-s" id="wGot">${showBought ? 'Ocultar' : 'Ver'} lo ya comprado (${got.length})</button>
          ${showBought ? `<div class="list">${got.map(([[n, , day], i]) => `<div class="combo-row wish got"><button class="wish-c on" data-wbuy="${i}" aria-label="Desmarcar">${icon('check')}</button><span class="grow"><s>${esc(n)}</s><br><span class="small muted">Comprado ${relDay(day)}</span></span></div>`).join('')}</div>` : ''}` : ''}
      </section>
      ${sl('Básicos que siempre te funcionan', ['basics'])}
      ${sl('Reglas al comprar', ['shopping'])}`,
    colores: () => `
      <section class="card plan"><span class="small" style="color:#CFC7BE;letter-spacing:.08em;text-transform:uppercase">Tu estación</span>
        <h2 style="color:#F3F0EB;margin:2px 0 6px">${esc(st.season)}</h2><p class="small" style="color:#CFC7BE">${esc(st.seasonNote || '')}</p>
        <div class="traits">${(st.traits || []).map(([n, d, h]) => `<div><i style="background:${h}"></i><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join('')}</div></section>
      ${(st.palette || []).map((g, gi) => edCard({ title: g.t, path: ['style', 'palette', gi, 'c'], note: g.d ? `<p class="small muted">${esc(g.d)}</p>` : '', wrap: 'sws', add: 'Añadir color',
        fields: [{ i: 0, l: 'Nombre' }, { i: 1, l: 'Color', t: 'color' }], row: ([n, h]) => swatch(n, h) })).join('')}
      ${edCard({ title: 'Te apagan cerca de la cara', path: ['style', 'avoid'], wrap: 'sws', note: st.avoidNote ? `<p class="small muted">${esc(st.avoidNote)}</p>` : '',
        fields: [{ i: 0, l: 'Color' }, { i: 1, l: 'Tono', t: 'color' }, { i: 2, l: 'Mejor…' }], row: ([n, h, alt]) => `<div class="sw no"><i style="background:${h}"></i><b>${esc(n)}</b>${alt ? `<span>mejor ${esc(alt)}</span>` : ''}</div>` })}
      ${edCard({ title: 'Combinaciones que te favorecen', path: ['style', 'combos'], fields: [T_N, T_C(1), T_D(2)], row: ([n, cs, d]) => rowStrip([n, d, cs]) })}
      ${edCard({ title: 'Maquillaje', path: ['style', 'makeup'], fields: [T_N, T_D(1), T_C(2)], row: rowStrip })}
      ${edCard({ title: 'Uñas', path: ['style', 'nails'], wrap: 'sws', fields: [T_N, { i: 1, l: 'Color', t: 'color' }], row: ([n, h]) => swatch(n, h) })}
      ${sl('Color de pelo que te favorece', ['hair', 'yes'])}${sl('Color de pelo a evitar', ['hair', 'no'])}`,
    reglas: () => `
      ${edCard({ title: 'Tu fórmula', path: ['style', 'formula'], fields: [T_N, T_D(1), { i: 2, l: 'Color', t: 'color' }],
        row: ([n, d, h]) => `<div class="combo-row"><span class="strip"><i style="background:${h}"></i></span><span class="grow"><b>${esc(n)}</b><br><span class="small muted">${esc(d || '')}</span></span></div>` })}
      ${sl('Antes de guardar un outfit', ['rules'])}
      ${edCard({ title: 'Úsalo con truco', path: ['style', 'tricks'], fields: [T_N, T_D(1)], row: rowND })}
      ${sl('Tejidos que te favorecen', ['fabrics', 'yes'])}${sl('Tejidos mejor lejos de la cara', ['fabrics', 'no'])}
      ${sl('Joyas y accesorios', ['accessories'])}
      ${edCard({ title: 'Por temporada', path: ['style', 'seasons'], fields: [T_N, T_D(1), T_C(2)], row: rowStrip })}`,
    carpetas: () => edCard({ title: 'Tus carpetas de outfits', path: ['style', 'folders'], note: '<p class="small muted">Por ocasión, como en Whering.</p>', add: 'Añadir carpeta',
      fields: [{ i: 0, l: 'Emoji', t: 'emoji' }, { i: 1, l: 'Nombre' }, T_D(2), T_C(3)],
      row: ([e, n, d, cs]) => `<div class="combo-row"><span class="fold-e">${esc(e || '📁')}</span><span class="grow"><b>${esc(n)}</b><br><span class="small muted">${esc(d || '')}</span></span>${strip(cs)}</div>` }),
  };
  if (!body[styleTab]) styleTab = 'compras';
  root.innerHTML = `<div class="seg">${tabs.map(([k, l]) => `<button class="${styleTab === k ? 'on' : ''}" data-stab="${k}">${l}</button>`).join('')}</div>${body[styleTab]()}`;
  $$('[data-stab]', root).forEach(b => b.onclick = () => { styleTab = b.dataset.stab; rerender(); window.scrollTo(0, 0); });
  bindEd(root);
  const saveW = l => setAt(['style', 'wishlist'], l).then(rerender);
  $$('[data-wbuy]', root).forEach(b => b.onclick = () => { const l = structuredClone(wl); const x = l[Number(b.dataset.wbuy)]; if (x[2]) x.length = 2; else { x[1] ??= ''; x[2] = today(); toast('Comprado ✓'); } saveW(l); });
  const wEdit = i => {
    const x = i === null ? ['', ''] : wl[i];
    sheet(i === null ? 'Añadir a lo que te falta' : 'Editar', `<div class="stack">
      <label class="field"><span>Qué</span><input id="wN" value="${esc(x[0])}" placeholder="Botas marrones…"></label>
      <label class="field"><span>Para qué / notas</span><input id="wD" value="${esc(x[1] || '')}"></label>
      ${i !== null ? `<div class="row gap"><button class="btn ghost grow" id="wUp" ${i === 0 ? 'disabled' : ''}>${icon('up')} Más importante</button><button class="btn ghost grow" id="wDown">${icon('down')} Menos</button></div>` : ''}
      <div class="row gap">${i !== null ? `<button class="btn danger ghost" id="wDel">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="wOk">Guardar</button></div></div>`, body => {
      const l = structuredClone(wl);
      const done = () => { closeSheet(); saveW(l); };
      $('#wOk', body).onclick = () => { const n = $('#wN', body).value.trim(); if (!n) return toast('Escribe qué te falta'); const v = [n, $('#wD', body).value.trim()]; if (i === null) l.splice(pend.length ? pend.at(-1)[1] + 1 : l.length, 0, v); else l[i] = [v[0], v[1], ...(l[i][2] ? [l[i][2]] : [])]; done(); };
      const pi = pend.findIndex(([, j]) => j === i);
      $('#wUp', body)?.addEventListener('click', () => { const j = pend[pi - 1]?.[1]; if (j !== undefined) { [l[j], l[i]] = [l[i], l[j]]; done(); } });
      $('#wDown', body)?.addEventListener('click', () => { const j = pend[pi + 1]?.[1]; if (j !== undefined) { [l[j], l[i]] = [l[i], l[j]]; done(); } else closeSheet(); });
      $('#wDel', body)?.addEventListener('click', async () => { if (await confirmBox('Quitar de la lista')) { l.splice(i, 1); done(); } });
    });
  };
  $$('[data-wedit]', root).forEach(b => b.onclick = () => wEdit(Number(b.dataset.wedit)));
  $('#wAdd', root)?.addEventListener('click', () => wEdit(null));
  $('#wGot', root)?.addEventListener('click', () => { showBought = !showBought; rerender(); });
}

// ------------------------------------------------------------------ PEINADOS
export const HAIR_TAGS = ['Diario', 'Rápido (5 min)', 'Box / gym', 'Evento', 'Pelo de 2.º día', 'Rizos sueltos', 'Recogido', 'Semirrecogido', 'Para dormir'];
const HAIR_IDEAS = [
  { name: 'Moño pulido con dos rizos sueltos', tags: ['Evento', 'Recogido'], min: 15, needs: 'Gel o Wet Shine, gomas sin metal, horquillas', steps: 'Gel en mojado hacia atrás, moño alto, saca dos rizos delante y defínelos con el dedo.' },
  { name: 'Pinza de carey a media altura', tags: ['Diario', 'Rápido (5 min)', 'Pelo de 2.º día', 'Semirrecogido'], min: 3, needs: 'Pinza grande de carey', steps: 'Gira el pelo hacia arriba y sujétalo con la pinza; deja salir las puntas rizadas.' },
  { name: 'Media coleta con lazo de terciopelo', tags: ['Diario', 'Evento', 'Semirrecogido', 'Rizos sueltos'], min: 5, needs: 'Lazo burdeos o chocolate', steps: 'Coge la parte de arriba desde las sienes, átala y pon el lazo encima.' },
  { name: 'Coleta baja con raya al medio', tags: ['Diario', 'Rápido (5 min)', 'Recogido'], min: 5, needs: 'Goma sin metal, un poco de gel', steps: 'Raya al medio, gel solo en la raíz y coleta en la nuca. Ideal con blazer.' },
  { name: 'Moño alto flojo (pineapple)', tags: ['Para dormir', 'Pelo de 2.º día', 'Box / gym'], min: 2, needs: 'Scrunchie de satén', steps: 'Todo el pelo arriba del todo y scrunchie flojo: protege los rizos al dormir y al entrenar.' },
  { name: 'Trenza lateral floja', tags: ['Diario', 'Pelo de 2.º día'], min: 7, needs: 'Goma pequeña', steps: 'Raya al lado, trenza suelta hacia un hombro y abre un poco las vueltas con los dedos.' },
  { name: 'Rizos sueltos con horquillas doradas', tags: ['Rizos sueltos', 'Evento'], min: 5, needs: '2–3 horquillas doradas', steps: 'Raya al lado y sujeta el lado corto detrás de la oreja con las horquillas.' },
  { name: 'Dos trenzas de boxeadora', tags: ['Box / gym'], min: 12, needs: '2 gomas', steps: 'Raya al medio y dos trenzas pegadas: no se mueven al entrenar.' },
];
let hairFilter = 'Todos'; let hairPick = null;
function hairCard(h, big = false) {
  const d = h.data; const src = linkSource(d.url);
  return `<article class="hair ${big ? 'big' : ''}" data-hair="${h.id}">
    <div class="hair-img ${d.photo ? '' : 'nophoto'}" style="${d.photo ? `background-image:url(${d.photo})` : ''}">${d.photo ? '' : `<span>${src ? src.e : '💇‍♀️'}</span>`}${d.fav ? '<i class="hair-fav">♥</i>' : ''}</div>
    <div class="hair-t"><b>${esc(d.name || 'Peinado')}</b>
      <span class="small muted">${[d.min ? `${d.min} min` : '', src ? src.l : '', d.tried ? (d.lastDone ? `última vez ${relDay(d.lastDone)}` : 'hecho') : 'por probar'].filter(Boolean).join(' · ')}</span></div>
  </article>`;
}
function peinados(root) {
  const all = itemsOf('hairdo');
  const match = h => hairFilter === 'Todos' || hairFilter === 'Favoritos' && h.data.fav || (h.data.tags || []).includes(hairFilter);
  const list = all.filter(match);
  const mine = list.filter(h => h.data.tried).sort((a, b) => (b.data.fav - a.data.fav) || (b.data.count || 0) - (a.data.count || 0));
  const todo = list.filter(h => !h.data.tried);
  const pick = hairPick && all.find(h => h.id === hairPick);
  root.innerHTML = `
    <section class="card plan">
      <h3 style="color:#F3F0EB">¿Qué me hago hoy?</h3>
      <div class="chips mt-s">${['Todos', 'Favoritos', ...HAIR_TAGS].map(t => `<button class="chip small ${hairFilter === t ? 'on' : ''}" data-hf="${esc(t)}" style="${hairFilter === t ? 'background:#F3F0EB;color:#3A3734;border-color:#F3F0EB' : 'background:transparent;color:#F3F0EB;border-color:rgba(255,255,255,.25)'}">${esc(t)}</button>`).join('')}</div>
      <button class="btn block mt" id="hairRandom" style="background:#F3F0EB;color:#3A3734" ${list.length ? '' : 'disabled'}>🎲 Elígeme uno</button>
      ${pick ? `<div class="mt">${hairCard(pick, true)}</div>` : ''}
    </section>
    <div class="row gap"><button class="btn primary grow" id="hairAdd">${icon('plus')} Guardar peinado</button></div>
    <p class="small muted">Lo ves en TikTok, Instagram o Pinterest → <b>Compartir → Copiar enlace</b> → aquí, <b>Guardar peinado</b> y "Pegar enlace". Si es una foto, haz captura y súbela.</p>
    ${mine.length ? `<div class="section-head"><h2>Mis peinados</h2><span class="small muted">${mine.length}</span></div><div class="hair-grid">${mine.map(h => hairCard(h)).join('')}</div>` : ''}
    ${todo.length ? `<div class="section-head"><h2>Por probar</h2><span class="small muted">${todo.length}</span></div><div class="hair-grid">${todo.map(h => hairCard(h)).join('')}</div>` : ''}
    ${!all.length ? `<div class="card empty"><p>Aún no tienes peinados guardados.</p><button class="btn ghost" id="hairIdeas">Añadir 8 ideas para rizos finos</button></div>`
      : !list.length ? '<p class="muted center">Ninguno con ese filtro.</p>' : ''}
    ${all.length && !all.some(h => h.data.idea) ? '<button class="btn ghost block mt" id="hairIdeas">Añadir ideas para rizos finos</button>' : ''}`;
  $$('[data-hf]', root).forEach(b => b.onclick = () => { hairFilter = b.dataset.hf; hairPick = null; rerender(); });
  $('#hairRandom', root)?.addEventListener('click', () => {
    if (!list.length) return;
    // pesa más lo que hace tiempo que no te haces y lo que nunca has probado
    const w = h => h.data.lastDone ? Math.min(30, diffDays(today(), h.data.lastDone)) + (h.data.fav ? 10 : 0) : 20;
    const pool = list.filter(h => h.id !== hairPick); const arr = pool.length ? pool : list;
    let r = Math.random() * arr.reduce((a, h) => a + w(h) + 1, 0);
    hairPick = (arr.find(h => (r -= w(h) + 1) <= 0) || arr[0]).id; rerender();
  });
  $('#hairAdd', root).onclick = () => hairEdit(null);
  $('#hairIdeas', root)?.addEventListener('click', async () => { for (const h of HAIR_IDEAS) await addItem('hairdo', { ...h, idea: true, tried: false }); toast('Ideas añadidas a Por probar'); rerender(); });
  $$('[data-hair]', root).forEach(el => el.onclick = () => hairView(S.items.find(i => i.id === el.dataset.hair)));
}
function hairView(h) {
  const d = h.data; const src = linkSource(d.url);
  sheet(d.name || 'Peinado', `<div class="stack">
    ${d.photo ? `<img src="${d.photo}" alt="" style="width:100%;border-radius:14px">` : ''}
    ${d.url ? `<a class="btn ghost block" href="${esc(d.url)}" target="_blank" rel="noopener">${src?.e || '🔗'} Ver en ${esc(src?.l || 'el enlace')}</a>` : ''}
    <div class="chips">${(d.tags || []).map(t => `<span class="chip small on">${esc(t)}</span>`).join('')}${d.min ? `<span class="chip small">⏱ ${d.min} min</span>` : ''}</div>
    ${d.needs ? `<p class="small"><b>Necesitas:</b> ${esc(d.needs)}</p>` : ''}
    ${d.steps ? `<p class="small" style="white-space:pre-line"><b>Cómo:</b> ${esc(d.steps)}</p>` : ''}
    <p class="small muted">${d.count ? `Te lo has hecho ${d.count} ${d.count === 1 ? 'vez' : 'veces'}${d.lastDone ? `, la última ${relDay(d.lastDone)}` : ''}.` : 'Aún no te lo has hecho.'}</p>
    <button class="btn primary block" id="hDone">✓ Me lo he hecho hoy</button>
    <div class="row gap"><button class="btn ghost grow" id="hFav">${d.fav ? '♥ Quitar de favoritos' : '♡ Favorito'}</button><button class="btn ghost grow" id="hEdit">${icon('edit')} Editar</button></div></div>`, body => {
    $('#hDone', body).onclick = async () => { await saveItem(h, { tried: true, lastDone: today(), count: (d.lastDone === today() ? (d.count || 1) : (d.count || 0) + 1) }); closeSheet(); toast('Guardado en Mis peinados'); rerender(); };
    $('#hFav', body).onclick = async () => { await saveItem(h, { fav: !d.fav }); closeSheet(); rerender(); };
    $('#hEdit', body).onclick = () => { closeSheet(); setTimeout(() => hairEdit(h), 200); };
  });
}
export function hairEdit(h, pre = {}) {
  const d = h?.data || { tags: [], ...pre };
  let photo = d.photo || null;
  sheet(h ? 'Editar peinado' : 'Guardar peinado', `<div class="stack">
    <label class="field"><span>Enlace (TikTok, Instagram, Pinterest…)</span>
      <div class="row gap"><input class="input grow" name="url" id="hUrl" inputmode="url" value="${esc(d.url || '')}" placeholder="https://…"><button type="button" class="btn ghost" id="hPaste">Pegar</button></div></label>
    <div class="field"><span>Foto o captura (opcional)</span>
      <div class="row gap"><div id="hPrev" class="hair-prev" style="${photo ? `background-image:url(${photo})` : ''}"></div>
      <label class="btn ghost grow" style="cursor:pointer">📷 Elegir imagen<input type="file" accept="image/*" id="hFile" hidden></label>
      <button type="button" class="btn ghost" id="hNoPhoto" ${photo ? '' : 'hidden'}>${icon('trash')}</button></div>
      <button type="button" class="btn small ghost mt-s" id="hCover">🖼️ Sacar portada del vídeo</button>
      <span class="small muted" id="hCoverTxt"></span></div>
    <label class="field"><span>Nombre</span><input name="name" value="${esc(d.name || '')}" placeholder="Moño bajo con lazo…"></label>
    <div class="field"><span>Para cuándo</span><div class="chips">${HAIR_TAGS.map(t => `<label class="chip check small"><input type="checkbox" name="tags" data-multi="1" value="${esc(t)}" ${(d.tags || []).includes(t) ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div></div>
    <div class="row gap"><label class="field grow"><span>Minutos</span><input type="number" inputmode="numeric" name="min" value="${d.min || ''}"></label>
      <label class="check-row" style="align-self:end"><input type="checkbox" name="tried" ${d.tried ? 'checked' : ''}><span>Ya me lo he hecho</span></label></div>
    <label class="field"><span>Qué necesitas</span><input name="needs" value="${esc(d.needs || '')}" placeholder="Pinza, lazo, gel…"></label>
    <label class="field"><span>Pasos o notas</span><textarea class="input" name="steps" rows="3">${esc(d.steps || '')}</textarea></label>
    <div class="row gap">${h ? `<button class="btn danger ghost" id="hDel">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="hSave">Guardar</button></div></div>`, body => {
    const urlIn = $('#hUrl', body); const nameIn = $('[name=name]', body);
    const autoName = () => { const s = linkSource(urlIn.value.trim()); if (s && !nameIn.value) nameIn.placeholder = `Peinado de ${s.l}`; };
    urlIn.oninput = autoName;
    const cover = bindCover({ body, urlIn, btn: $('#hCover', body), status: $('#hCoverTxt', body), hasPhoto: () => !!photo,
      setPhoto: p => { photo = p; $('#hPrev', body).style.backgroundImage = `url(${p})`; $('#hNoPhoto', body).hidden = false; } });
    $('#hPaste', body).onclick = async () => {
      try { const t = (await navigator.clipboard.readText()).trim(); const m = t.match(/https?:\/\/\S+/); if (m) { urlIn.value = m[0]; autoName(); cover(); } else toast('No hay ningún enlace copiado'); }
      catch { urlIn.focus(); toast('Mantén pulsado el campo y pulsa Pegar'); }
    };
    $('#hFile', body).onchange = async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { photo = await imageToDataUrl(f); $('#hPrev', body).style.backgroundImage = `url(${photo})`; $('#hNoPhoto', body).hidden = false; } catch { toast('No se pudo leer la imagen'); }
    };
    $('#hNoPhoto', body).onclick = () => { photo = null; $('#hPrev', body).style.backgroundImage = ''; $('#hNoPhoto', body).hidden = true; };
    $('#hSave', body).onclick = async () => {
      const f = formData(body); const url = (f.url || '').trim();
      if (!url && !photo && !f.name) return toast('Añade un enlace, una foto o un nombre');
      const tags = $$('input[name=tags]', body).filter(i => i.checked).map(i => i.value);
      const src = linkSource(url);
      const data = { name: f.name || (src ? `Peinado de ${src.l}` : 'Peinado'), url: url || null, photo, tags, min: Number(f.min) || null, needs: f.needs || '', steps: f.steps || '', tried: !!f.tried };
      if (data.tried && !h?.data.tried) Object.assign(data, { lastDone: d.lastDone || today(), count: d.count || 1 });
      h ? await saveItem(h, data) : await addItem('hairdo', data);
      closeSheet(); toast(data.tried ? 'Guardado en Mis peinados' : 'Guardado en Por probar'); rerender();
    };
    $('#hDel', body)?.addEventListener('click', async () => { if (await confirmBox('Borrar este peinado')) { await deleteItem(h); closeSheet(); rerender(); } });
  });
}

// ------------------------------------------------------------------ VIAJES: listas para marcar + calculadora de neceser
const mdb = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
let tripId = null; let tripTab = 'maleta';
const fmtRange = (a, b) => { const [, ma, da] = a.split('-').map(Number); const [, mb, db] = b.split('-').map(Number); const M = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']; return ma === mb ? `${da}–${db} ${M[mb - 1]}` : `${da} ${M[ma - 1]} – ${db} ${M[mb - 1]}`; };
const tripCount = t => { let n = 0; let d = 0; (t.sections || []).forEach(s => (s.items || []).forEach(x => { n++; if (x[1]) d++; })); (t.take || []).forEach(x => { n++; if (x[3]) d++; }); return [d, n]; };
const nextTrip = () => { const l = (settings().trips || []).filter(t => t.end >= today()).sort((a, b) => a.start.localeCompare(b.start)); return l[0]; };
const whenTrip = t => { const n = diffDays(t.start, today()); return n > 1 ? `en ${n} días` : n === 1 ? 'mañana' : n === 0 ? 'hoy' : t.end >= today() ? 'de viaje' : 'terminado'; };
function tripStatus() { const t = nextTrip(); if (!t) return 'Calcula cantidades'; const [d, n] = tripCount(t); return `${t.name} ${whenTrip(t)} · ${d}/${n}`; }
// Para Hoy: aviso desde 7 días antes hasta que vuelves
export function tripBanner() {
  const t = nextTrip(); if (!t || diffDays(t.start, today()) > 10) return '';
  const [d, n] = tripCount(t);
  return `<a class="card invite" href="#/cuidado/viaje" style="--c:#A7BCEB"><span class="pk-e">${esc(t.emoji || '🧳')}</span>
    <span class="grow"><span class="small muted">${esc(t.name)} ${whenTrip(t)}</span><br><b>${d === n ? 'Mochila lista ✓' : `Te quedan ${n - d} cosas por meter`}</b><br><span class="small muted">${fmtRange(t.start, t.end)}</span></span>${icon('right')}</a>`;
}
function viaje(root) {
  const trips = settings().trips || [];
  let ti = trips.findIndex(t => t.id === tripId);
  if (ti < 0) { const n = nextTrip(); ti = n ? trips.indexOf(n) : trips.length - 1; }
  const t = trips[ti];
  if (!t) {
    root.innerHTML = `<section class="card"><h3>Aún no tienes ningún viaje</h3><p class="small muted">Crea uno para tener tu lista de maleta para ir marcando.</p>
      <button class="btn primary block mt-s" id="tNew">${icon('plus')} Nuevo viaje</button></section>`;
    $('#tNew', root).onclick = () => tripEdit(null);
    calcular(root); return;
  }
  const P = (...k) => ['trips', ti, ...k];
  const [done, total] = tripCount(t);
  const chk = (path, i, idx, on, html) => isEditing(path) ? html
    : `<label class="check-row trip-chk"><input type="checkbox" data-tp="${path.slice(2).join('.')}" data-ti="${i}" data-tx="${idx}" ${on ? 'checked' : ''}><span class="grow">${html}</span></label>`;
  const tabs = [['maleta', '🎒 Maleta'], ['piel', '🧴 Skincare'], ['calc', '🧮 Calcular']];
  root.innerHTML = `
    ${trips.length > 1 ? `<div class="fscroll">${trips.map((x, i) => `<button class="chip ${i === ti ? 'on' : ''}" data-trip="${esc(x.id)}">${esc(x.emoji || '🧳')} ${esc(x.name)}</button>`).join('')}</div>` : ''}
    <section class="card plan">
      <div class="row gap" style="align-items:flex-start"><span style="font-size:34px;line-height:1">${esc(t.emoji || '🧳')}</span>
        <span class="grow"><h2 style="color:#F3F0EB;margin:0">${esc(t.name)}</h2><span class="small" style="color:#CFC7BE">${fmtRange(t.start, t.end)} · ${whenTrip(t)}${t.bag ? ` · ${esc(t.bag)}` : ''}</span></span>
        <button class="ed-btn" id="tEdit" aria-label="Editar viaje" style="background:rgba(255,255,255,.12);color:#F3F0EB">${icon('edit')}</button></div>
      <div class="trip-bar mt"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>
      <p class="small mt-s" style="color:#CFC7BE" id="tProg">${done} de ${total} listo${done === total && total ? ' ✓' : ''}</p>
    </section>
    ${t.alert !== undefined ? `<section class="card trip-alert"><b>⚠️ Importante</b>${edNote(P('alert'), 'Aviso', '', 'small')}</section>` : ''}
    <div class="seg">${tabs.map(([k, l]) => `<button class="${tripTab === k ? 'on' : ''}" data-ttab="${k}">${l}</button>`).join('')}</div>
    <div id="tBody"></div>`;
  const body = $('#tBody', root);
  if (tripTab === 'maleta') {
    body.innerHTML = (t.sections || []).map((sec, si) => {
      const path = P('sections', si, 'items');
      const [d, n] = [(sec.items || []).filter(x => x[1]).length, (sec.items || []).length];
      return edCard({ title: `${sec.e || ''} ${sec.t}`, path, fields: [{ i: 0, l: 'Qué' }], add: 'Añadir', head: `<span class="small muted" style="margin-bottom:8px">${d}/${n}</span>`,
        note: sec.d ? `<p class="small muted">${esc(sec.d)}</p>` : '', row: (x, i) => chk(path, i, 1, x[1], mdb(x[0])) });
    }).join('') + `<div class="row gap mt"><button class="btn ghost grow" id="tSec">${icon('plus')} Nueva sección</button><button class="btn ghost grow" id="tReset">Desmarcar todo</button></div>`;
  } else if (tripTab === 'piel') {
    const take = P('take');
    body.innerHTML = `${t.skinNote ? `<section class="card"><h3>La idea</h3>${edNote(P('skinNote'), 'Resumen', '', 'small')}</section>` : ''}
      ${edCard({ title: '✅ Llévate', path: take, fields: [{ i: 0, l: 'Producto' }, { i: 1, l: 'Cuántos' }, { i: 2, l: 'Para qué', t: 'area' }],
        row: (x, i) => chk(take, i, 3, x[3], `<b>${esc(x[0])}</b>${x[1] ? ` <span class="pill">${esc(x[1])}</span>` : ''}${x[2] ? `<br><span class="small muted">${esc(x[2])}</span>` : ''}`) })}
      ${edCard({ title: '📅 Cada día', path: P('days'), fields: [{ i: 0, l: 'Día' }, { i: 1, l: 'Mañana', t: 'area' }, { i: 2, l: 'Noche', t: 'area' }],
        row: ([d, m, n]) => `<div class="trip-day"><b>${esc(d)}</b><span><i>☀️</i>${esc(m || '')}</span><span><i>🌙</i>${esc(n || '')}</span></div>` })}
      ${edCard({ title: '❌ Déjalo en casa', path: P('leave'), fields: [{ i: 0, l: 'Producto' }, { i: 1, l: 'Por qué', t: 'area' }], row: rowND })}
      ${edCard({ title: '💡 Trucos', path: P('tips'), fields: [{ i: null, l: 'Texto', t: 'area' }], wrap: 'ul', row: x => mdb(x) })}`;
  } else calcular(body);
  bindEd(root);
  $$('[data-trip]', root).forEach(b => b.onclick = () => { tripId = b.dataset.trip; rerender(); });
  $$('[data-ttab]', root).forEach(b => b.onclick = () => { tripTab = b.dataset.ttab; rerender(); });
  $('#tEdit', root).onclick = () => tripEdit(ti);
  // marcar sin recargar la página (para no perder el sitio al ir bajando)
  $$('[data-tp]', root).forEach(c => c.onchange = () => {
    const all = structuredClone(settings().trips); let o = all[ti];
    for (const k of c.dataset.tp.split('.')) o = o[k];
    o[Number(c.dataset.ti)][Number(c.dataset.tx)] = c.checked;
    saveSettings({ trips: all });
    const [d, n] = tripCount(all[ti]);
    $('#tProg', root).textContent = `${d} de ${n} listo${d === n ? ' ✓' : ''}`;
    $('.trip-bar i', root).style.width = `${Math.round(d / n * 100)}%`;
  });
  $('#tReset', root)?.addEventListener('click', async () => {
    if (!await confirmBox('Desmarcar todo lo de la maleta')) return;
    const all = structuredClone(settings().trips); all[ti].sections.forEach(s => s.items.forEach(x => { x[1] = false; })); (all[ti].take || []).forEach(x => { x[3] = false; });
    await saveSettings({ trips: all }); rerender();
  });
  $('#tSec', root)?.addEventListener('click', () => sheet('Nueva sección', `<div class="stack">
      <label class="field"><span>Emoji</span><input id="sE" maxlength="4" style="width:80px" placeholder="🧦"></label>
      <label class="field"><span>Nombre</span><input id="sT" placeholder="Para la playa, documentos…"></label>
      <button class="btn primary block" id="sOk">Crear</button></div>`, b => {
    $('#sOk', b).onclick = async () => { const n = $('#sT', b).value.trim(); if (!n) return toast('Ponle nombre'); const all = structuredClone(settings().trips); all[ti].sections.push({ e: $('#sE', b).value.trim(), t: n, d: '', items: [] }); await saveSettings({ trips: all }); closeSheet(); rerender(); };
  }));
}
function tripEdit(ti) {
  const trips = settings().trips || []; const t = ti === null ? null : trips[ti];
  sheet(t ? 'Editar viaje' : 'Nuevo viaje', `<div class="stack">
    <div class="row gap"><label class="field" style="width:80px"><span>Emoji</span><input id="tE" maxlength="4" value="${esc(t?.emoji || '🧳')}"></label>
      <label class="field grow"><span>Destino</span><input id="tN" value="${esc(t?.name || '')}" placeholder="Lisboa, Asturias…"></label></div>
    <div class="row gap"><label class="field grow"><span>Ida</span><input type="date" id="tS" value="${esc(t?.start || today())}"></label><label class="field grow"><span>Vuelta</span><input type="date" id="tF" value="${esc(t?.end || addDays(today(), 3))}"></label></div>
    <label class="field"><span>Equipaje</span><input id="tB" value="${esc(t?.bag || '')}" placeholder="Solo mochila, maleta de cabina…"></label>
    ${!t && trips.length ? `<label class="check-row"><input type="checkbox" id="tCopy" checked><span class="grow">Empezar con la lista de "${esc(trips.at(-1).name)}" (sin marcar)</span></label>` : ''}
    <div class="row gap">${t ? `<button class="btn danger ghost" id="tDel">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="tOk">Guardar</button></div></div>`, body => {
    $('#tOk', body).onclick = async () => {
      const name = $('#tN', body).value.trim(); if (!name) return toast('Pon el destino');
      const v = { name, emoji: $('#tE', body).value.trim() || '🧳', start: $('#tS', body).value, end: $('#tF', body).value || $('#tS', body).value, bag: $('#tB', body).value.trim() };
      const all = structuredClone(trips);
      if (t) Object.assign(all[ti], v);
      else {
        const base = $('#tCopy', body)?.checked ? structuredClone(trips.at(-1)) : null;
        const nt = { id: `trip-${Date.now()}`, ...v, sections: base ? base.sections.map(s => ({ ...s, items: s.items.map(x => [x[0], false]) })) : [{ e: '👕', t: 'Ropa', d: '', items: [] }, { e: '🧴', t: 'Aseo', d: '', items: [] }, { e: '👜', t: 'En el bolso', d: '', items: [] }] };
        all.push(nt); tripId = nt.id; tripTab = 'maleta';
      }
      await saveSettings({ trips: all }); closeSheet(); rerender();
    };
    $('#tDel', body)?.addEventListener('click', async () => { if (await confirmBox(`Borrar el viaje "${t.name}"`)) { const all = structuredClone(trips); all.splice(ti, 1); tripId = null; await saveSettings({ trips: all }); rerender(); } });
  });
}

const USE_ML = { 'Limpiador': 1.5, 'Sérum': 0.5, 'Hidratante': 1, 'Protector solar': 1.5, 'Contorno de ojos': 0.2, 'Crema de noche': 1, 'Oclusivo': 0.5, 'Corporal': 5, 'Pelo': 3, 'Tónico': 2 };
let tripDays = 3;
function calcular(root) {
  const all = products().filter(p => !p.data.finished);
  const samples = all.filter(p => p.data.sample);
  const list = all.filter(p => !p.data.sample);
  const perfs = itemsOf('perfume');
  const extras = ['Cepillo y peine', 'Gomas sin metal / scrunchie', 'Difusor', 'Discos desmaquillantes', 'Bálsamo labial', 'Cuchilla', 'Cepillo de dientes y pasta', 'Retenedores y su caja', 'Suplementos (creatina, magnesio, colágeno)'];
  const est = p => {
    const per = USE_ML[p.data.type]; if (!per) return '';
    const uses = p.data.slot === 'both' ? 2 : 1;
    const ml = Math.ceil(per * uses * tripDays * 1.2);
    const bottle = ml <= 10 ? '10 ml' : ml <= 30 ? '30 ml' : ml <= 50 ? '50 ml' : '100 ml';
    return `<span class="small muted">~${ml} ml → bote ${bottle}</span>`;
  };
  root.insertAdjacentHTML('beforeend', `
    <section class="card"><h3>Calcular cantidades</h3>
      <div class="row gap center"><span>Me voy</span><input type="number" class="input num" id="tripDays" value="${tripDays}" min="1"><span>días</span></div>
      <p class="small muted">Todo lo que usas y cuánto rellenar en botes de viaje (con un 20% de margen).</p></section>
    ${samples.length ? `<div class="section-head"><h2>Muestras: ya en tamaño viaje</h2></div>
    <div class="card list">${samples.map(p => `<label class="check-row"><input type="checkbox"><span class="grow">${esc(p.data.name)} <span class="small muted">· ${esc(p.data.brand || '')}</span><br><span class="small muted">${esc((p.data.note || '').split('. ')[0])}.</span></span></label>`).join('')}</div>
    <p class="small muted">Si las llevas, deja en casa el bote grande de lo mismo.</p>
    <div class="section-head"><h2>Lo de siempre</h2></div>` : ''}
    <div class="card list" id="tripList">
      ${list.map(p => `<label class="check-row"><input type="checkbox"><span class="grow">${esc(p.data.name)}<br>${est(p)}</span></label>`).join('')}
      ${perfs.map(p => `<label class="check-row"><input type="checkbox"><span class="grow">Perfume · ${esc(p.data.name)}${(p.data.role || '').includes('dupe') ? ' <span class="small muted">(el ideal para viajar)</span>' : ''}</span></label>`).join('')}
      ${extras.map(x => `<label class="check-row"><input type="checkbox"><span class="grow">${esc(x)}</span></label>`).join('')}
    </div>
    <button class="btn ghost block mt" id="copyTrip">${icon('copy')} Copiar lista</button>`);
  $('#tripDays', root).onchange = e => { tripDays = Math.max(1, Number(e.target.value) || 1); rerender(); };
  $('#copyTrip', root).onclick = async () => {
    const txt = $$('.check-row', root).map(r => '☐ ' + r.innerText.replace(/\n/g, ' ')).join('\n');
    try { await navigator.clipboard.writeText(`Neceser · ${tripDays} días\n${txt}`); toast('Lista copiada'); } catch { toast('No se pudo copiar'); }
  };
}

// ------------------------------------------------------------------ GUÍA
function guia(root, topic) {
  const mine = itemsOf('guide').map(i => i.data).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const g = mine.find(x => x.gid === topic) || GUIDE.find(x => x.id === topic);
  if (g) {
    root.innerHTML = `
      <a class="back" href="#/cuidado/guia">${icon('left')} Todos los temas</a>
      <div class="row gap mb"><span class="big-emoji">${g.icon}</span><h2 style="--c:${g.color};color:var(--c-ink)">${esc(g.title)}</h2></div>
      <div style="--c:${g.color}">${g.body.map(b => `<div class="tipcard">${b}</div>`).join('')}</div>
      ${g.src?.length ? `<div class="sources">Fuentes:${g.src.map(k => `<a href="${SOURCES[k].u}" target="_blank" rel="noopener">${esc(SOURCES[k].t)}</a>`).join('')}</div>` : ''}
      ${g.gid ? '<p class="small muted mt">Parte de tu plan personal.</p>' : ''}`;
    return;
  }
  const hidden = new Set(mine.flatMap(x => [].concat(x.replaces || [])));
  const tile = x => `<a class="guide-tile" href="#/cuidado/guia/${x.gid || x.id}" style="--c:${x.color}">
      <span class="g-emoji">${x.icon}</span><b>${esc(x.title)}</b><span>${esc(x.lead)}</span></a>`;
  root.innerHTML = `
    ${mine.length ? `<div class="section-head" style="margin-top:0"><h2>Tu plan personal</h2></div><div class="guide-grid">${mine.map(tile).join('')}</div>
      <div class="section-head"><h2>Guía general</h2></div>` : ''}
    <p class="small muted">Basado en la Academia Americana de Dermatología, el NHS y las instrucciones de Philips. No sustituye a una consulta: si tienes brotes fuertes, irritación que no se va o dudas médicas, ve a tu dermatólogo.</p>
    <div class="guide-grid mt">${GUIDE.filter(x => !hidden.has(x.id)).map(tile).join('')}</div>`;
}

// ------------------------------------------------------------------ TINTE
const ROOT_TYPES = ['Permanente', 'Semipermanente', 'Mechas / balayage', 'Decoloración', 'Henna / vegetal'];
function tinte(root) {
  const dyes = itemsOf('dye').sort((a, b) => b.data.day.localeCompare(a.data.day));
  const last = dyes[0];
  const cals = itemsOf('care').filter(i => i.data.group === 'tinte');
  const missing = CARE_CATALOG.filter(c => c.group === 'tinte' && !cals.some(i => i.data.key === c.key));
  const year = today().slice(0, 4);
  const spent = dyes.filter(d => d.data.day.startsWith(year)).reduce((a, d) => a + (Number(d.data.cost) || 0), 0);
  root.innerHTML = `
    <section class="card" style="display:flex;gap:14px;align-items:center">
      <div style="width:64px;height:64px;border-radius:50%;flex:none;background:${esc(last?.data.color || '#6B4A33')};border:3px solid var(--surface);box-shadow:0 0 0 1.5px var(--line)"></div>
      <div class="grow">${last ? `<h3>${esc(last.data.shade || last.data.type)}</h3><p class="small muted">${esc(last.data.brand || '')} ${esc(last.data.type)}, ${esc(last.data.place)} · ${relDay(last.data.day)}</p>`
        : '<h3>Tu color</h3><p class="small muted">Registra tu primer tinte para llevar el historial.</p>'}</div>
    </section>
    <div class="row gap"><button class="btn color grow" id="addDye">${icon('plus')} Registrar tinte</button>
      ${last ? `<button class="btn ghost timer-btn" data-tmr="${last.id}">⏱ Pose ${last.data.pose || 35}′</button>` : ''}</div>
    ${cals.length ? `<div class="section-head"><h2>Próximos</h2></div><div class="card list">${cals.map(i => {
      const st = careStatus(i);
      return `<div class="li"><span class="ci">${esc(i.data.icon)}</span><div class="grow"><div>${esc(i.data.name)}</div><div class="small muted">cada ${i.data.interval} días · última ${i.data.last ? fmtShort(i.data.last) : '—'}</div></div><span class="pill ${st.tone}">${st.label}</span></div>`;
    }).join('')}</div>` : ''}
    ${missing.length ? `<div class="chips mt">${missing.map(c => `<button class="chip" data-addc="${c.key}">${c.icon} Añadir ${esc(c.name.toLowerCase())}</button>`).join('')}</div>` : ''}
    ${dyes.length ? `<div class="section-head"><h2>Historial</h2><span class="small muted">${eur(spent)} en ${year}</span></div>
    <div class="dye-hist">${dyes.map(d => `<button class="dye-card" data-dye="${d.id}" style="--dye:${esc(d.data.color || '#6B4A33')}"><div class="sw"></div><div class="body"><b>${esc(d.data.shade || d.data.type)}</b>
      <span class="muted">${fmtShort(d.data.day)} · ${esc(d.data.place)}</span>${d.data.cost ? `<br>${eur(d.data.cost)}` : ''}</div></button>`).join('')}</div>` : ''}
    <a class="card flat" href="#/cuidado/guia/tinte" style="display:block;text-decoration:none;margin-top:14px">
      <h3>🎨 Antes de teñirte</h3><p class="small">Prueba de alergia 48 h antes, máximo tres tonos de diferencia y cuidado extra con los rizos. Ver la guía completa.</p></a>`;
  $('#addDye', root).onclick = () => dyeEdit(null);
  $$('[data-dye]', root).forEach(b => b.onclick = () => dyeEdit(S.items.find(i => i.id === b.dataset.dye)));
  $$('[data-addc]', root).forEach(b => b.onclick = async () => {
    const c = CARE_CATALOG.find(x => x.key === b.dataset.addc);
    await addItem('care', { key: c.key, group: c.group, name: c.name, icon: c.icon, interval: c.interval, last: null, tip: c.tip || '' });
    rerender();
  });
}
function dyeEdit(it) {
  const d = it?.data || { day: today(), type: 'Permanente', place: 'En casa', color: '#6B4A33' };
  sheet(it ? 'Editar tinte' : 'Registrar tinte', `<div class="stack">
    <div class="grid2"><label class="field"><span>Fecha</span><input type="date" name="day" value="${d.day}"></label>
      <label class="field"><span>Color aproximado</span><input type="color" name="color" value="${esc(d.color || '#6B4A33')}" style="width:100%;border-radius:12px;height:46px"></label></div>
    <label class="field"><span>Tono</span><input name="shade" value="${esc(d.shade || '')}" placeholder="6.0 rubio oscuro, castaño chocolate…"></label>
    <label class="field"><span>Marca / producto</span><input name="brand" value="${esc(d.brand || '')}"></label>
    <div class="field"><span>Tipo</span><div class="chips">${DYE_TYPES.map(t => `<label class="chip check"><input type="radio" name="type" value="${t}" ${d.type === t ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
    <div class="field"><span>Dónde</span><div class="chips">${DYE_PLACES.map(t => `<label class="chip check"><input type="radio" name="place" value="${t}" ${d.place === t ? 'checked' : ''}>${t}</label>`).join('')}</div></div>
    <div class="grid2"><label class="field"><span>Coste €</span><input type="number" step="0.01" name="cost" value="${d.cost ?? ''}"></label>
      <label class="field"><span>Tiempo de pose (min)</span><input type="number" name="pose" value="${d.pose ?? ''}"></label></div>
    <label class="check-row"><input type="checkbox" name="patch" ${d.patch ? 'checked' : ''}><span>Hice la prueba de alergia 48 h antes</span></label>
    <label class="field"><span>Notas (cómo quedó, qué cambiarías)</span><textarea class="input" name="notes" rows="3">${esc(d.notes || '')}</textarea></label>
    <div class="row gap">${it ? `<button class="btn danger ghost" id="del" aria-label="Borrar">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="save">Guardar</button></div></div>`, body => {
    $('#save', body).onclick = async () => {
      const f = {};
      $$('[name]', body).forEach(el => {
        if (el.type === 'radio') { if (el.checked) f[el.name] = el.value; }
        else if (el.type === 'checkbox') f[el.name] = el.checked;
        else f[el.name] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim();
      });
      if (!f.day) return toast('Pon la fecha');
      if (!it && !f.patch) toast('Recuerda: prueba de alergia 48 h antes la próxima vez');
      it ? await saveItem(it, f) : await addItem('dye', f);
      const key = ROOT_TYPES.includes(f.type) ? 'dye_roots' : 'dye_gloss';
      const cal = itemsOf('care').find(i => i.data.key === key);
      if (cal && (!cal.data.last || cal.data.last < f.day)) await saveItem(cal, { last: f.day });
      closeSheet(); rerender();
    };
    $('#del', body)?.addEventListener('click', async () => { if (await confirmBox('Se borrará este registro de tinte.')) { await deleteItem(it); rerender(); } });
  });
}
