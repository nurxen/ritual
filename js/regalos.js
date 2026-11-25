// REGALOS: ideas guardadas (de Instagram, TikTok, tiendas o de oídas), con foto, precio, etiquetas y para quién
import { S, itemsOf, addItem, saveItem, deleteItem } from './store.js';
import { esc, $, $$, icon, toast, sheet, closeSheet, confirmBox, today, relDay, imageToDataUrl, linkSource, bindCover, linkPreview } from './ui.js';
import { topbar, rerender } from './app.js';

export const GTAGS = [['friki', '🎮', 'Friki'], ['lectura', '📚', 'Lectura'], ['familia', '👨‍👩‍👧', 'Familia'], ['amigos', '👯', 'Amigos'], ['pareja', '💞', 'Pareja'],
  ['experiencia', '🎟️', 'Experiencia'], ['manual', '🎨', 'Hecho a mano'], ['casa', '🏠', 'Casa'], ['belleza', '💄', 'Belleza'], ['comida', '🍫', 'Comida'], ['detalle', '🎀', 'Detalle']];
const GCOL = { friki: '#A7BCEB', lectura: '#E9C79A', familia: '#A8C99A', amigos: '#F2A9BC', pareja: '#E58C8A', experiencia: '#B9A6E0', manual: '#F2CF7E', casa: '#D6CFC6', belleza: '#F4B8C8', comida: '#C9A27E', detalle: '#F2A9BC' };
const PRICES = [[15, 'Hasta 15 €'], [35, '15–35 €'], [99, 'Más de 35 €']];
const STATUS = [['idea', '💡 Ideas'], ['comprado', '🛍️ Comprados'], ['regalado', '🎁 Regalados']];
const tagInfo = k => GTAGS.find(t => t[0] === k) || [k, '🏷️', k];
const gEmoji = d => tagInfo((d.tags || [])[0] || 'detalle')[1];
const gCol = d => GCOL[(d.tags || [])[0]] || '#F2A9BC';
const priceBand = p => p == null || p === '' ? null : p <= 15 ? 15 : p <= 35 ? 35 : 99;
const eur = p => p == null || p === '' ? '' : `${Number(p).toLocaleString('es-ES', { maximumFractionDigits: 2 })} €`;

let showLinks = false;
let gTag = null; let gPrice = null; let gPerson = null; let gStatus = 'idea'; let gQ = ''; let gPick = null;

const card = (g, big = false) => {
  const d = g.data;
  return `<button class="hair gift ${big ? 'big' : ''}" data-gift="${g.id}" style="--c:${gCol(d)}">
    <span class="hair-img" style="${d.photo ? `background-image:url(${d.photo})` : ''}">${d.photo ? '' : `<span>${gEmoji(d)}</span>`}${d.fav ? '<i class="hair-fav">♥</i>' : ''}</span>
    <span class="hair-t"><b>${esc(d.name)}</b><span class="small muted">${[eur(d.price), d.person].filter(Boolean).map(esc).join(' · ') || (d.tags || []).map(t => tagInfo(t)[2]).slice(0, 2).join(' · ')}</span></span></button>`;
};

export function renderRegalos(view) {
  const all = itemsOf('gift');
  const links = itemsOf('giftlink');
  const people = [...new Set(all.map(g => (g.data.person || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const usedTags = [...new Set(all.flatMap(g => g.data.tags || []))];
  const tags = [...GTAGS.map(t => t[0]).filter(k => usedTags.includes(k)), ...usedTags.filter(k => !GTAGS.some(t => t[0] === k))];
  const q = gQ.trim().toLowerCase();
  const list = all.filter(({ data: d }) => (d.status || 'idea') === gStatus && (!gTag || (d.tags || []).includes(gTag)) &&
    (!gPrice || priceBand(d.price) === gPrice) && (!gPerson || (d.person || '').trim() === gPerson) &&
    (!q || [d.name, d.notes, d.person, ...(d.tags || [])].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (b.data.fav ? 1 : 0) - (a.data.fav ? 1 : 0) || (b.created_at || '').localeCompare(a.created_at || ''));
  const pick = gPick && all.find(g => g.id === gPick);
  const chip = (on, attr, label) => `<button class="chip ${on ? 'on' : ''}" ${attr}>${label}</button>`;
  const counts = Object.fromEntries(STATUS.map(([k]) => [k, all.filter(g => (g.data.status || 'idea') === k).length]));
  view.innerHTML = `${topbar()}
    <div class="seg"><a href="#/planes">Planes</a><a href="#/planes/regalos" class="on">Regalos</a></div>
    <div class="page-title"><h1>Regalos</h1></div>
    <section class="card plan pick-hero">
      ${pick ? `<span class="small" style="color:#CFC7BE;letter-spacing:.08em;text-transform:uppercase">¿Qué tal…?</span><div class="mt-s">${card(pick, true)}</div>
        <button class="btn block mt-s" id="gRandom" style="background:rgba(255,255,255,.12);color:#F3F0EB">🎲 Otra idea</button>`
      : `<h3 style="color:#F3F0EB;margin:0">¿Para quién es?</h3>
        <p class="small" style="color:#CFC7BE;margin:4px 0 12px">${all.length ? `${counts.idea} ideas guardadas${people.length ? ` · ${people.length} personas` : ''}.` : 'Guarda aquí cada idea que veas o que alguien te diga que le gusta.'}</p>
        <button class="btn block" id="gRandom" style="background:#F3F0EB;color:#3A3734" ${list.length ? '' : 'disabled'}>🎲 Dame una idea</button>`}
    </section>
    ${links.length ? `<section class="card"><div class="card-head"><h3>📥 Vídeos por revisar</h3><span class="small muted" style="margin-bottom:8px">${links.length}</span></div>
      <p class="small muted">Ábrelo, mira qué regalo sale y pulsa "Guardar" para pasarlo a tus ideas.</p>
      ${showLinks || links.length <= 3 ? `<div class="list">${links.map((l, i) => { const src = linkSource(l.data.url); return `<div class="combo-row glink">${l.data.photo ? `<span class="glink-img" style="background-image:url(${l.data.photo})"></span>` : `<span class="fold-e">${src?.e || '🔗'}</span>`}<a class="grow" href="${esc(l.data.url)}" target="_blank" rel="noopener"><b>${esc(l.data.title ? l.data.title.slice(0, 60) : `Vídeo ${i + 1}`)}</b><br><span class="small muted">${esc(src?.l || 'Enlace')} · abrir</span></a><button class="btn small primary" data-glsave="${l.id}">Guardar</button><button class="ed-btn" data-gldel="${l.id}" aria-label="Quitar" style="margin:0">${icon('trash')}</button></div>`; }).join('')}</div>`
        : `<button class="btn ghost block" id="gLinks">Ver los ${links.length} vídeos</button>`}
      ${links.some(l => !l.data.tried) ? `<button class="btn small ghost block mt-s" id="gCovers">🖼️ Cargar las portadas</button>` : ''}
    </section>` : ''}
    <input class="input" id="gQ" type="search" placeholder="Buscar: taza, libro, Lego…" value="${esc(gQ)}" style="margin-bottom:10px">
    ${people.length ? `<div class="fscroll">${chip(!gPerson, 'data-gp=""', 'Cualquiera')}${people.map(p => chip(gPerson === p, `data-gp="${esc(p)}"`, `👤 ${esc(p)}`)).join('')}</div>` : ''}
    ${tags.length ? `<div class="fscroll">${chip(!gTag, 'data-gt=""', 'Todo')}${tags.map(k => { const [, e, l] = tagInfo(k); return chip(gTag === k, `data-gt="${esc(k)}"`, `${e} ${esc(l)}`); }).join('')}</div>` : ''}
    <div class="fscroll">${chip(!gPrice, 'data-gpr=""', 'Cualquier precio')}${PRICES.map(([v, l]) => chip(gPrice === v, `data-gpr="${v}"`, l)).join('')}</div>
    <div class="seg mt-s">${STATUS.map(([k, l]) => `<button class="${gStatus === k ? 'on' : ''}" data-gs="${k}">${l}${counts[k] ? ` <span class="small">${counts[k]}</span>` : ''}</button>`).join('')}</div>
    ${list.length ? `<div class="hair-grid">${list.map(g => card(g)).join('')}</div>`
      : `<div class="card empty"><p>${all.length ? 'Nada con esos filtros.' : 'Aún no hay regalos guardados.'}</p></div>`}
    <button class="btn primary block mt" id="gAdd">${icon('plus')} Guardar un regalo</button>
    <p class="small muted center">De Instagram o TikTok: Compartir → Copiar enlace → aquí "Pegar". Para la foto, haz captura del vídeo.</p>`;
  const qIn = $('#gQ', view);
  qIn.oninput = () => { gQ = qIn.value; clearTimeout(qIn._t); qIn._t = setTimeout(() => { rerender(); const n = $('#gQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 350); };
  $$('[data-gp]', view).forEach(b => b.onclick = () => { gPerson = b.dataset.gp || null; gPick = null; rerender(); });
  $$('[data-gt]', view).forEach(b => b.onclick = () => { gTag = b.dataset.gt || null; gPick = null; rerender(); });
  $$('[data-gpr]', view).forEach(b => b.onclick = () => { gPrice = b.dataset.gpr ? Number(b.dataset.gpr) : null; gPick = null; rerender(); });
  $$('[data-gs]', view).forEach(b => b.onclick = () => { gStatus = b.dataset.gs; gPick = null; rerender(); });
  $('#gRandom', view)?.addEventListener('click', () => {
    const arr = list.length > 1 ? list.filter(g => g.id !== gPick) : list;
    if (!arr.length) return;
    gPick = arr[Math.floor(Math.random() * arr.length)].id; rerender(); window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#gAdd', view).onclick = () => giftEdit(null);
  $('#gLinks', view)?.addEventListener('click', () => { showLinks = true; rerender(); });
  $('#gCovers', view)?.addEventListener('click', async e => {
    const b = e.currentTarget; const todo = links.filter(l => !l.data.tried); let ok = 0;
    for (const [n, l] of todo.entries()) {
      b.disabled = true; b.textContent = `Cargando ${n + 1} de ${todo.length}…`;
      const p = await linkPreview(l.data.url);
      if (p.photo) ok++;
      await saveItem(l, { tried: true, photo: p.photo || null, title: p.title || '', desc: p.desc || '' });
    }
    showLinks = true; toast(ok ? `${ok} portadas cargadas` : 'No se ha podido cargar ninguna portada'); rerender();
  });
  $$('[data-glsave]', view).forEach(b => b.onclick = () => { const l = S.items.find(i => i.id === b.dataset.glsave); giftEdit(null, l); });
  $$('[data-gldel]', view).forEach(b => b.onclick = async () => { const l = S.items.find(i => i.id === b.dataset.gldel); if (await confirmBox('Quitar este vídeo de la lista')) { await deleteItem(l); rerender(); } });
  $$('[data-gift]', view).forEach(b => b.onclick = () => giftView(S.items.find(i => i.id === b.dataset.gift)));
}

function giftView(g) {
  if (!g) return;
  const d = g.data; const src = d.url ? linkSource(d.url) : null; const st = d.status || 'idea';
  sheet(d.name, `<div class="stack">
    ${d.photo ? `<img src="${d.photo}" alt="" class="gift-photo">` : ''}
    <div class="chips">${[eur(d.price), d.person ? `👤 ${d.person}` : '', ...(d.tags || []).map(t => { const [, e, l] = tagInfo(t); return `${e} ${l}`; })].filter(Boolean).map(t => `<span class="chip small on">${esc(t)}</span>`).join('')}</div>
    ${d.notes ? `<p class="small">${esc(d.notes)}</p>` : ''}
    ${d.source ? `<p class="small muted">Idea del vídeo de ${esc(d.source.startsWith('vídeo') ? d.source.replace(/^vídeo de /, '') : '@' + d.source)}</p>` : ''}
    ${d.url ? `<a class="btn ghost block" href="${esc(d.url)}" target="_blank" rel="noopener">${src?.e || '🔗'} Ver en ${esc(src?.l || 'el enlace')}</a>` : ''}
    ${st === 'regalado' ? `<p class="small muted">Regalado${d.givenTo ? ` a ${esc(d.givenTo)}` : ''}${d.givenDay ? ` ${relDay(d.givenDay)}` : ''}.</p>` : ''}
    ${st === 'idea' ? '<button class="btn primary block" id="gBuy">🛍️ Ya lo he comprado</button>' : ''}
    ${st !== 'regalado' ? `<button class="btn ${st === 'comprado' ? 'primary' : 'ghost'} block" id="gGive">🎁 Ya lo he regalado</button>` : '<button class="btn ghost block" id="gBack">↩︎ Volver a ideas</button>'}
    <div class="row gap"><button class="btn ghost grow" id="gFav">${d.fav ? '♥ Quitar favorito' : '♡ Favorito'}</button><button class="btn ghost grow" id="gEdit">${icon('edit')} Editar</button></div></div>`, body => {
    $('#gBuy', body)?.addEventListener('click', async () => { await saveItem(g, { status: 'comprado', boughtDay: today() }); closeSheet(); toast('¡Comprado! Está en "Comprados"'); rerender(); });
    $('#gGive', body)?.addEventListener('click', () => {
      closeSheet();
      setTimeout(() => sheet('¿A quién se lo has regalado?', `<div class="stack">
        <input class="input" id="gTo" value="${esc(d.person || '')}" placeholder="Nombre">
        <button class="btn primary block" id="gToOk">Guardar</button></div>`, b => {
        $('#gToOk', b).onclick = async () => { await saveItem(g, { status: 'regalado', givenTo: $('#gTo', b).value.trim(), givenDay: today() }); closeSheet(); toast('🎁 Apuntado'); rerender(); };
      }), 200);
    });
    $('#gBack', body)?.addEventListener('click', async () => { await saveItem(g, { status: 'idea' }); closeSheet(); rerender(); });
    $('#gFav', body).onclick = async () => { await saveItem(g, { fav: !d.fav }); closeSheet(); rerender(); };
    $('#gEdit', body).onclick = () => { closeSheet(); setTimeout(() => giftEdit(g), 200); };
  });
}

function giftEdit(g, fromLink = null) {
  const d = g?.data || { tags: [], url: fromLink?.data.url || '', photo: fromLink?.data.photo || null, name: '', notes: fromLink?.data.desc || fromLink?.data.title || '' };
  let photo = d.photo || null;
  const people = [...new Set(itemsOf('gift').map(x => (x.data.person || '').trim()).filter(Boolean))];
  const custom = [...new Set(itemsOf('gift').flatMap(x => x.data.tags || []).filter(k => !GTAGS.some(t => t[0] === k)))];
  const tagChips = [...GTAGS, ...custom.map(k => [k, '🏷️', k])].map(([k, e, l]) => `<label class="chip check small"><input type="checkbox" name="gtag" value="${esc(k)}" ${(d.tags || []).includes(k) ? 'checked' : ''}>${e} ${esc(l)}</label>`).join('');
  sheet(g ? 'Editar regalo' : 'Guardar un regalo', `<div class="stack">
    <label class="field"><span>Enlace (Instagram, TikTok, tienda…)</span>
      <div class="row gap"><input class="input grow" id="gUrl" inputmode="url" value="${esc(d.url || '')}" placeholder="https://…"><button type="button" class="btn ghost" id="gPaste">Pegar</button></div></label>
    <div class="field"><span>Foto (opcional)</span>
      <div class="row gap"><div id="gPrev" class="hair-prev" style="${photo ? `background-image:url(${photo})` : ''}"></div>
      <label class="btn ghost grow" style="cursor:pointer">📷 Elegir imagen<input type="file" accept="image/*" id="gFile" hidden></label>
      <button type="button" class="btn ghost" id="gNoPhoto" ${photo ? '' : 'hidden'}>${icon('trash')}</button></div>
      <button type="button" class="btn small ghost mt-s" id="gCover">🖼️ Sacar portada del vídeo</button>
      <span class="small muted" id="gCoverTxt">Al pegar un enlace, intento coger su portada sola.</span></div>
    <label class="field"><span>Qué es</span><input id="gName" value="${esc(d.name || '')}" placeholder="${esc(fromLink?.data.title?.slice(0, 70) || 'Lámpara de luna, libro de…')}"></label>
    <div class="row gap"><label class="field grow"><span>Precio aprox. (€)</span><input id="gPriceIn" type="number" inputmode="decimal" min="0" step="0.5" value="${d.price ?? ''}"></label>
      <label class="field grow"><span>Para quién</span><input id="gPer" list="gPeople" value="${esc(d.person || '')}" placeholder="Opcional"><datalist id="gPeople">${people.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label></div>
    <div class="field"><span>Etiquetas</span><div class="chips">${tagChips}</div>
      <input class="input mt-s" id="gNewTag" placeholder="Otra etiqueta (p. ej. Harry Potter, café…)"></div>
    <label class="field"><span>Notas</span><textarea class="input" id="gNotes" rows="2" placeholder="Talla, color, dónde comprarlo, qué le gusta…">${esc(d.notes || '')}</textarea></label>
    <div class="row gap">${g ? `<button class="btn danger ghost" id="gDel">${icon('trash')}</button>` : ''}<button class="btn primary grow" id="gOk">Guardar</button></div></div>`, body => {
    const urlIn = $('#gUrl', body);
    const setPhoto = p => { photo = p; $('#gPrev', body).style.backgroundImage = `url(${p})`; $('#gNoPhoto', body).hidden = false; };
    const cover = bindCover({ body, urlIn, btn: $('#gCover', body), status: $('#gCoverTxt', body), setPhoto, hasPhoto: () => !!photo,
      onMeta: m => { const n = $('#gName', body); const no = $('#gNotes', body);
        if (m.title && !n.value) n.placeholder = m.title.slice(0, 70);
        if ((m.desc || m.title) && !no.value) no.value = (m.desc || m.title).slice(0, 400); } });
    if (fromLink && !photo) cover();
    $('#gPaste', body).onclick = async () => {
      try { const t = (await navigator.clipboard.readText()).trim(); const m = t.match(/https?:\/\/\S+/); if (m) { urlIn.value = m[0]; cover(); } else toast('No hay ningún enlace copiado'); }
      catch { urlIn.focus(); toast('Mantén pulsado el campo y pulsa Pegar'); }
    };
    $('#gFile', body).onchange = async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { photo = await imageToDataUrl(f); $('#gPrev', body).style.backgroundImage = `url(${photo})`; $('#gNoPhoto', body).hidden = false; } catch { toast('No se pudo leer la imagen'); }
    };
    $('#gNoPhoto', body).onclick = () => { photo = null; $('#gPrev', body).style.backgroundImage = ''; $('#gNoPhoto', body).hidden = true; };
    $('#gOk', body).onclick = async () => {
      const url = urlIn.value.trim(); const src = linkSource(url); const name = $('#gName', body).value.trim();
      if (!name && !url) return toast('Pon qué es o pega un enlace');
      const tags = $$('input[name=gtag]', body).filter(i => i.checked).map(i => i.value);
      const nt = $('#gNewTag', body).value.trim(); if (nt && !tags.includes(nt)) tags.push(nt);
      const pr = $('#gPriceIn', body).value;
      const ph = $('#gName', body).placeholder; const data = { name: name || (ph && !ph.startsWith('Lámpara') ? ph : src ? `Idea de ${src.l}` : 'Regalo'), url: url || null, photo, price: pr === '' ? null : Number(pr), person: $('#gPer', body).value.trim(), tags, notes: $('#gNotes', body).value.trim() };
      if (!g) data.status = 'idea';
      g ? await saveItem(g, data) : await addItem('gift', data);
      if (fromLink) await deleteItem(fromLink);
      closeSheet(); toast('Regalo guardado'); rerender();
    };
    $('#gDel', body)?.addEventListener('click', async () => { if (await confirmBox('Borrar este regalo')) { await deleteItem(g); closeSheet(); rerender(); } });
  });
}
