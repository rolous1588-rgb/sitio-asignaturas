// ============================================================
// Medidas Eléctricas · Examen de segunda instancia (07/12/2026) — panel del docente. Copia del examen final (medidas/final/).
// Cambios (como en la segunda instancia de Transformadas): franja fija «ENSAYO» / «EXAMEN OFICIAL», el botón de publicar dice a
// qué examen corresponde, al publicar se bloquea el QR y la cuenta regresiva propone 90 minutos.
// 17 preguntas del final con otros números por carnet (fm-motor.js, semilla «|me-2i|»); 3 razonamientos (E1, E2, E4; 9 pts).
// Del final de Transformadas: «Ordenar por», «Resultados del examen» y reclamos por pregunta (textos + etq).
// Copia del panel del 2.º parcial de Medidas (medidas/parcial2/js/rc-panel.js), más:
//   · Regla contra el pegado: cada celular envía sus intentos (respuesta.ia). Con uno o más, se descuentan 40 puntos
//     una sola vez; el docente ve la evidencia y puede anularlo (extra.iaAnul = { reg: hora }).
//   · Revisión de razonamientos: extra.rev = { reg: { 'C.c2raz': { c: [true, false, true], com, t } } }; 1 punto por criterio.
// Antes: copia del panel del 2.º parcial de Transformadas (transformadas/parcial2/js/rc-panel.js).
// Copia del panel del recuperatorio de Laplace, más las observaciones de los estudiantes (sesión «<sesión>-obs»,
// que se abre al publicar las notas; actividad «obs»; vale la última de cada registro).
// Adaptado del panel del examen de raíces de Métodos Numéricos (copiado, no cargado).
// ?s=prueba → ensayo (me-2i-prueba); sin parámetro → examen oficial (me-2i)
// Dos vistas: «QR» (para proyectar en la TV) y «Control» (solo en el celular del docente, sin espejo).
// estado_sesion.extra = { asincrona, token, qr, abre, fin, cierra, pausa: { rest }, publicado,
//                         cod: { reg: '123' }, ver: { reg: hora }, obs: { reg: hora }, reab: { reg: n } }
//   · QR: sirve para todos mientras «qr» sea true; «Nuevo QR» cambia «token» y el anterior deja de servir
//   · Código: el panel da a cada registro un código de 3 cifras distinto (cod)
//   · Verificar: el docente escribe el código que ve en el celular del estudiante (ver)
//   · Observado: bloquea a ese registro (obs); lo que envíe después no se toma en cuenta
//   · Penalización (09/11, pedido del docente): extra.pen = { reg: { pts, motivo, hora } }; al publicar, nota = examen − pts (mínimo 0)
//     y el estudiante ve la nota del examen, la penalización y el motivo
//   · Cuenta regresiva: fin = ahora + N minutos; cierra = fin + 60 s (margen de red); sin cuenta, cierra = null
// ============================================================
(function () {
  const $ = II.$;
  const $$ = II.$$;
  const PRUEBA = /prueba/.test(II.params.get('s') || '');
  if (PRUEBA) document.body.classList.add('modo-ensayo');
  const SID = PRUEBA ? 'me-2i-prueba' : 'me-2i';
  const SID_OBS = SID + '-obs';
  const URL_EST = new URL('index.html', location.href).href.split('?')[0];
  const esc = II.esc;

  let ex = {};
  let offset = 0;
  const ahora = () => Date.now() + offset;
  let ing = [];
  let reclamos = {}; // reg → último reclamo { textos: { 'A.0': texto }, etq: { 'A.0': 'A1. …' }, creado, nombre, carnet }
  let resp = [];
  let ultimoId = 0;
  let alumnos = [];
  let vistaP = II.leer('m2i-panel-vista-' + SID, 'control');
  let buscado = null;

  const hora = (t) => (t ? new Date(t).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }) : '—');
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const pts = (x) => (x == null ? '—' : II.fmt(x, 2));
  const iaActiva = (a) => !!(a.ia && a.ia.length && !(ex.iaAnul && ex.iaAnul[a.reg]));
  const notaFinal = (a) => Math.max(0, Math.round((a.cal.total - (iaActiva(a) ? RC.IA_PTS : 0) - (a.pen ? a.pen.pts : 0)) * 100) / 100);
  const plano = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\\\(|\\\)/g, '').replace(/\\/g, '');
  const itemDe = (clave) => { const [p, id] = String(clave).split(/[|.]/); const it = RC.items(p, {}).find((x) => x.id === id); const ps = RC.preguntas(p, {}).find((q) => q.items.some((x) => x.id === id)); return { p, id, it, ps }; };
  const etqClave = (clave) => { const x = itemDe(clave); return x.it ? (x.ps ? x.ps.t.split('.')[0] + ': ' : '') + plano(x.it.h || x.it.et) : clave; };
  const fase = () => (!ex.abre ? 'espera' : ex.fin && ahora() >= Date.parse(ex.fin) ? 'terminado' : 'curso');

  function aviso(txt, cls = 'info') {
    const a = $('#aviso');
    if (!a) return;
    a.className = 'aviso ' + cls;
    a.innerHTML = txt;
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => a.classList.add('oculto'), 4500);
  }
  // botón con doble toque para confirmar
  function dobleToque(btn, texto, accion) {
    if (!btn) return;
    const original = btn.textContent;
    let armado = false, t = null;
    btn.onclick = (e) => {
      e.stopPropagation();
      if (!armado) {
        armado = true;
        btn.textContent = texto;
        btn.classList.add('peligro');
        t = setTimeout(() => { armado = false; btn.textContent = original; btn.classList.remove('peligro'); }, 4000);
        return;
      }
      clearTimeout(t);
      btn.disabled = true;
      accion();
    };
  }

  // ---------------- ingreso del docente ----------------
  async function esDocente() {
    try { const { data, error } = await II.sb.from('docentes').select('email').limit(1); return !error && !!(data && data.length); } catch (e) { return false; }
  }
  function vIngreso() {
    $('#cont').innerHTML = `<div class="tarjeta"><span class="etq">Segunda instancia de Medidas${PRUEBA ? '; ENSAYO' : ''}</span><h2>Panel del docente</h2>
      <p>Entra con tu cuenta docente (la misma de las otras materias).</p>
      <form id="f-doc"><label class="campo"><span>Correo</span><input name="email" type="email" required autocomplete="username"></label>
      <label class="campo"><span>Contraseña</span><input name="clave" type="password" required autocomplete="current-password"></label>
      <div class="aviso mal oculto" id="f-err"></div><button class="boton prim bloque">Entrar</button></form></div>`;
    $('#f-doc').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const err = $('#f-err');
      err.classList.remove('oculto');
      err.textContent = 'Entrando…';
      const { error } = await II.sb.auth.signInWithPassword({ email: String(fd.get('email')).trim(), password: String(fd.get('clave')) });
      if (error) { err.textContent = /fetch|network/i.test(error.message || '') ? 'Sin internet. Revisa la conexión.' : 'No se pudo entrar: revisa correo y contraseña.'; return; }
      if (!(await esDocente())) { err.textContent = 'Esta cuenta no tiene permiso de docente.'; await II.sb.auth.signOut(); return; }
      arrancar();
    };
  }

  // ---------------- estado ----------------
  async function sincronizarHora() {
    const t0 = Date.now();
    try {
      const { data } = await II.sb.rpc('estado_evaluacion', { p_sesion: SID, p_carnet: '---' });
      const d = data && data[0];
      if (d && d.ahora) offset = Date.parse(d.ahora) - (t0 + Date.now()) / 2;
    } catch (e) { /* nada */ }
  }
  async function leerEstado() {
    try {
      const { data, error } = await II.sb.from('estado_sesion').select('extra').eq('sesion', SID).maybeSingle();
      if (error) throw error;
      II.marcarConexion(true);
      if (!data) {
        const extra = { asincrona: true, abre: null, cierra: null, qr: true, token: nuevoToken() };
        await II.sb.from('estado_sesion').insert({ sesion: SID, paso: 'inicio', extra });
        ex = extra;
      } else ex = data.extra || {};
    } catch (e) { II.marcarConexion(false); }
  }
  // lee lo último y aplica los cambios; «cambios» puede ser una función del estado actual
  let ocupado = Promise.resolve();
  function cambiar(cambios, texto) {
    ocupado = ocupado.then(async () => {
      await leerEstado();
      const c = typeof cambios === 'function' ? cambios(ex) : cambios;
      const extra = { ...ex, asincrona: true, ...c };
      Object.keys(extra).forEach((k) => { if (extra[k] === undefined) delete extra[k]; });
      const { data, error } = await II.sb.from('estado_sesion').update({ extra, actualizado: new Date().toISOString() }).eq('sesion', SID).select();
      if (error || !data || !data.length) { aviso('No se pudo guardar el cambio. Revisa la conexión.', 'mal'); return false; }
      ex = data[0].extra || {};
      if (texto) aviso(texto, 'ok');
      agrupar();
      pintar(true);
      return true;
    });
    return ocupado;
  }
  const nuevoToken = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8);
  const iso = (ms) => new Date(ms).toISOString();

  // ---------------- datos (incrementales) ----------------
  async function cargarDatos(todo) {
    try {
      if (todo) { resp = []; ultimoId = 0; }
      for (;;) {
        const { data, error } = await II.sb.from('respuestas').select('id,actividad,carnet,nombre,respuesta,creado').eq('sesion', SID).gt('id', ultimoId).order('id').range(0, 999);
        if (error) throw error;
        data.forEach((r) => { resp.push(r); ultimoId = Math.max(ultimoId, r.id); });
        if (data.length < 1000) break;
      }
      const { data: di, error: e2 } = await II.sb.from('ingresos').select('id,carnet,nombre,info,creado').eq('sesion', SID).order('id').range(0, 999);
      if (e2) throw e2;
      ing = di || [];
      const { data: dr } = await II.sb.from('respuestas').select('id,carnet,nombre,respuesta,creado').eq('sesion', SID_OBS).order('id').range(0, 999);
      reclamos = {};
      (dr || []).forEach((r) => { const x = r.respuesta || {}; if (x.reg) reclamos[x.reg] = { textos: x.textos || {}, etq: x.etq || {}, creado: r.creado, nombre: r.nombre, carnet: r.carnet }; });
      II.marcarConexion(true);
      agrupar();
      await asignarCodigos();
    } catch (e) { II.marcarConexion(false); }
  }

  // cada registro (reg) es una fila: la misma persona en dos celulares son dos filas
  function agrupar() {
    const g = {};
    const de = (reg, r) => (g[reg] = g[reg] || { reg, carnet: r.carnet, nombre: r.nombre, info: {}, disp: new Set(), primero: null, snap: null, snapT: null, snapId: 0, nsnap: 0, ultT: null });
    const regDe = (r, x) => (x && x.reg) || (r.info && r.info.reg) || r.carnet + '|' + ((x && x.disp) || (r.info && r.info.disp) || '');
    ing.forEach((r) => {
      const a = de(regDe(r, r.info), r);
      a.nombre = r.nombre;
      a.info = { ...a.info, ...(r.info || {}) };
      if (r.info && r.info.disp) a.disp.add(r.info.disp);
      if (!a.primero || r.creado < a.primero) a.primero = r.creado;
    });
    resp.forEach((r) => {
      const x = r.respuesta || {};
      const a = de(regDe(r, x), r);
      if (r.actividad === 'ingreso') { a.info = { ...x, ...a.info }; if (x.disp) a.disp.add(x.disp); if (!a.primero || r.creado < a.primero) a.primero = r.creado; return; }
      if (r.actividad !== 'avance') return;
      if (x.disp) a.disp.add(x.disp);
      a.nsnap++;
      a.ultT = r.creado;
      // lo que llegó después de observarlo no cuenta
      const obs = ex.obs && ex.obs[a.reg];
      if (obs && r.creado > obs) return;
      if (!a.snap || r.id > a.snapId) { a.snap = x; a.snapId = r.id; a.snapT = r.creado; }
    });
    const porCU = {};
    Object.values(g).forEach((a) => { porCU[a.carnet] = (porCU[a.carnet] || 0) + 1; });
    alumnos = Object.values(g).map((a) => {
      const e = (a.snap && a.snap.est) || {};
      const car = (a.info && a.info.carrera) || (a.snap && a.snap.car) || '';
      const cal = RC.nota(a.carnet, e, car, (ex.rev && ex.rev[a.reg]) || {});
      return {
        ...a, est: e, cal, av: RC.avance(e), sal: (a.snap && a.snap.sal) || null, ndisp: a.disp.size, mismoCU: porCU[a.carnet],
        cod: (ex.cod && ex.cod[a.reg]) || null, ver: (ex.ver && ex.ver[a.reg]) || null, obs: (ex.obs && ex.obs[a.reg]) || null, pen: (ex.pen && ex.pen[a.reg]) || null,
        termino: !!(a.snap && a.snap.termino), car, rec: reclamos[a.reg] || null, ia: (a.snap && a.snap.ia) || [], tec: (a.snap && a.snap.tec) || {}
      };
    }).sort((p, q) => (!!p.ver - !!q.ver) || String(p.nombre).localeCompare(String(q.nombre)));
  }

  // códigos de 3 cifras distintos, uno por registro
  let asignando = false;
  async function asignarCodigos() {
    if (asignando) return;
    const faltan = alumnos.filter((a) => !(ex.cod && ex.cod[a.reg])).map((a) => a.reg);
    if (!faltan.length) return;
    asignando = true;
    try {
      await cambiar((e) => {
        const cod = { ...(e.cod || {}) };
        const usados = new Set(Object.values(cod));
        faltan.forEach((reg) => {
          if (cod[reg]) return;
          let c;
          do { c = String(100 + Math.floor(Math.random() * 900)); } while (usados.has(c) && usados.size < 900);
          cod[reg] = c;
          usados.add(c);
        });
        return { cod };
      });
    } finally { asignando = false; }
  }

  // ---------------- vistas ----------------
  // orden de la lista y nota de aprobación (se recuerdan en este navegador); la nota es la final (con penalizaciones)
  const ORDENES = [['ver', 'Sin verificar primero'], ['notaD', 'Nota: de mayor a menor'], ['notaA', 'Nota: de menor a mayor'], ['nombre', 'Apellido (A a Z)'], ['salidas', 'Más salidas de la página']];
  let orden = II.leer('m2i-panel-orden-' + SID, 'ver');
  let aprueba = Number(II.leer('m2i-panel-aprueba-' + SID, 51)) || 51;
  const nota = (a) => (a.cal ? notaFinal(a) : 0);
  function ordenados() {
    const L = alumnos.slice(), nom = (p, q) => String(p.nombre).localeCompare(String(q.nombre), 'es');
    const obsUlt = (p, q) => (!!p.obs - !!q.obs); // los observados al final cuando se ordena por nota
    if (orden === 'notaD') return L.sort((p, q) => obsUlt(p, q) || nota(q) - nota(p) || nom(p, q));
    if (orden === 'notaA') return L.sort((p, q) => obsUlt(p, q) || nota(p) - nota(q) || nom(p, q));
    if (orden === 'nombre') return L.sort(nom);
    if (orden === 'salidas') return L.sort((p, q) => ((q.sal && q.sal.n) || 0) - ((p.sal && p.sal.n) || 0) || nom(p, q));
    return L;
  }

  // ---------------- estadísticas (con el examen terminado; sin los observados) ----------------
  let claveStats = '';
  function pintarStats() {
    const t = $('#t-stats'), box = $('#stats');
    if (!t || !box) return;
    const f = fase();
    t.classList.toggle('oculto', f !== 'terminado');
    if (f !== 'terminado') return;
    const L = alumnos.filter((a) => !a.obs), ns = L.map(nota).sort((x, y) => x - y), n = ns.length;
    const pend = L.reduce((s, a) => s + (a.cal.pend || 0), 0);
    const clave = JSON.stringify([aprueba, ns, alumnos.length, pend]);
    if (clave === claveStats) return;
    claveStats = clave;
    if (!n) { box.innerHTML = '<p class="mp-nota">Todavía no hay notas.</p>'; return; }
    const ap = ns.filter((x) => x >= aprueba - 1e-9).length, re = n - ap;
    const prom = ns.reduce((a, x) => a + x, 0) / n;
    const med = n % 2 ? ns[(n - 1) / 2] : (ns[n / 2 - 1] + ns[n / 2]) / 2;
    const sinNada = L.filter((a) => !a.av).length;
    const pc = (x) => Math.round((100 * x) / n);
    const R = [[0, 20], [21, 40], [41, aprueba - 1], [aprueba, 70], [71, 85], [86, 100]].filter((r) => r[1] >= r[0]);
    const cnt = R.map((r, i) => ns.filter((x) => (i === 0 || x >= r[0]) && (i === R.length - 1 || x < R[i + 1][0])).length);
    const mx = Math.max(1, ...cnt);
    const probs = RC.PROB.map((p) => { const m = L.reduce((s, a) => s + a.cal.res[p].pts, 0) / n; return [p, m, Math.round((100 * m) / RC.MAX[p])]; });
    box.innerHTML = `${pend ? `<div class="aviso duda">Quedan ${pend} razonamiento${pend === 1 ? '' : 's'} por revisar: hasta revisarlos cuentan 0 y las notas pueden subir.</div>` : ''}
      <div class="rc-st">
        <div class="ok"><b>${ap}</b><small>aprobados (${pc(ap)} %)</small></div>
        <div class="mal"><b>${re}</b><small>reprobados (${pc(re)} %)</small></div>
        <div><b>${pts(prom)}</b><small>promedio</small></div>
        <div><b>${pts(med)}</b><small>mediana</small></div>
        <div><b>${pts(ns[n - 1])}</b><small>nota más alta</small></div>
        <div><b>${pts(ns[0])}</b><small>nota más baja</small></div></div>
      <p class="mp-nota">${n} estudiante${n === 1 ? '' : 's'} con nota (la final, con las penalizaciones)${alumnos.length - n ? `; ${alumnos.length - n} observado${alumnos.length - n === 1 ? '' : 's'} no cuenta${alumnos.length - n === 1 ? '' : 'n'}` : ''}${sinNada ? `; ${sinNada} sin ninguna respuesta` : ''}.</p>
      <p class="rc-st-t">Cuántos en cada rango de notas</p>
      ${R.map((r, i) => `<div class="rc-hist ${r[0] >= aprueba ? 'ok' : 'mal'}"><span>${r[0]} a ${r[1]}</span><i><em style="width:${(100 * cnt[i]) / mx}%"></em></i><b>${cnt[i]}</b></div>`).join('')}
      <p class="rc-st-t">Promedio de cada parte (sin penalizaciones)</p>
      ${probs.map(([p, m, q]) => `<div class="rc-hist larga ${q >= 51 ? 'ok' : 'mal'}"><span>${RC.TITULO[p]}:${esc(RC.NOMBRE[p])}</span><i><em style="width:${q}%"></em></i><b>${pts(m)}/${RC.MAX[p]}</b></div>`).join('')}`;
  }

  // franja fija arriba: que nunca se confunda el ensayo con el examen oficial
  const franjaModo = () => (PRUEBA
    ? '<div class="rc-modo ensayo"><b>ENSAYO</b> No es el examen oficial: lo que hagas aquí no cuenta para los estudiantes. <a href="panel.html">Ir al oficial</a></div>'
    : '<div class="rc-modo oficial"><b>EXAMEN OFICIAL</b> Segunda instancia de Medidas Eléctricas</div>');

  function vPanel() {
    $('#cont').innerHTML = `${franjaModo()}<div class="aviso oculto" id="aviso"></div>
      <div class="rc-vistas"><button data-v="qr" class="${vistaP === 'qr' ? 'activa' : ''}">QR (para la TV)</button><button data-v="control" class="${vistaP === 'control' ? 'activa' : ''}">Control</button></div>
      <div id="v-qr" class="${vistaP === 'qr' ? '' : 'oculto'}"></div>
      <div id="v-control" class="${vistaP === 'control' ? '' : 'oculto'}">
        <div class="aviso duda rc-espejo">Esta vista muestra nombres y códigos: <b>no la proyectes</b>.</div>
        <div class="tarjeta"><span class="etq">${PRUEBA ? 'Examen de ENSAYO (no es el oficial)' : 'Examen oficial'}</span><h2>Segunda instancia de Medidas</h2>
          <p class="mp-nota">${PRUEBA ? '<a href="panel.html">Ir al examen oficial</a>' : '<a href="panel.html?s=prueba">Ir al examen de ensayo</a>'}</p><div id="control"></div></div>
        <div class="tarjeta"><span class="etq">Verificar en el aula</span>
          <p class="mp-nota">Escribe el código de 3 cifras que ves en el celular del estudiante, junto a su nombre.</p>
          <form id="f-ver" class="rc-ver"><input id="i-cod" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="123"><button class="boton prim">Buscar</button></form>
          <div id="ver-res"></div></div>
        <div id="alertas"></div>
        <div class="tarjeta" id="t-reclamos"><span class="etq">Reclamos de los estudiantes</span><div id="reclamos"><p class="mp-nota">Se abren al publicar las notas.</p></div></div>
        <div class="tarjeta oculto" id="t-stats"><span class="etq">Resultados del examen</span>
          <div class="rc-orden"><span>Aprueba con</span><input class="exp-min" id="i-aprueba" type="number" min="1" max="100" value="${aprueba}"><span>o más</span></div><div id="stats"></div></div>
        <div class="tarjeta" id="t-rev"><span class="etq">Revisar razonamientos</span><div id="rev"></div></div>
        <div class="tarjeta"><span class="etq">Estudiantes</span>
          <div class="rc-orden"><span>Ordenar por</span><select id="s-orden">${ORDENES.map((o) => `<option value="${o[0]}" ${o[0] === orden ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
          <p class="mp-nota">Toca un nombre para ver sus respuestas, salidas y penalizaciones.</p><div id="lista"></div></div>
        ${PRUEBA ? '<div class="tarjeta"><span class="etq">Ensayo</span><p class="mp-nota">Deja el ensayo como nuevo: borra registros, respuestas, códigos y notas.</p><button class="boton" id="b-reiniciar" style="color:var(--mal);border-color:var(--mal)">Reiniciar el ensayo y borrar sus datos</button></div>' : ''}
        <div class="tarjeta"><button class="boton" id="b-salir">Salir</button></div>
      </div>`;
    $$('[data-v]').forEach((b) => { b.onclick = () => { vistaP = b.dataset.v; II.guardar('m2i-panel-vista-' + SID, vistaP); vPanel(); }; });
    $('#s-orden').onchange = (e) => { orden = e.target.value; II.guardar('m2i-panel-orden-' + SID, orden); listaForzada = true; pintarListas(); };
    $('#i-aprueba').oninput = (e) => { const v = Number(e.target.value); if (v >= 1 && v <= 100) { aprueba = v; II.guardar('m2i-panel-aprueba-' + SID, v); claveStats = ''; pintarStats(); } };
    $('#b-salir').onclick = async () => { await II.sb.auth.signOut(); location.reload(); };
    $('#f-ver').onsubmit = (ev) => { ev.preventDefault(); buscado = String($('#i-cod').value || '').trim(); pintarVer(); };
    const br = $('#b-reiniciar');
    if (br) dobleToque(br, 'Toca otra vez para borrar todo el ensayo', async () => {
      await Promise.all([II.sb.from('respuestas').delete().eq('sesion', SID), II.sb.from('ingresos').delete().eq('sesion', SID)]);
      await II.sb.from('estado_sesion').update({ extra: { notas: {} } }).eq('sesion', SID + '-notas');
      await II.sb.from('respuestas').delete().eq('sesion', SID_OBS);
      await II.sb.from('estado_sesion').update({ extra: { asincrona: true, abre: null, cierra: null } }).eq('sesion', SID_OBS);
      const { error } = await II.sb.from('estado_sesion').update({ extra: { asincrona: true, abre: null, cierra: null, qr: true, token: nuevoToken() }, actualizado: new Date().toISOString() }).eq('sesion', SID);
      aviso(error ? 'No se pudo reiniciar.' : 'Ensayo reiniciado.', error ? 'mal' : 'ok');
      buscado = null;
      await leerEstado();
      await cargarDatos(true);
      vPanel();
    });
    pintar(true);
    pintarRevision();
  }

  let claveQR = '', claveControl = '', claveLista = '', listaForzada = false;
  function pintar(forzar) {
    if (vistaP === 'qr') pintarQR(forzar);
    else { if (forzar) listaForzada = true; pintarControl(forzar); pintarListas(); pintarVer(); pintarReclamos(); pintarStats(); }
  }

  // ---------------- vista QR ----------------
  function pintarQR(forzar) {
    const c = $('#v-qr');
    if (!c) return;
    const f = fase();
    const s = ex.pausa ? Number(ex.pausa.rest) / 1000 : ex.fin ? (Date.parse(ex.fin) - ahora()) / 1000 : null;
    const reloj = f === 'curso' && s != null ? (ex.pausa ? '⏸ ' : '⏱ ') + mmss(s) : '';
    const clave = JSON.stringify([ex.qr, ex.token, f, alumnos.length, reloj]);
    if (!forzar && clave === claveQR) return;
    claveQR = clave;
    const url = URL_EST + '?s=' + (PRUEBA ? 'prueba' : 'me-2i') + '&t=' + encodeURIComponent(ex.token || '');
    c.innerHTML = `<div class="rc-qr">
      <div class="rc-qr-tit">Segunda instancia de Medidas${PRUEBA ? ' (ENSAYO)' : ''}${reloj ? `<span class="rc-qr-reloj">${reloj}</span>` : ''}</div>
      ${ex.qr ? `<div class="qr">${II.qrSVG(url, 600)}</div><p class="rc-qr-txt">Escanea con la cámara del celular</p>` : '<div class="rc-qr-bloq">Ingreso cerrado</div>'}
      <div class="rc-qr-n">Registrados: <b>${alumnos.length}</b>${f === 'espera' ? '; esperando el inicio' : f === 'curso' ? '; examen en curso' : '; examen terminado'}</div>
      <div class="exp-bt rc-qr-bt">
        <button class="boton" id="q-nuevo">Nuevo QR</button>
        <button class="boton ${ex.qr ? '' : 'prim'}" id="q-bloq">${ex.qr ? 'Bloquear QR' : 'Habilitar QR'}</button>
        ${f === 'espera' ? `<button class="boton" id="q-iniciar" style="border-color:var(--ok);color:var(--ok)">Iniciar examen (${alumnos.length})</button>` : ''}
      </div></div>`;
    $('#q-nuevo').onclick = () => cambiar({ token: nuevoToken(), qr: true }, 'QR nuevo: el anterior ya no sirve.');
    $('#q-bloq').onclick = () => cambiar({ qr: !ex.qr }, ex.qr ? 'QR bloqueado: nadie más puede entrar.' : 'QR habilitado.');
    dobleToque($('#q-iniciar'), 'Toca otra vez para iniciar', iniciar);
  }

  // ---------------- vista Control ----------------
  function pintarControl(forzar) {
    const f = fase();
    const c = $('#control');
    if (!c) return;
    const activos = alumnos.filter((a) => !a.obs);
    const prom = activos.length ? Math.round(activos.reduce((s, a) => s + a.av, 0) / activos.length) : 0;
    const nver = alumnos.filter((a) => a.ver).length;
    const nobs = alumnos.filter((a) => a.obs).length;
    const nter = alumnos.filter((a) => a.termino && !a.obs).length;
    const pendTot = alumnos.filter((a) => !a.obs).reduce((x, a) => x + a.cal.pend, 0);
    const nia = alumnos.filter((a) => iaActiva(a)).length;
    const clave = JSON.stringify([f, !!ex.pausa, ex.pausa && ex.pausa.rest, ex.fin, ex.publicado, ex.qr, alumnos.length, prom, nver, nobs, nter, pendTot, nia]);
    if (!forzar && clave === claveControl) return;
    claveControl = clave;
    let h = `<div class="exp-fase"><span class="mpp-pill ${f === 'curso' ? 'ok' : f === 'terminado' ? 'mal' : 'duda'}">${f === 'espera' ? 'Antes de iniciar' : f === 'curso' ? 'En curso' : 'Terminado'}</span>
      <span>QR ${ex.qr ? 'habilitado' : '<b>bloqueado</b>'}</span></div>
      <div class="rc-cifras"><div><b>${prom}%</b><small>avance promedio</small></div><div><b>${alumnos.length}</b><small>registros</small></div>
        <div><b>${nver}</b><small>verificados</small></div><div class="${alumnos.length - nver - nobs ? 'mal' : ''}"><b>${alumnos.length - nver - nobs}</b><small>sin verificar</small></div>
        <div><b>${nter}</b><small>terminaron</small></div><div class="${nobs ? 'mal' : ''}"><b>${nobs}</b><small>observados</small></div>
        <div class="${nia ? 'mal' : ''}"><b>${nia}</b><small>con IA −40</small></div><div class="${pendTot ? 'mal' : ''}"><b>${pendTot}</b><small>razonamientos por revisar</small></div></div>
      <div class="rc-barra"><span style="width:${prom}%"></span></div>`;
    if (f === 'espera') {
      h += `<div class="exp-bt"><button class="boton" id="b-iniciar" style="border-color:var(--ok);color:var(--ok)">Iniciar examen (${alumnos.length})</button></div>
        <p class="mp-nota">«Iniciar» abre el examen para todos (toca dos veces). Los que entren después empiezan directo.</p>`;
    } else if (f === 'curso') {
      if (ex.pausa) {
        h += `<div class="exp-reloj pausa">⏸ ${mmss(ex.pausa.rest / 1000)}</div><p class="mp-nota" style="text-align:center">Cuenta regresiva detenida</p>
          <div class="exp-bt"><button class="boton prim" id="b-reanudar">Reanudar</button></div>`;
      } else if (ex.fin) {
        h += `<div class="exp-reloj" id="reloj">${mmss((Date.parse(ex.fin) - ahora()) / 1000)}</div>
          <div class="exp-bt"><button class="boton" id="b-detener">Detener</button></div>`;
      } else {
        h += `<p>Abierto desde las ${hora(ex.abre)}; sin cuenta regresiva.</p>
          <div class="exp-bt"><span class="rc-min">Últimos <input class="exp-min" id="i-min" type="number" min="1" max="180" value="90"> minutos</span><button class="boton prim" id="b-cuenta">Empezar cuenta regresiva</button></div>`;
      }
      if (ex.pausa || ex.fin) h += `<div class="exp-bt"><span class="rc-min">Sumar <input class="exp-min" id="i-mas" type="number" min="1" max="120" value="5"> minutos</span><button class="boton" id="b-mas">Sumar</button></div>`;
      h += `<div class="exp-bt"><button class="boton" id="b-terminar" style="border-color:var(--mal);color:var(--mal)">Terminar examen ahora</button></div>`;
    } else {
      h += `<p>Terminó a las ${hora(ex.fin)}<br>${ex.publicado ? '<b>Notas publicadas.</b>' : 'Los estudiantes todavía no ven su nota.'}${pendTot ? `<br><b>Faltan ${pendTot} razonamientos por revisar</b> (tarjeta «Revisar razonamientos»).` : ''}</p>
        <div class="exp-bt">${ex.publicado ? '<button class="boton" id="b-ocultar">Ocultar notas</button>' : `<button class="boton prim" id="b-publicar">Publicar notas del ${PRUEBA ? 'ENSAYO' : 'examen OFICIAL'}</button>`}<button class="boton" id="b-csv">Descargar notas (Excel)</button></div>
        <div class="exp-bt"><span class="rc-min">Reabrir <input class="exp-min" id="i-reab" type="number" min="1" max="60" value="5"> minutos</span><button class="boton" id="b-reabrir">Reabrir</button></div>`;
    }
    c.innerHTML = h;
    const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
    dobleToque($('#b-iniciar'), 'Toca otra vez para iniciar', iniciar);
    on('b-cuenta', () => {
      const m = Math.max(1, Math.min(180, Number($('#i-min').value) || 90));
      const fin = ahora() + m * 60000;
      cambiar({ fin: iso(fin), cierra: iso(fin + 60000), pausa: null }, `Cuenta regresiva: ${m} minutos.`);
    });
    on('b-detener', () => {
      const rest = Math.max(0, Date.parse(ex.fin) - ahora());
      cambiar({ pausa: { rest }, fin: null, cierra: null }, 'Cuenta regresiva detenida.');
    });
    on('b-reanudar', () => {
      const fin = ahora() + Number(ex.pausa.rest);
      cambiar({ fin: iso(fin), cierra: iso(fin + 60000), pausa: null }, 'Cuenta regresiva reanudada.');
    });
    on('b-mas', () => {
      const m = Math.max(1, Math.min(120, Number($('#i-mas').value) || 5));
      if (ex.pausa) cambiar({ pausa: { rest: Number(ex.pausa.rest) + m * 60000 } }, `+${m} minutos.`);
      else if (ex.fin) { const fin = Date.parse(ex.fin) + m * 60000; cambiar({ fin: iso(fin), cierra: iso(fin + 60000) }, `+${m} minutos.`); }
    });
    dobleToque($('#b-terminar'), 'Toca otra vez: termina en 20 s', () => {
      const fin = ahora() + 20000;
      cambiar({ fin: iso(fin), cierra: iso(fin + 60000), pausa: null }, 'El examen termina en 20 segundos. Cada celular envía lo que tiene.');
    });
    on('b-reabrir', () => {
      const m = Math.max(1, Math.min(60, Number($('#i-reab').value) || 5));
      const fin = ahora() + m * 60000;
      cambiar({ fin: iso(fin), cierra: iso(fin + 60000), pausa: null, publicado: false }, `Reabierto ${m} minutos.`);
    });
    dobleToque($('#b-publicar'), pendTot ? `Faltan ${pendTot} por revisar: toca otra vez para publicar igual` : PRUEBA ? 'Toca otra vez: publica el ENSAYO' : 'Toca otra vez: publica el examen OFICIAL', publicar);
    on('b-ocultar', () => cambiar({ publicado: false }, 'Notas ocultas.'));
    on('b-csv', descargar);
  }

  async function iniciar() {
    await cambiar({ abre: iso(ahora() - 5000), fin: null, cierra: null, pausa: null, publicado: false }, 'Examen iniciado.');
  }

  async function publicar() {
    await cargarDatos(true);
    const notas = {};
    alumnos.forEach((a) => {
      if (a.obs) { notas[a.reg] = { obs: true }; return; }
      const n = { n: notaFinal(a), h: RC.firma(a.est), p: Object.fromEntries(RC.PROB.map((p) => [p, a.cal.res[p].pts])), examen: a.cal.total, rev: (ex.rev && ex.rev[a.reg]) || {} };
      if (iaActiva(a)) n.ia = true;
      if (a.pen) n.pen = { pts: a.pen.pts, motivo: a.pen.motivo || '' };
      notas[a.reg] = n;
    });
    const fila = SID + '-notas';
    const { data } = await II.sb.from('estado_sesion').select('sesion').eq('sesion', fila).maybeSingle();
    const q = data
      ? II.sb.from('estado_sesion').update({ extra: { notas }, actualizado: new Date().toISOString() }).eq('sesion', fila).select()
      : II.sb.from('estado_sesion').insert({ sesion: fila, paso: 'notas', extra: { notas } }).select();
    const { data: d2, error } = await q;
    if (error || !d2 || !d2.length) { aviso('No se pudieron guardar las notas. Revisa la conexión.', 'mal'); pintar(true); return; }
    // abre los reclamos (sesión aparte: el examen ya está cerrado para la base)
    const { data: d3 } = await II.sb.from('estado_sesion').select('extra').eq('sesion', SID_OBS).maybeSingle();
    const extraObs = { asincrona: true, abre: new Date(ahora() - 5000).toISOString(), cierra: null };
    if (!d3) await II.sb.from('estado_sesion').insert({ sesion: SID_OBS, paso: 'obs', extra: extraObs });
    else if (!(d3.extra && d3.extra.abre)) await II.sb.from('estado_sesion').update({ extra: extraObs }).eq('sesion', SID_OBS);
    // al publicar se bloquea el QR: nadie más se registra (un registro nuevo no tiene examen ni nota)
    await cambiar({ publicado: true, pub: Date.now(), qr: false }, `Notas publicadas (${Object.keys(notas).length}). El QR quedó bloqueado. Los estudiantes ya pueden ver su nota y enviar reclamos.`);
  }

  // ---------------- reclamos de los estudiantes ----------------
  // uno por pregunta (clave «A.0» = parte A, pregunta 1; etiqueta «A1. …»)
  function obsLista(rec) {
    const T = (rec && rec.textos) || {}, E = (rec && rec.etq) || {};
    return Object.keys(T).filter((k) => String(T[k] || '').trim()).map((k) => {
      const p = k.split('.')[0];
      return { k, p: RC.PROB.includes(p) ? p : null, etq: E[k] || RC.TITULO[k] || k, t: T[k] };
    }).sort((x, y) => RC.PROB.indexOf(x.p) - RC.PROB.indexOf(y.p) || Number(x.k.split('.')[1] || 0) - Number(y.k.split('.')[1] || 0));
  }
  // puntos de una pregunta (paso) de un estudiante
  function ptsPregunta(a, p, i) {
    const ps = RC.preguntas(p, {})[i];
    if (!ps) return null;
    const r = a.cal.res[p];
    return { pts: ps.items.reduce((s, it) => s + ((r.cel[it.id] && r.cel[it.id].pts) || 0), 0), max: ps.items.reduce((s, it) => s + it.pts, 0) };
  }
  let claveRec = '';
  function pintarReclamos() {
    const box = $('#reclamos');
    if (!box) return;
    const lista = alumnos.filter((a) => a.rec && obsLista(a.rec).length);
    const clave = JSON.stringify(lista.map((a) => [a.reg, a.rec.creado]));
    if (clave === claveRec && box.dataset.ok) return;
    claveRec = clave;
    box.dataset.ok = '1';
    box.innerHTML = lista.length
      ? `<p class="mp-nota">${lista.length} ${lista.length === 1 ? 'estudiante envió' : 'estudiantes enviaron'} reclamos. Van también en el Excel.</p>` + lista.map((a) => `<div class="exp-al alerta"><div class="l1"><b>${esc(a.nombre)}</b><span class="n">${pts(notaFinal(a))}/100</span></div>
          <div class="l2">C.U. ${esc(a.carnet)}; código ${esc(a.cod || '—')}; enviado ${hora(a.rec.creado)}</div>
          ${obsLista(a.rec).map((o) => { const q = o.p ? ptsPregunta(a, o.p, Number(o.k.split('.')[1])) : null; return `<p class="rc-rec"><b>${esc(o.etq)}${q ? ` (${pts(q.pts)}/${q.max})` : ''}:</b> ${esc(o.t)}</p>`; }).join('')}</div>`).join('')
      : `<p class="mp-nota">${ex.publicado ? 'Todavía nadie envió reclamos.' : 'Se abren al publicar las notas.'}</p>`;
  }

  // ---------------- revisar razonamientos (por pregunta) ----------------
  let revSel = II.leer('m2i-rev-sel-' + SID, RC.RAZ[0].clave);
  function pintarRevision() {
    const box = $('#rev');
    if (!box) return;
    const r = RC.RAZ.find((x) => x.clave === revSel) || RC.RAZ[0];
    const textoDe = (a, x) => String(((a.est[x.k] || {}).vals || {})[x.id] || '').trim();
    const pendDe = (x) => alumnos.filter((a) => !a.obs && textoDe(a, x) && !(ex.rev && ex.rev[a.reg] && ex.rev[a.reg][x.clave])).length;
    const opciones = RC.RAZ.map((x) => `<option value="${x.clave}" ${x.clave === r.clave ? 'selected' : ''}>${esc(etqClave(x.clave))} (${pendDe(x)} por revisar)</option>`).join('');
    const lista = alumnos.filter((a) => !a.obs).map((a) => {
      const txt = textoDe(a, r);
      if (!txt) return `<div class="lm-rev vacio"><b>${esc(a.nombre)}</b> <span class="mp-nota">sin respuesta: 0 pts</span></div>`;
      const d = RC.datos(r.k, a.carnet);
      const rv = ex.rev && ex.rev[a.reg] && ex.rev[a.reg][r.clave];
      const tec = a.tec[r.k + '|' + r.id] || 0;
      const pct = Math.min(100, Math.round((100 * tec) / txt.length));
      const iaAqui = a.ia.filter((x) => x.k === r.k + '|' + r.id).length;
      return `<div class="lm-rev ${rv ? 'hecho' : ''}" data-revreg="${a.reg}">
        <div class="lm-rev-cab"><b>${esc(a.nombre)}</b><span data-revest="${a.reg}">${rv ? 'revisado: ' + (rv.c || []).filter(Boolean).length + '/' + r.it.pts : 'por revisar'}</span></div>
        <p class="lm-rev-ref">Sus datos: ${esc(RC.ref(r.k, d, r.id))}</p>
        <div class="lm-raz-txt">${esc(txt)}</div>
        <p class="mp-nota">Escrito con el teclado: ${pct} %${iaAqui ? `; <b style="color:var(--mal)">${iaAqui} intento${iaAqui === 1 ? '' : 's'} de pegar en esta casilla</b>` : ''}</p>
        ${r.it.crit.map((c, j) => `<label class="lm-crit-chk"><input type="checkbox" data-crit="${j}" ${rv && rv.c && rv.c[j] ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}
        <input class="lm-rev-com" placeholder="Comentario para el estudiante (opcional)" value="${esc((rv && rv.com) || '')}" maxlength="300">
        <div class="fila-bt"><button class="boton chico prim" data-revok="${a.reg}">Guardar</button></div></div>`;
    }).join('');
    box.innerHTML = `<p class="mp-nota">Marca los criterios que cumple (1 punto cada uno) y toca «Guardar». Guardar sin marcar nada deja 0 puntos revisados. Se califica la idea, no la redacción.</p>
      <label class="campo"><span>Pregunta</span><select id="rev-sel">${opciones}</select></label>
      <div class="fila-bt"><button class="boton chico" id="rev-act">Actualizar la lista</button></div>
      <div class="lm-rev-crit"><b>Criterios (${r.it.pts} pts):</b><ol>${r.it.crit.map((c) => `<li>${esc(c)}</li>`).join('')}</ol></div>
      ${lista || '<p class="mp-nota">Todavía no hay estudiantes.</p>'}`;
    $('#rev-sel').onchange = (e) => { revSel = e.target.value; II.guardar('m2i-rev-sel-' + SID, revSel); pintarRevision(); };
    $('#rev-act').onclick = async () => { await cargarDatos(false); pintarRevision(); };
    $$('[data-revok]').forEach((b) => {
      b.onclick = async () => {
        const reg = b.dataset.revok;
        const card = b.closest('[data-revreg]');
        const c = [...card.querySelectorAll('[data-crit]')].map((x) => x.checked);
        const com = String(card.querySelector('.lm-rev-com').value || '').trim().slice(0, 300);
        b.disabled = true;
        const ok = await cambiar((e) => { const rv = { ...(e.rev || {}) }; rv[reg] = { ...(rv[reg] || {}), [r.clave]: { c, com, t: iso(ahora()) } }; return { rev: rv }; });
        b.disabled = false;
        if (ok !== false) {
          card.classList.add('hecho');
          const st = card.querySelector('[data-revest]');
          if (st) st.textContent = 'revisado: ' + c.filter(Boolean).length + '/' + r.it.pts + ' ✓';
          const sel = $('#rev-sel');
          if (sel) { const o = sel.querySelector(`option[value="${r.clave}"]`); if (o) o.textContent = etqClave(r.clave) + ' (' + pendDe(r) + ' por revisar)'; }
        }
      };
    });
  }

  // ---------------- verificar por código ----------------
  function pintarVer() {
    const box = $('#ver-res');
    if (!box) return;
    if (!buscado) { box.innerHTML = ''; return; }
    const a = alumnos.find((x) => x.cod === buscado);
    if (!a) { box.innerHTML = `<div class="aviso mal">Ningún registro con el código ${esc(buscado)}.</div>`; return; }
    box.innerHTML = `<div class="rc-ver-res ${a.ver ? 'ok' : ''}"><b>${esc(a.nombre)}</b><small>C.U. ${esc(a.carnet)}; ${esc(a.info.carrera || '')}; código ${esc(a.cod)}</small>
      ${a.obs ? '<div class="aviso mal">Este examen está observado.</div>' : a.ver ? `<div class="aviso ok">Ya verificado a las ${hora(a.ver)}.</div>` : '<button class="boton prim bloque" id="b-confirmar">Confirmar: está en el aula</button>'}
      ${a.mismoCU > 1 ? `<div class="aviso duda">Hay ${a.mismoCU} registros con este C.U.</div>` : ''}</div>`;
    const b = $('#b-confirmar');
    if (b) b.onclick = () => { b.disabled = true; const reg = a.reg; cambiar((e) => ({ ver: { ...(e.ver || {}), [reg]: iso(ahora()) } }), 'Verificado: ' + esc(a.nombre)).then(() => { const i = $('#i-cod'); if (i) { i.value = ''; i.focus(); } }); };
  }

  // ---------------- lista ----------------
  function pintarListas() {
    const conSal = alumnos.filter((a) => a.sal && (a.sal.n || (a.sal.foco && a.sal.foco.n)));
    const conIA = alumnos.filter((a) => iaActiva(a));
    const dup = alumnos.filter((a) => a.mismoCU > 1);
    const al = $('#alertas');
    if (al) al.innerHTML = (conIA.length ? `<div class="aviso mal">⚠ ${conIA.length} con texto pegado (−${RC.IA_PTS}): ${conIA.map((a) => esc(a.nombre)).join('; ')}. Toca su nombre para ver la evidencia.</div>` : '') + (conSal.length ? `<div class="aviso duda">⚠ ${conSal.length} ${conSal.length === 1 ? 'estudiante salió' : 'estudiantes salieron'} de la página o perdieron el foco.</div>` : '') +
      (dup.length ? `<div class="aviso mal">⚠ Hay C.U. con más de un registro (${dup.length} registros). Verifica cuál está en el aula.</div>` : '');
    const l = $('#lista');
    if (!l) return;
    const f = fase();
    // solo se vuelve a pintar si algo cambió (para no desarmar un doble toque)
    const clave = JSON.stringify([f, orden, alumnos.map((a) => [a.reg, a.nombre, a.cod, a.ver, a.obs, a.av, a.termino, a.sal && a.sal.n, a.sal && a.sal.abierta, a.sal && a.sal.foco && a.sal.foco.n, a.mismoCU, a.ndisp, f === 'terminado' ? a.cal.total : 0, a.pen && a.pen.pts, a.ia.length, iaActiva(a), a.cal.pend])]);
    if (clave === claveLista && !listaForzada) return;
    claveLista = clave;
    listaForzada = false;
    l.innerHTML = alumnos.length ? ordenados().map((a) => {
      const i = alumnos.indexOf(a);
      const s = a.sal || {};
      const chips = [];
      chips.push(a.obs ? '<span class="mpp-c mal">OBSERVADO</span>' : a.ver ? '<span class="mpp-c ok">verificado</span>' : '<span class="mpp-c mal">sin verificar</span>');
      chips.push(`<span class="mpp-c">avance ${a.av}%</span>`);
      if (a.termino) chips.push('<span class="mpp-c">terminó</span>');
      if (a.ia.length) chips.push(iaActiva(a) ? `<span class="mpp-c mal">IA −${RC.IA_PTS} (${a.ia.length} intento${a.ia.length === 1 ? '' : 's'})</span>` : '<span class="mpp-c">IA anulada</span>');
      if (a.pen) chips.push(`<span class="mpp-c mal">penalización −${pts(a.pen.pts)}</span>`);
      if (a.cal.pend) chips.push(`<span class="mpp-c">${a.cal.pend} por revisar</span>`);
      if (s.n) chips.push(`<span class="mpp-c mal">salió ${s.n}; ${s.seg} s</span>`);
      if (s.abierta) chips.push('<span class="mpp-c mal">fuera ahora</span>');
      if (s.foco && s.foco.n) chips.push(`<span class="mpp-c mal">foco ${s.foco.n}</span>`);
      if (s.recargas) chips.push(`<span class="mpp-c">recargó ${s.recargas}</span>`);
      if (a.mismoCU > 1) chips.push(`<span class="mpp-c mal">${a.mismoCU} registros con su C.U.</span>`);
      if (a.ndisp > 1) chips.push(`<span class="mpp-c mal">${a.ndisp} celulares</span>`);
      const alerta = !a.ver || s.n || (s.foco && s.foco.n) || a.mismoCU > 1 || iaActiva(a);
      const botones = a.obs
        ? `<button class="boton chico" data-desobs="${i}">Quitar observación</button>`
        : `<button class="boton chico rc-obs" data-obs="${i}">Examen observado</button>${a.termino && f === 'curso' ? `<button class="boton chico" data-reab="${i}">Reabrir</button>` : ''}`;
      return `<div class="exp-al ${a.obs ? 'rc-observado' : alerta ? 'alerta' : ''}"><div data-al="${i}"><div class="l1"><b>${esc(a.nombre)}</b><span class="n">${f === 'terminado' ? pts(notaFinal(a)) + '/100' + (iaActiva(a) || a.pen ? ' (−' + pts((iaActiva(a) ? RC.IA_PTS : 0) + (a.pen ? a.pen.pts : 0)) + ')' : '') : a.av + '%'}</span></div>
        <div class="l2">Código <b class="mono">${esc(a.cod || '…')}</b>; C.U. ${esc(a.carnet)}; ${esc(a.info.carrera || '')}</div>
        <div class="rc-barra chica"><span style="width:${a.av}%"></span></div>
        <div class="l3">${chips.join('')}</div></div><div class="exp-bt">${botones}</div></div>`;
    }).join('') : '<p class="mp-nota">Todavía no se registró nadie.</p>';
    $$('[data-al]').forEach((b) => { b.onclick = () => detalle(alumnos[Number(b.dataset.al)]); });
    $$('[data-obs]').forEach((b) => {
      const a = alumnos[Number(b.dataset.obs)];
      dobleToque(b, 'Toca otra vez: bloquear', () => { const reg = a.reg; cambiar((e) => ({ obs: { ...(e.obs || {}), [reg]: iso(ahora()) } }), 'Examen observado: ' + esc(a.nombre)); });
    });
    $$('[data-desobs]').forEach((b) => {
      const a = alumnos[Number(b.dataset.desobs)];
      dobleToque(b, 'Toca otra vez: quitar', () => { const reg = a.reg; cambiar((e) => { const o = { ...(e.obs || {}) }; delete o[reg]; return { obs: o }; }, 'Observación quitada: ' + esc(a.nombre)); });
    });
    $$('[data-reab]').forEach((b) => {
      const a = alumnos[Number(b.dataset.reab)];
      b.onclick = (e) => { e.stopPropagation(); b.disabled = true; const reg = a.reg; cambiar((x) => ({ reab: { ...(x.reab || {}), [reg]: ((x.reab && x.reab[reg]) || 0) + 1 } }), 'Reabierto para ' + esc(a.nombre)); };
    });
  }

  function detalle(a) {
    const s = a.sal || {};
    const probs = RC.PROB.map((p) => {
      const r = a.cal.res[p];
      const d = RC.datos(p, a.carnet, a.car);
      const vals = (a.est[p] && a.est[p].vals) || {};
      const cel = RC.items(p, d).map((it) => {
        const c = r.cel[it.id];
        if (it.tipo === 'raz') {
          const t = String(vals[it.id] || '').trim();
          return `<div class="lm-raz-det ${c.r === 'ok' ? 'ok' : c.r === 'rev' || c.r === 'vacio' ? '' : 'mal'}"><b>${RC.etTxt(it)}</b> ${c.r === 'rev' ? '(por revisar)' : c.r === 'vacio' ? '(vacía)' : `(${pts(c.pts)}/${it.pts})`}${t ? `<div class="lm-raz-txt">${esc(t)}</div>` : ''}</div>`;
        }
        const v = it.tipo === 'op' ? (vals[it.id] == null ? '—' : 'opción ' + (Number(vals[it.id]) + 1)) : it.tipo === 'ord' ? (vals[it.id] ? 'orden ' + RC.leerOrden(vals[it.id]).map((x) => x + 1).join('-') : '—') : vals[it.id] || '—';
        const cls = c.r === 'vacio' ? '' : c.r === 'parcial' ? 'red' : c.r;
        return `<span class="mpp-cel ${cls}">${RC.etTxt(it)} <b>${esc(String(v).replace(/^-/, '−'))}</b> ${c.r === 'ok' ? '✓' : c.r === 'vacio' ? '—' : c.r === 'parcial' ? pts(c.pts) + '/' + it.pts : '✗'}</span>`;
      }).join('');
      return `<div class="mpp-det"><b>${RC.TITULO[p]} ${RC.NOMBRE[p]}: ${pts(r.pts)}/${RC.MAX[p]}</b><div class="mpp-dfila">${cel}</div></div>`;
    }).join('');
    const salidas = (s.lista || []).map((x) => `<span class="mpp-cel mal">min ${x.min}: ${x.seg} s${x.met ? ' (' + esc(RC.TITULO[x.met] || x.met) + ')' : ''}</span>`).join('') || '<span class="mp-nota">Ninguna.</span>';
    const escr = s.escr && (s.escr.n || s.escr.ini) ? `<span class="mpp-cel mal">Vista de escritorio: ${s.escr.n} vez/veces, ${s.escr.seg} s${s.escr.ini ? ' (activa al último envío)' : ''}</span>` : '';
    const cambios = (s.cambios || []).map((x) => `<span class="mpp-cel red">${esc(x.f)}: ${x.s} s después de volver</span>`).join('');
    const capa = II.html(`<div class="capa"><div class="dialogo ancho mpp-dialogo">
      <h2>${esc(a.nombre)}</h2>
      <p class="mp-nota">C.U. ${esc(a.carnet)}; C.I. ${esc(a.info.ci || '—')}; ${esc(a.info.carrera || '')}<br>
        Código ${esc(a.cod || '—')}; ${a.ver ? 'verificado ' + hora(a.ver) : 'sin verificar'}${a.obs ? '; <b>observado ' + hora(a.obs) + '</b>' : ''}<br>
        ${a.ndisp} celular${a.ndisp === 1 ? '' : 'es'} (${esc(s.disp || a.info.tipo || '—')}); entró ${hora(a.primero)}; último envío ${hora(a.ultT)} (${a.nsnap} envíos); avance ${a.av}%</p>
      ${a.ia.length ? `<div class="mpp-det"><b>Texto copiado (regla contra el pegado): ${iaActiva(a) ? '−' + RC.IA_PTS + ' aplicado' : 'anulado por el docente'}</b>
        <div class="lm-ia-lista">${a.ia.map((x) => `<div class="mpp-cel mal">${hora(x.t)}; ${esc(etqClave(x.k))}; ${x.modo === 'golpe' ? 'texto de golpe' : x.modo}; ${x.n} caracteres${x.txt ? `<br><i>${esc(x.txt)}</i>` : ''}</div>`).join('')}</div>
        <div class="fila-bt"><button class="boton" id="ia-anular">${iaActiva(a) ? 'Quitar la penalización de −' + RC.IA_PTS : 'Volver a aplicar −' + RC.IA_PTS}</button></div></div>` : '<div class="mpp-det"><b>Texto copiado: ningún intento</b></div>'}
      <div class="mpp-det rc-pen"><b>Penalización manual${a.pen ? `: −${pts(a.pen.pts)} (guardada ${hora(a.pen.hora)}); nota final ${pts(notaFinal(a))}/100` : ''}</b>
        <p class="mp-nota">Puntos que se restan a la nota del examen (mínimo 0). El estudiante verá la nota del examen, la penalización y el motivo. Si ya publicaste, vuelve a publicar para que le llegue.</p>
        <label class="campo"><span>Puntos a restar</span><input id="pen-pts" inputmode="decimal" autocomplete="off" value="${a.pen ? esc(String(a.pen.pts).replace('.', ',')) : ''}" placeholder="por ejemplo, 40"></label>
        <label class="campo"><span>Motivo (lo verá el estudiante)</span><textarea id="pen-mot" rows="2" maxlength="300" placeholder="por ejemplo, uso de IA durante el examen">${a.pen ? esc(a.pen.motivo || '') : ''}</textarea></label>
        <div class="fila-bt"><button class="boton prim" id="pen-guardar">Guardar penalización</button>${a.pen ? '<button class="boton" id="pen-quitar">Quitar penalización</button>' : ''}</div>
        <div id="pen-msg" class="mp-nota"></div></div>
      <div class="mpp-det"><b>Salidas de la página: ${s.n || 0} (${s.seg || 0} s en total; la más larga ${s.max || 0} s)</b><div class="mpp-dfila">${salidas}${escr}</div>
        <p class="mp-nota">Pérdidas de foco sin salir: ${(s.foco && s.foco.n) || 0} (${(s.foco && s.foco.seg) || 0} s); recargas: ${s.recargas || 0}; pantalla encendida: ${esc(s.pantalla || '—')}${s.abierta ? '; <b>fuera de la página ahora</b>' : ''}</p>
        ${cambios ? `<p class="mp-nota">Cambió respuestas poco después de volver:</p><div class="mpp-dfila">${cambios}</div>` : ''}</div>
      <div class="mpp-det"><b>Respuestas (calificadas con sus números): ${pts(a.cal.total)}/100</b></div>${probs}
      <div class="fila-bt"><button class="boton prim" id="d-cerrar">Cerrar</button></div></div></div>`);
    document.body.appendChild(capa);
    capa.onclick = (e) => { if (e.target === capa) capa.remove(); };
    $('#d-cerrar').onclick = () => capa.remove();
    const reg = a.reg;
    const bia = $('#ia-anular');
    if (bia) dobleToque(bia, 'Toca otra vez para confirmar', async () => {
      await cambiar((e) => { const o = { ...(e.iaAnul || {}) }; if (o[reg]) delete o[reg]; else o[reg] = iso(ahora()); return { iaAnul: o }; }, 'Penalización por texto copiado ' + (iaActiva(a) ? 'quitada' : 'aplicada') + ': ' + esc(a.nombre));
      capa.remove();
    });
    $('#pen-guardar').onclick = async () => {
      const v = Number(String($('#pen-pts').value).trim().replace(',', '.'));
      const motivo = String($('#pen-mot').value || '').trim().slice(0, 300);
      if (!isFinite(v) || v <= 0 || v > 100) { $('#pen-msg').textContent = 'Escribe los puntos a restar: un número entre 0 y 100 (por ejemplo, 40).'; return; }
      $('#pen-guardar').disabled = true;
      const ok = await cambiar((e) => ({ pen: { ...(e.pen || {}), [reg]: { pts: Math.round(v * 100) / 100, motivo, hora: iso(ahora()) } } }), `Penalización guardada: ${esc(a.nombre)} (−${pts(v)})${ex.publicado ? '. Vuelve a publicar para que le llegue.' : ''}`);
      if (ok !== false) capa.remove(); else $('#pen-guardar').disabled = false;
    };
    const bq = $('#pen-quitar');
    if (bq) dobleToque(bq, 'Toca otra vez: quitar', async () => {
      await cambiar((e) => { const o = { ...(e.pen || {}) }; delete o[reg]; return { pen: o }; }, `Penalización quitada: ${esc(a.nombre)}${ex.publicado ? '. Vuelve a publicar para que le llegue.' : ''}`);
      capa.remove();
    });
  }

  // ---------------- Excel ----------------
  function descargar() {
    const cel = (v) => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const num = (x) => (x == null ? '' : String(Math.round(x * 100) / 100).replace('.', ','));
    const cab = ['C.U.', 'C.I.', 'Apellidos', 'Nombres', 'Carrera', 'Código', 'Verificado', 'Observado', 'Terminó', ...RC.PROB.map((p) => `${RC.TITULO[p]} (${RC.MAX[p]})`), `Automático (${100 - RC.MAX_RAZ})`, `Razonamiento (${RC.MAX_RAZ})`, 'Razonamientos por revisar', 'Nota del examen (100)', 'IA (−40)', 'Intentos de pegar', 'Penalización manual', 'Motivo de la penalización', 'Nota final (100)', 'Avance %', 'Salidas', 'Segundos fuera', 'Pérdidas de foco', 'Recargas', 'Celulares', 'Registros con este C.U.', 'Último envío', 'Reclamos',...RC.RAZ.map((r) => 'Razonamiento ' + etqClave(r.clave).split(':')[0]), 'Texto que intentó pegar'];
    const filas = [cab.map(cel).join(';')];
    ordenados().forEach((a) => {
      const s = a.sal || {};
      const [ap, no] = String(a.nombre || '').split(', ');
      filas.push([a.carnet, a.info.ci || '', a.info.apellidos || ap || '', a.info.nombres || no || '', a.info.carrera || '', a.cod || '',
        a.ver ? 'sí ' + hora(a.ver) : 'no', a.obs ? 'OBSERVADO ' + hora(a.obs) : '', a.termino ? 'sí' : '',
        ...RC.PROB.map((p) => num(a.cal.res[p].pts)), num(a.cal.auto), num(a.cal.raz), a.cal.pend, num(a.cal.total), iaActiva(a) ? '−' + RC.IA_PTS : a.ia.length ? 'anulada' : '', a.ia.length, a.pen ? '−' + num(a.pen.pts) : '', a.pen ? a.pen.motivo || '' : '', num(notaFinal(a)), a.av,
        s.n || 0, s.seg || 0, (s.foco && s.foco.n) || 0, s.recargas || 0, a.ndisp, a.mismoCU, hora(a.ultT),
        obsLista(a.rec).map((o) => o.etq + ': ' + String(o.t).replace(/\s+/g, ' ')).join(' | '),
        ...RC.RAZ.map((r) => String(((a.est[r.k] || {}).vals || {})[r.id] || '').replace(/\s+/g, ' ')), a.ia.map((x) => hora(x.t) + ' ' + etqClave(x.k) + ': ' + x.txt).join(' | ')].map(cel).join(';'));
    });
    const blob = new Blob(['﻿' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const el = document.createElement('a');
    el.href = URL.createObjectURL(blob);
    el.download = 'notas-2da-instancia-medidas' + (PRUEBA ? '-ensayo' : '') + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(el);
    el.click();
    el.remove();
  }

  // ---------------- arranque ----------------
  let tLento = null, tRapido = null;
  async function arrancar() {
    $('#cont').innerHTML = '<div class="tarjeta"><p>Cargando…</p></div>';
    await sincronizarHora();
    await leerEstado();
    if (!ex.token) await cambiar({ token: nuevoToken(), qr: ex.qr !== false });
    await cargarDatos(true);
    vPanel();
    clearInterval(tLento); clearInterval(tRapido);
    tRapido = setInterval(() => {
      const r = $('#reloj');
      if (r && ex.fin) r.textContent = mmss((Date.parse(ex.fin) - ahora()) / 1000);
      if (vistaP === 'qr') pintarQR(); else pintarControl();
    }, 1000);
    tLento = setInterval(async () => {
      await leerEstado();
      await cargarDatos(false);
      pintar();
    }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { sincronizarHora(); leerEstado().then(() => pintar(true)); } });
  }

  II.alCambiarConexion((ok) => { const d = $('#e-con'); d.classList.toggle('on', ok); d.classList.toggle('off', !ok); });
  (async () => {
    $('#cont').innerHTML = '<div class="tarjeta"><p>Conectando…</p></div>';
    if (!II.sb) { $('#cont').innerHTML = '<div class="tarjeta"><div class="aviso mal">No se pudo conectar con la base de datos. Revisa internet y recarga.</div></div>'; return; }
    // Si la sesión no responde en 8 s, no dejar la pantalla en blanco: avisar y ofrecer recargar
    const aviso = setTimeout(() => {
      $('#cont').innerHTML = '<div class="tarjeta"><div class="aviso mal">La conexión está tardando. Cierra las otras pestañas de este sitio y toca «Recargar».</div><p><button class="btn" id="b-recargar">Recargar</button></p></div>';
      $('#b-recargar').onclick = () => location.reload();
    }, 8000);
    try {
      const { data } = await II.sb.auth.getSession();
      const doc = data && data.session && (await esDocente());
      clearTimeout(aviso);
      if (doc) arrancar(); else vIngreso();
    } catch (e) {
      clearTimeout(aviso);
      vIngreso();
    }
  })();
})();
