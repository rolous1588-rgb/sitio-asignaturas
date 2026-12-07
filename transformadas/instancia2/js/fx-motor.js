// ============================================================
// Transformadas · Examen de segunda instancia por celular (07/12/2026) — motor del examen (espacio RC)
// Copia del motor del examen final (final/js/fx-motor.js). Decisiones del docente (07/12): 60 minutos, con formulario en
// papel y con la convolución. 7 problemas (100 = 50 + 50), datos por carnet (semilla = C.U. + «|2i»):
//   Laplace (fx-laplace.js de esta carpeta, con versiones nuevas): P1 polo repetido (15); P2 raíces complejas (15);
//     P3 convolución (20).
//   Fourier (fx-fourier.js): P4 lee tu señal, por carrera (10); P5 coeficientes: triangular o cuadrada según el carnet
//     (15); P6 reconocer sin integrar (10); P7 ¿de quién es este espectro? (15).
// Los problemas de Fourier no repiten ningún dato de los 31 exámenes del final, cuyas soluciones ya se publicaron
// (USADOS: huellas de esos datos; si coincide, se sortea otra versión).
// Mismo API que el motor del final (RC.PROB, MAX, TITULO, NOMBRE, P, datos, items, calificar, nota, avance, firma, tex),
// así sirven la página del estudiante y el panel. Cada casilla vale completo si está bien (±2 %, con los números del
// propio estudiante cuando depende de otra) y 0 si no.
// ============================================================
(function () {
  const LP = window.LP, FR = window.FR;
  const RC = (window.RC = {});
  const SEM = (carnet) => String(carnet) + '|2i';

  // pts: null = los puntajes propios del problema (los de Laplace ya suman 15, 15 y 20)
  const DEF = {
    p1: { M: LP, k: 'p1', max: 15, nombre: 'Polo repetido', pts: null },
    p2: { M: LP, k: 'p2', max: 15, nombre: 'Raíces complejas', pts: null },
    p3: { M: LP, k: 'p3', max: 20, nombre: 'Convolución', pts: null },
    p4: { M: FR, k: 'p1', max: 10, nombre: 'Lee tu señal', pts: { T: 2, f: 2, w: 2, a0: 2, f3: 2 } },
    p5: { M: FR, k: null, max: 15, nombre: 'Coeficientes', pts: { a0: 3, a1: 3, a2: 3, a3: 3, b1: 3, b3: 3 } },
    p6: { M: FR, k: 'p3', max: 10, nombre: 'Reconocer sin integrar', pts: { sim: 2, cos: 2, sen: 2, arm: 2, a0: 2 } },
    p7: { M: FR, k: 'p4', max: 15, nombre: '¿De quién es este espectro?', pts: { A: 4, B: 4, C: 3.5, D: 3.5 } }
  };
  RC.PROB = Object.keys(DEF);
  RC.MAX = Object.fromEntries(RC.PROB.map((p) => [p, DEF[p].max]));
  RC.TITULO = Object.fromEntries(RC.PROB.map((p, i) => [p, 'P' + (i + 1)]));
  RC.NOMBRE = Object.fromEntries(RC.PROB.map((p) => [p, DEF[p].nombre]));
  RC.tex = (x) => LP.tex(x);
  RC.txt = (x) => LP.txt(x);
  RC.leer = (s) => LP.leer(s);
  RC.etTxt = (it) => `\\(${it.et}\\)`;
  RC.opTxt = (o) => `\\(${o.t}\\)`;

  // huellas de los datos de Fourier del examen final (30/11/2026, 30 oficiales + 1 rezagado), por problema del motor FR
  const USADOS = {"p1":["147grnh","14ffygy","177cneh","1bwm8xe","1fd6mul","1ftelii","1g4ssas","1h0xeb4","1iddknw","1mbar5d","1q7bc3v","1rneron","1rwzkjx","5fsvjm","5o47l0","82ln8f","9x2cdx","a0hvqc","c54opu","dcbvf8","iew86p","ja5gw6","lcw3fu","li53ia","n6fler","nbkuf1","ty910h","v0yrvn","x54wb3"],"p2":["121rlua","1csb6fz","1fbkur7","1oph9vc","1rx9smn","1u1ouhp","62ot13","6z5d7y","ea2olq","ems3sv","ndd30o","ttp42l","us3fy9","ytbkdi"],"p3":["13m06j7","14yq62d","17e61wq","19ite3a","1evsw2a","1h9tqdm","1nvvvd3","1r2g85z","1we25qz","1xch76","1y3lbih","1yos54u","2gy78r","3q5zes","6ium75","8azsxk","bxcj01","c4rwj0","cgvbn7","gd7h61","iulcbw","j2dwll","p9f54d","pmn2oq","qu80ve","srac5i","swkcgb","w3spee","xvolug"],"p4":["12ujmih","14rrf84","14ux563","16bnsc","16q5bs6","189cf9s","1cjtfhm","1f1mhib","1qymq0t","1s0dl4y","31iic7","44cuo","6glhbe","7vxw4d","ar2edc","bhsqu","eyo3j2","fpsj6","gat5v1","gjx24j","h4ld2u","ih2wrk","k1f8jr","rie73f","swogf9","syxsug","u9s2ap","wir1be","wxz9p8","y51i7w","yb87dr"],"p2c":["14l0ao9","160tnvj","19qw7t4","1pbl4b9","1tdlk8e","2sen8w","a327z8","gd1phe","pvktfr","uc6qgm","v1nv9l","vaf4tm","vafj2"]};
  RC.huella = (d) => { const { op, ...r } = d; const s = JSON.stringify(r); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  RC.usado = (d) => (USADOS[d.prob] || []).includes(RC.huella(d));

  // P5: triangular (p2) o cuadrada (p2c), fijo por carnet
  const claveDe = (p, carnet) => DEF[p].k || (FR.rng(SEM(carnet) + '|cual')() < 0.5 ? 'p2' : 'p2c');
  RC.datos = (p, carnet, car) => {
    const D = DEF[p], k = claveDe(p, carnet);
    let d;
    for (let n = 0; n < 40; n++) {
      d = D.M.datos(k, SEM(carnet) + (n ? '|otra' + n : ''), car);
      if (D.M !== FR || !RC.usado(d)) break;
    }
    return d;
  };
  // el problema real del motor: lo dice el propio dato (d.prob)
  const real = (p, d) => DEF[p].M.P[d.prob];
  const ptsDe = (p, it) => (DEF[p].pts ? DEF[p].pts[it.id] : it.pts);
  RC.P = Object.fromEntries(RC.PROB.map((p) => [p, {
    titulo: DEF[p].nombre,
    enunciado: (d) => real(p, d).enunciado(d),
    pasos: (d) => real(p, d).pasos(d).map((ps) => Object.assign({}, ps, { items: ps.items.map((it) => Object.assign({}, it, { pts: ptsDe(p, it) })) })),
    final: (d) => real(p, d).final(d)
  }]));
  RC.items = (p, d) => RC.P[p].pasos(d).reduce((a, ps) => a.concat(ps.items), []);
  RC.casillas = (p) => RC.items(p, RC.datos(p, 'x', '')).length;
  RC.TOTAL_CASILLAS = RC.PROB.reduce((s, p) => s + RC.casillas(p), 0);

  // calificación de un problema con el motor original; cada casilla bien vale su puntaje
  RC.calificar = (p, d, vals) => {
    const r = DEF[p].M.calificar(d.prob, d, vals || {});
    const cel = {};
    let pts = 0;
    RC.items(p, d).forEach((it) => {
      const c = r.cel[it.id];
      cel[it.id] = { r: c.r, exp: c.exp, pts: c.r === 'ok' ? it.pts : 0, max: it.pts };
      pts += cel[it.id].pts;
    });
    return { pts: Math.round(pts * 100) / 100, max: DEF[p].max, cel };
  };
  RC.nota = (carnet, est, car) => {
    const res = {};
    let total = 0;
    RC.PROB.forEach((p) => { res[p] = RC.calificar(p, RC.datos(p, carnet, car), (est && est[p] && est[p].vals) || {}); total += res[p].pts; });
    return { total: Math.round(total * 100) / 100, res };
  };
  RC.avance = (est) => {
    let n = 0;
    RC.PROB.forEach((p) => { const v = (est && est[p] && est[p].vals) || {}; n += Object.keys(v).filter((id) => v[id] !== '' && v[id] != null).length; });
    return Math.min(100, Math.round((100 * n) / RC.TOTAL_CASILLAS));
  };
  RC.firma = (est) => {
    const s = JSON.stringify(RC.PROB.map((p) => (est && est[p] && est[p].vals) || {}));
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  };
  // para las pruebas: respuestas correctas de un carnet
  RC.perfectas = (carnet, car) => Object.fromEntries(RC.PROB.map((p) => {
    const d = RC.datos(p, carnet, car), e = real(p, d).esperado(d, () => undefined), v = {};
    RC.items(p, d).forEach((it) => { v[it.id] = it.tipo === 'op' ? String(d.op[it.id].findIndex((o) => o.ok)) : RC.txt(e[it.id]); });
    return [p, { vals: v }];
  }));
})();
