// ============================================================
// Métodos Numéricos · Mini proyectos para casa (regla y cronómetro)
// Cada estudiante hace 2 proyectos (experimentos distintos) con métodos distintos.
// Aquí están los modelos, los métodos y la revisión automática con los datos del propio estudiante.
// ============================================================
(function () {
  const CM = {};
  const num = (v) => {
    const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isNaN(n) ? null : n;
  };
  CM.num = num;
  CM.N = 5; // filas de iteración por método
  CM.VOLUMEN_VASO = 150; // ml

  // ---------- Modelos ----------
  CM.vasoV = (h, D, d, H) => {
    const r0 = d / 2;
    const r1 = r0 + ((D - d) / 2) * (h / H);
    return (Math.PI * h / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
  };
  CM.penduloTeta = (L, x) => Math.atan(x / L);
  CM.penduloT = (L, g, teta) => 2 * Math.PI * Math.sqrt(L / g) * (1 + (teta * teta) / 16);
  CM.g = (t, tau) => t - tau * (1 - Math.exp(-t / tau));
  CM.caidaF = (tau, H1, t1, H2, t2) => H1 * CM.g(t2, tau) - H2 * CM.g(t1, tau);

  // ---------- Métodos: qué se pide y cómo se llenan las casillas ----------
  CM.METODOS = {
    biseccion: {
      t: 'Bisección',
      que: 'Partes el intervalo por la mitad en cada paso. Calculas el punto medio x_r, el valor de la función en ese punto, y decides qué extremo (a o b) se reemplaza: el que tiene el mismo signo que f(x_r).'
    },
    falsa: {
      t: 'Falsa posición',
      que: 'En lugar del punto medio, trazas una recta entre los dos extremos y tomas el punto donde esa recta corta el eje. Después reemplazas el extremo que tiene el mismo signo que f(x_r).'
    },
    newton: {
      t: 'Newton-Raphson',
      que: 'Partes de un punto x_n y usas la recta tangente: x_(n+1) = x_n − f(x_n) / f′(x_n). Necesitas la derivada f′: calcúlala tú a mano y escríbela en la casilla.'
    },
    secante: {
      t: 'Secante',
      que: 'Como Newton, pero la pendiente se aproxima con los dos últimos puntos: x_(n+1) = x_n − f(x_n)·(x_n − x_(n−1)) / (f(x_n) − f(x_(n−1))). No necesitas derivar. Empiezas con los extremos del intervalo.'
    }
  };

  // Columnas de cada método. "fijo" = dato que ya viene del paso anterior (no se califica).
  CM.COLS = {
    biseccion: [
      { k: 'x', t: 'x_r (punto medio)' },
      { k: 'fx', t: 'f(x_r)' },
      { k: 'rep', t: '¿Qué extremo cambia? (a o b)', sel: true }
    ],
    falsa: [
      { k: 'x', t: 'x_r (corte de la recta)' },
      { k: 'fx', t: 'f(x_r)' },
      { k: 'rep', t: '¿Qué extremo cambia? (a o b)', sel: true }
    ],
    newton: [
      { k: 'xn', t: 'x_n (dato de la fila anterior)', fijo: true },
      { k: 'fx', t: 'f(x_n)' },
      { k: 'dfx', t: "f′(x_n)" },
      { k: 'x', t: 'x_(n+1)' }
    ],
    secante: [
      { k: 'xa', t: 'x_(n−1) (dato)', fijo: true },
      { k: 'xb', t: 'x_n (dato)', fijo: true },
      { k: 'x', t: 'x_(n+1)' },
      { k: 'fx', t: 'f(x_(n+1))' }
    ]
  };
  CM.TOL = { x: 0.003, fx: 0.003, dfx: 0.01 };

  // ---------- Experimentos ----------
  CM.EXP = {
    vaso: {
      titulo: 'El vaso cónico',
      material: 'Una regla, un vaso más ancho arriba que abajo (de plástico o vidrio) y una botella de 500 ml o un envase de volumen conocido.',
      pasos: [
        'Mide con la regla el diámetro de arriba, el de abajo y la altura del vaso (en cm).',
        'Vierte 150 ml de agua en el vaso dos veces (con el envase de volumen conocido) y mide con la regla la altura del agua en cada vez (en cm).',
        'Con tu método calcula a qué altura h (cm) el vaso tiene exactamente 150 ml. Esa es tu respuesta final.'
      ],
      campos: [
        { k: 'D', t: 'Diámetro de arriba (cm)' },
        { k: 'd', t: 'Diámetro de abajo (cm)' },
        { k: 'H', t: 'Altura del vaso (cm)' },
        { k: 'hm1', t: 'Altura medida del agua, 1.ª vez (cm)' },
        { k: 'hm2', t: 'Altura medida del agua, 2.ª vez (cm)' }
      ],
      respuesta: 'Altura h (cm) para 150 ml',
      comparar: 'Error relativo entre tu altura calculada y la medida promedio (%)',
      errorTexto: 'Error = |altura medida promedio − h| / h × 100',
      prep(d) {
        return {
          lo: 0, hi: d.H, log: false,
          fn: (x) => CM.vasoV(x, d.D, d.d, d.H) - CM.VOLUMEN_VASO,
          hm: (d.hm1 + d.hm2) / 2
        };
      },
      error(d, res, P) { return Math.abs(P.hm - res) / res * 100; }
    },
    pendulo: {
      titulo: 'El péndulo',
      material: 'Una cuerda, una tuerca o piedra atada, una regla y el cronómetro del celular.',
      pasos: [
        'Mide la longitud de la cuerda hasta el centro de la tuerca (en m).',
        'Separa la tuerca de la vertical y, con la regla, mide cuánto se desplazó horizontalmente al soltarla (en m).',
        'Mide con el cronómetro el tiempo de 10 oscilaciones completas, tres veces.',
        'Con tu método busca el valor de g (m/s²) que cumple la ecuación del periodo con amplitud. Esa es tu respuesta final.'
      ],
      campos: [
        { k: 'L', t: 'Longitud de la cuerda L (m)' },
        { k: 'x', t: 'Desplazamiento horizontal al soltar x (m)' },
        { k: 'T1', t: 'Tiempo de 10 oscilaciones, 1.ª vez (s)' },
        { k: 'T2', t: 'Tiempo de 10 oscilaciones, 2.ª vez (s)' },
        { k: 'T3', t: 'Tiempo de 10 oscilaciones, 3.ª vez (s)' }
      ],
      respuesta: 'Valor de g (m/s²)',
      comparar: 'Error relativo frente a g = 9,8 m/s² (%)',
      errorTexto: 'Error = |g − 9,8| / 9,8 × 100',
      prep(d) {
        const teta = CM.penduloTeta(d.L, d.x);
        const Tm = (d.T1 + d.T2 + d.T3) / 30; // periodo promedio (s)
        return {
          lo: 0.5, hi: 60, log: true,
          fn: (g) => CM.penduloT(d.L, g, teta) - Tm,
          hm: null
        };
      },
      error(d, res) { return Math.abs(res - 9.8) / 9.8 * 100; }
    },
    caida: {
      titulo: 'La caída con resistencia del aire',
      material: 'Una hoja de papel hecha bola o una tapa de plástico, una regla y el cronómetro del celular.',
      pasos: [
        'Suelta el objeto desde una altura H1 (m) medida con la regla y mide el tiempo de caída t1 (s). Repite 3 veces y usa el promedio.',
        'Repite con otra altura H2 (m) y su tiempo t2 (s), también con 3 repeticiones y promedio.',
        'Con tu método busca el tiempo característico τ (s) que hace que las dos caídas tengan la misma velocidad terminal. Esa es tu respuesta final.'
      ],
      campos: [
        { k: 'H1', t: 'Altura H1 (m)' },
        { k: 't1', t: 'Tiempo promedio de caída t1 (s)' },
        { k: 'H2', t: 'Altura H2 (m)' },
        { k: 't2', t: 'Tiempo promedio de caída t2 (s)' }
      ],
      respuesta: 'Valor de τ (s)',
      comparar: 'Diferencia entre H1/t1 y la velocidad terminal con resistencia (%)',
      errorTexto: 'Diferencia = |H1/t1 − v_t| / v_t × 100, con v_t = H1 / g(t1, τ)',
      prep(d) {
        return {
          lo: 0.01, hi: 10, log: true,
          fn: (tau) => CM.caidaF(tau, d.H1, d.t1, d.H2, d.t2),
          hm: null
        };
      },
      error(d, res) {
        const vNaive = d.H1 / d.t1;
        const vFit = d.H1 / CM.g(d.t1, res);
        return Math.abs(vNaive - vFit) / vFit * 100;
      }
    }
  };

  // ---------- Intervalo inicial: primer cambio de signo que encuentra con los datos del estudiante ----------
  CM.intervalo = (fn, lo, hi, log) => {
    const M = 3000;
    let px = null, pf = null;
    for (let i = 0; i <= M; i++) {
      const x = log ? lo * Math.pow(hi / lo, i / M) : lo + (hi - lo) * i / M;
      const f = fn(x);
      if (!isFinite(f)) { px = null; pf = null; continue; }
      if (pf !== null && pf * f <= 0) return [px, x];
      px = x; pf = f;
    }
    return null;
  };

  // Raíz exacta dentro de un intervalo con cambio de signo (bisección fina)
  CM.raiz = (fn, a, b) => {
    let fa = fn(a);
    for (let i = 0; i < 100; i++) {
      const m = (a + b) / 2, fm = fn(m);
      if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
    }
    return (a + b) / 2;
  };

  // ---------- Filas correctas (con los números del propio estudiante) ----------
  CM.simular = (met, fn, a0, b0) => {
    const rows = [];
    let a = a0, b = b0;
    if (met === 'biseccion' || met === 'falsa') {
      for (let k = 0; k < CM.N; k++) {
        const fa = fn(a), fb = fn(b);
        const x = met === 'biseccion' ? (a + b) / 2 : (fb === fa ? b : b - fb * (b - a) / (fb - fa));
        const fx = fn(x);
        const rep = fa * fx < 0 ? 'b' : 'a';
        rows.push({ x, fx, rep, a, b });
        if (rep === 'b') b = x; else a = x;
      }
    } else if (met === 'newton') {
      let xn = (a + b) / 2;
      for (let k = 0; k < CM.N; k++) {
        const fx = fn(xn);
        const h = 1e-6 * Math.max(1, Math.abs(xn));
        const dfx = (fn(xn + h) - fn(xn - h)) / (2 * h);
        const x = (fx === 0 || dfx === 0) ? xn : xn - fx / dfx;
        rows.push({ xn, fx, dfx, x });
        xn = x;
      }
    } else if (met === 'secante') {
      let x0 = a, x1 = b;
      for (let k = 0; k < CM.N; k++) {
        const f0 = fn(x0), f1 = fn(x1);
        const x = (f1 === f0) ? x1 : x1 - f1 * (x1 - x0) / (f1 - f0);
        const fx = fn(x);
        rows.push({ xa: x0, xb: x1, x, fx });
        x0 = x1; x1 = x;
      }
    }
    return rows.filter((r) => Object.values(r).every((v) => typeof v !== 'number' || isFinite(v)));
  };

  const cerca = (v, e, tol) => v !== null && isFinite(v) && Math.abs(v - e) <= tol * Math.max(1, Math.abs(e));

  // Filas en las que el estudiante escribió algo (sin contar ε_a). Mínimo exigido: 3.
  CM.MIN_FILAS = 3;
  CM.filasLlenas = (rows) => (rows || []).filter((r) => r && Object.keys(r).some((k) => k !== 'eps' && r[k] !== '' && r[k] !== undefined && r[k] !== null)).length;

  // ---------- Revisión de un proyecto ----------
  // rows: filas que escribió el estudiante (valores numéricos o 'a'/'b')
  CM.revisar = (expKey, met, d, rows, res, err) => {
    const E = CM.EXP[expKey];
    const campos = E.campos.map((c) => num(d[c.k]));
    const datosOk = campos.every((v) => v !== null && v > 0);
    const out = { datos: datosOk ? 5 : 0, iter: 0, resp: 0, comp: 0, total: 0, intervalo: null, detalle: [], rows: [] };
    if (!datosOk) { out.detalle.push('Faltan datos o hay valores que no son positivos.'); return out; }

    const P = E.prep(d);
    const I = CM.intervalo(P.fn, P.lo, P.hi, P.log);
    if (!I) {
      out.detalle.push('Con tus medidas no encuentro un cambio de signo. Revisa las medidas: el método no puede empezar.');
      return out;
    }
    out.intervalo = I;
    out.llenas = CM.filasLlenas(rows);
    if (out.llenas < CM.MIN_FILAS) out.detalle.push('Llena al menos ' + CM.MIN_FILAS + ' filas de iteración (tienes ' + out.llenas + ').');
    const exp = CM.simular(met, P.fn, I[0], I[1]);
    const cols = CM.COLS[met].filter((c) => !c.fijo);
    let ok = 0, total = 0;
    exp.forEach((fila, k) => {
      const est = (rows && rows[k]) || {};
      const marcas = [];
      cols.forEach((c) => {
        total++;
        let bien;
        if (c.sel) bien = est[c.k] === fila[c.k];
        else if (c.k === 'dfx') bien = cerca(num(est[c.k]), fila[c.k], CM.TOL.dfx);
        else bien = cerca(num(est[c.k]), fila[c.k], CM.TOL[c.k] || 0.003);
        if (bien) ok++; else marcas.push(c.t);
      });
      if (k >= 1) {
        total++;
        const eEps = Math.abs(fila.x - exp[k - 1].x) / Math.abs(fila.x) * 100;
        const bienEps = num(est.eps) !== null && Math.abs(num(est.eps) - eEps) <= 0.05;
        if (bienEps) ok++; else marcas.push('ε_a');
      }
      out.rows.push({ k: k + 1, bien: marcas.length === 0, marcas });
      if (marcas.length) out.detalle.push('Fila ' + (k + 1) + ': revisa ' + marcas.join(', ') + '.');
    });
    out.iter = total ? Math.round(10 * ok / total) : 0;

    // respuesta final: la raíz con sus números (bisección fina) y la de el estudiante, con 0,2 % de diferencia
    const rExacta = CM.raiz(P.fn, I[0], I[1]);
    const resOk = res !== null && Math.abs(res - rExacta) <= 0.002 * Math.max(1, Math.abs(rExacta));
    out.resp = resOk ? 8 : 0;
    if (!resOk) out.detalle.push('Tu respuesta final no coincide con la raíz de tus medidas (revisa el cálculo del paso final).');

    // comparación
    if (resOk && err !== null) {
      const esperado = E.error(d, res, P);
      out.comp = Math.abs(err - esperado) <= 0.5 ? 7 : 0;
      if (!out.comp) out.detalle.push('El error relativo no coincide con tus números (revisa el cálculo).');
    }
    out.total = out.datos + out.iter + out.resp + out.comp;
    return out;
  };

  window.CASA = CM;
})();
