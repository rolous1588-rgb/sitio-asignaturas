// ============================================================
// Transformadas · Examen final por celular (30/11/2026) — motor del examen (espacio RC)
// Reúne 8 problemas de los motores LP (Laplace, fx-laplace.js) y FR (Fourier, fx-fourier.js), los mismos tipos que la
// práctica para el final, con datos por carnet (semilla = C.U. + «|final») y puntajes nuevos (100 = 50 + 50):
//   P1 polo repetido (10); P2 raíces complejas (10); P3 sistema de dos EDO (15); P4 EDO con un pulso (15);
//   P5 lee tu señal (10, por carrera); P6 coeficientes: triangular o cuadrada según el carnet (15);
//   P7 reconocer sin integrar (10); P8 ¿de quién es este espectro? (15).
// Mismo API que el motor del 2.º parcial (RC.PROB, MAX, TITULO, NOMBRE, P, datos, items, calificar, nota, avance, firma,
// tex), así sirven la página del estudiante y el panel. Cada casilla vale completo si está bien (±2 %, con los números
// del propio estudiante cuando depende de otra) y 0 si no.
// ============================================================
(function () {
  const LP = window.LP, FR = window.FR;
  const RC = (window.RC = {});
  const SEM = (carnet) => String(carnet) + '|final';

  const DEF = {
    p1: { M: LP, k: 'p1', max: 10, nombre: 'Polo repetido', pts: { A: 2, B: 2, C: 2, k1: 1, k2: 1, k3: 1, k4: 1 } },
    p2: { M: LP, k: 'p2', max: 10, nombre: 'Raíces complejas', pts: { k1: 1.5, k2: 2, k3: 1.5, k4: 1.5, k5: 1.5, k6: 2 } },
    p3: { M: LP, k: 'p4', max: 15, nombre: 'Sistema de dos EDO', pts: { k1: 2, k2: 2, k3: 1, k4: 1, k5: 2, k6: 2, k7: 1, k8: 1, k9: 1.5, k10: 1.5 } },
    p4: { M: LP, k: 'p5', max: 15, nombre: 'EDO con un pulso', pts: { f: 2.5, F: 2.5, k1: 1, k2: 1, k3: 1, k4: 1, k5: 2, k6: 2, k7: 2 } },
    p5: { M: FR, k: 'p1', max: 10, nombre: 'Lee tu señal', pts: { T: 2, f: 2, w: 2, a0: 2, f3: 2 } },
    p6: { M: FR, k: null, max: 15, nombre: 'Coeficientes', pts: { a0: 3, a1: 3, a2: 3, a3: 3, b1: 3, b3: 3 } },
    p7: { M: FR, k: 'p3', max: 10, nombre: 'Reconocer sin integrar', pts: { sim: 2, cos: 2, sen: 2, arm: 2, a0: 2 } },
    p8: { M: FR, k: 'p4', max: 15, nombre: '¿De quién es este espectro?', pts: { A: 4, B: 4, C: 3.5, D: 3.5 } }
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

  // P6: triangular (p2) o cuadrada (p2c), fijo por carnet
  const claveDe = (p, carnet) => DEF[p].k || (FR.rng(SEM(carnet) + '|cual')() < 0.5 ? 'p2' : 'p2c');
  RC.datos = (p, carnet, car) => {
    const D = DEF[p], k = claveDe(p, carnet);
    const d = D.M.datos(k, SEM(carnet), car);
    return d;
  };
  // el problema real del motor: lo dice el propio dato (d.prob)
  const real = (p, d) => DEF[p].M.P[d.prob];
  RC.P = Object.fromEntries(RC.PROB.map((p) => [p, {
    titulo: DEF[p].nombre,
    enunciado: (d) => real(p, d).enunciado(d),
    pasos: (d) => real(p, d).pasos(d).map((ps) => Object.assign({}, ps, { items: ps.items.map((it) => Object.assign({}, it, { pts: DEF[p].pts[it.id] })) })),
    final: (d) => real(p, d).final(d)
  }]));
  RC.items = (p, d) => RC.P[p].pasos(d).reduce((a, ps) => a.concat(ps.items), []);
  RC.casillas = (p) => RC.items(p, RC.datos(p, 'x', '')).length;
  RC.TOTAL_CASILLAS = RC.PROB.reduce((s, p) => s + RC.casillas(p), 0);

  // calificación de un problema con el motor original; cada casilla bien vale su puntaje nuevo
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
