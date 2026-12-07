// ============================================================
// Medidas Eléctricas · Examen de segunda instancia (07/12/2026) — celular del estudiante. Copia del examen final (medidas/final/),
// que a su vez es copia del examen de laboratorio (medidas/lab/).
// Copia del 2.º parcial de Medidas (medidas/parcial2/js/rc-estudiante.js) con 5 partes (A–E) de preguntas con diagrama.
// Nuevos tipos de casilla: «ord» (ordenar pasos tocando en orden) y «raz» (razonamiento escrito; lo califica el docente).
// Regla contra el pegado (pedido del docente, 19/11): en todas las casillas se bloquea pegar y arrastrar; en las de
// razonamiento, además, el texto que entra de golpe (más de RC.IA_LIMITE caracteres en un solo movimiento) no se acepta.
// Cada intento se anota en est.ia (hora, casilla, caracteres, texto) y se envía al docente; el estudiante ve el aviso
// «Texto copiado desde inteligencia artificial: penalización de 40 puntos al examen.» El panel aplica −40 una sola vez.
// Segunda instancia: las 17 preguntas del final con otros números por carnet (semilla «|me-2i|»); E1, E2 y E4 con razonamiento.
// Reclamos: con las notas publicadas, el estudiante escribe uno por pregunta (clave «A.0» + etiqueta en «etq») y los envía
// a la sesión «<sesión>-obs» (como en el final de Transformadas).
// Entrada: QR proyectado en la TV (?t=código). Sirve para todos mientras el docente no lo cambie ni lo bloquee.
// Fases (estado_sesion.extra):
//   sin «abre» → espera · abre → en curso (también para los que llegan tarde)
//   obs[reg] → examen observado (bloqueado) · fin alcanzado o «Terminar examen» → terminado
//   reab[reg] mayor que lo visto → el docente lo reabrió · publicado → nota y solución
// Cada registro (reg) recibe del panel un código de 3 cifras distinto: cod[reg]. ver[reg] = verificado en el aula.
// Problemas: no se bloquean; «Enviar problema» envía todo; vale lo último enviado.
// ============================================================
(function () {
  const $ = II.$;
  const $$ = II.$$;
  const PRUEBA = /prueba/.test(II.params.get('s') || '');
  const SID = PRUEBA ? 'me-2i-prueba' : 'me-2i';
  const SID_OBS = SID + '-obs';
  const TOKEN = II.params.get('t') || '';
  const K_AL = 'm2i-alumno-' + SID;
  const K_PASE = 'm2i-pase-' + SID;
  const K_COLA = 'm2i-cola';
  const CARRERAS = ['Ingeniería Eléctrica', 'Ingeniería Electrónica'];
  const DISP = (() => { let d = II.leer('rc-disp', null); if (!d) { d = Math.random().toString(36).slice(2, 10); II.guardar('rc-disp', d); } return d; })();
  const tipoDisp = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'otro';

  let alumno = II.leer(K_AL, null);
  let ex = {};
  let leida = false;
  let offset = 0;
  const ahora = () => Date.now() + offset;
  let vista = '';
  let pestana = 'A';
  let notas = null;
  let pubVisto;

  const kEst = () => 'm2i-est-' + SID + '-' + alumno.reg;
  const CAR = () => (alumno && alumno.info && alumno.info.carrera) || '';
  const nuevaSal = () => ({ n: 0, seg: 0, max: 0, lista: [], abierta: null, foco: { n: 0, seg: 0 }, cambios: [], pantalla: '—', recargas: 0, disp: tipoDisp, escr: { n: 0, seg: 0, ini: null } });
  const nuevoEst = () => ({ ...Object.fromEntries(RC.PROB.map((k) => [k, { vals: {} }])), sal: nuevaSal(), enviados: {}, final: false, terminoYo: false, reabVisto: 0, ultEnvio: null, ia: [], tec: {} });
  let est = null;
  const cargarEst = () => { est = II.leer(kEst(), null) || nuevoEst(); est.sal = est.sal || nuevaSal(); est.enviados = est.enviados || {}; est.ia = est.ia || []; est.tec = est.tec || {}; };
  const guardarEst = () => II.guardar(kEst(), est);
  const codigo = () => (alumno && ex.cod && ex.cod[alumno.reg]) || null;
  const verificado = () => !!(alumno && ex.ver && ex.ver[alumno.reg]);
  const observado = () => !!(alumno && ex.obs && ex.obs[alumno.reg]);

  // ---------------- hora del servidor ----------------
  async function sincronizarHora() {
    if (!II.sb) return;
    const t0 = Date.now();
    try {
      const { data, error } = await II.sb.rpc('estado_evaluacion', { p_sesion: SID, p_carnet: (alumno && alumno.carnet) || '---' });
      if (error) throw error;
      const d = data && data[0];
      if (d && d.ahora) offset = Date.parse(d.ahora) - (t0 + Date.now()) / 2;
    } catch (e) { /* se reintenta luego */ }
  }

  // ---------------- fase ----------------
  const finGlobal = () => !!(ex.fin && ahora() >= Date.parse(ex.fin));
  function fase() {
    if (!alumno) return 'registro';
    if (!leida) return 'cargando';
    if (ex.publicado) return 'publicado';
    if (observado()) return 'observado';
    if (!ex.abre) return 'espera';
    if (finGlobal()) return 'terminado';
    if (est && est.terminoYo) {
      const r = (ex.reab && ex.reab[alumno.reg]) || 0;
      if (r > (est.reabVisto || 0)) { est.reabVisto = r; est.terminoYo = false; est.final = false; guardarEst(); enviarAvance('reabierto'); }
      else return 'terminado';
    }
    return 'curso';
  }
  const restante = () => (ex.pausa ? Number(ex.pausa.rest) / 1000 : ex.fin ? (Date.parse(ex.fin) - ahora()) / 1000 : null);
  const minDesdeInicio = () => (ex.abre ? Math.max(0, Math.round((ahora() - Date.parse(ex.abre)) / 60000)) : 0);
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------------- envíos (cola propia: relee la cola en cada paso) ----------------
  let vaciando = false;
  function encolar(registro) {
    if (!II.sb) return;
    const c = II.leer(K_COLA, []);
    c.push(registro);
    II.guardar(K_COLA, c.slice(-40));
    vaciar();
  }
  async function vaciar() {
    if (vaciando || !II.sb) return;
    vaciando = true;
    try {
      for (;;) {
        const c = II.leer(K_COLA, []);
        if (!c.length) break;
        const { error } = await II.sb.from('respuestas').insert(c[0]);
        if (error) {
          const rechazo = error.code === '42501' || /row-level security/i.test(error.message || '');
          if (!rechazo) { II.marcarConexion(false); break; }
          const r = II.leer('px-cola-rechazadas', []); r.push(c[0]); II.guardar('px-cola-rechazadas', r.slice(-20));
        }
        II.marcarConexion(true);
        const resto = II.leer(K_COLA, []);
        resto.shift();
        II.guardar(K_COLA, resto);
        if (!error && c[0].actividad === 'avance' && est) { est.ultEnvio = ahora(); guardarEst(); }
      }
    } catch (e) {
      II.marcarConexion(false);
    } finally {
      vaciando = false;
    }
  }
  setInterval(vaciar, 4000);

  function resumenSal() {
    const s = est.sal;
    return { n: s.n, seg: s.seg, max: s.max, lista: s.lista.slice(-30), abierta: s.abierta, foco: s.foco, cambios: s.cambios.slice(-30), pantalla: s.pantalla, recargas: s.recargas, disp: s.disp, escr: s.escr };
  }
  function enviarAvance(motivo) {
    if (!alumno || !est) return;
    const copia = Object.fromEntries(RC.PROB.map((k) => [k, { vals: est[k].vals }]));
    encolar({
      sesion: SID, actividad: 'avance', carnet: alumno.carnet, nombre: alumno.nombre,
      respuesta: { est: copia, sal: resumenSal(), motivo, disp: DISP, reg: alumno.reg, cod: codigo(), car: alumno.info.carrera, final: !!est.final, termino: !!est.terminoYo, ia: (est.ia || []).slice(-20), tec: est.tec || {} },
      correcta: null, intento: 1, puntaje: 0
    });
  }
  let tAvance = null;
  let cambiosSinEnviar = false;
  function programarAvance(ms = 20000) {
    cambiosSinEnviar = true;
    clearTimeout(tAvance);
    tAvance = setTimeout(() => { if (cambiosSinEnviar && fase() === 'curso') { cambiosSinEnviar = false; enviarAvance('auto'); } }, ms);
  }

  // ---------------- piezas ----------------
  const tarjeta = (h, cls = '') => `<div class="tarjeta ${cls}">${h}</div>`;
  const neg = (s) => String(s).replace(/^-/, '−');

  function barra() {
    $('#e-nombre').textContent = alumno ? alumno.nombre + (PRUEBA ? '; ENSAYO' : '') : 'Segunda instancia' + (PRUEBA ? '; ensayo' : '');
    const r = $('#e-reloj');
    const s = restante();
    const f = fase();
    if (f === 'curso' && s != null) {
      r.textContent = (ex.pausa ? '⏸ ' : '⏱ ') + mmss(s);
      r.classList.remove('oculto');
      r.classList.toggle('urgente', !ex.pausa && s <= 120);
    } else r.classList.add('oculto');
  }

  // franja con el nombre completo y el código (el docente la lee al recorrer el aula)
  function franja() {
    const c = codigo();
    return `<div class="rc-id"><div class="rc-id-nom"><b>${II.esc(alumno.nombre)}</b><small>C.U. ${II.esc(alumno.carnet)}</small></div>
      <div class="rc-id-cod">${c ? `<small>Código</small><b>${c}</b>` : '<small>Código</small><b class="espera">…</b>'}</div>
      ${verificado() ? '<div class="rc-id-ver">✓ Verificado por el docente</div>' : ''}</div>`;
  }

  // ---------------- entrada con el QR ----------------
  function vEntrada() {
    const pase = II.leer(K_PASE, null);
    if (pase && Date.now() - pase.en < 20 * 60000) return vRegistro();
    if (!leida) { if (vista !== 'cargando') { vista = 'cargando'; CONT(tarjeta('<p>Verificando el código…</p>')); } return; }
    const k = 'entrada' + (ex.qr ? 1 : 0) + (TOKEN && TOKEN === ex.token ? 1 : 0);
    if (!TOKEN) { if (vista === k) return; vista = k; CONT(tarjeta('<span class="etq">Medidas Eléctricas; segunda instancia</span><h2>Escanea el QR de la pantalla</h2><p>Para entrar al examen, escanea el código que muestra el docente.</p>')); return; }
    if (!ex.qr) { if (vista === k) return; vista = k; CONT(tarjeta('<span class="etq">Medidas Eléctricas; segunda instancia</span><h2>El ingreso está cerrado</h2><p>El docente bloqueó el QR. Si estás en el aula, pídele que lo habilite y vuelve a escanear.</p>')); return; }
    if (TOKEN !== ex.token) { if (vista === k) return; vista = k; CONT(tarjeta('<span class="etq">Medidas Eléctricas; segunda instancia</span><h2>Este QR ya no sirve</h2><p>El docente cambió el código. Escanea el QR que te muestre ahora.</p>')); return; }
    II.guardar(K_PASE, { t: TOKEN, en: Date.now() });
    vRegistro();
  }

  function vRegistro() {
    if (vista === 'registro') return;
    vista = 'registro';
    CONT(tarjeta(`<span class="etq">Medidas Eléctricas; segunda instancia</span>
      <h2>Escribe tus datos</h2>
      <form id="f-ingreso">
        <label class="campo"><span>Apellidos</span><input name="apellidos" required minlength="2" maxlength="38" autocomplete="family-name"></label>
        <label class="campo"><span>Nombres</span><input name="nombres" required minlength="2" maxlength="38" autocomplete="given-name"></label>
        <label class="campo"><span>Número de carnet de identidad (C.I.)</span><input name="ci" required minlength="4" maxlength="15" autocomplete="off"></label>
        <label class="campo"><span>Carnet universitario (C.U.)</span><input name="cu" required minlength="3" maxlength="20" inputmode="numeric" autocomplete="off"></label>
        <label class="campo"><span>Carrera</span><select name="carrera" required><option value="" disabled selected>Elige tu carrera</option>${CARRERAS.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <div class="aviso mal oculto" id="f-error"></div>
        <button class="boton prim bloque">Entrar al examen</button>
      </form>`));
    $('#f-ingreso').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const limpio = (k) => String(fd.get(k) || '').trim().replace(/\s+/g, ' ');
      const reg = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const info = { apellidos: limpio('apellidos').toUpperCase(), nombres: limpio('nombres'), ci: limpio('ci'), carrera: String(fd.get('carrera') || ''), disp: DISP, tipo: tipoDisp, reg };
      const cu = limpio('cu').replace(/\s+/g, '');
      if (!CARRERAS.includes(info.carrera)) { const e = $('#f-error'); e.textContent = 'Elige tu carrera.'; e.classList.remove('oculto'); return; }
      ev.target.querySelector('button').disabled = true;
      alumno = { nombre: info.apellidos + ', ' + info.nombres, carnet: cu, reg, info };
      try { await II.sb.from('ingresos').insert({ sesion: SID, carnet: cu, nombre: alumno.nombre, info }); } catch (e) { /* la respuesta «ingreso» lo vuelve a registrar */ }
      encolar({ sesion: SID, actividad: 'ingreso', carnet: cu, nombre: alumno.nombre, respuesta: info, correcta: true, intento: 1, puntaje: 0 });
      II.guardar(K_AL, alumno);
      II.guardar(K_PASE, null);
      cargarEst();
      vista = '';
      pintar();
    };
  }

  // ---------------- espera ----------------
  function vEspera() {
    const k = 'espera' + (codigo() || '') + verificado();
    if (vista === k) return;
    vista = k;
    CONT(franja() + tarjeta(`<span class="etq">Segunda instancia; 90 minutos</span>
      <h2>Espera a que el docente inicie el examen</h2>
      <ul class="ex-reglas">
        <li>5 partes y 17 preguntas, como en el simulacro (100 puntos): A multímetros y amperímetros (20); B potencia, FP y corrección (35); C puesta a tierra (10); D laboratorio (15); E interpretación de resultados (20). Puedes usar tu formulario en papel.</li>
        <li>Los números son <b>tuyos</b>: distintos de los del simulacro y de los de tus compañeros.</li>
        <li>Números: con coma o punto; se acepta ±2 %. Si un resultado depende de otro tuyo, se revisa con tus propios números.</li>
        <li>En D2 toca los pasos en el orden correcto. En la parte E hay 3 razonamientos: escribe tú, en 2 a 4 líneas, usando tus números; los califica el docente.</li>
        <li class="lm-regla-ia"><b>No se puede pegar ni dictar textos largos</b> (tampoco números copiados de la calculadora). Si lo intentas, aparece «Texto copiado desde inteligencia artificial» y se descuentan <b>40 puntos</b> al examen.</li>
        <li>Toca <b>Enviar parte</b> cada vez que avances; vale lo último enviado. Al acabar, toca <b>Terminar examen</b>.</li>
        <li><b>No salgas de esta página ni bloquees el celular:</b> cada salida queda registrada para el docente. Activa «No molestar».</li>
      </ul>
      <p class="mp-nota">Esta pantalla cambia sola cuando empiece el examen.</p>`));
  }

  // ---------------- examen ----------------
  function vExamen() {
    const k = 'curso-' + pestana + '-' + (codigo() || '') + verificado();
    if (vista === k) { pintarGuardado(); return; }
    vista = k;
    document.body.classList.add('examen');
    marcaDeAgua();
    const tabs = RC.PROB.map((p) => `<button class="ex-tab ${p === pestana ? 'activa' : ''}" data-tab="${p}"><b>${p}</b><small>${RC.MAX[p]} pts; <span data-prog="${p}">${progreso(p)}</span></small></button>`).join('');
    CONT(`${franja()}<div id="lm-ia-banda">${bandaIA()}</div><div class="ex-tabs rc-tabs lm-tabs">${tabs}</div><div id="ex-met">${problemaHTML(pestana)}</div>
      <div class="tarjeta rc-fin"><button class="boton bloque rc-terminar" id="b-terminar">Terminar examen</button>
      <p class="mp-nota">Tus respuestas se guardan en tu celular y llegan al docente cuando tocas «Enviar parte» (y solas cada cierto tiempo). Vale lo último enviado.</p></div>`);
    enlazar();
    pintarGuardado();
  }
  const bandaIA = () => (est && est.ia && est.ia.length ? `<div class="aviso mal lm-ia-banda">${RC.IA_MSG}</div>` : '');

  function progreso(p) {
    const n = Object.keys(est[p].vals).filter((id) => est[p].vals[id] !== '' && est[p].vals[id] != null).length;
    return `${n}/${RC.casillas(p)}`;
  }

  // líneas de solución: HTML si empiezan con «<»; texto si terminan en punto; si no, fórmula en línea con
  // \displaystyle, que se parte en renglones y cabe a 360 px (como en el simulacro)
  const lineaSol = (l) => (/^\s*</.test(l) ? l : /\.\s*$/.test(l) ? `<p>${l}</p>` : `<div class="sm-sol-l">\\(\\displaystyle ${l}\\)</div>`);

  function problemaHTML(p) {
    const d = RC.datos(p, alumno.carnet, CAR());
    const P = RC.P[p];
    let h = tarjeta(`<span class="etq">${RC.TITULO[p]}; ${P.titulo}; ${RC.MAX[p]} puntos</span>${P.enunciado(d)}`);
    RC.preguntas(p, d).forEach((ps) => {
      const items = ps.items.map((it) => itemHTML(p, d, it)).join('');
      const pts = ps.items.reduce((a, it) => a + it.pts, 0);
      const figura = typeof ps.fig === 'function' ? ps.fig() : '';
      h += tarjeta(`<h3 class="rc-paso">${II.esc(ps.t)} <small>(${pts} pts)</small></h3>${ps.nota ? `<div class="lm-nota">${ps.nota}</div>` : ''}
        ${figura ? `<div class="lm-fig sm-fig">${figura}</div>` : ''}
        <div class="mp-celdas rc-celdas">${items}</div>`, 'rc-tpaso');
    });
    h += `<div class="mp-pie rc-pie"><button class="boton prim bloque" data-enviar="${p}">Enviar ${RC.TITULO[p]}</button><span class="mp-int" data-estado="${p}"></span></div>`;
    return h;
  }

  const avisoIA = (clave) => `<div class="lm-ia${est.ia.some((x) => x.k === clave) ? '' : ' oculto'}" data-iaav="${clave}">${RC.IA_MSG}</div>`;

  function itemHTML(p, d, it) {
    const v = est[p].vals[it.id];
    const clave = p + '|' + it.id;
    if (it.tipo === 'op') {
      const ops = d.op[it.id].map((o, i) => `<button type="button" class="mp-op rc-op ${String(v) === String(i) ? 'elegida' : ''}" data-op="${clave}" data-k="${i}">${RC.opTxt(o)}</button>`).join('');
      return `<div class="rc-ops"><span class="et">${RC.etTxt(it)} <small>(${it.pts} pts)</small></span>${ops}</div>`;
    }
    if (it.tipo === 'ord') return `<div class="lm-ord" data-ord="${clave}">${ordHTML(p, d, it)}</div>`;
    if (it.tipo === 'raz') {
      const t = v == null ? '' : String(v);
      return `<div class="lm-raz"><span class="et">${RC.etTxt(it)} <small>(${it.pts} pts; lo revisa el docente)</small></span>
        <textarea data-raz="${clave}" rows="4" maxlength="700" autocomplete="off" placeholder="Escribe tu razonamiento con tus datos (2 a 4 líneas)">${II.esc(t)}</textarea>
        <span class="lm-raz-n" data-razn="${clave}">${t.length} caracteres</span>${avisoIA(clave)}</div>`;
    }
    return `<label class="mp-celda"><span class="et">${RC.etTxt(it)} <small>(${it.pts} pts)</small></span><span class="mp-num"><button type="button" class="mp-signo" data-signo="${clave}" aria-label="Cambiar signo">±</button><input data-c="${clave}" inputmode="decimal" autocomplete="off" value="${II.esc(v == null ? '' : v)}"></span>${avisoIA(clave)}</label>`;
  }

  function ordHTML(p, d, it) {
    const clave = p + '|' + it.id;
    const sel = RC.leerOrden(est[p].vals[it.id]);
    const resto = d.ord[it.id].filter((i) => !sel.includes(i));
    return `<span class="et">${RC.etTxt(it)} <small>(${it.pts} pts)</small></span>
      ${sel.length ? `<ol class="lm-ord-sel">${sel.map((i) => `<li>${II.esc(it.pasos[i])}</li>`).join('')}</ol>` : '<p class="mp-nota">Toca el primer paso.</p>'}
      ${resto.length ? `<div class="lm-ord-op">${resto.map((i) => `<button type="button" class="mp-op lm-ord-b" data-ordb="${clave}|${i}">${II.esc(it.pasos[i])}</button>`).join('')}</div>` : ''}
      ${sel.length ? `<button type="button" class="boton chico lm-ord-x" data-ordx="${clave}">Borrar el orden y empezar de nuevo</button>` : ''}`;
  }
  function pintarOrd(clave) {
    const [p, id] = clave.split('|');
    const d = RC.datos(p, alumno.carnet, CAR());
    const it = RC.items(p, d).find((x) => x.id === id);
    const box = $(`[data-ord="${clave}"]`);
    if (!box || !it) return;
    box.innerHTML = ordHTML(p, d, it);
    enlazarOrd(box);
  }
  function enlazarOrd(raiz) {
    raiz.querySelectorAll('[data-ordb]').forEach((b) => {
      b.onclick = () => {
        const [p, id, i] = b.dataset.ordb.split('|');
        const sel = RC.leerOrden(est[p].vals[id]);
        if (!sel.includes(Number(i))) sel.push(Number(i));
        est[p].vals[id] = sel.join(',');
        anotarCambio(p); guardarEst(); pintarGuardado(); programarAvance();
        pintarOrd(p + '|' + id);
      };
    });
    raiz.querySelectorAll('[data-ordx]').forEach((b) => {
      b.onclick = () => {
        const [p, id] = b.dataset.ordx.split('|');
        delete est[p].vals[id];
        anotarCambio(p); guardarEst(); pintarGuardado(); programarAvance();
        pintarOrd(p + '|' + id);
      };
    });
  }

  const firmaProb = (p) => JSON.stringify(est[p].vals);
  function pintarGuardado() {
    $$('[data-estado]').forEach((el) => {
      const p = el.dataset.estado;
      const g = est.enviados[p];
      const vacio = !Object.keys(est[p].vals).length;
      if (g && g.f === firmaProb(p)) { el.textContent = 'Enviado ✓ ' + new Date(g.t).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }); el.className = 'mp-int ok'; }
      else if (vacio) { el.textContent = ''; el.className = 'mp-int'; }
      else { el.textContent = 'Cambios sin enviar'; el.className = 'mp-int mal'; }
    });
    RC.PROB.forEach((p) => { const x = $(`[data-prog="${p}"]`); if (x) x.textContent = progreso(p); });
  }

  // ---------------- regla contra el pegado ----------------
  let ultimoIA = null;
  function registrarIA(clave, texto, modo) {
    const t = Date.now();
    if (ultimoIA && ultimoIA.k === clave && t - ultimoIA.t < 1000) return; // un mismo intento dispara varios eventos
    ultimoIA = { k: clave, t };
    const txt = String(texto || '');
    est.ia.push({ t: new Date(ahora()).toISOString(), k: clave, n: txt.length, txt: txt.slice(0, 300), modo, min: minDesdeInicio() });
    guardarEst();
    enviarAvance('ia');
    const a = $(`[data-iaav="${clave}"]`);
    if (a) a.classList.remove('oculto');
    const b = $('#lm-ia-banda');
    if (b) b.innerHTML = bandaIA();
    let toast = $('#aviso-ia');
    if (!toast) { toast = document.createElement('div'); toast.id = 'aviso-ia'; toast.className = 'aviso mal aviso-vuelta'; document.body.appendChild(toast); }
    toast.textContent = RC.IA_MSG;
    toast.classList.remove('oculto');
    clearTimeout(registrarIA.t);
    registrarIA.t = setTimeout(() => toast.classList.add('oculto'), 7000);
  }
  // lo que entró de golpe: lo que hay entre el inicio y el final comunes
  function insertado(antes, despues) {
    let i = 0;
    while (i < antes.length && i < despues.length && antes[i] === despues[i]) i++;
    let j = 0;
    while (j < antes.length - i && j < despues.length - i && antes[antes.length - 1 - j] === despues[despues.length - 1 - j]) j++;
    return despues.slice(i, despues.length - j);
  }
  function bloquearPegado(el, clave) {
    el.addEventListener('paste', (e) => { e.preventDefault(); registrarIA(clave, (e.clipboardData && e.clipboardData.getData('text')) || '', 'pegar'); });
    el.addEventListener('drop', (e) => { e.preventDefault(); registrarIA(clave, (e.dataTransfer && e.dataTransfer.getData('text')) || '', 'arrastrar'); });
    el.addEventListener('beforeinput', (e) => {
      if (/^insertFrom(Paste|Drop|Yank)/.test(e.inputType || '')) { e.preventDefault(); registrarIA(clave, e.data || '', 'pegar'); }
    });
  }
  const razAntes = {};

  function enlazar() {
    $$('[data-tab]').forEach((b) => { b.onclick = () => { pestana = b.dataset.tab; vista = ''; vExamen(); window.scrollTo(0, 0); }; });
    const cambiar = (inp) => {
      const [p, id] = inp.dataset.c.split('|');
      est[p].vals[id] = inp.value;
      if (inp.value === '') delete est[p].vals[id];
      anotarCambio(p);
      guardarEst();
      pintarGuardado();
      programarAvance();
    };
    $$('[data-c]').forEach((inp) => { bloquearPegado(inp, inp.dataset.c); inp.addEventListener('input', () => cambiar(inp)); });
    $$('[data-raz]').forEach((ta) => {
      const clave = ta.dataset.raz;
      const [p, id] = clave.split('|');
      razAntes[clave] = ta.value;
      bloquearPegado(ta, clave);
      ta.addEventListener('input', () => {
        const antes = razAntes[clave] || '';
        const ahoraT = ta.value;
        if (ahoraT.length - antes.length > RC.IA_LIMITE) {
          const ins = insertado(antes, ahoraT);
          ta.value = antes;
          registrarIA(clave, ins, 'golpe');
          return;
        }
        est.tec[clave] = (est.tec[clave] || 0) + Math.max(0, ahoraT.length - antes.length);
        razAntes[clave] = ahoraT;
        if (ahoraT.trim() === '') delete est[p].vals[id]; else est[p].vals[id] = ahoraT;
        const n = $(`[data-razn="${clave}"]`);
        if (n) n.textContent = ahoraT.length + ' caracteres';
        anotarCambio(p);
        guardarEst();
        pintarGuardado();
        programarAvance();
      });
    });
    $$('[data-signo]').forEach((b) => {
      b.onclick = () => {
        const inp = $(`[data-c="${b.dataset.signo}"]`);
        const t = inp.value.trim().replace(/^[−–]/, '-');
        inp.value = t.startsWith('-') ? t.slice(1) : '-' + t;
        cambiar(inp);
      };
    });
    $$('[data-op]').forEach((b) => {
      b.onclick = () => {
        const [p, id] = b.dataset.op.split('|');
        est[p].vals[id] = b.dataset.k;
        $$(`[data-op="${p}|${id}"]`).forEach((x) => x.classList.toggle('elegida', x === b));
        anotarCambio(p);
        guardarEst();
        pintarGuardado();
        programarAvance();
      };
    });
    enlazarOrd(document);
    $$('[data-enviar]').forEach((b) => {
      b.onclick = () => {
        const p = b.dataset.enviar;
        est.enviados[p] = { f: firmaProb(p), t: ahora() };
        guardarEst();
        cambiosSinEnviar = false;
        enviarAvance('envió ' + p);
        pintarGuardado();
      };
    });
    const bt = $('#b-terminar');
    if (bt) bt.onclick = terminarYo;
  }

  async function terminarYo() {
    const sin = RC.PROB.filter((p) => Object.keys(est[p].vals).length && !(est.enviados[p] && est.enviados[p].f === firmaProb(p))).map((p) => RC.TITULO[p]);
    const vacios = RC.PROB.filter((p) => !Object.keys(est[p].vals).length).map((p) => RC.TITULO[p]);
    const extra = (sin.length ? `<br>Tienes cambios sin enviar en: ${sin.join(', ')}: se enviarán al terminar.` : '') + (vacios.length ? `<br>Sin responder: ${vacios.join(', ')}.` : '');
    const ok = await confirmar('¿Terminar el examen?', `Ya no podrás cambiar tus respuestas.${extra}`, 'Cancelar y seguir trabajando', 'Sí, terminar');
    if (!ok) return;
    RC.PROB.forEach((p) => { est.enviados[p] = { f: firmaProb(p), t: ahora() }; });
    est.final = true;
    est.terminoYo = true;
    guardarEst();
    enviarAvance('terminó');
    vista = '';
    pintar();
  }

  function confirmar(titulo, texto, no = 'Cancelar', si = 'Sí') {
    return new Promise((res) => {
      const capa = II.html(`<div class="capa"><div class="dialogo"><h2>${titulo}</h2><p>${texto}</p>
        <div class="fila-bt rc-fila-bt"><button class="boton" data-r="0">${no}</button><button class="boton prim" data-r="1">${si}</button></div></div></div>`);
      document.body.appendChild(capa);
      capa.onclick = (e) => {
        const b = e.target.closest('[data-r]');
        if (!b && e.target !== capa) return;
        capa.remove();
        res(!!(b && b.dataset.r === '1'));
      };
    });
  }

  function marcaDeAgua() {
    const t = (alumno.nombre + '; C.U. ' + alumno.carnet).replace(/[<&>"]/g, '');
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='180'><text x='10' y='100' transform='rotate(-20 180 90)' font-family='sans-serif' font-size='15' fill='rgba(29,95,180,0.07)'>${t}</text></svg>`;
    document.body.style.backgroundImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }
  function sinMarca() { document.body.classList.remove('examen'); document.body.style.backgroundImage = ''; }

  // ---------------- observado ----------------
  function vObservado() {
    if (!est.obsVisto) { est.obsVisto = true; est.final = true; guardarEst(); }
    if (vista === 'observado') return;
    vista = 'observado';
    sinMarca();
    soltarPantalla();
    CONT(franja() + tarjeta(`<span class="etq">Examen observado</span><h2>El docente observó tu examen</h2>
      <div class="aviso mal">Ya no puedes continuar.</div><p>Lo que enviaste hasta ahora quedó guardado. Habla con el docente.</p>`));
  }

  // ---------------- terminado ----------------
  function vTerminado() {
    if (!est.final) {
      est.final = true;
      guardarEst();
      enviarAvance('final');
    }
    const pend = II.leer(K_COLA, []).length;
    const clave = 'terminado' + (pend ? 'p' : '') + verificado();
    if (vista === clave) return;
    vista = clave;
    sinMarca();
    soltarPantalla();
    CONT(franja() + tarjeta(`<span class="etq">Examen terminado</span><h2>Listo, ${II.esc(alumno.info.nombres.split(' ')[0])}</h2>
      ${pend ? '<div class="aviso duda">Enviando tus últimas respuestas… no cierres esta página hasta que desaparezca este aviso.</div>' : '<div class="aviso ok">Tus respuestas llegaron al docente.</div>'}
      <p>El docente publicará las notas. Cuando lo haga, aquí verás tu nota, el detalle de cada casilla y la solución.</p>`));
  }

  // ---------------- nota publicada ----------------
  async function vPublicado() {
    if (!notas) {
      if (vista !== 'pub-cargando') { vista = 'pub-cargando'; CONT(tarjeta('<p>Cargando tu nota…</p>')); }
      try {
        const { data } = await II.sb.from('estado_sesion').select('extra').eq('sesion', SID + '-notas').maybeSingle();
        notas = (data && data.extra && data.extra.notas) || {};
      } catch (e) { return; }
    }
    if (vista === 'publicado') return;
    vista = 'publicado';
    sinMarca();
    soltarPantalla();
    const mia = notas[alumno.reg];
    if (!mia) { CONT(tarjeta('<h2>Notas publicadas</h2><p>No se encontró una nota para este registro. Habla con el docente.</p>')); return; }
    if (mia.obs) { CONT(tarjeta('<span class="etq">Segunda instancia; nota publicada</span><h2>Examen observado</h2><p>Habla con el docente.</p>')); return; }
    const local = RC.nota(alumno.carnet, est, CAR(), mia.rev || {});
    const igual = mia.h === RC.firma(est);
    const descuentos = (mia.ia ? `<tr class="mal"><td>Texto copiado desde inteligencia artificial</td><td>−${RC.IA_PTS}</td></tr>` : '') +
      (mia.pen ? `<tr class="mal"><td>Penalización${mia.pen.motivo ? ': ' + II.esc(mia.pen.motivo) : ''}</td><td>−${II.fmt(mia.pen.pts, 2)}</td></tr>` : '');
    let h = tarjeta(`<span class="etq">Segunda instancia; nota publicada</span>
      <div class="mp-res"><div class="grande">${II.fmt(mia.n, 2)}<small> / 100</small></div></div>
      <table class="mp-tabla lm-partes"><tr><th>Parte</th><th>Puntos</th></tr>${RC.PROB.map((p) => `<tr><td>${RC.TITULO[p]}; ${RC.NOMBRE[p]}</td><td>${II.fmt(mia.p ? mia.p[p] : local.res[p].pts, 2)} / ${RC.MAX[p]}</td></tr>`).join('')}</table>
      ${descuentos ? `<table class="mp-tabla rc-pen-tabla lm-partes"><tr><td>Nota del examen</td><td>${II.fmt(mia.examen, 2)} / 100</td></tr>${descuentos}<tr><td><b>Nota final</b></td><td><b>${II.fmt(mia.n, 2)} / 100</b></td></tr></table>` : ''}
      ${igual ? '' : '<div class="aviso duda">Tu nota se calculó con lo último que llegó al docente. El detalle de abajo es lo que quedó en tu celular y puede no coincidir.</div>'}
      <p class="mp-nota">✓ completo; ✗ o vacía, 0. Si una casilla está mal, debajo va el valor que salía <b>con tus números</b>. Los razonamientos traen los criterios que marcó el docente. Si crees que algo está mal calificado, escribe tu <b>reclamo</b> en la casilla que está debajo de esa pregunta y envíalos todos juntos al final.</p>`);
    RC.PROB.forEach((p) => { h += detalleProblema(p, local.res[p], mia.rev || {}); });
    h += tarjeta(`<span class="etq">Reclamos</span><p>Revisa tu detalle. Si tienes reclamos, escríbelos arriba, debajo de cada pregunta, y envíalos juntos. Puedes volver a enviarlos: vale lo último. El docente los revisará y volverá a publicar las notas si corresponde.</p>
      <button class="boton prim bloque" id="b-obs">Enviar mis reclamos</button><div id="obs-estado" class="mp-nota">${est.obsEnv ? 'Enviados ✓ ' + new Date(est.obsEnv).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }) : ''}</div>`);
    CONT(h);
    $$('[data-obs-p]').forEach((ta) => ta.addEventListener('input', () => { est.obs = est.obs || {}; est.obs[ta.dataset.obsP] = ta.value; guardarEst(); }));
    $('#b-obs').onclick = enviarObs;
  }

  function detalleProblema(p, res, rev) {
    const d = RC.datos(p, alumno.carnet, CAR());
    const P = RC.P[p];
    const vals = est[p].vals;
    let h = `<span class="etq">${RC.TITULO[p]}; ${P.titulo}; ${II.fmt(res.pts, 2)} / ${RC.MAX[p]}</span>`;
    RC.preguntas(p, d).forEach((ps, i) => {
      const filas = ps.items.map((it) => {
        const c = res.cel[it.id];
        const marca = c.r === 'ok' ? '✓' : c.r === 'rev' ? 'por revisar' : c.r === 'parcial' ? '½' : '✗';
        let tuya, esp = '';
        if (it.tipo === 'op') { tuya = vals[it.id] == null ? '—' : RC.opTxt(d.op[it.id][Number(vals[it.id])]); if (c.r !== 'ok') esp = RC.opTxt(d.op[it.id][c.exp]); }
        else if (it.tipo === 'ord') { const sel = RC.leerOrden(vals[it.id]); tuya = sel.length ? '<ol>' + sel.map((i) => `<li>${II.esc(it.pasos[i])}</li>`).join('') + '</ol>' : '—'; if (c.r !== 'ok') esp = 'Orden correcto:<ol>' + it.pasos.map((x) => `<li>${II.esc(x)}</li>`).join('') + '</ol>'; }
        else if (it.tipo === 'raz') {
          tuya = vals[it.id] ? `<div class="lm-raz-txt">${II.esc(vals[it.id])}</div>` : '—';
          const rv = rev[p + '.' + it.id];
          esp = rv ? '<ul class="lm-crit">' + it.crit.map((x, i) => `<li class="${rv.c && rv.c[i] ? 'ok' : 'mal'}">${rv.c && rv.c[i] ? '✓' : '✗'} ${II.esc(x)}</li>`).join('') + '</ul>' + (rv.com ? `<p class="lm-com"><b>Comentario del docente:</b> ${II.esc(rv.com)}</p>` : '') : '';
        } else { tuya = vals[it.id] ? II.esc(neg(vals[it.id])) : '—'; if (c.r !== 'ok') esp = `\\(${RC.tex(c.exp)}\\)`; }
        return `<div class="lm-det ${c.r === 'ok' ? 'ok' : c.r === 'rev' ? '' : 'mal'}"><div class="lm-det-et">${RC.etTxt(it)} <b>${marca} ${II.fmt(c.pts, 2)}/${II.fmt(c.max, 2)}</b></div>
          <div class="lm-det-tuya"><small>Tu respuesta:</small> ${tuya}</div>${esp ? `<div class="lm-det-esp">${it.tipo === 'raz' ? '' : '<small>Correcta:</small> '}${esp}</div>` : ''}</div>`;
      }).join('');
      const ptsQ = ps.items.reduce((s, it) => s + res.cel[it.id].pts, 0), maxQ = ps.items.reduce((s, it) => s + it.pts, 0);
      const clave = p + '.' + i, t = (est.obs && est.obs[clave]) || '';
      h += `<div class="rc-preg"><p class="rc-preg-t"><b>${II.esc(ps.t)}</b><span>${II.fmt(Math.round(ptsQ * 100) / 100, 2)} / ${II.fmt(maxQ, 2)}</span></p>
        ${filas}<div class="lm-sol"><small>Solución</small>${(ps.sol || []).map(lineaSol).join('')}</div>
        <label class="campo rc-obs-caja"><span>Reclamo sobre esta pregunta (opcional)</span><textarea data-obs-p="${clave}" rows="2" maxlength="800" placeholder="Escribe qué crees que está mal calificado y por qué">${II.esc(t)}</textarea></label></div>`;
    });
    return tarjeta(h);
  }

  // un reclamo por pregunta: clave «A.0» (parte A, pregunta 1), etiqueta = título de la pregunta («A1. …»)
  const gruposObs = () => RC.PROB.reduce((a, p) => a.concat(RC.preguntas(p, RC.datos(p, alumno.carnet, CAR())).map((ps, i) => ({ clave: p + '.' + i, etq: ps.t }))), []);

  async function enviarObs() {
    const b = $('#b-obs');
    const box = $('#obs-estado');
    const textos = {}, etq = {};
    gruposObs().forEach((q) => { const t = String((est.obs && est.obs[q.clave]) || '').trim(); if (t) { textos[q.clave] = t.slice(0, 800); etq[q.clave] = q.etq; } });
    if (!Object.keys(textos).length) { box.textContent = 'Escribe al menos un reclamo antes de enviar.'; return; }
    b.disabled = true;
    box.textContent = 'Enviando…';
    const mia = notas && notas[alumno.reg];
    const { error } = await II.sb.from('respuestas').insert({
      sesion: SID_OBS, actividad: 'obs', carnet: alumno.carnet, nombre: alumno.nombre,
      respuesta: { reg: alumno.reg, cod: codigo(), car: CAR(), textos, etq, nota: mia ? mia.n : null },
      correcta: null, intento: 1, puntaje: 0
    });
    b.disabled = false;
    if (error) { box.textContent = 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.'; return; }
    est.obsEnv = Date.now();
    guardarEst();
    box.textContent = 'Enviados ✓ ' + new Date(est.obsEnv).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  }

  // ---------------- pintar ----------------
  function CONT(html) { $('#cont').innerHTML = html; }
  // ---------------- vista de escritorio: las preguntas desaparecen mientras esté activa ----------------
  // El examen es para celular. Un navegador de celular con «Sitio de escritorio» dice ser Linux, Windows o Mac, y la
  // página mide mucho más que la pantalla física. Con esa vista bloqueamos las preguntas (se ve un aviso en blanco) y
  // lo anotamos para el docente (sal.escr). Al desactivarla, las preguntas vuelven con lo que ya se había escrito.
  // (Pieza copiada de digital2/examen/js/rc-estudiante.js, 12/11/2026.)
  function esEscritorio() {
    const ua = navigator.userAgent || '';
    const movil = /Android|iPhone|iPod|Mobile/i.test(ua);
    const uaEsc = /X11|Linux x86_64|Windows NT|Macintosh|CrOS/i.test(ua) && !movil;
    const pantalla = Math.min(screen.width || 0, screen.height || 0);
    const ancho = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
    const tactil = (navigator.maxTouchPoints || 0) > 0;
    const forzado = tactil && pantalla > 0 && pantalla < 700 && ancho > pantalla * 1.6;
    const uad = navigator.userAgentData;
    const uadEsc = !!(uad && uad.mobile === false && tactil && pantalla < 700);
    return uaEsc || forzado || uadEsc;
  }
  let escrAntes = false;
  function anotarEscritorio(ahoraEsc) {
    if (!est) return;
    est.sal.escr = est.sal.escr || { n: 0, seg: 0, ini: null };
    const e = est.sal.escr;
    if (ahoraEsc && !e.ini) { e.n++; e.ini = Date.now(); guardarEst(); enviarAvance('escritorio'); }
    else if (!ahoraEsc && e.ini) { e.seg += Math.round((Date.now() - e.ini) / 1000); e.ini = null; guardarEst(); enviarAvance('escritorio fin'); }
  }
  function vBloqueoEscritorio() {
    if (vista === 'bloqueo-esc') return;
    vista = 'bloqueo-esc';
    document.body.classList.remove('examen');
    CONT(tarjeta(`<span class="etq">Examen</span><h2>Vista de escritorio activada</h2>
      <p>Este examen solo se puede resolver en la vista de celular. Las preguntas están ocultas.</p>
      <p><b>Desactiva «Sitio de escritorio»</b> en el menú del navegador (los tres puntos) y las preguntas vuelven solas, con lo que ya escribiste. Este intento queda registrado para el docente y el reloj sigue corriendo.</p>`));
  }
  setInterval(() => { if (alumno && est && fase() === 'curso' && esEscritorio() !== escrAntes) pintar(); }, 1500);
  window.addEventListener('resize', () => { if (alumno && est && fase() === 'curso' && esEscritorio() !== escrAntes) pintar(); });

  function pintar() {
    barra();
    const f = fase();
    if (alumno && est && f === 'curso') {
      const esc = esEscritorio();
      anotarEscritorio(esc);
      if (esc !== escrAntes) { escrAntes = esc; vista = ''; }
      if (esc) return vBloqueoEscritorio();
    } else if (alumno && est && est.sal && est.sal.escr && est.sal.escr.ini) anotarEscritorio(false);
    if (f === 'registro') return vEntrada();
    if (f === 'cargando') { if (vista !== 'cargando') { vista = 'cargando'; CONT(tarjeta('<p>Conectando con el examen…</p>')); } return; }
    if (f === 'espera') return vEspera();
    if (f === 'observado') return vObservado();
    if (f === 'curso') { if (est.final && !est.terminoYo) { est.final = false; guardarEst(); } pedirPantalla(); return vExamen(); }
    if (f === 'terminado') return vTerminado();
    if (f === 'publicado') return vPublicado();
  }

  // ---------------- registro de salidas ----------------
  const vigilando = () => !!(alumno && est && !est.final && fase() === 'curso');
  let volvio = 0, probTrasVolver = new Set(), blurT0 = 0, ultimoHidden = 0, salidaCerradaEn = 0;
  function cerrarSalidaAbierta() {
    const a = est.sal.abierta;
    if (!a) return 0;
    const seg = Math.max(0, Math.round((ahora() - a.t0) / 1000));
    est.sal.n += 1;
    est.sal.seg += seg;
    est.sal.max = Math.max(est.sal.max, seg);
    est.sal.lista.push({ min: a.min, seg, met: a.met });
    est.sal.abierta = null;
    return seg;
  }
  function anotarCambio(p) {
    if (!volvio || ahora() - volvio > 30000) return;
    if (probTrasVolver.has(p)) return;
    probTrasVolver.add(p);
    est.sal.cambios.push({ f: RC.TITULO[p], s: Math.round((ahora() - volvio) / 1000), min: minDesdeInicio() });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      ultimoHidden = Date.now();
      if (!vigilando()) return;
      if (!est.sal.abierta) { est.sal.abierta = { t0: ahora(), min: minDesdeInicio(), met: pestana }; guardarEst(); }
      enviarAvance('salida');
      return;
    }
    sincronizarHora();
    leerEstado();
    if (est && est.sal && est.sal.abierta && !est.final) {
      const seg = cerrarSalidaAbierta();
      guardarEst();
      salidaCerradaEn = Date.now();
      if (fase() === 'curso') {
        volvio = ahora(); probTrasVolver = new Set();
        avisoVuelta(est.sal.n, seg);
        pedirPantalla();
        enviarAvance('volvió');
      }
    }
  });
  window.addEventListener('blur', (e) => { if (e.target === window && !document.hidden && vigilando()) blurT0 = Date.now(); });
  window.addEventListener('focus', (e) => {
    if (e.target !== window || !blurT0) return;
    const d = Date.now() - blurT0;
    const ocultaEnMedio = ultimoHidden >= blurT0 || Date.now() - salidaCerradaEn < 3000;
    blurT0 = 0;
    if (ocultaEnMedio || d < 1500 || !vigilando()) return;
    est.sal.foco.n += 1;
    est.sal.foco.seg += Math.round(d / 1000);
    guardarEst();
    programarAvance(1000);
  });
  let tVuelta = null;
  function avisoVuelta(n, seg) {
    let a = $('#aviso-vuelta');
    if (!a) { a = document.createElement('div'); a.id = 'aviso-vuelta'; a.className = 'aviso duda aviso-vuelta'; document.body.appendChild(a); }
    a.innerHTML = `⚠ Saliste de la página (${n}.ª vez); ${seg} s fuera. <b>Queda registrado para el docente.</b>`;
    a.classList.remove('oculto');
    clearTimeout(tVuelta);
    tVuelta = setTimeout(() => a.classList.add('oculto'), 6000);
  }
  let bloqueo = null;
  async function pedirPantalla() {
    if (!vigilando() || document.hidden) return;
    if (!('wakeLock' in navigator)) {
      if (est.sal.pantalla !== 'no compatible') { est.sal.pantalla = 'no compatible'; guardarEst(); avisoPantalla(); }
      return;
    }
    if (bloqueo) return;
    try {
      bloqueo = await navigator.wakeLock.request('screen');
      bloqueo.addEventListener('release', () => { bloqueo = null; });
      if (est.sal.pantalla !== 'sí') { est.sal.pantalla = 'sí'; guardarEst(); }
    } catch (e) {
      if (est.sal.pantalla !== 'sí') { est.sal.pantalla = 'falló'; guardarEst(); }
    }
  }
  function avisoPantalla() {
    const a = document.createElement('div');
    a.className = 'aviso duda aviso-vuelta';
    a.innerHTML = 'Tu celular no puede mantener la pantalla encendida solo. <b>Sube el tiempo de bloqueo de pantalla</b> en Ajustes: si se apaga, cuenta como salida.';
    document.body.appendChild(a);
    setTimeout(() => a.remove(), 12000);
  }
  function soltarPantalla() { try { if (bloqueo) bloqueo.release(); } catch (e) { /* nada */ } bloqueo = null; }
  document.addEventListener('click', () => { if (!bloqueo) pedirPantalla(); }, true);

  // ---------------- estado del examen (cada 4 s) ----------------
  async function leerEstado() {
    if (!II.sb) return;
    try {
      const { data, error } = await II.sb.from('estado_sesion').select('extra').eq('sesion', SID).maybeSingle();
      if (error) throw error;
      II.marcarConexion(true);
      const antes = JSON.stringify(ex);
      ex = (data && data.extra) || {};
      leida = true;
      if (!ex.publicado) notas = null;
      if (ex.pub !== pubVisto) { pubVisto = ex.pub; notas = null; if (vista === 'publicado') vista = ''; }
      if (JSON.stringify(ex) !== antes || vista === 'cargando' || vista === '') { if (fase() !== 'curso') vista = vista.startsWith('curso') ? '' : vista; pintar(); }
    } catch (e) { II.marcarConexion(false); }
  }

  // ---------------- arranque ----------------
  II.alCambiarConexion((ok) => { const d = $('#e-con'); d.classList.toggle('on', ok); d.classList.toggle('off', !ok); });
  if (!II.sb) {
    CONT(tarjeta('<h2>Sin conexión</h2><p>No se pudo cargar el examen. Revisa tus datos móviles y recarga la página.</p><button class="boton prim bloque" onclick="location.reload()">Recargar</button>'));
    return;
  }
  if (alumno) {
    cargarEst();
    if (est && !est.final) {
      est.sal.recargas += 1;
      if (est.sal.abierta) cerrarSalidaAbierta();
      guardarEst();
    }
  }
  sincronizarHora().then(() => { leerEstado(); pintar(); });
  setInterval(leerEstado, 4000);
  // reloj y cierre automático
  setInterval(() => {
    barra();
    const f = fase();
    if (alumno && est && f === 'terminado' && !est.final) pintar();
    if (f === 'terminado' && vista.startsWith('terminadop') && !II.leer(K_COLA, []).length) { vista = ''; pintar(); }
  }, 500);
  // copia automática si hay cambios
  setInterval(() => { if (cambiosSinEnviar && fase() === 'curso') { cambiosSinEnviar = false; enviarAvance('auto'); } }, 30000);
})();
