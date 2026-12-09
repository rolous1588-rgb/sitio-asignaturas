// ============================================================
// Electrónica Digital 2 · examen de 2.ª instancia por celular (09/12/2026) — motor
// Mismo espacio RC que usan el estudiante (rc-estudiante.js) y el panel (rc-panel.js), copiados del examen anterior (digital2/examen/).
// Un solo examen de 100 pts, misma estructura para todos y datos por carnet:
//   Problema 1 · Análisis de un contador dado (30): a1 tabla de transición del circuito (12), a2 ciclo y bloqueo (8), a3 estados no usados (10)
//   Problema 2 · Diseño con entrada de control X (35): b1 tabla de transición (8), b2 tabla de J y K (12), b3 mapas de Karnaugh (15)
//   Problema 3 · GRAFCET a ecuaciones SR (20): g1
//   Problema 4 · Preguntas cortas de todo el semestre (15): q1
// Cadenas: a1 → a2 → a3 y b1 → b2 → b3 (cada paso parte de lo que el estudiante respondió; lo que deja en blanco se muestra «?»
// y para seguir se usa lo correcto, pero no suma). ARRASTRE (pedido del docente, 09/12): el error de un paso baja los siguientes de su cadena:
// factor de cada paso previo = máx(0, 1 − 2 × fracción que falló); los factores se acumulan.
// Usa CT (../contadores/js/ct-motor.js) y D2.k (../base/kmap.js).
// ============================================================
(function () {
  const RC = (window.RC = window.RC || {});
  const CT = window.CT, K = window.D2.k;
  const SID = 'd2-seg';
  const KARR = 2; // fuerza del arrastre

  // ---------- azar reproducible por carnet ----------
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  RC.rng = (semilla) => {
    let a = hash(String(semilla));
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  RC.mezclar = (r, arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ent = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---------- lo que escribe el estudiante ----------
  RC.leer = (s) => {
    if (s == null) return { vacio: true };
    const t = String(s).trim().replace(/\s+/g, '').replace(/[−–—‒]/g, '-').replace(/^\+/, '').replace(/,/g, '.');
    if (t === '') return { vacio: true };
    if (/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { v: Number(t) || 0 };
    return { invalido: true };
  };
  RC.cerca = (v, e, tol) => {
    const rel = tol && tol.rel != null ? tol.rel : 0, abs = tol && tol.abs != null ? tol.abs : 0.01;
    return isFinite(v) && isFinite(e) && Math.abs(v - e) <= Math.max(rel * Math.abs(e), abs) + 1e-9;
  };
  RC.txt = (x) => String(x).replace('.', ',');
  RC.tex = (x) => String(x).replace('.', '{,}');
  RC.opTxt = (o) => (o.h != null ? o.h : '\\(' + o.t + '\\)');
  RC.etTxt = (it) => (it.h != null ? it.h : '\\(' + it.et + '\\)');
  const M = (s) => '\\(' + s + '\\)';
  const bin = (s) => s.toString(2).padStart(3, '0');
  const bits = (s) => '<b class="mono pd-bits">' + s + '</b>';
  const celda = (v) => (v === 2 ? 'X' : v === 0 || v === 1 ? String(v) : '?');
  const deTxt = (s) => (s === '1' ? 1 : s === '0' ? 0 : s === 'X' ? 2 : -1);
  const vv = (est, k) => (est && est[k] && est[k].vals) || {};

  // ---------- mapas: codificación y grupos (igual que el examen anterior) ----------
  RC.decMapa = (s) => (s ? String(s).split('').map((c) => (c === '1' ? 1 : c === 'X' ? 2 : 0)) : null);
  RC.encMapa = (v) => v.map((x) => (x === 1 ? '1' : x === 2 ? 'X' : '0')).join('');
  RC.decEnt = (s) => (s == null || s === '' ? null : s === 'k0' ? { c: 0, p: [] } : s === 'k1' ? { c: 1, p: [] } : { c: null, p: s === '-' ? [[]] : String(s).split('|').map((t) => (t === '' ? [] : t.split('.').map(Number))) });
  RC.encEnt = (e) => (e.c === 0 ? 'k0' : e.c === 1 ? 'k1' : e.p.length ? e.p.map((g) => g.join('.')).join('|') : '-');
  RC.cuboDe = (cells) => {
    const n = cells.length;
    if (!n || (n & (n - 1))) return null;
    let y = 7, o = 0;
    cells.forEach((m) => { y &= m; o |= m; });
    const mask = 7 & ~(y ^ o), val = y & mask;
    const pc = (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
    return 1 << (3 - pc) === n ? { mask, val } : null;
  };
  RC.vistaGrupos = (grupos) => { let vi = 0; return grupos.map((c) => { const cubo = RC.cuboDe(c); return { cells: c, cubo, vi: cubo ? vi++ : -1 }; }); };

  // nombres de las variables del mapa según el paso (b3 usa Q1, Q0 y la entrada X)
  const NOMS = { a: ['Q₂', 'Q₁', 'Q₀'], b: ['Q₁', 'Q₀', 'X'] };
  const TEXS = { a: ['Q_{2}', 'Q_{1}', 'Q_{0}'], b: ['Q_{1}', 'Q_{0}', 'X'] };
  RC.nomVars = (k) => NOMS[k[0]] || NOMS.a;
  RC.htmlEnt = (k, e) => {
    if (!e || e.c === 0) return '0';
    if (e.c === 1) return '1';
    const nm = RC.nomVars(k), g = (e.p || []).filter((x) => x.length);
    return g.length ? g.map((t) => t.slice().sort((a, b) => a - b).map((c) => (c & 1 ? '<span class="ov">' + nm[c >> 1] + '</span>' : nm[c >> 1])).join('·')).join(' + ') : '?';
  };
  const texEntK = (k, e) => {
    if (!e || e.c === 0) return '0';
    if (e.c === 1) return '1';
    const nm = TEXS[k[0]] || TEXS.a, g = (e.p || []).filter((x) => x.length);
    return g.length ? g.map((t) => t.slice().sort((a, b) => a - b).map((c) => (c & 1 ? '\\overline{' + nm[c >> 1] + '}' : nm[c >> 1])).join('\\cdot ')).join(' + ') : '0';
  };
  RC.ENTS = { b3: [{ e: 0, nom: 'J₁', tex: 'J_{1}' }, { e: 1, nom: 'K₁', tex: 'K_{1}' }, { e: 2, nom: 'J₀', tex: 'J_{0}' }, { e: 3, nom: 'K₀', tex: 'K_{0}' }] };
  RC.FUENTE = { b3: 'J y K' };

  // ============================================================
  // PROBLEMA 1 (a1, a2, a3): analizar un contador con tres JK ya diseñado
  // ============================================================
  const basesA = {};
  function baseA(carnet) {
    if (basesA[carnet]) return basesA[carnet];
    const r = RC.rng(String(carnet) + '|' + SID + '|a');
    let seq, dis;
    for (let t = 0; t < 40; t++) {
      seq = CT.azar(3, 5, r);
      dis = CT.disenoX(3, seq);
      // la mitad de los carnets tendrá un estado sin usar que se bloquea
      if ((hash(String(carnet) + '|ba') & 1) === (dis.sim.autocorregible ? 1 : 0)) break;
    }
    const d = dis.d;
    const sigOk = Array.from({ length: 8 }, (_, s) => CT.bits(dis.sim.tabla[s], 3));
    return (basesA[carnet] = { n: 3, seq, d, ents: dis.ents, tabla: dis.sim.tabla, sigOk, s0: seq[0] });
  }
  const memoA = {};
  function derivarA(carnet, est) {
    const b = baseA(carnet), v1 = vv(est, 'a1');
    const llave = carnet + '|' + JSON.stringify(v1);
    if (memoA[llave]) return memoA[llave];
    const m = { sig: [], sigTxt: [], sigN: [] };
    for (let s = 0; s < 8; s++) {
      const fila = [], txt = [];
      for (let j = 0; j < 3; j++) {
        const x = deTxt(String(v1['t' + s + '_' + j] || '').toUpperCase());
        txt.push(x === -1 ? '?' : celda(x));
        fila.push(x === -1 ? b.sigOk[s][j] : x === 2 ? 0 : x);
      }
      m.sig.push(fila); m.sigTxt.push(txt.join('')); m.sigN.push(CT.deBits(fila));
    }
    // ciclo al que llega el contador partiendo del estado inicial, según SU tabla
    let x = b.s0;
    const visto = [];
    while (!visto.includes(x)) { visto.push(x); x = m.sigN[x]; }
    m.ciclo = visto.slice(visto.indexOf(x));
    m.pulsos = {};
    b.d.noUsados.forEach((u) => {
      let y = u, p = 0, guard = 0;
      const vis = new Set();
      while (!m.ciclo.includes(y) && !vis.has(y) && guard++ < 20) { vis.add(y); y = m.sigN[y]; p++; }
      m.pulsos[u] = m.ciclo.includes(y) ? p : 0;
    });
    m.bloqueo = b.d.noUsados.some((u) => m.pulsos[u] === 0 && !m.ciclo.includes(u));
    if (Object.keys(memoA).length > 200) for (const k in memoA) delete memoA[k];
    return (memoA[llave] = m);
  }
  const ecuacionesA = (b) => CT.entradas(3).map((x, i) => M(x.tex + ' = ' + CT.texEnt(3, b.ents[i])));
  function tablaTuyaA(m) {
    let h = '<table class="tt tight pd-tt pd-multi"><tr><th>Estado</th><th>Siguiente (tu tabla)</th></tr>';
    for (let s = 0; s < 8; s++) h += `<tr><td class="mono">${bin(s)}</td><td class="mono">${m.sigTxt[s]}</td></tr>`;
    return h + '</table>';
  }

  const P = {};
  P.a1 = {
    titulo: 'Tabla de transición del circuito', max: 12, casillas: 24,
    enunciado: (d) => `<p>Este contador síncrono tiene tres flip-flops <b>JK</b> (Q<sub>2</sub>, Q<sub>1</sub>, Q<sub>0</sub>) con el mismo reloj. Sus entradas valen:</p>
      <div class="ex-func">${ecuacionesA(d).map((e) => '<div>' + e + '</div>').join('')}</div>
      <p>Recuerda que un flip-flop JK pasa de Q a ${M('Q^{+} = J\\cdot\\overline{Q} + \\overline{K}\\cdot Q')}. El contador arranca en el estado <b class="mono">${bin(d.s0)}</b>.</p>
      <p>Calcula el estado siguiente de <b>las 8 filas</b>, bit por bit. Lo que completes se copia solo a los pasos siguientes.</p>`,
    pasos: () => [{ t: 'Tabla de transición', nota: 'Estado siguiente de cada fila, bit por bit (no hay X: el circuito siempre da un valor).',
      multi: { split3: true, cols: ['Q<sub>2</sub><sup>+</sup>', 'Q<sub>1</sub><sup>+</sup>', 'Q<sub>0</sub><sup>+</sup>'] },
      items: (() => { const o = []; for (let s = 0; s < 8; s++) for (let j = 0; j < 3; j++) o.push({ id: 't' + s + '_' + j, h: `Estado ${bin(s)}, Q<sub>${2 - j}</sub><sup>+</sup>`, tipo: 'bit', fila: s, col: j, bits: bin(s), sig: '', pts: 0.5, x: false }); return o; })() }],
    esperado: (d) => { const o = {}; for (let s = 0; s < 8; s++) for (let j = 0; j < 3; j++) o['t' + s + '_' + j] = String(d.sigOk[s][j]); return o; },
    final: (d) => [`<p>Para cada fila se evalúan J y K con las ecuaciones y luego ${M('Q^{+} = J\\overline{Q} + \\overline{K}Q')}. Con J = K = 0 se mantiene, con J = 1 y K = 0 se pone en 1, con J = 0 y K = 1 en 0 y con J = K = 1 se invierte.</p>`,
      '<p>Estado → siguiente: ' + [0, 1, 2, 3, 4, 5, 6, 7].map((s) => bits(bin(s)) + ' → ' + bits(bin(d.tabla[s]))).join('; ') + '.</p>']
  };

  P.a2 = {
    titulo: 'Ciclo y bloqueo', max: 8, casillas: 2,
    enunciado: (d, m) => `<p>Esta es <b>tu tabla de transición</b> del paso anterior (lo que dejaste en blanco sigue con «?»):</p><div class="pd-tabla">${tablaTuyaA(m)}</div>
      <p>El contador arranca en <b class="mono">${bin(d.s0)}</b>. Con tu tabla, responde:</p>`,
    pasos: (d) => [{ t: 'Ciclo y bloqueo', items: [
      { id: 'mod', h: 'Estados distintos del ciclo al que llega el contador partiendo del estado inicial (el módulo)', pts: 4, tol: { abs: 0.01 } },
      { id: 'blq', tipo: 'op', h: '¿Hay algún estado sin usar que se bloquee, es decir, que nunca entre al ciclo?', pts: 4 }] }],
    esperado: (d, v, m) => ({ mod: m.ciclo.length }),
    opsDe: (d, id, m) => [{ h: 'Sí, al menos uno se bloquea', ok: m.bloqueo }, { h: 'No, todos los no usados entran al ciclo', ok: !m.bloqueo }],
    final: (d, m) => [`<p><b>Módulo:</b> con tu tabla, el ciclo desde ${bits(bin(d.s0))} es ${m.ciclo.map((s) => bits(bin(s))).join(' → ')}: ${m.ciclo.length} estados.</p>`,
      `<p><b>Bloqueo:</b> un estado sin usar se bloquea si, pulso tras pulso, nunca llega al ciclo. ${m.bloqueo ? 'Con tu tabla alguno se bloquea.' : 'Con tu tabla todos entran al ciclo.'}</p>`]
  };

  P.a3 = {
    titulo: 'Estados no usados', max: 10, casillas: 3,
    enunciado: (d, m) => `<p>Con <b>tu tabla de transición</b>, el ciclo es ${m.ciclo.map((s) => bits(bin(s))).join(' → ')}. Los estados que no están en el ciclo son los «no usados».</p>
      <p>Para cada estado sin usar, ¿cuántos pulsos de reloj necesita para entrar al ciclo? Escribe <b>0</b> si nunca entra (se queda dando vueltas fuera del ciclo).</p>`,
    pasos: (d, m) => [{ t: 'Pulsos hasta entrar al ciclo', items: d.noUsados.map((u) => ({ id: 'u' + u, h: `Desde el estado ${bin(u)}`, pts: 10 / d.noUsados.length, tol: { abs: 0.01 } })) }],
    esperado: (d, v, m) => Object.fromEntries(d.noUsados.map((u) => ['u' + u, m.pulsos[u]])),
    final: (d, m) => ['<p>Se sigue la tabla paso a paso desde el estado sin usar hasta tocar un estado del ciclo; los pulsos son los pasos dados. Si se repite un estado fuera del ciclo, nunca entra: 0.</p>',
      '<p>' + d.noUsados.map((u) => bits(bin(u)) + ': ' + (m.pulsos[u] ? m.pulsos[u] + ' pulso(s)' : 'nunca entra (0)')).join('; ') + '.</p>']
  };

  // ============================================================
  // PROBLEMA 2 (b1, b2, b3): diseño con entrada de control X
  // ============================================================
  const CICLOS = [[0, 1, 2, 3], [0, 1, 3, 2], [0, 2, 1, 3], [0, 2, 3, 1], [0, 3, 1, 2], [0, 3, 2, 1]];
  const basesB = {};
  function baseB(carnet) {
    if (basesB[carnet]) return basesB[carnet];
    const r = RC.rng(String(carnet) + '|' + SID + '|b');
    let A, B;
    for (let t = 0; t < 50; t++) {
      A = pick(r, CICLOS); B = pick(r, CICLOS);
      if (A !== B && !(A === CICLOS[0] && B === CICLOS[5]) && !(A === CICLOS[5] && B === CICLOS[0])) break;
    }
    const nx = (cyc) => { const o = {}; cyc.forEach((s, i) => { o[s] = cyc[(i + 1) % 4]; }); return o; };
    const nA = nx(A), nB = nx(B);
    // fila s = Q1 Q0 X (X es el bit menos significativo)
    const sigOk = Array.from({ length: 8 }, (_, s) => { const q = s >> 1, x = s & 1, n = x ? nB[q] : nA[q]; return [(n >> 1) & 1, n & 1]; });
    return (basesB[carnet] = { A, B, sigOk });
  }
  const memoB = {};
  function derivarB(carnet, est) {
    const b = baseB(carnet), v1 = vv(est, 'b1'), v2 = vv(est, 'b2');
    const llave = carnet + '|' + JSON.stringify([v1, v2]);
    if (memoB[llave]) return memoB[llave];
    const m = { sig: [], sigTxt: [] };
    for (let s = 0; s < 8; s++) {
      const fila = [], txt = [];
      for (let j = 0; j < 2; j++) {
        const x = deTxt(String(v1['t' + s + '_' + j] || '').toUpperCase());
        txt.push(x === -1 ? '?' : celda(x));
        fila.push(x === -1 ? b.sigOk[s][j] : x);
      }
      m.sig.push(fila); m.sigTxt.push(txt.join(''));
    }
    m.filasOk = m.sig.map((f, s) => { const q = s >> 1; return [].concat(CT.exc((q >> 1) & 1, f[0]), CT.exc(q & 1, f[1])); });
    const fx = (s, e) => deTxt(String(v2['j' + s + '_' + e] || '').toUpperCase());
    m.filas = Array.from({ length: 8 }, (_, s) => Array.from({ length: 4 }, (_, e) => (fx(s, e) === -1 ? 2 : fx(s, e))));
    m.filasTxt = Array.from({ length: 8 }, (_, s) => Array.from({ length: 4 }, (_, e) => (fx(s, e) === -1 ? '?' : celda(fx(s, e)))));
    m.mapas = RC.ENTS.b3.map((x) => CT.columna(m.filas, x.e));
    m.min3 = m.mapas.map((col) => K.resolver(3, col));
    m.ok3 = m.min3.map((r) => CT.deCubos(3, r.cubos));
    if (Object.keys(memoB).length > 200) for (const k in memoB) delete memoB[k];
    return (memoB[llave] = m);
  }
  const cicloTex = (c) => M(c.concat(c[0]).join(' \\to '));
  function tablaTuyaB(m, conJK) {
    const cab = ['Q₁ Q₀ X', 'Siguiente'].concat(conJK ? ['J₁', 'K₁', 'J₀', 'K₀'] : []);
    let h = '<table class="tt tight pd-tt pd-multi"><tr>' + cab.map((c) => `<th>${c}</th>`).join('') + '</tr>';
    for (let s = 0; s < 8; s++) h += `<tr><td class="mono">${bin(s)}</td><td class="mono">${m.sigTxt[s]}</td>` + (conJK ? m.filasTxt[s].map((x) => `<td>${x}</td>`).join('') : '') + '</tr>';
    return h + '</table>';
  }
  const HDR_B = ['Q<sub>1</sub>', 'Q<sub>0</sub>', 'X'], SIGH_B = ['Q<sub>1</sub><sup>+</sup>', 'Q<sub>0</sub><sup>+</sup>'];
  const SUBS_B = ['J<sub>1</sub>', 'K<sub>1</sub>', 'J<sub>0</sub>', 'K<sub>0</sub>'];

  P.b1 = {
    titulo: 'Tabla de transición', max: 8, casillas: 16,
    enunciado: (d) => `<p>Diseña un contador <b>síncrono</b> de 2 bits (Q<sub>1</sub>, Q<sub>0</sub>) con flip-flops <b>JK</b> y una <b>entrada de control X</b>:</p>
      <div class="ex-func"><div>X = 0: cuenta ${cicloTex(d.A)}</div><div>X = 1: cuenta ${cicloTex(d.B)}</div></div>
      <p>(estados en decimal; cada ciclo se repite). Las tres variables de diseño son Q<sub>1</sub>, Q<sub>0</sub> y X: la tabla tiene 8 filas y los mapas serán de 3 variables.</p>
      <p>Completa el estado siguiente (Q<sub>1</sub><sup>+</sup>, Q<sub>0</sub><sup>+</sup>) de cada fila. Lo que completes se copia solo al paso siguiente.</p>`,
    pasos: () => [{ t: 'Tabla de transición', nota: 'Fila = Q₁ Q₀ X. Escribe el estado siguiente bit por bit (los 4 estados se usan: no hay X).',
      multi: { split3: true, hdr: HDR_B, presente: 'Q₁ Q₀ X', cols: SIGH_B },
      items: (() => { const o = []; for (let s = 0; s < 8; s++) for (let j = 0; j < 2; j++) o.push({ id: 't' + s + '_' + j, h: `Fila ${bin(s)}, ${SIGH_B[j]}`, tipo: 'bit', fila: s, col: j, bits: bin(s), sig: '', pts: 0.5, x: false }); return o; })() }],
    esperado: (d) => { const o = {}; for (let s = 0; s < 8; s++) for (let j = 0; j < 2; j++) o['t' + s + '_' + j] = String(d.sigOk[s][j]); return o; },
    final: (d) => [`<p>Con X = 0 se sigue el ciclo ${bits(d.A.join(' → '))} y con X = 1 el ciclo ${bits(d.B.join(' → '))}. Cada fila Q₁ Q₀ X toma el siguiente del ciclo que corresponde al valor de X.</p>`,
      '<p>' + [0, 1, 2, 3, 4, 5, 6, 7].map((s) => bits(bin(s)) + ' → ' + bits(d.sigOk[s].join(''))).join('; ') + '.</p>']
  };

  P.b2 = {
    titulo: 'Tabla de J y K', max: 12, casillas: 32,
    enunciado: (d, m) => `<p>Aquí está <b>tu tabla de transición</b> (lo que dejaste en blanco sigue con «?»). Completa J y K de cada flip-flop en las 8 filas con la tabla de excitación del JK (0→0: J=0, K=X; 0→1: J=1, K=X; 1→0: J=X, K=1; 1→1: J=X, K=0).</p>
      <div class="pd-tabla">${tablaTuyaB(m, false)}</div>`,
    pasos: (d, m) => [{ t: 'Tabla de J y K', nota: 'Cada fila se lee Q₁ Q₀ X → siguiente. Toca: ? → 1 → 0 → X.',
      multi: { split3: true, sigCol: true, hdr: HDR_B, sigH: SIGH_B, presente: 'Q₁ Q₀ X', grupo: 'Entradas J y K', cols: SUBS_B },
      items: (() => { const o = []; for (let s = 0; s < 8; s++) for (let e = 0; e < 4; e++) o.push({ id: 'j' + s + '_' + e, tipo: 'bit', fila: s, col: e, pts: 12 / 32, x: true, h: `Fila ${bin(s)}, ${SUBS_B[e]}`, bits: bin(s), sig: m.sigTxt[s] }); return o; })() }],
    esperado: (d, v, m) => { const o = {}; for (let s = 0; s < 8; s++) for (let e = 0; e < 4; e++) o['j' + s + '_' + e] = celda(m.filasOk[s][e]); return o; },
    final: (d, m) => ['<p>Con tu tabla de transición y la tabla de excitación del JK, bit por bit. Un siguiente en X da X en J y K.</p>',
      tablaTuyaB(Object.assign({}, m, { filasTxt: m.filasOk.map((f) => f.map(celda)) }), true)]
  };

  const PMB = [0.25, 0.5, 0.25];
  P.b3 = {
    titulo: 'Mapas de Karnaugh', max: 15, casillas: 12,
    enunciado: (d, m) => `<p>Esta es <b>tu tabla de J y K</b> (lo que dejaste en blanco sigue con «?»; en el mapa cuenta como X):</p><div class="pd-tabla">${tablaTuyaB(m, true)}</div>
      <p>Para cada entrada (J<sub>1</sub>, K<sub>1</sub>, J<sub>0</sub>, K<sub>0</sub>), en el mapa de las tres variables Q<sub>1</sub>, Q<sub>0</sub> y X:</p>
      <p>1) llena su mapa de Karnaugh con su columna;<br>2) marca tus grupos;<br>3) escribe la ecuación que corresponde a tus marcas.</p>`,
    pasos: (d, m) => [{ t: 'Mapas de J y K', mapas: true,
      items: [].concat(...RC.ENTS.b3.map((x, i) => ['L', 'E', 'M'].map((q, k) => ({
        id: q + i, tipo: 'mapa', sub: q, i, pts: (15 / 4) * PMB[k], h: `${x.nom}: ${q === 'L' ? 'mapa lleno' : q === 'E' ? 'ecuación correcta' : 'ecuación mínima'}`,
        txt: q === 'L' ? m.mapas[i].map(celda).join('') : M(x.tex + ' = ' + texEntK('b3', m.ok3[i])),
        mostrar: (v) => (q === 'L' ? (v['m' + i] || '—') : v['q' + i] ? M(x.tex + ' = ' + texEntK('b3', RC.decEnt(v['q' + i]))) : '—')
      })))) }],
    esperado: () => ({}),
    final: (d, m) => ['<p>Se llena cada mapa con su columna; se agrupan los 1 (y las X solo si agrandan un grupo) en rectángulos de 1, 2, 4 u 8 celdas, y cada grupo es el producto de las variables que no cambian dentro de él. Con tu tabla:</p>'].concat(RC.ENTS.b3.map((x, i) => '<p class="mono">' + M(x.tex + ' = ' + texEntK('b3', m.ok3[i])) + '</p>'))
  };

  // ============================================================
  // PROBLEMA 3 (g1): GRAFCET de 4 etapas a ecuaciones SR (un biestable SR por etapa)
  // ============================================================
  const basesG = {};
  const BAR = '̄';
  function condDe(tipo, x, y) {
    const nx = '\\overline{' + x + '}', ny = '\\overline{' + y + '}';
    const hx = x + BAR, hy = y + BAR;
    return [
      { tex: x, par: x, svg: x, alt: nx },
      { tex: nx, par: nx, svg: hx, alt: x },
      { tex: x + '\\cdot ' + y, par: x + '\\cdot ' + y, svg: x + '·' + y, alt: nx + '\\cdot ' + y },
      { tex: x + '\\cdot ' + ny, par: x + '\\cdot ' + ny, svg: x + '·' + hy, alt: x + '\\cdot ' + y },
      { tex: x + '+' + y, par: '(' + x + '+' + y + ')', svg: x + '+' + y, alt: x + '\\cdot ' + y }
    ][tipo];
  }
  function baseG(carnet) {
    if (basesG[carnet]) return basesG[carnet];
    const r = RC.rng(String(carnet) + '|' + SID + '|g');
    const S = ['a', 'b', 'c'];
    let conds;
    for (let t = 0; t < 60; t++) {
      conds = [0, 1, 2, 3].map(() => { const xs = RC.mezclar(r, S); return condDe(ent(r, 0, 4), xs[0], xs[1]); });
      if (new Set(conds.map((c) => c.tex)).size === 4) break;
    }
    return (basesG[carnet] = { conds });
  }
  const E = (k) => 'E_{' + k + '}';
  function opcionesDe(r, correcta, candidatos) {
    const out = [], vistos = new Set([correcta]);
    RC.mezclar(r, candidatos).forEach((c) => { if (!vistos.has(c) && out.length < 3) { vistos.add(c); out.push(c); } });
    return RC.mezclar(r, [{ t: correcta, ok: true }].concat(out.map((t) => ({ t, ok: false }))));
  }
  function itemsG(d) {
    const c = d.conds, o = [];
    const nm = ['E_{0}', 'E_{1}', 'E_{2}', 'E_{3}'];
    [1, 2, 3, 0].forEach((k, i) => {
      const prev = (k + 3) % 4, cc = c[prev]; // la transición que entra a k es la número «prev»
      const corr = E(prev) + '\\cdot ' + cc.par;
      const otra = c[(prev + 1 + ent(RC.rng(carnetDe(d) + '|g' + k), 0, 1)) % 4];
      o.push({ id: 's' + k, h: `Set (activar) de la etapa E<sub>${k}</sub>`, pts: 3, corr, cand: [E(k) + '\\cdot ' + cc.par, E(prev) + '\\cdot ' + otra.par, E(prev) + '+' + cc.tex, E(prev) + '\\cdot ' + condAlt(cc), E(prev), cc.par] });
    });
    [1, 2].forEach((k) => {
      o.push({ id: 'r' + k, h: `Reset (desactivar) de la etapa E<sub>${k}</sub>`, pts: 2, corr: E(k + 1), cand: [E(k - 1), E(k), E(k + 1) + '\\cdot ' + c[k].par, E(k + 2 > 3 ? 0 : k + 2), E(k - 1) + '\\cdot ' + c[k - 1].par] });
    });
    o.push({ id: 'z1', h: 'Salida A1 (activa en las etapas E<sub>1</sub> y E<sub>2</sub>)', pts: 2, corr: 'E_{1}+E_{2}', cand: ['E_{1}\\cdot E_{2}', 'E_{2}+E_{3}', 'E_{1}+E_{3}', 'E_{0}+E_{1}', 'E_{1}'] });
    o.push({ id: 'z2', h: 'Salida A2 (activa en las etapas E<sub>0</sub> y E<sub>3</sub>)', pts: 2, corr: 'E_{0}+E_{3}', cand: ['E_{0}\\cdot E_{3}', 'E_{1}+E_{2}', 'E_{0}+E_{2}', 'E_{3}', 'E_{0}+E_{1}'] });
    return o;
  }
  const carnetDe = (d) => d.carnet || '';
  function condAlt(cc) { return cc.alt.indexOf('+') >= 0 ? '(' + cc.alt + ')' : cc.alt; }
  function svgGrafcet(d) {
    const c = d.conds, W = 360, Hh = 60 + 4 * 84;
    const x0 = 130, caja = (k, y) => `<rect x="${x0 - 22}" y="${y}" width="44" height="30" fill="#fff" stroke="#222" stroke-width="2"/>` + (k === 0 ? `<rect x="${x0 - 27}" y="${y - 5}" width="54" height="40" fill="none" stroke="#222" stroke-width="2"/>` : '') + `<text x="${x0}" y="${y + 20}" text-anchor="middle" font-size="15" font-weight="700">E${k}</text>`;
    const tr = (y, txt) => `<line x1="${x0}" y1="${y - 8}" x2="${x0}" y2="${y + 8}" stroke="#222" stroke-width="2"/><line x1="${x0 - 9}" y1="${y}" x2="${x0 + 9}" y2="${y}" stroke="#222" stroke-width="3"/><text x="${x0 + 16}" y="${y + 5}" font-size="14">${txt}</text>`;
    const acc = (k, y, t) => `<line x1="${x0 + 22}" y1="${y + 15}" x2="${x0 + 90}" y2="${y + 15}" stroke="#222" stroke-width="1.5"/><rect x="${x0 + 90}" y="${y + 2}" width="64" height="26" fill="#fff" stroke="#222" stroke-width="1.5"/><text x="${x0 + 122}" y="${y + 20}" text-anchor="middle" font-size="14">${t}</text>`;
    const Y = [18, 102, 186, 270];
    let s = `<svg viewBox="0 0 ${W} ${Hh}" class="sg-grafcet" style="width:100%;max-width:380px;display:block;margin:6px auto" role="img" aria-label="GRAFCET de cuatro etapas">`;
    s += `<defs><marker id="sgp" markerWidth="8" markerHeight="8" refX="4" refY="7" orient="auto"><path d="M0,0 L4,8 L8,0 z" fill="#222"/></marker></defs>`;
    Y.forEach((y, k) => { s += caja(k, y); });
    for (let k = 0; k < 3; k++) { s += `<line x1="${x0}" y1="${Y[k] + 30}" x2="${x0}" y2="${Y[k + 1]}" stroke="#222" stroke-width="2"/>`; s += tr((Y[k] + 30 + Y[k + 1]) / 2, c[k].svg); }
    // retorno de E3 a E0 (condición del 4.º cambio)
    const yb = Y[3] + 30, yt = Y[0] - 5;
    s += `<polyline points="${x0},${yb} ${x0},${yb + 44} 32,${yb + 44} 32,${yt - 10} ${x0},${yt - 10} ${x0},${yt - 1}" fill="none" stroke="#222" stroke-width="2" marker-end="url(#sgp)"/>`;
    s += tr(yb + 22, c[3].svg);
    s += acc(1, Y[1], 'A1') + acc(2, Y[2], 'A1') + acc(0, Y[0], 'A2') + acc(3, Y[3], 'A2');
    return s + '</svg>';
  }
  P.g1 = {
    titulo: 'GRAFCET a ecuaciones SR', max: 20, casillas: 8,
    enunciado: (d) => `<p>Este GRAFCET tiene 4 etapas, tres sensores (a, b y c) y dos acciones (A1 y A2). Se implementa con <b>un biestable SR por etapa</b>:</p>
      ${svgGrafcet(d)}
      <p>El método es: una etapa se <b>activa (Set)</b> cuando la etapa anterior está activa y se cumple la receptividad de la transición que las une; se <b>desactiva (Reset)</b> cuando se activa la etapa siguiente; cada acción está activa en las etapas donde aparece. La barra sobre una letra indica «no» (por ejemplo, ${M('\\overline{b}')}) y E<sub>0</sub> es la etapa inicial.</p>
      <p>En cada casillero elige la ecuación correcta.</p>`,
    pasos: (d) => [{ t: 'Ecuaciones', items: itemsG(d).map((it) => ({ id: it.id, tipo: 'op', h: it.h, pts: it.pts })) }],
    esperado: () => ({}),
    opsDe: (d, id) => { const it = itemsG(d).find((x) => x.id === id); return opcionesDe(RC.rng(carnetDe(d) + '|' + SID + '|o|' + id), it.corr, it.cand); },
    final: (d) => ['<p>Set de cada etapa: etapa anterior por la receptividad de la transición que las une. Reset: la etapa siguiente. Salidas: la suma de las etapas donde aparece la acción.</p>',
      '<p>' + itemsG(d).map((it) => it.h.replace(/<[^>]+>/g, '') + ': ' + M(it.corr)).join('<br>') + '</p>']
  };

  // ============================================================
  // PROBLEMA 4 (q1): preguntas cortas de todo el semestre
  // ============================================================
  const basesQ = {};
  function baseQ(carnet) {
    if (basesQ[carnet]) return basesQ[carnet];
    const r = RC.rng(String(carnet) + '|' + SID + '|q');
    const q = {};
    // 1) contador asíncrono: frecuencia en la última salida
    q.n = ent(r, 4, 6); q.m = pick(r, [5, 10, 20, 25, 40]); q.fin = q.m * (1 << q.n);
    // 2) módulo por reset
    q.N = ent(r, 6, 13);
    // 3) registro de desplazamiento a la derecha
    for (let t = 0; t < 100; t++) {
      q.ini = [0, 1, 2, 3].map(() => ent(r, 0, 1)); q.ent = [0, 1, 2].map(() => ent(r, 0, 1));
      const ok = [q.ent[2], q.ent[1], q.ent[0], q.ini[0]].join('');
      const izq = [q.ini[1], q.ini[2], q.ini[3], q.ent[0]].join(''), dos = [q.ent[1], q.ent[0], q.ini[0], q.ini[1]].join(''), inv = [q.ent[0], q.ent[1], q.ent[2], q.ini[0]].join('');
      if (new Set([ok, izq, dos, inv]).size === 4) { q.sr = { ok, izq, dos, inv }; break; }
    }
    if (!q.sr) { q.ini = [1, 0, 1, 1]; q.ent = [1, 1, 0]; q.sr = { ok: '0111', izq: '0111'.split('').reverse().join(''), dos: '1110', inv: '1101' }; }
    // 4) JK como T o como D
    q.conv = r() < 0.5 ? 'T' : 'D';
    // 5) frecuencia máxima
    const S = pick(r, [20, 25, 40, 50]);
    let a, b, c, e2;
    for (let t = 0; t < 200; t++) { a = ent(r, 3, S / 2); b = ent(r, 2, S / 3); c = ent(r, 2, S / 3); e2 = S - a - b - c; if (e2 >= 2) break; }
    q.t = { cq: a, and: b, or: c, su: S - a - b - c, S }; q.fmax = 1000 / S;
    // 6) flip-flops mínimos para una secuencia con estados repetidos
    q.L = pick(r, [5, 6, 9, 10, 12]);
    const pool = [0, 1, 2, 3, 4, 5, 6, 7];
    q.sec = Array.from({ length: q.L }, () => pick(r, pool));
    if (new Set(q.sec).size === q.L) q.sec[q.L - 1] = q.sec[0];
    q.ffm = Math.ceil(Math.log2(q.L));
    // 7) decodificador 3:8 con salidas activas en bajo
    q.dec = ent(r, 0, 7);
    return (basesQ[carnet] = q);
  }
  const pot = (n) => String(1 << n);
  P.q1 = {
    titulo: 'Preguntas cortas', max: 15, casillas: 7,
    enunciado: () => `<p>Siete preguntas cortas de todo el semestre. Escribe el valor pedido (o elige la opción).</p>`,
    pasos: (d) => {
      const q = d.q;
      return [{ t: 'Preguntas', items: [
        { id: 'p1', h: `1) Un contador asíncrono (de rizado) de ${q.n} flip-flops recibe un reloj de ${q.fin} kHz. ¿Qué frecuencia, en kHz, sale del último flip-flop?`, pts: 2, tol: { abs: 0.01 } },
        { id: 'p2', h: `2) Un contador binario asíncrono ascendente de 4 flip-flops se pone en cero con una compuerta NAND apenas detecta el valor decimal ${q.N}. ¿Cuál es su módulo (cuántos estados distintos tiene el ciclo)?`, pts: 2, tol: { abs: 0.01 } },
        { id: 'p3', tipo: 'op', h: `3) Un registro de desplazamiento de 4 bits hacia la derecha (el bit nuevo entra por Q<sub>3</sub>, el de más a la izquierda) contiene Q<sub>3</sub>Q<sub>2</sub>Q<sub>1</sub>Q<sub>0</sub> = <b class="mono">${q.ini.join('')}</b>. La entrada serie vale, en los pulsos 1, 2 y 3, ${q.ent.map((x) => '<b>' + x + '</b>').join('; ')}. ¿Qué contiene tras 3 pulsos?`, pts: 2 },
        { id: 'p4', tipo: 'op', h: q.conv === 'T' ? '4) ¿Cómo se conecta un flip-flop JK para que funcione como flip-flop T?' : '4) ¿Cómo se conecta un flip-flop JK para que funcione como flip-flop D?', pts: 2 },
        { id: 'p5', h: `5) En un contador síncrono, la ruta más lenta pasa por un flip-flop (tiempo reloj a salida ${q.t.cq} ns), una compuerta AND (${q.t.and} ns), una OR (${q.t.or} ns) y llega al siguiente flip-flop con un tiempo de preparación (setup) de ${q.t.su} ns. ¿Cuál es la frecuencia máxima de reloj, en MHz?`, pts: 3, tol: { abs: 0.01 } },
        { id: 'p6', h: `6) Un contador síncrono debe recorrer en ciclo la secuencia de salidas ${q.sec.join(', ')} (${q.L} pasos, con salidas repetidas en pasos distintos). Cada paso es un estado interno distinto. ¿Cuántos flip-flops mínimos hacen falta?`, pts: 2, tol: { abs: 0.01 } },
        { id: 'p7', h: `7) Un decodificador 3 a 8 (salidas activas en bajo) está habilitado y recibe en sus entradas C B A el número ${q.dec} (en binario ${q.dec.toString(2).padStart(3, '0')}). ¿Cuál es el número de la única salida Y que queda en 0?`, pts: 2, tol: { abs: 0.01 } }] }];
    },
    esperado: (d) => ({ p1: d.q.m, p2: d.q.N, p5: d.q.fmax, p6: d.q.ffm, p7: d.q.dec }),
    opsDe: (d, id) => {
      const q = d.q, r = RC.rng(carnetDe(d) + '|' + SID + '|o|' + id);
      if (id === 'p3') return RC.mezclar(r, [{ h: '<span class="mono">' + q.sr.ok + '</span>', ok: true }, { h: '<span class="mono">' + q.sr.izq + '</span>', ok: false }, { h: '<span class="mono">' + q.sr.dos + '</span>', ok: false }, { h: '<span class="mono">' + q.sr.inv + '</span>', ok: false }]);
      const t = q.conv === 'T';
      return RC.mezclar(r, [
        { t: 'J = K = T', ok: t }, { t: 'J = D \\text{ y } K = \\overline{D}', ok: !t },
        { t: 'J = T \\text{ y } K = 0', ok: false }, { t: 'J = \\overline{T} \\text{ y } K = T', ok: false }].map((o, i) => (i === 3 ? o : o)));
    },
    final: (d) => { const q = d.q; return [
      `<p>1) ${q.fin} kHz ÷ ${pot(q.n)} = <b>${q.m} kHz</b> (cada flip-flop divide entre 2).</p>`,
      `<p>2) Cuando llega a ${q.N} se reinicia: cuenta de 0 a ${q.N - 1}; módulo <b>${q.N}</b>.</p>`,
      `<p>3) Tras 3 pulsos entran, en orden, ${q.ent.join(', ')}; el contenido es <b class="mono">${q.sr.ok}</b>.</p>`,
      `<p>4) T: J = K = T. D: J = D y K = D barra.</p>`,
      `<p>5) Periodo mínimo = ${q.t.cq} + ${q.t.and} + ${q.t.or} + ${q.t.su} = ${q.t.S} ns; f = 1000 / ${q.t.S} = <b>${RC.txt(q.fmax)} MHz</b>.</p>`,
      `<p>6) Con ${q.L} estados distintos se necesitan ⌈log₂ ${q.L}⌉ = <b>${q.ffm}</b> flip-flops.</p>`,
      `<p>7) Sale en bajo la salida Y<sub>${q.dec}</sub>.</p>`]; }
  };

  // ============================================================
  // ensamblado: pasos, datos, calificación, nota con arrastre
  // ============================================================
  RC.GRUPOS = [
    { t: 'Problema 1: analizar un contador dado', ks: ['a1', 'a2', 'a3'] },
    { t: 'Problema 2: diseño con entrada de control X', ks: ['b1', 'b2', 'b3'] },
    { t: 'Problema 3: GRAFCET a ecuaciones SR', ks: ['g1'] },
    { t: 'Problema 4: preguntas cortas', ks: ['q1'] }
  ];
  RC.PROB = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'g1', 'q1'];
  RC.CADENAS = [['a1', 'a2', 'a3'], ['b1', 'b2', 'b3']];
  RC.TAB = { a1: 'Paso 1', a2: 'Paso 2', a3: 'Paso 3', b1: 'Paso 1', b2: 'Paso 2', b3: 'Paso 3', g1: 'GRAFCET', q1: 'Cortas' };
  RC.TITULO = { a1: 'Problema 1, paso 1', a2: 'Problema 1, paso 2', a3: 'Problema 1, paso 3', b1: 'Problema 2, paso 1', b2: 'Problema 2, paso 2', b3: 'Problema 2, paso 3', g1: 'Problema 3', q1: 'Problema 4' };
  RC.MAX = Object.fromEntries(RC.PROB.map((k) => [k, P[k].max]));
  RC.NOMBRE = Object.fromEntries(RC.PROB.map((k) => [k, P[k].titulo]));
  RC.P = P;
  // los pasos reciben (d, m); m = lo derivado de las respuestas del propio estudiante
  Object.keys(P).forEach((k) => ['pasos', 'enunciado', 'final'].forEach((f) => { const g = P[k][f]; P[k][f] = (d, m) => g(d, m || d.mio); }));

  RC.datos = (k, carnet, car, est) => {
    let d, m = {};
    if (k[0] === 'a') { const b = baseA(carnet); m = derivarA(carnet, est); d = Object.assign({}, b, { noUsados: b.d.noUsados }); }
    else if (k[0] === 'b') { d = Object.assign({}, baseB(carnet)); m = derivarB(carnet, est); }
    else if (k === 'g1') d = Object.assign({}, baseG(carnet));
    else d = { q: baseQ(carnet) };
    d.carnet = String(carnet); d.prob = k; d.mio = m; d.op = {};
    P[k].pasos(d, m).forEach((ps) => ps.items.forEach((it) => {
      if (it.tipo !== 'op') return;
      d.op[it.id] = P[k].opsDe(d, it.id, m).map((o, i) => ({ ...o, ok: o.ok != null ? o.ok : i === 0 }));
    }));
    return d;
  };
  RC.items = (k, d) => P[k].pasos(d, d.mio).reduce((a, ps) => a.concat(ps.items), []);
  RC.casillas = (k) => P[k].casillas;
  RC.TOTAL_CASILLAS = RC.PROB.reduce((s, k) => s + RC.casillas(k), 0);

  RC.calificar = (k, d, vals) => {
    vals = vals || {};
    const items = RC.items(k, d), esp = P[k].esperado(d, vals, d.mio), m = d.mio, cel = {};
    let pts = 0;
    items.forEach((it) => {
      const v = vals[it.id], vacio = v == null || String(v).trim() === '';
      let r, exp;
      if (it.tipo === 'op') {
        exp = d.op[it.id].findIndex((o) => o.ok);
        r = vacio ? 'vacio' : Number(v) === exp ? 'ok' : 'mal';
      } else if (it.tipo === 'mapa') {
        const mv = vals['m' + it.i], qv = vals['q' + it.i], col = m.mapas[it.i], e = RC.decEnt(qv);
        exp = it.txt;
        const tam = (x) => (x.c === 0 || x.c === 1 ? [0, x.c] : [x.p.filter((g) => g.length).length, x.p.reduce((a, g) => a + g.length, 0)]);
        const mn = tam(m.ok3[it.i]);
        if (it.sub === 'L') r = mv == null ? 'vacio' : RC.decMapa(mv).every((x, s2) => x === col[s2]) ? 'ok' : 'mal';
        else if (!e) r = 'vacio';
        else if (!CT.entCumple(3, e, col)) r = 'mal';
        else if (it.sub === 'E') r = 'ok';
        else { const t = tam(e); r = t[0] === mn[0] && t[1] === mn[1] ? 'ok' : 'mal'; }
      } else if (it.tipo === 'bit') {
        const eo = esp[it.id], s = vacio ? '' : String(v).trim().toUpperCase();
        exp = String(eo); r = vacio ? 'vacio' : s === exp ? 'ok' : 'mal';
      } else {
        const lista = [].concat(esp[it.id]), q = RC.leer(v);
        exp = lista[0];
        r = q.vacio ? 'vacio' : q.invalido ? 'mal' : lista.some((e) => RC.cerca(q.v, e, it.tol)) ? 'ok' : 'mal';
      }
      cel[it.id] = { r, exp, pts: r === 'ok' ? it.pts : 0, max: it.pts };
      pts += cel[it.id].pts;
    });
    return { pts: Math.round(pts * 100) / 100, max: RC.MAX[k], cel };
  };

  // nota con arrastre: cada paso de una cadena se multiplica por el factor acumulado de los pasos anteriores
  RC.nota = (carnet, est) => {
    const res = {};
    RC.PROB.forEach((k) => { res[k] = RC.calificar(k, RC.datos(k, carnet, '', est), vv(est, k)); res[k].bruto = res[k].pts; res[k].fac = 1; });
    RC.CADENAS.forEach((cad) => {
      let f = 1;
      cad.forEach((k) => {
        const r = res[k];
        r.fac = f;
        if (f < 1) { r.pts = Math.round(r.bruto * f * 100) / 100; Object.keys(r.cel).forEach((id) => { r.cel[id] = Object.assign({}, r.cel[id], { pts: r.cel[id].pts * f }); }); }
        f *= Math.max(0, 1 - KARR * (1 - r.bruto / r.max));
      });
    });
    const total = RC.PROB.reduce((a, k) => a + res[k].pts, 0);
    return { total: Math.round(total * 100) / 100, res };
  };
  RC.avance = (est) => {
    let n = 0;
    RC.PROB.forEach((k) => { const v = vv(est, k); n += Object.keys(v).filter((id) => v[id] !== '' && v[id] != null).length; });
    return Math.min(100, Math.round((100 * n) / RC.TOTAL_CASILLAS));
  };
  RC.firma = (est) => {
    const s = JSON.stringify(RC.PROB.map((k) => vv(est, k)));
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };
})();
