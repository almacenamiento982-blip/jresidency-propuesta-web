// Juventus Residency · Summer Camps 2027 · inscripción y pago (30-11-2026)
// Lee la config en vivo (precios, fechas de inicio, reserva) de la función residency-inscripcion de Supabase y maneja:
//   [data-cfg]  precios/fechas en vivo en la landing y en Training Camps (con respaldo estático igual al contrato)
//   #solicitud[data-api]  formulario de 4 pasos → alta → checkout de Stripe (o "solicitud recibida" si Stripe aún no está conectado)
//   #gracias  estado del pago y botón para pagar el saldo
// Sin datos personales en el código. Contrato: RESIDENCY SUMMER CAMPS/INSCRIPCION_PAGOS_APP/CONTRATO_API.md
(function () {
  var API = 'https://abrjwvfeymexkwecjpxr.supabase.co/functions/v1/residency-inscripcion';
  var d = document, ES = d.documentElement.lang === 'es';
  var T = function (en, es) { return ES ? es : en; };
  var RESPALDO = { ok: true, abierto: true, moneda: 'USD', precios: { 1: 2700, 2: 4900, 3: 6600, 4: 8000 }, reserva: 500, saldo_dias_antes: 45,
    inicios: ['2027-06-07', '2027-06-14', '2027-06-21', '2027-06-28', '2027-07-05', '2027-07-12', '2027-07-19', '2027-07-26'].map(function (f) {
      var fin = new Date('2027-08-02T12:00:00Z'), ini = new Date(f + 'T12:00:00Z'); return { fecha: f, max_semanas: Math.max(0, Math.min(4, Math.floor((fin - ini) / 6048e5))) }; }),
    edad_min: 12, edad_max: 19, anio_desde: 2008, anio_hasta: 2015, por_confirmar: false, stripe: false, respaldo: true,
    cuotas: { fechas: ['2027-01-15', '2027-02-15', '2027-03-15', '2027-04-15', '2027-05-15'], dias_min: 7, desde_mes_siguiente: true, aviso_dias: 3 },
    hermanos: { pct: 7 } };

  function post(datos) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'http_' + r.status }; }); });
  }
  var cfgP = null;
  function config() {
    if (!cfgP) { try { var gu = JSON.parse(sessionStorage.getItem('jr_cfg') || 'null'); if (gu && gu.c && Date.now() - gu.t < 600000) cfgP = Promise.resolve(gu.c); } catch (e) {} }
    if (!cfgP) cfgP = Promise.race([post({ accion: 'config' }), new Promise(function (_, no) { setTimeout(function () { no(new Error('t')); }, 6000); })])
      .then(function (c) { if (!c || !c.ok || !c.precios) throw new Error('cfg'); c.inicios = (c.inicios || []).map(function (x) { return typeof x === 'string' ? { fecha: x, max_semanas: 4 } : x; }); try { sessionStorage.setItem('jr_cfg', JSON.stringify({ t: Date.now(), c: c })); } catch (e) {} return c; })
      .catch(function () { return RESPALDO; });
    return cfgP;
  }
  var usd = function (n) { return '$' + Math.round(+n || 0).toLocaleString('en-US'); };
  var usd2 = function (n) { n = +n || 0; return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  // 01-12: plan de cuotas (igual que el servidor: fechas al menos dias_min después de hoy; saldo en partes iguales, la última absorbe los centavos)
  function hoyISO() { var x = new Date(); return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function planCuotas(c, tot) {
    var q = c && c.cuotas; if (!q || !q.fechas) return [];
    var h = hoyISO(), mm = +h.slice(5, 7), yy = +h.slice(0, 4);   // 02-12: desde el mes siguiente a la reserva (igual que el servidor)
    var lim = q.desde_mes_siguiente ? (mm === 12 ? (yy + 1) + '-01-01' : yy + '-' + String(mm + 1).padStart(2, '0') + '-01') : sumaDias(h, q.dias_min == null ? 7 : q.dias_min);
    var f = q.fechas.filter(function (x) { return x >= lim; }).sort();
    var saldo = Math.round((tot - Math.min(c.reserva, tot)) * 100) / 100; if (!f.length || saldo <= 0) return [];
    var base = Math.floor(saldo / f.length * 100) / 100;
    return f.map(function (x, k) { return { n: k + 1, fecha: x, monto: k === f.length - 1 ? Math.round((saldo - base * (f.length - 1)) * 100) / 100 : base }; });
  }
  var MES = ES ? ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fecha(iso, conAnio) { var p = iso.split('-'); var s = ES ? (+p[2]) + ' ' + MES[+p[1] - 1] : MES[+p[1] - 1] + ' ' + (+p[2]); return conAnio ? s + (ES ? ' de ' : ', ') + p[0] : s; }
  function sumaDias(iso, n) { var x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

  // ---------- atribución: ?ref= y UTM (también lo guarda site.js en todas las páginas) ----------
  function atrib() {
    var a = {}; try { a = JSON.parse(localStorage.getItem('jr_attr') || '{}'); } catch (e) {}
    var q = new URLSearchParams(location.search), cambio = false;
    ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { var v = q.get(k); if (v) { a[k] = v.slice(0, 80); cambio = true; } });
    if (cambio) { a.ts = Date.now(); try { localStorage.setItem('jr_attr', JSON.stringify(a)); } catch (e) {} }
    return a;
  }

  // ---------- precios y fechas en vivo ----------
  function pintarCfg(c) {
    d.querySelectorAll('[data-precio]').forEach(function (el) { var n = el.dataset.precio, p = c.precios[n]; if (p) el.textContent = usd(p); });
    d.querySelectorAll('[data-semana]').forEach(function (el) { var n = +el.dataset.semana, p = c.precios[n]; if (p) el.textContent = usd(p / n) + T(' / week', ' / semana'); });
    d.querySelectorAll('[data-ahorro]').forEach(function (el) { var n = +el.dataset.ahorro, a = c.precios[1] * n - c.precios[n]; el.textContent = a > 0 ? T('Save ', 'Ahorra ') + usd(a) : ''; });
    d.querySelectorAll('[data-reserva]').forEach(function (el) { el.textContent = usd(c.reserva); });
    d.querySelectorAll('[data-desde]').forEach(function (el) { var min = Math.min.apply(null, Object.keys(c.precios).map(function (k) { return c.precios[k] / k; })); el.textContent = usd(min); });
    d.querySelectorAll('[data-saldo-dias]').forEach(function (el) { el.textContent = c.saldo_dias_antes; });
    d.querySelectorAll('[data-confirmar]').forEach(function (el) { el.hidden = !c.por_confirmar; });
    var cont = d.querySelector('[data-inicios]');
    if (cont && c.inicios.length) cont.innerHTML = c.inicios.map(function (x) {
      return '<div class="sc-ini"><b>' + fecha(x.fecha) + '</b><span>' + (x.max_semanas >= 4 ? T('1 to 4 weeks', '1 a 4 semanas') : x.max_semanas > 1 ? T('Up to ', 'Hasta ') + x.max_semanas + T(' weeks', ' semanas') : T('1 week', '1 semana')) + '</span></div>'; }).join('');
    var rango = d.querySelector('[data-rango]');
    if (rango && c.inicios.length) { var u = c.inicios[c.inicios.length - 1].fecha; rango.textContent = fecha(c.inicios[0].fecha) + ' – ' + fecha(sumaDias(u, 7), true); }
  }
  if (d.querySelector('[data-cfg]')) config().then(pintarCfg);
  atrib();

  // ---------- píxel ----------
  function px(ev, params, id) { try { if (window.fbq) fbq('track', ev, params || {}, id ? { eventID: id } : undefined); } catch (e) {} }

  // ---------- formulario ----------
  var f = d.getElementById('solicitud');
  if (f && f.dataset.api) {
    var pasos = [].slice.call(f.querySelectorAll('fieldset')), barras = f.querySelectorAll('.barra i'), i = 0;
    var err = f.querySelector('.err'), atras = f.querySelector('[data-atras]'), sig = f.querySelector('[data-sig]');
    var cfg = null, desc = { codigo: '', monto: 0 };
    var elDur = f.querySelector('[data-duraciones]'), elIni = f.querySelector('select[name=start]'), elRes = f.querySelector('[data-resumen]');
    var elCod = f.querySelector('input[name=code]'), elCodMsg = f.querySelector('[data-codmsg]'), elModo = f.querySelector('[data-modo]');
    var eleg = d.createElement('p'); eleg.className = 'elegido'; pasos[1].insertBefore(eleg, pasos[1].querySelector('legend').nextSibling);
    function prog() { var c = f.querySelector('input[name=program]:checked'); return c ? c.value : ''; }
    function esCamp() { return prog() === 'training_camp'; }
    var SOLO = f.dataset.solo || '';   // 02-12: sitio solo Summer → el programa viene elegido y el paso 1 no se muestra
    if (SOLO) { var r0 = f.querySelector('input[name=program][value="' + SOLO + '"]'); if (r0) r0.checked = true; }
    function activos() { return pasos.filter(function (p, k) { return (k > 0 || !SOLO) && (k < 3 || esCamp()); }); }
    function marcarEleg() {
      var c = f.querySelector('input[name=program]:checked');
      eleg.innerHTML = c ? '<span>' + f.dataset.prog + ':</span> <b>' + c.parentNode.querySelector('b').textContent + '</b>' + (SOLO ? '' : ' <button type="button" class="cambiar">' + f.dataset.cambiar + '</button>') : '';
    }
    // 01-12 (David): rango de fechas de nacimiento válido visible desde antes de escribir, y el calendario limitado a ese rango
    function rangoNac() {
      var k = cfg || RESPALDO, el = f.querySelector('[name=p_dob]'); if (!el) return;
      var ref = new Date('2027-07-01T12:00:00Z');
      var porAnio = k.anio_desde && k.anio_hasta;   // 01-12: Christian → por año de nacimiento (incluye a los de 2015 que cumplen 12 más tarde)
      var desde = porAnio ? new Date(Date.UTC(k.anio_desde, 0, 1)) : new Date(Date.UTC(ref.getUTCFullYear() - k.edad_max - 1, ref.getUTCMonth(), ref.getUTCDate() + 1));
      var hasta = porAnio ? new Date(Date.UTC(k.anio_hasta, 11, 31)) : new Date(Date.UTC(ref.getUTCFullYear() - k.edad_min, ref.getUTCMonth(), ref.getUTCDate()));
      var iso = function (x) { return x.toISOString().slice(0, 10); };
      var larga = function (x) { return x.toLocaleDateString(ES ? 'es' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
      var ayuda = f.querySelector('.ayuda-nac');
      if (!esCamp()) { el.removeAttribute('min'); el.removeAttribute('max'); if (ayuda) ayuda.remove(); return; }
      el.min = iso(desde); el.max = iso(hasta);
      if (!ayuda) { ayuda = d.createElement('small'); ayuda.className = 'ayuda-nac'; el.insertAdjacentElement('afterend', ayuda); }
      ayuda.textContent = porAnio ? T('Born ', 'Nacidos de ') + k.anio_desde + T(' to ', ' a ') + k.anio_hasta + ' (' + k.edad_min + '–' + k.edad_max + T(' years old)', ' años)') : T('Born between ', 'Nacidos entre el ') + larga(desde) + T(' and ', ' y el ') + larga(hasta) + ' (' + k.edad_min + '–' + k.edad_max + T(' years old on July 1, 2027)', ' años al 1 de julio de 2027)');
    }
    eleg.addEventListener('click', function (e) { if (e.target.classList.contains('cambiar')) { i = 0; ver(); } });
    var q = new URLSearchParams(location.search), pre = q.get('program');
    if (pre === 'camp') pre = 'training_camp';
    if (pre && !SOLO) { var r = f.querySelector('input[name=program][value="' + pre + '"]'); if (r) { r.checked = true; i = 1; } }
    // 01-12 (David): al volver al paso 1, tocar el programa YA marcado no dispara 'change' → se avanza también con 'click'
    var tAv = null; function avanzarProg() { if (i !== 0) return; clearTimeout(tAv); tAv = setTimeout(function () { if (i === 0 && prog()) { i = 1; ver(); subir(); } }, 260); }
    f.querySelectorAll('input[name=program]').forEach(function (r) { r.addEventListener('change', avanzarProg); r.addEventListener('click', avanzarProg); });
    var top = d.querySelector('.top');
    function subir() { var y = f.getBoundingClientRect().top + window.scrollY - (top ? top.offsetHeight + top.offsetTop : 0) - 8; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    function ver() {
      var act = activos(); if (i > act.length - 1) i = act.length - 1;
      pasos.forEach(function (p) { p.classList.toggle('act', p === act[i]); });
      barras.forEach(function (b, k) { b.classList.toggle('ok', k <= i); b.style.display = k < act.length ? '' : 'none'; });
      atras.style.visibility = i ? 'visible' : 'hidden';
      var ult = i === act.length - 1;
      sig.textContent = !ult ? sig.dataset.txt : (esCamp() ? (cfg && cfg.stripe && cfg.abierto !== false && modo() !== 'contacto' ? sig.dataset.pagar : sig.dataset.fin) : sig.dataset.fin);
      err.textContent = ''; marcarEleg(); rangoNac();
      if (act[i] === pasos[3]) pintarPago();
      if (typeof igualarLuego === 'function') igualarLuego();
    }
    // --- paso 4: duración, inicio, código, modo de pago ---
    function sem() { var c = f.querySelector('input[name=weeks]:checked'); return c ? +c.value : 0; }
    var soloDatos = false;   // 01-12 (David): botón "Solo dejar mis datos" (sin pago)
    function modo() { if (soloDatos) return 'contacto'; var c = f.querySelector('input[name=paymode]:checked'); return c ? c.value : 'total'; }
    function total() { return cfg && sem() ? Math.max(0, cfg.precios[sem()] - desc.monto) : 0; }
    function armarDuraciones() {
      elDur.innerHTML = [1, 2, 3, 4].map(function (n) {
        var p = cfg.precios[n]; if (!p) return '';
        return '<label><input type="radio" name="weeks" value="' + n + '"' + (n === +(q.get('weeks') || 0) ? ' checked' : '') + ' required><b>' + n + ' ' + (n === 1 ? T('week', 'semana') : T('weeks', 'semanas')) + '</b><span>' + usd(p) + '</span>'
          + (cfg.precios[1] * n - p > 0 ? '<em>' + T('Save ', 'Ahorra ') + usd(cfg.precios[1] * n - p) + '</em>' : '') + '</label>'; }).join('');
      elDur.querySelectorAll('input').forEach(function (r) { r.addEventListener('change', function () { armarInicios(); if (desc.codigo) validarCodigo(); pintarPago(); }); });
    }
    function armarInicios() {
      var n = sem() || 1, prev = elIni.value;
      var ok = cfg.inicios.filter(function (x) { return x.max_semanas >= n; });
      elIni.innerHTML = '<option value="">' + T('Select a start date', 'Elige la fecha de inicio') + '</option>' + ok.map(function (x) {
        return '<option value="' + x.fecha + '">' + fecha(x.fecha) + ' – ' + fecha(sumaDias(x.fecha, 7 * n), true) + '</option>'; }).join('');
      if (ok.some(function (x) { return x.fecha === prev; })) elIni.value = prev;
    }
    // ---------- 02-12 (David): hermanos — cada uno es una inscripción propia; desde el segundo, descuento automático (cfg.hermanos.pct) ----------
    var elHL = f.querySelector('[data-hlista]'), bHA = f.querySelector('[data-hagregar]');
    function pctH() { return cfg && cfg.hermanos && cfg.hermanos.pct ? +cfg.hermanos.pct : 0; }
    function hermanos() {
      return [].map.call(elHL ? elHL.querySelectorAll('.herm') : [], function (b) {
        var g = function (k) { var e = b.querySelector('[data-hf=' + k + ']'); return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : ''; };
        var mismas = g('mismas'), ns = mismas ? sem() : +g('semanas') || 0, ini = mismas ? elIni.value : g('inicio');
        return { el: b, nombre: g('nombre'), apellido: g('apellido'), nacimiento: g('nacimiento'), posicion: g('posicion'), semanas: ns, inicio: ini };
      });
    }
    function precioJugador(ns, hermano) {
      if (!cfg || !ns || !cfg.precios[ns]) return null;
      var l = cfg.precios[ns], dc = desc.codigo ? Math.min(desc.monto, l) : 0, dh = hermano ? Math.round(l * pctH()) / 100 : 0;
      return { lista: l, dc: dc, dh: dh, total: Math.max(0, Math.round((l - dc - dh) * 100) / 100) };
    }
    function famPlan() {   // totales de la familia: total, reserva (una por jugador) y cuotas sumadas por fecha
      var js = [{ ns: sem(), h: false }].concat(hermanos().map(function (x) { return { ns: x.semanas, h: true }; })), tot = 0, res = 0, porF = {}, ok = true;
      js.forEach(function (x) { var p = precioJugador(x.ns, x.h); if (!p) { ok = false; return; } tot += p.total; res += Math.min(cfg.reserva, p.total);
        planCuotas(cfg, p.total).forEach(function (c) { porF[c.fecha] = Math.round(((porF[c.fecha] || 0) + c.monto) * 100) / 100; }); });
      var pc = Object.keys(porF).sort().map(function (k, n) { return { n: n + 1, fecha: k, monto: porF[k] }; });
      return { ok: ok, tot: Math.round(tot * 100) / 100, res: res, pc: pc, n: js.length };
    }
    function bloqueH() {
      var k = elHL.querySelectorAll('.herm').length + 2, nac = f.querySelector('[name=p_dob]'), pos = f.querySelector('[name=p_pos]');
      var div = d.createElement('div'); div.className = 'herm';
      div.innerHTML = '<div class="herm-cab"><b>' + T('Player ', 'Jugador ') + k + '</b><button type="button" class="btn-x" data-hquitar>' + T('Remove', 'Quitar') + '</button></div><div class="campos">'
        + '<label class="cp">' + T('First name', 'Nombre') + '<input type="text" data-hf="nombre" required maxlength="60" autocomplete="off"></label>'
        + '<label class="cp">' + T('Last name', 'Apellido') + '<input type="text" data-hf="apellido" required maxlength="60" autocomplete="off"></label>'
        + '<label class="cp">' + T('Date of birth', 'Fecha de nacimiento') + '<input type="date" data-hf="nacimiento" required min="' + (nac ? nac.min : '') + '" max="' + (nac ? nac.max : '') + '"></label>'
        + '<label class="cp">' + T('Position', 'Posición') + '<select data-hf="posicion" required>' + (pos ? pos.innerHTML : '') + '</select></label>'
        + '<label class="chk a2"><input type="checkbox" data-hf="mismas" checked><span>' + T('Same weeks and start date as player 1', 'Mismas semanas y fecha de inicio que el jugador 1') + '</span></label>'
        + '<label class="cp" data-hotras hidden>' + T('Weeks', 'Semanas') + '<select data-hf="semanas">' + [1, 2, 3, 4].filter(function (n) { return cfg.precios[n]; }).map(function (n) { return '<option value="' + n + '">' + n + ' ' + (n === 1 ? T('week', 'semana') : T('weeks', 'semanas')) + '</option>'; }).join('') + '</select></label>'
        + '<label class="cp" data-hotras hidden>' + T('Start date', 'Fecha de inicio') + '<select data-hf="inicio">' + elIni.innerHTML + '</select></label></div>';
      elHL.appendChild(div); div.querySelector('[data-hf=posicion]').value = '';
      div.addEventListener('change', function (e) { if (e.target.dataset.hf === 'mismas') div.querySelectorAll('[data-hotras]').forEach(function (x) { x.hidden = e.target.checked; }); pintarPago(); });
      div.addEventListener('input', function (e) { var l = e.target.closest('label'); if (l) l.classList.remove('mal'); });
      div.querySelector('[data-hquitar]').addEventListener('click', function () { div.remove(); elHL.querySelectorAll('.herm-cab b').forEach(function (b, n) { b.textContent = T('Player ', 'Jugador ') + (n + 2); }); pintarPago(); });
      div.querySelector('[data-hf=nombre]').focus(); pintarPago();
    }
    if (bHA) bHA.addEventListener('click', function () { if (elHL.querySelectorAll('.herm').length < 4) bloqueH(); });
    function validaH() {
      var malos = [];
      hermanos().forEach(function (h) { h.el.querySelectorAll('[required]').forEach(function (c) { var ok = !!c.value.trim(); if (ok && c.type === 'date' && c.min && (c.value < c.min || c.value > c.max)) ok = false; c.closest('label').classList.toggle('mal', !ok); if (!ok) malos.push(c); });
        if (!h.semanas || !h.inicio) { h.el.querySelectorAll('[data-hotras] select').forEach(function (c) { c.closest('label').classList.add('mal'); malos.push(c); }); } });
      return malos;
    }
    function pintarPago() {
      if (!cfg) return;
      var n = sem(), hs = hermanos(), fp = famPlan(), tot = hs.length ? fp.tot : total();
      var filas = n ? '<div><span>' + (hs.length ? T('Player 1 · ', 'Jugador 1 · ') : '') + n + ' ' + (n === 1 ? T('week', 'semana') : T('weeks', 'semanas')) + (elIni.value ? ' · ' + fecha(elIni.value) : '') + '</span><b>' + usd(cfg.precios[n]) + '</b></div>' : '';
      if (n && desc.monto) filas += '<div class="dsc"><span>' + T('Discount', 'Descuento') + ' (' + desc.codigo + ')</span><b>−' + usd(desc.monto) + '</b></div>';
      hs.forEach(function (h, k) { var p = precioJugador(h.semanas, true); if (!p) return;
        filas += '<div><span>' + T('Player ', 'Jugador ') + (k + 2) + (h.nombre ? ' (' + h.nombre.replace(/[<>&"]/g, '') + ')' : '') + ' · ' + h.semanas + ' ' + (h.semanas === 1 ? T('week', 'semana') : T('weeks', 'semanas')) + (h.inicio ? ' · ' + fecha(h.inicio) : '') + '</span><b>' + usd(p.lista) + '</b></div>'
          + (p.dc ? '<div class="dsc"><span>' + T('Discount', 'Descuento') + ' (' + desc.codigo + ')</span><b>−' + usd(p.dc) + '</b></div>' : '')
          + '<div class="dsc"><span>' + T('Sibling discount (', 'Descuento por hermano (') + pctH() + ' %)</span><b>−' + usd2(p.dh) + '</b></div>'; });
      filas += '<div class="tot"><span>Total' + (hs.length ? ' · ' + (hs.length + 1) + T(' players', ' jugadores') : '') + '</span><b>' + (n ? usd2(tot) : '—') + '</b></div>';
      var res = hs.length ? fp.res : Math.min(cfg.reserva, tot), pc = hs.length ? fp.pc : (n ? planCuotas(cfg, tot) : planCuotas(cfg, cfg.precios[1] || 0));
      // 01-12: reserva + cuotas — hoy la reserva; el saldo en cuotas iguales en fechas fijas, cobradas con la tarjeta guardada
      if (n && modo() === 'cuotas' && pc.length) filas += '<div class="hoy"><span>' + T('Pay today', 'Pagas hoy') + '</span><b>' + usd(res) + '</b></div><div class="sal"><span>' + pc.length + ' ' + T(pc.length === 1 ? 'installment' : 'installments', pc.length === 1 ? 'cuota' : 'cuotas') + ' (' + fecha(pc[0].fecha) + (pc.length > 1 ? ' – ' + fecha(pc[pc.length - 1].fecha) : '') + ')</span><b>' + usd2(tot - res) + '</b></div>';
      elRes.innerHTML = filas;
      elModo.querySelector('[data-m=total]').textContent = n ? usd2(tot) : '';
      elModo.querySelector('[data-m=reserva]').textContent = usd(res || cfg.reserva) + T(' today', ' hoy');
      elModo.querySelector('[data-m=cuotas]').textContent = pc.length ? (n ? pc.length + ' ' + T('monthly installments of ', 'cuotas mensuales de ') + usd2(pc[0].monto) : T('The balance in monthly installments', 'El saldo en cuotas mensuales')) + T(', charged automatically to your card on the 15th (', ', cobradas de forma automática con tu tarjeta el día 15 (') + fecha(pc[0].fecha) + (pc.length > 1 ? ' – ' + fecha(pc[pc.length - 1].fecha) : '') + T('). You can pay early at any time.', '). Puedes adelantar cuando quieras.') : '';
      var cuoLbl = elModo.querySelector('input[value=cuotas]').closest('label'), hayCuotas = pc.length > 0 && (!n || tot > res);
      cuoLbl.style.display = hayCuotas ? '' : 'none';
      if (!hayCuotas && modo() === 'cuotas') elModo.querySelector('input[value=total]').checked = true;
      var lst = f.querySelector('[data-cuotas]');
      if (lst) { lst.hidden = !(n && modo() === 'cuotas' && pc.length); lst.innerHTML = lst.hidden ? '' : '<p>' + T('Your schedule', 'Tu calendario') + '</p><ol><li><span>' + T('Today · deposit', 'Hoy · reserva') + '</span><b>' + usd2(res) + '</b></li>' + pc.map(function (c) { return '<li><span>' + fecha(c.fecha, true) + '</span><b>' + usd2(c.monto) + '</b></li>'; }).join('') + '</ol><small>' + T('By paying the deposit you authorize these automatic charges to the same card. We remind you before each one.', 'Al pagar la reserva autorizas estos cobros automáticos a la misma tarjeta. Te avisamos antes de cada uno.') + '</small>'; }
      f.querySelector('[data-sinstripe]').hidden = !!cfg.stripe;
      ver2();
    }
    function ver2() { var ult = i === activos().length - 1; if (ult && esCamp()) sig.textContent = cfg && cfg.stripe && modo() !== 'contacto' ? sig.dataset.pagar : sig.dataset.fin; }
    elIni.addEventListener('change', pintarPago);
    f.querySelectorAll('input[name=paymode]').forEach(function (r) { r.addEventListener('change', function () { pintarPago(); ver2(); }); });
    function validarCodigo() {
      var c = elCod.value.trim().toUpperCase(); elCodMsg.className = 'codmsg';
      if (!c) { desc = { codigo: '', monto: 0 }; elCodMsg.textContent = ''; pintarPago(); return Promise.resolve(); }
      elCodMsg.textContent = T('Checking…', 'Validando…');
      return post({ accion: 'codigo', codigo: c, semanas: sem() || 1 }).then(function (r) {
        if (r && r.ok && r.valido) { desc = { codigo: c, monto: +r.descuento || 0 }; elCodMsg.className = 'codmsg ok'; elCodMsg.textContent = (r.etiqueta || T('Code applied', 'Código aplicado')) + ': −' + usd(desc.monto); }
        else { desc = { codigo: '', monto: 0 }; elCodMsg.className = 'codmsg no'; elCodMsg.textContent = (r && r.mensaje) || T('This code is not valid.', 'Este código no es válido.'); }
        pintarPago();
      }).catch(function () { desc = { codigo: '', monto: 0 }; elCodMsg.className = 'codmsg no'; elCodMsg.textContent = T('We could not check the code. Try again.', 'No pudimos validar el código. Intenta de nuevo.'); pintarPago(); });
    }
    f.querySelector('[data-aplicar]').addEventListener('click', validarCodigo);
    elCod.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); validarCodigo(); } });
    // el código llega por enlace (?code=EB27)
    if (q.get('code')) elCod.value = q.get('code').toUpperCase().slice(0, 20);

    // --- validación por campo ---
    function edad(iso) { var n = new Date(iso + 'T12:00:00Z'), ref = new Date('2027-07-01T12:00:00Z'); var e = ref.getUTCFullYear() - n.getUTCFullYear(); if (ref.getUTCMonth() < n.getUTCMonth() || (ref.getUTCMonth() === n.getUTCMonth() && ref.getUTCDate() < n.getUTCDate())) e--; return e; }
    function marca(c, msg) { var l = c.closest('label') || c.parentNode; l.classList.toggle('mal', !!msg); var s = l.querySelector('.cmsg'); if (!s) { s = d.createElement('small'); s.className = 'cmsg'; l.appendChild(s); } s.textContent = msg || ''; }
    function valida(paso) {
      var malos = [];
      paso.querySelectorAll('[required]').forEach(function (c) {
        var m = '';
        if (c.type === 'radio') { if (!f.querySelector('input[name=' + c.name + ']:checked')) m = T('Choose an option.', 'Elige una opción.'); if (m && malos.indexOf(c) < 0) malos.push(c); return; }
        if (c.type === 'checkbox') m = c.checked ? '' : T('Please accept to continue.', 'Acepta para continuar.');
        else if (!c.value.trim()) m = T('Required.', 'Obligatorio.');
        else if (c.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.value.trim())) m = T('Enter a valid email.', 'Escribe un correo válido.');
        else if (c.type === 'tel' && (iti ? !(iti.isValidNumberPrecise ? iti.isValidNumberPrecise() : iti.isValidNumber()) : c.value.replace(/\D/g, '').length < 7)) m = T('Enter a valid mobile number for the selected country.', 'Escribe un celular válido para el país elegido.');
        else if (c.name === 'p_dob' && esCamp() && cfg) { var e = edad(c.value); if (!(e >= cfg.edad_min && e <= cfg.edad_max)) m = T('The camp is for players aged ', 'El camp es para jugadores de ') + cfg.edad_min + '–' + cfg.edad_max + T(' (age on July 1, 2027).', ' años (edad al 1 de julio de 2027).'); }
        marca(c, m); if (m) malos.push(c);
      });
      return malos;
    }
    f.addEventListener('input', function (e) { var l = e.target.closest('label'); if (l && l.classList.contains('mal')) marca(e.target, ''); });
    f.addEventListener('change', function (e) { if (e.target.type === 'checkbox' && e.target.checked) marca(e.target, ''); });
    function limpiaErr() { if (err && err.textContent === f.dataset.err && !f.querySelector('fieldset:not([hidden]) .mal, fieldset:not([hidden]) .cmsg:not(:empty)')) err.textContent = ''; }
    f.addEventListener('input', function () { setTimeout(limpiaErr, 0); }); f.addEventListener('change', function () { setTimeout(limpiaErr, 0); });

    // --- envío ---
    var enviando = false;
    // 01-12 (David): lo que la familia diligencia se guarda como "sin terminar" al pasar del paso 3 (ya dejó correo o teléfono) y del 4,
    // para poder escribirle si no envía la solicitud. La solicitud final completa ese mismo registro (id + token).
    // 01-12 (David): celular con bandera e indicativo del país (intl-tel-input). Se guarda en formato internacional (+57…).
    var elTel = f.querySelector('[name=g_phone]'), iti = null;
    function iniTel() {
      if (iti || !elTel || !window.intlTelInput) return;
      var reg = ((navigator.language || '').split('-')[1] || '').toLowerCase(), tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
      var ini = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Indiana|Kentucky|North_Dakota|Menominee)|Pacific\/Honolulu)/.test(tz) ? 'us' : /^America\/Puerto_Rico/.test(tz) ? 'pr' : /^America\/(Bogota)/.test(tz) ? 'co' : /^America\/(Mexico_City|Monterrey|Cancun|Merida|Tijuana|Chihuahua|Hermosillo|Mazatlan)/.test(tz) ? 'mx' : /^Asia\/(Shanghai|Chongqing|Harbin|Urumqi)/.test(tz) ? 'cn' : /^Europe\/Rome/.test(tz) ? 'it' : (/^[a-z]{2}$/.test(reg) ? reg : 'us');
      elTel.removeAttribute('placeholder');
      iti = window.intlTelInput(elTel, { initialCountry: ini, countryOrder: ['us', 'mx', 'co', 'cn', 'ca', 'it'], separateDialCode: true, strictMode: true,
        formatAsYouType: true, countrySearch: true, countryNameLocale: ES ? 'es' : 'en',
        uiTranslations: ES ? { selectedCountryAriaLabel: 'País seleccionado ${countryName} (${dialCode})', noCountrySelected: 'Elige el país', countryListAriaLabel: 'Lista de países', searchPlaceholder: 'Buscar país', clearSearchAriaLabel: 'Borrar búsqueda', closeCountrySelectorAriaLabel: 'Cerrar', searchEmptyState: 'Sin resultados', searchSummaryAria: function (n) { return n + ' resultados'; } } : {} });
      // el país del celular rellena "País" si todavía está vacío
      var pa = f.querySelector('[name=g_country]');
      function ponPais() { var c = iti.getSelectedCountry ? iti.getSelectedCountry() : null; if (pa && !pa.value.trim() && c && c.iso2) { try { pa.value = new Intl.DisplayNames([ES ? 'es' : 'en'], { type: 'region' }).of(c.iso2.toUpperCase()); } catch (e) {} } }
      elTel.addEventListener('countrychange', ponPais); elTel.addEventListener('blur', ponPais);
    }
    if (window.intlTelInput) iniTel(); else window.addEventListener('load', iniTel);
    function telefono() { if (iti) { var n = iti.getNumber(); if (n) return n; } return elTel ? elTel.value.trim() : ''; }
    var BOR = 'jr_borrador', bor = null;
    try { bor = JSON.parse(localStorage.getItem(BOR) || 'null'); } catch (e) {}
    var tBor = null;
    if (pasos[3]) pasos[3].addEventListener('change', function () { clearTimeout(tBor); tBor = setTimeout(function () { if (!enviando && !f.classList.contains('fin')) guardarBorrador(4); }, 1500); });
    // aviso en el paso 3: guardamos los datos para ayudar a terminar la solicitud
    if (pasos[2] && !pasos[2].querySelector('.aviso-borrador')) { var av = d.createElement('p'); av.className = 'aviso-borrador mute';
      av.textContent = T('We save your details as you go so our team can help you finish your application.', 'Guardamos tus datos a medida que avanzas para que nuestro equipo pueda ayudarte a terminar la solicitud.'); pasos[2].appendChild(av); }
    function guardarBorrador(paso) {
      var x = datos(); x.accion = 'borrador'; x.paso = paso; if (bor) { x.id = bor.id; x.token = bor.token; }
      if (!x.tutor.correo && !x.tutor.telefono) return;
      post(x).then(function (r) { if (r && r.ok && r.id && !r.completa) { bor = { id: r.id, token: r.token }; try { localStorage.setItem(BOR, JSON.stringify(bor)); } catch (e) {} } }).catch(function () {});
    }
    function datos() {
      var g = function (n) { var c = f.querySelector('[name=' + n + ']'); return c ? c.value.trim() : ''; }, a = atrib();
      return { accion: 'alta', programa: prog(), semana_inicio: esCamp() ? elIni.value : null, semanas: esCamp() ? sem() : null,
        jugador: { nombre: g('p_first'), apellido: g('p_last'), nacimiento: g('p_dob'), genero: g('p_gender'), posicion: g('p_pos'), equipo: g('p_team') },
        tutor: { nombre: g('g_name'), correo: g('g_email'), telefono: telefono(), pais: g('g_country') },
        comentario: (esCamp() && modo() === 'contacto' ? T('[Left only their details: wants to talk to the team / pay later] ', '[Solo dejó sus datos: quiere hablar con el equipo o pagar después] ') : '') + g('msg'), ref: a.ref || '', codigo: esCamp() ? desc.codigo : '',
        plan: esCamp() ? modo() : null,
        utm: { source: a.utm_source || '', medium: a.utm_medium || '', campaign: a.utm_campaign || '', content: a.utm_content || '', term: a.utm_term || '' },
        idioma: ES ? 'es' : 'en', acepta_terminos: esCamp() ? f.querySelector('[name=terms]').checked : true, hp: g('website'),
        id: bor ? bor.id : undefined, token: bor ? bor.token : undefined };
    }
    function recibido(r) {
      f.classList.add('fin');
      var h = f.querySelector('.hecho'); h.querySelector('[data-num]').textContent = r && r.id ? r.id : '';
      h.querySelector('[data-num]').parentNode.hidden = !(r && r.id);
      subir();
    }
    function enviar() {
      if (enviando) return; enviando = true; sig.disabled = true; var txt = sig.textContent; sig.textContent = T('Sending…', 'Enviando…');
      var fin = function (m) { enviando = false; sig.disabled = false; sig.textContent = txt; soloDatos = false; if (m) err.textContent = m; };
      post(datos()).then(function (r) {
        if (!r || !r.ok) { fin((r && r.mensaje) || T('We could not send the application. Please try again or write to us on WhatsApp.', 'No pudimos enviar la solicitud. Intenta de nuevo o escríbenos por WhatsApp.')); return; }
        try { var ult = JSON.stringify({ id: r.id, token: r.token }); sessionStorage.setItem('jr_ultima', ult); localStorage.setItem('jr_ultima', ult); localStorage.removeItem(BOR); } catch (e) {}
        bor = null;
        px('Lead', { content_name: prog(), value: esCamp() ? r.total : 0, currency: 'USD' }, r.id);
        var hs = esCamp() ? hermanos() : [], base = datos();
        var altasH = hs.reduce(function (pr, h) { return pr.then(function (acc) {
          var x = JSON.parse(JSON.stringify(base)); x.id = undefined; x.token = undefined; x.familia_de = { id: r.id, token: r.token };
          x.jugador = { nombre: h.nombre, apellido: h.apellido, nacimiento: h.nacimiento, genero: '', posicion: h.posicion, equipo: '' }; x.semana_inicio = h.inicio; x.semanas = h.semanas;
          x.comentario = (base.comentario ? base.comentario + ' ' : '') + T('[Sibling of ', '[Hermano de ') + r.id + ']';
          return post(x).then(function (y) { if (!y || !y.ok) throw new Error((y && y.mensaje) || 'hermano'); acc.push(y); return acc; }); }); }, Promise.resolve([]));
        return altasH.then(function (hsR) {
        if (hsR.length) px('Lead', { content_name: 'sibling', value: hsR.reduce(function (a, y) { return a + (y.total || 0); }, 0), currency: 'USD' });
        if (!esCamp() || !r.stripe || modo() === 'contacto') { recibido(r); return; }
        var gr = new URL((d.querySelector('link[data-gracias]') || {}).href || (location.pathname + 'gracias/'), location.href);
        gr.searchParams.set('id', r.id); gr.searchParams.set('token', r.token);
        var ok = gr.href + '&cs={CHECKOUT_SESSION_ID}', no = gr.href + '&cancel=1';
        return post({ accion: 'checkout', id: r.id, token: r.token, modo: modo(), familia: hsR.length > 0, exito_url: ok, cancel_url: no }).then(function (k) {
          if (k && k.ok && k.url) { location.href = k.url; return; }
          recibido(r);
        });
        });
      }).catch(function (e) { fin(e && e.message && e.message !== 'hermano' && !/fetch/i.test(e.message) ? e.message : T('Connection problem. Please try again.', 'Problema de conexión. Intenta de nuevo.')); });
    }
    sig.addEventListener('click', function () {
      var act = activos(), malos = valida(act[i]);
      if (malos.length) { err.textContent = f.dataset.err; (malos[0].type === 'radio' ? malos[0].parentNode : malos[0]).scrollIntoView({ block: 'center', behavior: 'smooth' }); try { malos[0].focus({ preventScroll: true }); } catch (e) {} return; }
      if (act[i] === pasos[2]) guardarBorrador(3);   // paso 3: ya dejó correo o teléfono
      if (i < act.length - 1) { i++; ver(); subir(); return; }
      if (esCamp() && cfg && cfg.abierto === false) { err.textContent = T('Applications are closed at the moment.', 'Las inscripciones están cerradas por ahora.'); return; }
      var mh = esCamp() ? validaH() : []; if (mh.length) { err.textContent = f.dataset.err; mh[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      enviar();
    });
    atras.addEventListener('click', function () { if (i) { i--; ver(); } });
    // 02-12 (David): en PC la columna de la foto mide lo mismo que el cuadro del formulario cuando este cabe en la pantalla
    var izq = d.querySelector('.apl-izq'), tIg = null;
    function igualar() {
      if (!izq) return; izq.style.height = '';
      if (window.innerWidth < 901 || window.innerHeight < 701) return;
      var base = izq.getBoundingClientRect().height, fh = f.getBoundingClientRect().height, cab = top ? top.offsetHeight : 72;
      if (fh > base + 1 && fh <= window.innerHeight - cab - 32) izq.style.height = Math.round(fh) + 'px';
    }
    function igualarLuego() { clearTimeout(tIg); tIg = setTimeout(igualar, 60); }
    window.addEventListener('resize', igualarLuego);
    f.addEventListener('click', igualarLuego); f.addEventListener('input', igualarLuego); f.addEventListener('change', igualarLuego);
    // 01-12 (David): "Solo dejar mis datos" — envía sin pago (no exige fechas ni términos); el equipo contacta a la familia
    var bSolo = f.querySelector('[data-solodatos]');
    if (bSolo) bSolo.addEventListener('click', function () {
      if (enviando) return;
      var malos = []; activos().filter(function (p) { return p !== pasos[3]; }).forEach(function (p) { malos = malos.concat(valida(p)); });   // 02-12: con SOLO el paso 1 no existe
      if (malos.length) { err.textContent = f.dataset.err; return; }
      soloDatos = true; err.textContent = ''; enviar();
    });
    // términos (modal)
    var dlg = d.getElementById('terminos');
    f.querySelectorAll('[data-terminos]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); if (dlg && dlg.showModal) dlg.showModal(); }); });
    if (dlg) dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.hasAttribute('data-cerrar')) dlg.close(); });

    config().then(function (c) { cfg = c; armarDuraciones(); armarInicios(); if (elCod.value) validarCodigo();
      var hb = f.querySelector('[data-hermanos]'); if (hb) { hb.hidden = !(c.hermanos && c.hermanos.pct); f.querySelectorAll('[data-hpct]').forEach(function (x) { x.textContent = c.hermanos ? c.hermanos.pct : ''; }); }
      pintarPago(); ver(); });
    ver();
  }

  // ---------- 01-12: ficha del jugador ----------
  var fi = d.getElementById('ficha');
  if (fi) (function () {
    var qs = new URLSearchParams(location.search), id = qs.get('id'), tk = qs.get('token');
    if (!id || !tk) { try { var u = JSON.parse(localStorage.getItem('jr_ultima') || 'null'); if (u) { id = u.id; tk = u.token; } } catch (e) {} }
    var F = d.querySelector('[data-fi-form]'), est = fi.querySelector('[data-fi-estado]'), quien = fi.querySelector('[data-fi-quien]'), hecho = d.querySelector('[data-fi-hecho]');
    var guard = F.querySelector('[data-fi-guardado]'), err = F.querySelector('.err'), fin = null, tm = null, ocupado = false;
    var volver = d.querySelector('[data-fi-hecho] a[href="../gracias/"]'); if (volver && id && tk) volver.href = '../gracias/?id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(tk);
    function datos() { var o = {}; F.querySelectorAll('input[name],select[name],textarea[name]').forEach(function (e) { o[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim(); }); return o; }
    function marca(e, mal) { var l = e.closest('label'); if (l) l.classList.toggle('mal', !!mal); }
    function hora() { return new Date().toLocaleTimeString(ES ? 'es' : 'en-US', { hour: 'numeric', minute: '2-digit' }); }
    function aviso(v) { var a = F.querySelector('[data-fi-pasaporte]'); if (!a) return; var x = F.querySelector('[name=pasaporte_vence]').value; a.hidden = !(x && fin && x < sumaDias(fin, 90)); }
    function guardar(completa) {
      if (ocupado) return Promise.resolve(null); ocupado = true; if (!completa) guard.textContent = T('Saving…', 'Guardando…');
      return post({ accion: 'ficha_guardar', id: id, token: tk, datos: datos(), completa: !!completa }).then(function (r) {
        ocupado = false;
        if (r && r.ok) { guard.textContent = T('Saved automatically · ', 'Guardado automáticamente · ') + hora(); return r; }
        if (r && r.error === 'faltan') return r;
        guard.textContent = T('Could not save. Check your connection.', 'No se pudo guardar. Revisa tu conexión.'); return r;
      }).catch(function () { ocupado = false; guard.textContent = T('Could not save. Check your connection.', 'No se pudo guardar. Revisa tu conexión.'); return null; });
    }
    function ponEstado(e) { est.textContent = e === 'completa' ? T('Status: complete', 'Estado: completa') : e === 'parcial' ? T('Status: in progress (saved)', 'Estado: a medias (guardada)') : T('Status: pending', 'Estado: pendiente'); est.className = 'fi-estado ' + e; }
    if (!id || !tk) { quien.textContent = T('We could not find your registration. Open the private link from your confirmation email.', 'No encontramos tu inscripción. Abre el enlace privado del correo de confirmación.'); return; }
    post({ accion: 'ficha_leer', id: id, token: tk }).then(function (r) {
      if (!r || !r.ok) { quien.textContent = r && r.error === 'sin_pago' ? T('The player form opens after the first payment.', 'La ficha del jugador se habilita después del primer pago.') : T('We could not load the form. Please try again in a minute.', 'No pudimos cargar la ficha. Intenta de nuevo en un minuto.'); return; }
      fin = r.fin_camp; quien.textContent = (r.jugador || '') + (r.semana_inicio ? ' · ' + fecha(r.semana_inicio) + ' – ' + fecha(r.fin_camp, true) : '');
      var dd = r.datos || {};
      F.querySelectorAll('input[name],select[name],textarea[name]').forEach(function (e) { var v = dd[e.name]; if (v == null) return; if (e.type === 'checkbox') e.checked = v === true; else e.value = v; });
      ponEstado(r.estado); F.hidden = false; aviso();
      if (r.estado === 'completa') { F.hidden = true; hecho.hidden = false; }
    }).catch(function () { quien.textContent = T('We could not load the form. Please try again in a minute.', 'No pudimos cargar la ficha. Intenta de nuevo en un minuto.'); });
    F.addEventListener('input', function (e) { marca(e.target, false); clearTimeout(tm); tm = setTimeout(function () { guardar(false).then(function (r) { if (r && r.ok) ponEstado(r.estado); }); }, 1500); if (e.target.name === 'pasaporte_vence') aviso(); });
    F.addEventListener('change', function (e) { if (e.target.name === 'pasaporte_vence') aviso(); });
    F.querySelector('[data-fi-fin]').addEventListener('click', function () {
      var malos = []; F.querySelectorAll('[required]').forEach(function (e) { var ok = e.type === 'checkbox' ? e.checked : !!e.value.trim(); marca(e, !ok); if (!ok) malos.push(e); });
      if (malos.length) { err.textContent = F.dataset.err; malos[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      err.textContent = ''; clearTimeout(tm); var bt = this; bt.disabled = true;
      guardar(true).then(function (r) {
        bt.disabled = false;
        if (r && r.ok) { ponEstado('completa'); F.hidden = true; hecho.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        if (r && r.faltan) { r.faltan.forEach(function (k) { var e = F.querySelector('[name=' + k + ']'); if (e) marca(e, true); }); err.textContent = F.dataset.err; }
      });
    });
    var ed = d.querySelector('[data-fi-editar]'); if (ed) ed.addEventListener('click', function () { hecho.hidden = true; F.hidden = false; });
  })();

  // ---------- página de gracias ----------
  var g = d.getElementById('gracias');
  if (g) {
    var qs = new URLSearchParams(location.search), id = qs.get('id'), tk = qs.get('token');
    if (!id || !tk) { try { var u = JSON.parse(sessionStorage.getItem('jr_ultima') || localStorage.getItem('jr_ultima') || 'null'); if (u) { id = u.id; tk = u.token; } } catch (e) {} }
    // url_estable: enlace privado y permanente de la solicitud (sin cs/cancel), para guardarlo y volver a pagar el saldo
    var estable = id && tk ? location.origin + location.pathname + '?id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(tk) : '';
    try { if (estable && location.href !== estable) history.replaceState(null, '', estable); } catch (e) {}
    var caja = g.querySelector('[data-estado]');
    function pagarDe(m) {
      return function (e) {
        var b = e.currentTarget; b.disabled = true;
        var base = estable;
        post({ accion: 'checkout', id: id, token: tk, modo: m, exito_url: base + '&cs={CHECKOUT_SESSION_ID}', cancel_url: base + '&cancel=1' }).then(function (k) {
          if (k && k.ok && k.url) location.href = k.url; else { b.disabled = false; g.querySelector('.err').textContent = T('Online payment is not available yet. Our team will send you a secure payment link.', 'El pago en línea aún no está disponible. Nuestro equipo te enviará un enlace de pago seguro.'); }
        }).catch(function () { b.disabled = false; });
      };
    }
    if (!id || !tk) { caja.innerHTML = '<h1>' + T('Application', 'Solicitud') + '</h1><p class="lead">' + T('We could not find your application number. If you just applied, check your email or write to us on WhatsApp.', 'No encontramos el número de tu solicitud. Si acabas de aplicar, revisa tu correo o escríbenos por WhatsApp.') + '</p>'; }
    else post({ accion: 'estado', id: id, token: tk }).then(function (r) {
      if (!r || !r.ok) throw new Error('estado');
      var cancel = qs.get('cancel') === '1' && r.estado_pago === 'sin_pago';
      var tit = r.estado_pago === 'pagado' ? T("You're in!", '¡Estás dentro!') : r.estado_pago === 'reserva' ? T('Spot reserved', 'Cupo reservado') : cancel ? T('Payment not completed', 'Pago no completado') : T('Application received', 'Solicitud recibida');
      var sub = r.estado_pago === 'pagado' ? T('Payment received in full. Welcome to the Juventus Residency Summer Camp.', 'Pago completo recibido. Bienvenido al Summer Camp de Juventus Residency.')
        : r.estado_pago === 'reserva' && r.plan === 'cuotas' && r.cuotas && r.cuotas.length ? T('Your spot is reserved. The balance is charged automatically to your card on the dates below; we remind you before each charge. You can pay early at any time.', 'Tu cupo está reservado. El saldo se cobra de forma automática con tu tarjeta en las fechas de abajo; te avisamos antes de cada cobro. Puedes adelantar cuando quieras.')
        : r.estado_pago === 'reserva' ? T('Your reservation is confirmed. The balance can be paid any time before the deadline with the button below.', 'Tu reserva está confirmada. El saldo se puede pagar cuando quieras antes de la fecha límite con el botón de abajo.')
        : cancel ? T('The payment was not completed and nothing was charged. You can try again now.', 'El pago no se completó y no se cobró nada. Puedes intentarlo de nuevo ahora.')
        : T('Thank you. Our team will contact the family with the next steps.', 'Gracias. Nuestro equipo contactará a la familia con los próximos pasos.');
      var filas = [[T('Application', 'Solicitud'), r.codigo || id], [T('Player', 'Jugador'), r.jugador || '—']];
      if (r.semana_inicio) filas.push([T('Dates', 'Fechas'), fecha(r.semana_inicio) + ' – ' + fecha(sumaDias(r.semana_inicio, 7 * (r.semanas || 1)), true) + ' · ' + r.semanas + ' ' + (r.semanas === 1 ? T('week', 'semana') : T('weeks', 'semanas'))]);
      if (r.total) { filas.push(['Total', usd(r.total)], [T('Paid', 'Pagado'), usd(r.pagado)]); if (r.saldo > 0) filas.push([T('Balance', 'Saldo'), usd(r.saldo)]); }
      caja.innerHTML = '<span class="ojo">' + (r.estado_pago === 'sin_pago' ? 'Summer Camp 2027' : T('Payment confirmed', 'Pago confirmado')) + '</span><h1>' + tit + '</h1><p class="lead">' + sub + '</p>'
        + '<dl class="sc-dl">' + filas.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>'
        + (r.cuotas && r.cuotas.length ? '<div class="cuotas-lst gr"><p>' + T('Installment plan', 'Plan de cuotas') + (r.tarjeta ? ' · ' + T('card ', 'tarjeta ') + r.tarjeta : '') + '</p><ol>' + r.cuotas.map(function (c) {
            var est = c.estado === 'pagada' ? T('Paid', 'Pagada') : c.estado === 'fallida' ? T('Not charged', 'No se cobró') + (c.proximo_intento ? T(' · retry ', ' · reintento ') + fecha(c.proximo_intento) : '') : T('Scheduled', 'Programada');
            return '<li class="' + c.estado + '"><span>' + c.n + ' · ' + fecha(c.fecha, true) + '</span><em>' + est + '</em><b>' + usd2(c.monto) + '</b></li>'; }).join('') + '</ol></div>' : '')
        + '<div class="acc" data-botones></div>'
        + '<div class="sc-link"><p>' + T('This is your private link to check the status and pay the balance. Save it.', 'Este es tu enlace privado para ver el estado y pagar el saldo. Guárdalo.') + '</p><div><input type="text" readonly value="' + estable + '" aria-label="' + T('Private link', 'Enlace privado') + '"><button type="button" class="btn lin" data-copiar>' + T('Copy link', 'Copiar enlace') + '</button></div></div>';
      var cp = caja.querySelector('[data-copiar]'); if (cp) cp.addEventListener('click', function () { var i = caja.querySelector('.sc-link input'); i.select(); try { (navigator.clipboard ? navigator.clipboard.writeText(estable) : Promise.reject()).catch(function () { d.execCommand('copy'); }); } catch (e) {} cp.textContent = T('Copied', 'Copiado'); });
      var bot = caja.querySelector('[data-botones]');
      function boton(txt, m, cls) { var b = d.createElement('button'); b.type = 'button'; b.className = 'btn ' + (cls || ''); b.textContent = txt; b.addEventListener('click', pagarDe(m)); bot.appendChild(b); }
      if (r.hermanos && r.hermanos.length) {   // 02-12: hermanos de la misma familia, cada uno con su enlace (ficha y cuotas propias)
        var hx = d.createElement('div'); hx.className = 'fi-caja';
        hx.innerHTML = '<p><b>' + T('Siblings in this registration', 'Hermanos en esta inscripción') + '</b></p>' + r.hermanos.map(function (h) { return '<p><a href="?id=' + encodeURIComponent(h.id) + '&token=' + encodeURIComponent(h.token) + '">' + String(h.jugador || h.id).replace(/[<>&"]/g, '') + ' · ' + h.id + '</a> · ' + (h.estado_pago === 'pagado' ? T('paid', 'pagado') : h.estado_pago === 'reserva' ? T('spot reserved', 'cupo reservado') : T('pending payment', 'pago pendiente')) + '</p>'; }).join('')
          + '<p class="mute" style="font-size:13px">' + T('Each player has their own link with their installments and player form.', 'Cada jugador tiene su propio enlace con sus cuotas y su ficha.') + '</p>';
        bot.parentNode.insertBefore(hx, bot);
      }
      if (r.ficha) {   // 01-12: ficha del jugador después del pago
        var fx = d.createElement('div'); fx.className = 'fi-caja ' + r.ficha;
        var fu = '../ficha/?id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(tk);
        fx.innerHTML = r.ficha === 'completa' ? '<p><b>' + T('Player form complete.', 'Ficha del jugador completa.') + '</b> ' + T('You can update it at any time.', 'Puedes actualizarla cuando quieras.') + '</p><a class="btn lin" href="' + fu + '">' + T('View the form', 'Ver la ficha') + '</a>'
          : '<p><b>' + T('Next step: the player form.', 'Siguiente paso: la ficha del jugador.') + '</b> ' + T('Health, medical insurance, passport and emergency contact. About 5 minutes; it saves as you go.', 'Salud, seguro médico, pasaporte y contacto de emergencia. Unos 5 minutos; se guarda sola.') + '</p><a class="btn" href="' + fu + '">' + (r.ficha === 'parcial' ? T('Continue the form', 'Seguir con la ficha') : T('Complete the player form', 'Completar la ficha del jugador')) + '</a>';
        bot.parentNode.insertBefore(fx, bot);
      }
      if (r.puede_pagar_cuota && r.proxima_cuota) boton(T('Pay installment ', 'Pagar ahora la cuota ') + r.proxima_cuota.n + ' · ' + usd2(r.proxima_cuota.monto), 'cuota');
      if (r.puede_pagar_saldo && r.saldo > 0) boton((r.cuotas && r.cuotas.length ? T('Pay the full balance ', 'Pagar todo el saldo ') : T('Pay balance ', 'Pagar saldo ')) + usd2(r.saldo), 'saldo', r.puede_pagar_cuota ? 'lin' : '');
      if (r.estado_pago === 'sin_pago' && r.total && r.stripe !== false) { boton(T('Pay in full ', 'Pagar todo ') + usd(r.total), 'total'); config().then(function (c) { if (r.total > c.reserva && planCuotas(c, r.total).length) boton(T('Deposit + installments · ', 'Reserva + cuotas · ') + usd(c.reserva) + T(' today', ' hoy'), 'cuotas', 'lin'); }); }
      if (r.estado_pago !== 'sin_pago') {
        var clave = 'jr_px_' + (r.codigo || id) + '_' + r.pagado;
        try { if (!sessionStorage.getItem(clave)) { px('Purchase', { value: r.pagado, currency: 'USD', content_name: 'Summer Camp 2027' }, (r.codigo || id) + '-' + r.pagado); sessionStorage.setItem(clave, '1'); } } catch (e) {}
      }
    }).catch(function () { caja.innerHTML = '<h1>' + T('Application received', 'Solicitud recibida') + '</h1><p class="lead">' + T('We could not load the payment status right now. Please refresh in a minute; if you paid, you will also receive a receipt by email.', 'No pudimos cargar el estado del pago ahora. Actualiza en un minuto; si pagaste, también recibirás el recibo por correo.') + '</p>'; });
  }
})();
