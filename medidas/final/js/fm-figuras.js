// ============================================================
// Medidas Eléctricas · Examen final por celular: figuras (SVG claros, sin fórmulas).
// Copia de las figuras del simulacro (medidas/simulacro/js/sm-motor.js, SM.FIG), en el espacio RC.
// Los estilos están en css/rc.css bajo .sm-fig.
// ============================================================
(function () {
  'use strict';
  const RC = (window.RC = window.RC || {});
  const PI = Math.PI;
  const decs = (x) => { const a = Math.abs(x); if (!isFinite(a) || a === 0) return 0; return Math.max(0, Math.min(4, 3 - Math.floor(Math.log10(a)))); };
  const redo = (x, d) => { const v = Math.round(x * 10 ** d) / 10 ** d; return Object.is(v, -0) ? 0 : v; };
  const ht = (x, d) => String(redo(x, d == null ? decs(x) : d)).replace('.', ',').replace('-', '−');
  // ============================================================
  // FIGURAS (SVG claros, sin fórmulas)
  // ============================================================
  const F = (RC.FIG = {});
  const svg = (vb, s, alto) => `<svg viewBox="${vb}" role="img"${alto ? ` style="max-height:${alto}px"` : ''}>${s}</svg>`;
  const T = (x, y, s, o) => `<text x="${x}" y="${y}"${o && o.a ? ` text-anchor="${o.a}"` : ''}${o && o.c ? ` class="${o.c}"` : ''}>${s}</text>`;
  const L = (x1, y1, x2, y2, c) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${c ? ` class="${c}"` : ''}/>`;
  const caja = (x, y, w, h, et, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="${(o && o.c) || 'r'}"/>` + (et ? T(x + w / 2, y + h / 2 + 5, et, { a: 'middle', c: (o && o.tc) || '' }) : '');
  const med = (x, y, l, c) => `<circle cx="${x}" cy="${y}" r="17" class="${c || 'med'}"/>` + T(x, y + 6, l, { a: 'middle', c: 'ml' });
  const punto = (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" class="nodo"/>`;
  const flecha = (x1, y1, x2, y2, c) => {
    const dx = x2 - x1, dy = y2 - y1, Ln = Math.hypot(dx, dy) || 1, ux = dx / Ln, uy = dy / Ln, hs = 8, bx = x2 - ux * hs, by = y2 - uy * hs;
    return `<line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" class="${c || 'fl'}"/><polygon points="${x2},${y2} ${bx - uy * 5},${by + ux * 5} ${bx + uy * 5},${by - ux * 5}" class="${(c || 'fl') + 'p'}"/>`;
  };
  const fuente = (x, y, et) => `<circle cx="${x}" cy="${y}" r="16" class="r"/><path d="M${x - 8},${y} q4,-8 8,0 t8,0" class="w"/>` + (et ? T(x - 24, y + 5, et, { a: 'end' }) : '');
  const bateria = (x, y, et) => L(x - 12, y - 4, x + 12, y - 4, 'w2') + L(x - 7, y + 4, x + 7, y + 4, 'w3') + (et ? T(x - 18, y + 5, et, { a: 'end' }) : '');

  // A1: amperímetro con shunt
  const sb = (a, b) => a + '<tspan dy="4" class="sub">' + b + '</tspan>';
  F.shunt = () => svg('0 0 360 190', L(20, 95, 80, 95, 'w') + flecha(28, 80, 62, 80) + T(44, 72, 'I', { a: 'middle', c: 'it' }) + punto(80, 95) +
    L(80, 95, 80, 45, 'w') + L(80, 45, 155, 45, 'w') + med(172, 45, 'G') + L(189, 45, 280, 45, 'w') + L(280, 45, 280, 95, 'w') + T(172, 84, 'bobina: ' + sb('R', 'm'), { a: 'middle', c: 'pq' }) +
    flecha(106, 28, 140, 28) + T(123, 20, sb('I', 'm'), { a: 'middle', c: 'it' }) +
    L(80, 95, 80, 145, 'w') + L(80, 145, 145, 145, 'w') + caja(145, 133, 54, 24, sb('R', 'sh'), { tc: 'it' }) + L(199, 145, 280, 145, 'w') + L(280, 145, 280, 95, 'w') + T(172, 124, 'shunt', { a: 'middle', c: 'pq' }) +
    flecha(214, 165, 250, 165) + T(232, 184, sb('I', 'sh'), { a: 'middle', c: 'it' }) + punto(280, 95) + L(280, 95, 340, 95, 'w') + flecha(300, 80, 334, 80) + T(318, 72, 'I', { a: 'middle', c: 'it' }), 190);

  // A2: divisor con voltímetro sobre R2
  F.divisor = () => svg('0 0 360 210', L(50, 40, 50, 92, 'w') + bateria(50, 100, 'E') + L(50, 108, 50, 170, 'w') + L(50, 40, 120, 40, 'w') + caja(120, 28, 70, 24, 'R1') +
    L(190, 40, 230, 40, 'w') + punto(230, 40) + L(230, 40, 230, 72, 'w') + caja(218, 72, 24, 56, '') + T(206, 105, 'R2', { a: 'end' }) + L(230, 128, 230, 170, 'w') + punto(230, 170) + L(50, 170, 230, 170, 'w') +
    L(230, 40, 300, 40, 'w') + L(300, 40, 300, 83, 'w') + med(300, 100, 'V') + L(300, 117, 300, 170, 'w') + L(230, 170, 300, 170, 'w') + T(300, 196, 'voltímetro', { a: 'middle', c: 'pq' }), 210);

  // A3 y A4: formas de onda
  function onda(tipo) {
    const x0 = 40, x1 = 340, y0 = 110, A = 60, n = 120;
    let p = '';
    for (let i = 0; i <= n; i++) {
      const t = i / n * 2, x = x0 + (x1 - x0) * i / n; let v;
      if (tipo === 'media') v = Math.max(0, Math.sin(PI * t));
      else if (tipo === 'completa') v = Math.abs(Math.sin(PI * t));
      else if (tipo === 'cuadrada') v = (t % 1) < 0.5 ? 1 : -1;
      else { const f = t % 1; v = f < 0.25 ? 4 * f : f < 0.75 ? 2 - 4 * f : 4 * f - 4; }
      p += (i ? 'L' : 'M') + x.toFixed(1) + ',' + (y0 - A * v).toFixed(1);
    }
    const neg = tipo === 'cuadrada' || tipo === 'triangular';
    return svg('0 0 360 ' + (neg ? 200 : 140), L(x0, y0, x1 + 8, y0, 'eje') + L(x0, y0 - A - 15, x0, neg ? y0 + A + 12 : y0 + 8, 'eje') + T(x1 + 6, y0 + 18, 't', { a: 'end', c: 'it' }) +
      T(x0 + 8, y0 - A - 16, 'v', { c: 'it' }) + L(x0 - 5, y0 - A, x1, y0 - A, 'ref') + T(x0 - 8, y0 - A + 3, sb('V', 'p'), { a: 'end', c: 'it' }) +
      (neg ? L(x0 - 5, y0 + A, x1, y0 + A, 'ref') + T(x0 - 8, y0 + A + 3, '−' + sb('V', 'p'), { a: 'end', c: 'it' }) : '') +
      `<path d="${p}" class="onda"/>`, neg ? 200 : 140);
  }
  F.onda = (d) => onda(d.tipo);

  // A5: resistencia con voltímetro y amperímetro
  F.va = (d) => {
    let s = L(40, 50, 40, 92, 'w') + bateria(40, 100, '') + L(40, 108, 40, 170, 'w') + L(40, 50, 80, 50, 'w');
    if (d.caso === 'v') {
      s += med(97, 50, 'A') + L(114, 50, 200, 50, 'w') + punto(200, 50) + L(200, 50, 200, 82, 'w') + caja(188, 82, 24, 56, '') + T(176, 115, 'R', { a: 'end', c: 'it' }) + L(200, 138, 200, 170, 'w') + punto(200, 170) +
        L(200, 50, 290, 50, 'w') + L(290, 50, 290, 93, 'w') + med(290, 110, 'V') + L(290, 127, 290, 170, 'w') + L(40, 170, 290, 170, 'w') + T(245, 200, 'el voltímetro está conectado directo a R', { a: 'middle', c: 'pq' });
    } else {
      s += L(80, 50, 120, 50, 'w') + punto(120, 50) + L(120, 50, 165, 50, 'w') + med(182, 50, 'A') + L(199, 50, 240, 50, 'w') + L(240, 50, 240, 82, 'w') + caja(228, 82, 24, 56, '') + T(262, 115, 'R', { c: 'it' }) + L(240, 138, 240, 170, 'w') +
        L(120, 50, 120, 93, 'w') + med(120, 110, 'V') + L(120, 127, 120, 170, 'w') + punto(120, 170) + L(40, 170, 240, 170, 'w') + T(190, 200, 'el amperímetro está conectado directo a R', { a: 'middle', c: 'pq' });
    }
    return svg('0 0 360 210', s, 210);
  };

  // B2 y E3: dos vatímetros (conexión Aron)
  F.aron = () => svg('0 0 360 200', ['L1', 'L2', 'L3'].map((n, i) => T(18, 47 + i * 55, n, { a: 'middle', c: 'pq' })).join('') +
    L(34, 42, 110, 42, 'w') + caja(110, 30, 56, 24, 'W1') + L(166, 42, 290, 42, 'w') + L(34, 97, 290, 97, 'w') + L(34, 152, 110, 152, 'w') + caja(110, 140, 56, 24, 'W2') + L(166, 152, 290, 152, 'w') +
    L(138, 54, 138, 97, 'tr') + punto(138, 97) + L(138, 140, 138, 97, 'tr') + caja(290, 30, 54, 134, 'carga', { c: 'carga' }) + T(200, 125, 'bobinas de tensión', { a: 'middle', c: 'pq' }) + T(200, 140, 'a la línea 2', { a: 'middle', c: 'pq' }), 200);

  // C1 y E4: método de caída de potencial
  F.telur = (d) => {
    const x0 = 40, x1 = 330, xs = x0 + (x1 - x0) * 0.618;
    let s = L(15, 120, 345, 120, 'suelo') + `<rect x="${x0 - 4}" y="104" width="8" height="70" class="jab"/>` + T(x0 + 10, 112, 'E', { c: 'it' }) +
      `<rect x="${xs - 3}" y="108" width="6" height="32" class="pica"/>` + T(xs + 9, 112, 'S', { c: 'it' }) + `<rect x="${x1 - 3}" y="108" width="6" height="32" class="pica"/>` + T(x1 + 9, 112, 'H', { c: 'it' }) +
      caja(145, 18, 80, 30, 'telurómetro', { tc: 'pq' }) + `<path d="M145,33 Q${x0},36 ${x0},104" class="cab"/><path d="M185,48 Q${xs},60 ${xs},108" class="cab"/><path d="M225,33 Q${x1},36 ${x1},108" class="cab"/>`;
    s += flecha(x0 + 6, 158, x1 - 6, 158, 'cota') + flecha(x1 - 6, 158, x0 + 6, 158, 'cota') + T((x0 + x1) / 2, 176, d && d.D ? `${d.D} m` : 'D', { a: 'middle' });
    if (d && d.marcas) s += [-1, 1].map((k) => L(xs + k * 14, 112, xs + k * 14, 128, 'marca')).join('') + T(xs, 196, '1 m antes y 1 m después', { a: 'middle', c: 'pq' });
    else s += flecha(x0 + 6, 140, xs - 4, 140, 'cota') + T((x0 + xs) / 2, 136, 'x', { a: 'middle', c: 'it' });
    return svg('0 0 360 200', s, 200);
  };

  // D1: vatímetro en conexión A y B
  F.vatAB = () => {
    const una = (ox, et, A) => {
      let s = T(ox + 80, 16, 'Conexión ' + et, { a: 'middle', c: 'tt' }) + fuente(ox + 22, 95, '') + L(ox + 22, 79, ox + 22, 40, 'w') + L(ox + 22, 111, ox + 22, 160, 'w') +
        L(ox + 22, 40, ox + 60, 40, 'w') + caja(ox + 60, 30, 40, 20, '', { c: 'bc' }) + L(ox + 100, 40, ox + 140, 40, 'w') + caja(ox + 130, 75, 26, 50, '', { c: 'carga' }) + L(ox + 143, 40, ox + 143, 75, 'w') + L(ox + 143, 125, ox + 143, 160, 'w') + L(ox + 22, 160, ox + 143, 160, 'w');
      const xb = A ? ox + 48 : ox + 115;
      s += punto(xb, 40) + L(xb, 40, xb, 82, 'w') + caja(xb - 9, 82, 18, 40, '', { c: 'bt' }) + L(xb, 122, xb, 160, 'w') + punto(xb, 160);
      s += T(ox + 80, 66, 'corriente', { a: 'middle', c: 'pq' }) + T(xb + (A ? 14 : -14), 106, 'tensión', { a: A ? 'start' : 'end', c: 'pq' }) + T(ox + 143, 180, 'carga', { a: 'middle', c: 'pq' });
      return s;
    };
    return svg('0 0 360 190', una(0, 'A', true) + una(185, 'B', false), 190);
  };

  // E4: lecturas del telurómetro
  F.lecturas = (d) => {
    const xs = [70, 180, 290], vals = d.R, mn = Math.min(...vals), mx = Math.max(...vals), lo = mn - (mx - mn) * 0.6 - 0.5, hi = mx + (mx - mn) * 0.6 + 0.5;
    const y = (v) => 150 - (v - lo) / (hi - lo) * 110;
    let s = L(30, 160, 340, 160, 'eje') + L(30, 160, 30, 26, 'eje') + T(36, 22, 'R leída (Ω)', { c: 'pq' });
    s += `<polyline points="${xs.map((x, i) => x + ',' + y(vals[i]).toFixed(1)).join(' ')}" class="onda"/>`;
    xs.forEach((x, i) => { s += `<circle cx="${x}" cy="${y(vals[i]).toFixed(1)}" r="5" class="pt"/>` + T(x, y(vals[i]) - 10, ht(vals[i], 1), { a: 'middle' }) + T(x, 180, ['S − 1 m', 'S al 62 %', 'S + 1 m'][i], { a: 'middle', c: 'pq' }); });
    return svg('0 0 360 190', s, 190);
  };
})();
