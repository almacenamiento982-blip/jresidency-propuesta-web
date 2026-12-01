// Juventus Residency · propuesta de web · sin librerías
(function () {
  var d = document, top = d.querySelector('.top'), fija = d.querySelector('.fija');
  // cabecera sólida al bajar + barra fija de APPLY en celular
  function alScroll() {
    var y = window.scrollY || 0;
    if (top) top.classList.toggle('sol', y > 40);
    if (fija) fija.classList.toggle('ver', y > 520);
  }
  window.addEventListener('scroll', alScroll, { passive: true }); alScroll();
  // menú de celular
  var ham = d.querySelector('.ham');
  if (ham) ham.addEventListener('click', function () { var a = d.documentElement.classList.toggle('abierto'); ham.setAttribute('aria-expanded', a ? 'true' : 'false'); });
  d.querySelectorAll('.nav a').forEach(function (a) { a.addEventListener('click', function () { d.documentElement.classList.remove('abierto'); }); });
  // 01-12: Escape cierra el menú y devuelve el foco al botón
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.documentElement.classList.contains('abierto')) { d.documentElement.classList.remove('abierto'); if (ham) { ham.setAttribute('aria-expanded', 'false'); ham.focus(); } } });
  // aparición al hacer scroll
  var rv = d.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px 12% 0px', threshold: 0.01 });
    rv.forEach(function (e) { io.observe(e); });
  } else rv.forEach(function (e) { e.classList.add('in'); });
  // video del hero: se carga después de pintar la página; no arranca con ahorro de datos ni con "reducir movimiento"
  var v = d.querySelector('video.fondo[data-pc]');
  if (v) {
    var c = navigator.connection || {}, quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto && !c.saveData && !/(^|-)2g$/.test(c.effectiveType || '')) {
      var poner = function () {
        v.src = matchMedia('(max-width: 760px) and (orientation: portrait)').matches ? v.dataset.cel : v.dataset.pc;
        v.addEventListener('canplay', function () { v.classList.add('ok'); var p = v.play(); if (p && p.catch) p.catch(function () {}); }, { once: true });
        v.load();
      };
      if (d.readyState === 'complete') setTimeout(poner, 150); else window.addEventListener('load', function () { setTimeout(poner, 150); });
    }
  }
  // contadores
  d.querySelectorAll('[data-n]').forEach(function (el) {
    var fin = +el.dataset.n, ini = null;
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return; o.disconnect();
      requestAnimationFrame(function paso(t) { if (!ini) ini = t; var k = Math.min(1, (t - ini) / 900); el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); });
    }, { threshold: 0.6 }).observe(el);
  });
  // formulario por pasos (maqueta: no envía datos a ningún lado)
  // 30-11: atribución en todas las páginas (?ref= de socio y UTM) para la inscripción de Summer Camps
  try { var q0 = new URLSearchParams(location.search), at = JSON.parse(localStorage.getItem('jr_attr') || '{}'), cb = false;
    ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { var v = q0.get(k); if (v) { at[k] = v.slice(0, 80); cb = true; } });
    if (cb) { at.ts = Date.now(); localStorage.setItem('jr_attr', JSON.stringify(at)); } } catch (e) {}
  // el formulario real de inscripción (data-api) lo maneja assets/reserva.js
  var f = d.querySelector('.form:not([data-api])');
  if (f) {
    var pasos = f.querySelectorAll('fieldset'), barras = f.querySelectorAll('.barra i'), i = 0, err = f.querySelector('.err');
    var atras = f.querySelector('[data-atras]'), sig = f.querySelector('[data-sig]');
    // el programa elegido se muestra arriba del paso 2, con opción de cambiarlo
    var eleg = d.createElement('p'); eleg.className = 'elegido'; if (pasos[1]) pasos[1].insertBefore(eleg, pasos[1].querySelector('legend').nextSibling);
    function marcarEleg() { var c = f.querySelector('input[name=program]:checked'); eleg.innerHTML = c ? '<span>' + f.dataset.prog + ':</span> <b>' + c.parentNode.querySelector('b').textContent + '</b> <button type="button" class="cambiar">' + f.dataset.cambiar + '</button>' : ''; }
    eleg.addEventListener('click', function (e) { if (e.target.classList.contains('cambiar')) { i = 0; ver(); } });
    // si llega desde un botón que ya trae el programa (?program=camp), arranca directo en el paso 2
    var pre = new URLSearchParams(location.search).get('program');
    if (pre) { var r = f.querySelector('input[name=program][value="' + pre + '"]'); if (r) { r.checked = true; i = 1; } }
    // al tocar un programa, pasa solo al paso siguiente
    f.querySelectorAll('input[name=program]').forEach(function (r) { r.addEventListener('change', function () { if (i === 0) setTimeout(function () { i = 1; ver(); subir(); }, 260); }); });
    // lleva el formulario justo debajo de la cabecera fija
    function subir() { var y = f.getBoundingClientRect().top + window.scrollY - (top ? top.offsetHeight : 0) - 8; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    function ver() {
      pasos.forEach(function (p, k) { p.classList.toggle('act', k === i); });
      barras.forEach(function (b, k) { b.classList.toggle('ok', k <= i); });
      atras.style.visibility = i ? 'visible' : 'hidden';
      sig.textContent = i === pasos.length - 1 ? sig.dataset.fin : sig.dataset.txt;
      err.textContent = '';
      marcarEleg();
    }
    sig.addEventListener('click', function () {
      var malos = [].filter.call(pasos[i].querySelectorAll('[required]'), function (c) { return c.type === 'radio' ? !f.querySelector('input[name=' + c.name + ']:checked') : !c.value.trim() || (c.type === 'email' && !/^\S+@\S+\.\S+$/.test(c.value)); });
      if (malos.length) { err.textContent = f.dataset.err; malos[0].focus(); return; }
      if (i < pasos.length - 1) { i++; ver(); subir(); } else f.classList.add('fin');
    });
    atras.addEventListener('click', function () { if (i) { i--; ver(); } });
    ver();
  }
})();
