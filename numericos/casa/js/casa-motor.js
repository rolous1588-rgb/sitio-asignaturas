// ============================================================
// Métodos Numéricos · Mini proyecto para casa (experimento con regla y cronómetro)
// Modelos de los tres experimentos y revisión automática con los datos del propio estudiante.
// El método numérico lo elige cada estudiante; aquí solo se verifica su respuesta final.
// ============================================================
(function () {
  const CM = {};

  // Vaso cónico: volumen (cm³ = ml) hasta la altura h, con diámetros D (arriba) y d (abajo) y altura H
  CM.vasoV = (h, D, d, H) => {
    const r0 = d / 2;
    const r1 = r0 + ((D - d) / 2) * (h / H);
    return (Math.PI * h / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
  };
  CM.VOLUMEN_VASO = 150; // ml, igual para todos

  // Péndulo: T = 2π·√(L/g)·(1 + θ²/16), con θ = arctan(x/L)
  CM.penduloTeta = (L, x) => Math.atan(x / L);
  CM.penduloT = (L, g, teta) => 2 * Math.PI * Math.sqrt(L / g) * (1 + (teta * teta) / 16);

  // Caída con resistencia: x(t) = v·[t − τ(1 − e^(−t/τ))]
  CM.g = (t, tau) => t - tau * (1 - Math.exp(-t / tau));
  // Dos caídas con la misma velocidad terminal: H1/g(t1,τ) = H2/g(t2,τ)
  CM.caidaF = (tau, H1, t1, H2, t2) => H1 * CM.g(t2, tau) - H2 * CM.g(t1, tau);

  const num = (v) => {
    const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isNaN(n) ? null : n;
  };
  CM.num = num;

  // Experimentos: campos a llenar y revisión automática (60 puntos; 40 los pone el docente)
  CM.EXP = {
    vaso: {
      titulo: 'El vaso cónico',
      material: 'Una regla, un vaso más ancho arriba que abajo (de plástico o vidrio) y una botella de 500 ml o un envase de volumen conocido.',
      pasos: [
        'Mide con la regla el diámetro de arriba, el de abajo y la altura del vaso (en cm).',
        'Vierte 150 ml de agua en el vaso, usando el envase de volumen conocido.',
        'Mide con la regla a qué altura (cm) llega el agua.',
        'Calcula con tu método a qué altura debería llegar el agua para tener 150 ml. Esa es tu respuesta final.'
      ],
      campos: [
        { k: 'D', t: 'Diámetro de arriba (cm)' },
        { k: 'd', t: 'Diámetro de abajo (cm)' },
        { k: 'H', t: 'Altura del vaso (cm)' },
        { k: 'hm', t: 'Altura medida del agua al verter 150 ml (cm)' }
      ],
      respuesta: 'Altura calculada h (cm) para 150 ml',
      comparar: 'Error relativo entre la altura calculada y la medida (%)',
      revisar(d, res) {
        if (!(res > 0 && res <= d.H)) return { ok: false, nota: 'La altura debe estar entre 0 y la altura del vaso.' };
        const V = CM.vasoV(res, d.D, d.d, d.H);
        const ok = Math.abs(V - CM.VOLUMEN_VASO) <= 1.5;
        return { ok, nota: 'Con tus medidas, esa altura da ' + V.toFixed(1).replace('.', ',') + ' ml (debe ser 150).' };
      },
      error(d, res) { return Math.abs(d.hm - res) / res * 100; },
      errorTexto: 'Error = |altura medida − altura calculada| / altura calculada × 100'
    },
    pendulo: {
      titulo: 'El péndulo',
      material: 'Una cuerda, una tuerca o piedra atada, una regla y el cronómetro del celular.',
      pasos: [
        'Mide la longitud de la cuerda hasta el centro de la tuerca (en m).',
        'Separa la tuerca de la vertical y mide con la regla cuánto se desplazó horizontalmente al soltarla (en m).',
        'Mide con el cronómetro el tiempo de 10 oscilaciones completas y repítelo 3 veces.',
        'Con tu método busca el valor de g (m/s²) que cumple la ecuación del periodo con amplitud.'
      ],
      campos: [
        { k: 'L', t: 'Longitud de la cuerda L (m)' },
        { k: 'x', t: 'Desplazamiento horizontal al soltar x (m)' },
        { k: 'T10', t: 'Tiempo de 10 oscilaciones (s), promedio de 3' }
      ],
      respuesta: 'Valor de g (m/s²) que encontraste',
      comparar: 'Error relativo frente a g = 9,8 m/s² (%)',
      revisar(d, res) {
        if (!(res > 0)) return { ok: false, nota: 'g debe ser positivo.' };
        const teta = CM.penduloTeta(d.L, d.x);
        const Tm = d.T10 / 10;
        const Tc = CM.penduloT(d.L, res, teta);
        const ok = Math.abs(Tc - Tm) / Tm <= 0.01;
        return { ok, nota: 'Con tu valor, el periodo calculado es ' + Tc.toFixed(3).replace('.', ',') + ' s y el medido ' + Tm.toFixed(3).replace('.', ',') + ' s.' };
      },
      error(d, res) { return Math.abs(res - 9.8) / 9.8 * 100; },
      errorTexto: 'Error = |g − 9,8| / 9,8 × 100'
    },
    caida: {
      titulo: 'La caída con resistencia del aire',
      material: 'Una hoja de papel hecha bola o una tapa de plástico, una regla y el cronómetro del celular.',
      pasos: [
        'Suelta el objeto desde una altura H1 (m) medida con la regla y mide el tiempo de caída t1 (s). Repite 3 veces y usa el promedio.',
        'Repite con otra altura H2 (m) y su tiempo t2 (s).',
        'Con tu método busca el tiempo característico τ (s) que hace que las dos caídas tengan la misma velocidad terminal.',
        'Compara la velocidad que obtendrías sin resistencia (H1/t1) con la velocidad con resistencia.'
      ],
      campos: [
        { k: 'H1', t: 'Altura H1 (m)' },
        { k: 't1', t: 'Tiempo de caída t1 (s)' },
        { k: 'H2', t: 'Altura H2 (m)' },
        { k: 't2', t: 'Tiempo de caída t2 (s)' }
      ],
      respuesta: 'Valor de τ (s) que encontraste',
      comparar: 'Diferencia entre H1/t1 y la velocidad terminal con resistencia (%)',
      revisar(d, res) {
        if (!(res > 0)) return { ok: false, nota: 'τ debe ser positivo.' };
        const F = CM.caidaF(res, d.H1, d.t1, d.H2, d.t2);
        const escala = (d.H1 * CM.g(d.t2, res) + d.H2 * CM.g(d.t1, res)) / 2;
        const ok = Math.abs(F) <= 0.02 * escala;
        return { ok, nota: ok ? 'Las dos caídas dan la misma velocidad terminal con ese τ.' : 'Con ese τ las dos caídas no dan la misma velocidad terminal.' };
      },
      error(d, res) {
        const vNaive = d.H1 / d.t1;
        const vFit = d.H1 / CM.g(d.t1, res);
        return Math.abs(vNaive - vFit) / vFit * 100;
      },
      errorTexto: 'Diferencia = |H1/t1 − v_t| / v_t × 100, con v_t = H1 / g(t1, τ)'
    }
  };

  // Revisión automática: datos 10 · respuesta final 30 · comparación 20 (total 60)
  CM.revisar = (exp, d, res, err) => {
    const E = CM.EXP[exp];
    const campos = E.campos.map((c) => num(d[c.k]));
    const datosOk = campos.every((v) => v !== null && v > 0);
    const puntosDatos = datosOk ? 10 : 0;
    let puntosRes = 0, notaRes = '', puntosErr = 0;
    if (datosOk && res !== null) {
      const r = E.revisar(d, res);
      puntosRes = r.ok ? 30 : 0;
      notaRes = r.nota;
      if (err !== null) {
        const esperado = E.error(d, res);
        puntosErr = Math.abs(err - esperado) <= 0.5 ? 20 : 0;
      }
    }
    return { datos: puntosDatos, respuesta: puntosRes, comparacion: puntosErr, auto: puntosDatos + puntosRes + puntosErr, nota: notaRes };
  };

  window.CASA = CM;
})();
