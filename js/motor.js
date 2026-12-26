// Motor del simulador. Sin dependencias: corre en el navegador, en un worker y en Node.
// 1) umbrales(): nivel minimo del rio que conecta cada celda con el cauce (minimax sobre 4 vecinos).
// 2) crearInundacion(): inercia local 2D (Bates, Horritt y Fewtrell, 2010) para la rotura de la defensa.
function motorInundacion() {
  // z: cota en cm (entera). fuente[i]=1 en el rio. Devuelve la cota de agua en cm que moja cada celda.
  function umbrales(w, h, z, fuente, muro, cota) {
    const n = w * h, MAX = 2000, t = new Int32Array(n).fill(MAX), listo = new Uint8Array(n);
    const cubos = Array.from({ length: MAX + 1 }, () => []);
    for (let i = 0; i < n; i++) if (fuente[i]) { t[i] = 0; cubos[0].push(i); }
    const alto = i => muro && muro[i] ? Math.max(z[i], cota) : z[i];
    for (let c = 0; c < MAX; c++) for (let q = 0; q < cubos[c].length; q++) {
      const i = cubos[c][q];
      if (listo[i]) continue;
      listo[i] = 1;
      const x = i % w;
      const ver = j => { if (listo[j]) return; const v = Math.max(c, alto(j)); if (v < t[j]) { t[j] = v; cubos[v].push(j); } };
      if (x > 0) ver(i - 1);
      if (x < w - 1) ver(i + 1);
      if (i >= w) ver(i - w);
      if (i < n - w) ver(i + w);
    }
    return t;
  }

  // o: {w,h,dx,dy,z(m),fijo(1 = nivel impuesto),nivel(m),muro(1 = no pasa agua),n(Manning),
  //     lluvia(t) en m/s sobre las celdas libres (opcional)}
  // s.bombas: [{celdas:[...], q en m3/s}] saca agua de esas celdas hasta secarlas
  function crearInundacion(o) {
    const { w, h, dx, dy, z, fijo, muro } = o, N = w * h, g = 9.81, n2 = o.n * o.n, SECO = 1e-3;
    const d = new Float64Array(N), qx = new Float64Array(N), qy = new Float64Array(N);
    const s = { t: 0, entro: 0, llovio: 0, bombeado: 0, gasto: 0, bombas: [], d, nivel: o.nivel };
    const carga = () => { for (let i = 0; i < N; i++) if (fijo[i]) d[i] = Math.max(0, s.nivel - z[i]); };
    carga();
    // Caras activas: separan dos celdas sin muro y al menos una es libre
    const cx = [], cy = [], libres = [];
    for (let i = 0; i < N; i++) {
      if (muro[i]) continue;
      if (!fijo[i]) libres.push(i);
      if (i % w < w - 1 && !muro[i + 1] && !(fijo[i] && fijo[i + 1])) cx.push(i);
      if (i < N - w && !muro[i + w] && !(fijo[i] && fijo[i + w])) cy.push(i);
    }
    const FX = Int32Array.from(cx), FY = Int32Array.from(cy), L = Int32Array.from(libres), sale = new Float64Array(N);
    const caudal = (q, i, j, dl, dt) => {
      const a = z[i] + d[i], b = z[j] + d[j], hf = Math.max(a, b) - Math.max(z[i], z[j]);
      if (hf <= SECO) return 0;
      const r = (q - g * hf * dt * (b - a) / dl) / (1 + g * dt * n2 * Math.abs(q) / Math.pow(hf, 7 / 3));
      const lim = 0.9 * hf * Math.sqrt(g * hf); // no se admite flujo supercritico
      return Math.max(-lim, Math.min(lim, r));
    };
    s.paso = function (dtMax) {
      let hm = 0.1;
      for (const F of [FX, FY]) { const k = F === FX ? 1 : w; for (let a = 0; a < F.length; a++) { const i = F[a]; const m = Math.max(d[i], d[i + k]); if (m > hm) hm = m; } }
      const dt = Math.min(dtMax, 0.5 * Math.min(dx, dy) / Math.sqrt(g * hm));
      for (let a = 0; a < FX.length; a++) { const i = FX[a]; qx[i] = d[i] || d[i + 1] ? caudal(qx[i], i, i + 1, dx, dt) : 0; }
      for (let a = 0; a < FY.length; a++) { const i = FY[a]; qy[i] = d[i] || d[i + w] ? caudal(qy[i], i, i + w, dy, dt) : 0; }
      // Limitador: ninguna celda entrega mas agua de la que tiene
      sale.fill(0);
      for (let a = 0; a < FX.length; a++) { const i = FX[a]; if (!qx[i]) continue; const q = qx[i] * dt / dx; if (q > 0) sale[i] += q; else sale[i + 1] -= q; }
      for (let a = 0; a < FY.length; a++) { const i = FY[a]; if (!qy[i]) continue; const q = qy[i] * dt / dy; if (q > 0) sale[i] += q; else sale[i + w] -= q; }
      const f = i => fijo[i] || sale[i] <= d[i] ? 1 : d[i] / sale[i];
      for (let a = 0; a < FX.length; a++) { const i = FX[a]; if (qx[i]) qx[i] *= f(qx[i] > 0 ? i : i + 1); }
      for (let a = 0; a < FY.length; a++) { const i = FY[a]; if (qy[i]) qy[i] *= f(qy[i] > 0 ? i : i + w); }
      const mover = (i, j, v) => {
        if (fijo[i]) s.entro += v * dx * dy; else d[i] -= v;
        if (fijo[j]) s.entro -= v * dx * dy; else d[j] += v;
      };
      for (let a = 0; a < FX.length; a++) { const i = FX[a]; if (qx[i]) mover(i, i + 1, qx[i] * dt / dx); }
      for (let a = 0; a < FY.length; a++) { const i = FY[a]; if (qy[i]) mover(i, i + w, qy[i] * dt / dy); }
      if (o.lluvia) { const v = o.lluvia(s.t) * dt; if (v > 0) { for (let a = 0; a < L.length; a++) d[L[a]] += v; s.llovio += v * L.length * dx * dy; } }
      let sacado = 0;
      for (const b of s.bombas) { // se reparte segun el agua que hay en cada celda de aspiracion
        let hay = 0; for (const i of b.celdas) hay += d[i];
        const k = hay > 0 ? Math.min(1, b.q * dt / (dx * dy) / hay) : 0;
        for (const i of b.celdas) d[i] -= d[i] * k;
        sacado += hay * k * dx * dy;
      }
      s.bombeado += sacado; s.gasto = sacado / dt;
      s.t += dt;
      if (o.nivelT) { s.nivel = o.nivelT(s.t); carga(); }
      return dt;
    };
    s.hasta = T => { while (s.t < T - 1e-9) s.paso(T - s.t); };
    s.volumen = () => { let v = 0; for (let a = 0; a < L.length; a++) v += d[L[a]]; return v * dx * dy; };
    return s;
  }
  return { umbrales, crearInundacion };
}
globalThis.motorInundacion = motorInundacion;
