// Backarna norr om stallgården: en höjd med två avsatser, klippor där berget går i dagen, grässlänter att rida upp för, raviner och trädgrupper.
// Här finns bara form och platser. Marken ritas och mäts av world.js, och klippblocken ritas i backarview.js.
import { clamp, lerp, smooth, noise, fbm, rng } from './util.js';

export const BACKE = { x: -80, z: -440, r: 140 };
export const iBacke = (x, z, pad = 0) => Math.hypot(x - BACKE.x, z - BACKE.z) < BACKE.r + pad;
// Hur mycket av backens egen form som gäller: 1 inne på höjden, 0 där den möter den vanliga marken.
export function backeK(x, z) { const d = Math.hypot(x - BACKE.x, z - BACKE.z); if (d > BACKE.r) return 0; return smooth(BACKE.r, BACKE.r * 0.5, d + 16 * (noise(x * 0.02 + 5, z * 0.02 + 9) - 0.5) * smooth(BACKE.r, BACKE.r * 0.8, d)); }
// De två kanterna slingrar sig från väster till öster. s är hur långt in på höjden man är, räknat från kanten, och w hur lång backen upp är: några meter vid klipporna och en lång grässlänt emellan.
const kant = u => 34 + 17 * Math.sin(u * 0.031 + 0.6) + 15 * (noise(u * 0.045 + 3, 2) - 0.5) + 5 * (noise(u * 0.16, 7) - 0.5);
const kant2 = u => kant(u) - 33 - 15 * Math.sin(u * 0.043 + 2.2) + 7 * (noise(u * 0.12 + 20, 5) - 0.5);
const brant1 = u => smooth(0.40, 0.53, noise(u * 0.024 + 11.3, 4.5)), brant2 = u => smooth(0.38, 0.52, noise(u * 0.027 + 31.9, 8.5));
const steg = (s, w) => { const t = clamp((s + w) / w, 0, 1); return t * t * (3 - 2 * t); };
const vrid = (x, z) => 5 * (noise(x * 0.07 + 2, z * 0.07) - 0.5);
export function backe(x, z, h) { const k = backeK(x, z); if (k <= 0) return h; const u = x - BACKE.x, v = z - BACKE.z + vrid(x, z);
  let q = 10.5 * steg(kant(u) - v, lerp(40, 4.2, brant1(u))) + 9.5 * steg(kant2(u) - v, lerp(32, 3.8, brant2(u)));
  // Åsar och sänkor i flera storlekar, och två raviner som rinner söderut.
  q += 6.5 * (fbm(x * 0.021 + 7, z * 0.021 + 31, 2) - 0.45) + 2.4 * (noise(x * 0.062 + 1, z * 0.062 + 4) - 0.5) + 0.8 * (noise(x * 0.17, z * 0.17 + 8) - 0.5);
  for (const [a, b] of [[-38, 0.9], [46, 1.4]]) { const d = u - a - 9 * Math.sin(v * 0.045 + b); q -= 4.6 * Math.exp(-d * d / 42) * smooth(-45, 5, v) * smooth(95, 50, v); }
  return h + k * q; }

// Klippväggarna: två remsor som följer kanterna. Varje punkt ligger på marken och skjuts ut olika långt, i kantiga stycken, så att berget ser brutet ut.
// Där marken inte är brant ligger remsan under gräset och syns inte.
const h1 = (i, j, k) => { let n = Math.imul(i + 911, 374761393) ^ Math.imul(j + 77, 668265263) ^ Math.imul(k + 5, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function brott(a, b, k) { const i0 = Math.floor(a), j0 = Math.floor(b); let m = 9, c = null; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const px = i + 0.15 + 0.7 * h1(i, j, k), py = j + 0.15 + 0.7 * h1(i, j, k + 1), d = Math.abs(a - px) + Math.abs(b - py) * 0.8 + 0.25 * Math.hypot(a - px, b - py); if (d < m) { m = d; c = [i, j, a - px, b - py]; } }
  return h1(c[0], c[1], k + 2) + (h1(c[0], c[1], k + 3) - 0.5) * 1.1 * c[2] + (h1(c[0], c[1], k + 4) - 0.35) * 0.9 * c[3]; }
export function vaggar(hojd, tat) { const ut = [], N = tat ? 22 : 11, du = tat ? 0.55 : 1.1;
  for (const [f, w] of [[kant, 4.2], [kant2, 3.8]]) { const rad = []; for (let u = -BACKE.r; u <= BACKE.r; u += du) { const K = [], x = BACKE.x + u; let g = 0;
      for (let i = 0; i <= N; i++) { const s = lerp(2.4, -w - 2.2, i / N); let v = f(u) - s; for (let n = 0; n < 3; n++) v = f(u) - s - vrid(x, BACKE.z + v); K.push({ x, z: BACKE.z + v, y: hojd(x, BACKE.z + v), s }); }
      for (let i = 2; i <= N; i++) g = Math.max(g, (K[i - 2].y - K[i].y) / Math.hypot(K[i].x - K[i - 2].x, K[i].z - K[i - 2].z)); const a = K[2], b = K[N - 2], e = 1.5, gx = hojd(x + e, (a.z + b.z) / 2) - hojd(x - e, (a.z + b.z) / 2), gz = hojd(x, (a.z + b.z) / 2 + e) - hojd(x, (a.z + b.z) / 2 - e), l = Math.hypot(gx, gz) || 1; rad.push({ u, K, g, nx: -gx / l, nz: -gz / l }); }
    // Jämna ut styrkan och riktningen längs kanten, så att klippan smalnar av mjukt ner i gräset.
    const M = Math.round(3 / du); rad.forEach((r, i) => { let g = 0, x = 0, z = 0, n = 0; for (let k = -M; k <= M; k++) { const q = rad[i + k]; if (!q) continue; g += smooth(0.7, 1.15, q.g); x += q.nx; z += q.nz; n++; } const l = Math.hypot(x, z) || 1; r.a = g / n; r.dx = x / l; r.dz = z / l; });
    for (const r of rad) for (const p of r.K) { const t = smooth(2.4, 0.9, p.s) * smooth(-w - 2.2, -w - 0.6, p.s), k = r.a * t, av = p.y / 2.6 + 0.35 * noise(r.u * 0.09, 3), d = brott(r.u / 4.6, p.y / 4.2, 3) * 2.9 + brott(r.u / 1.9 + 40, p.y / 1.7, 13) * 0.8 - 0.55 * (av - Math.floor(av)), upp = smooth(-1.6, 0.6, p.s); p.fx = p.x; p.fz = p.z; p.x += r.dx * d * k * (1 - 0.45 * upp); p.z += r.dz * d * k * (1 - 0.45 * upp); p.y += k * upp * brott(r.u / 3.4 + 80, 0.5, 23) * 1.3 - 0.5 * (1 - smooth(0.05, 0.4, k)); }
    // Inga djupa överhäng: varje punkt ligger minst lika långt ut som den ovanför, och foten går ner i marken.
    for (const r of rad) { let ute = -1e9; r.K.forEach((p, i) => { let o = (p.x - r.K[0].fx) * r.dx + (p.z - r.K[0].fz) * r.dz; if (o < ute - 0.15) { const m = ute - 0.15 - o; p.x += r.dx * m; p.z += r.dz * m; o += m; } ute = Math.max(ute, o); if (i > N - 3) p.y = Math.min(p.y, hojd(p.x, p.z) - 0.5); }); }
    ut.push(rad); } return ut; }

// Det som tar emot hästen: väggens fot, och de stenar på krönet som sticker upp nästan en meter. hor är hur högt stenen når, så att det går att hoppa över.
export function vaggKrock(hojd, lagg) { for (const rad of vaggar(hojd, false)) { let f0 = null, k0 = null; for (const r of rad) { let fot = null, kron = null; if (r.a > 0.12) for (const p of r.K) { const H = p.y - hojd(p.x, p.z), o = r.K[r.K.indexOf(p) - 1]; if (o && p.s < -1.5 && o.H > 1 && H <= 1) { const t = (o.H - 1) / (o.H - H); fot = [lerp(o.x, p.x, t), lerp(o.z, p.z, t)]; } p.H = H; if (p.s >= -1 && H > 1 && (!kron || H > kron[2])) kron = [p.x, p.z, H]; }
      if (fot && f0) lagg(f0[0], f0[1], fot[0], fot[1], 0.9, 3); if (kron && k0) lagg(k0[0], k0[1], kron[0], kron[1], 0.3, Math.min(kron[2], k0[2])); f0 = fot; k0 = kron; } } }

// Lutningen, uträknad av world.js när marken är klar. Platserna för sten och träd väljs efter den färdiga marken.
// fin: rutorna som har en kant. Klipporna finns bara där.
export function placera(hojd, fri, fin) {
  const R = rng(6161), KLIPPOR = [], STENAR = [], TRAD = [], BUSK = [], lut = (x, z, e = 1.2) => { const gx = (hojd(x + e, z) - hojd(x - e, z)) / (2 * e), gz = (hojd(x, z + e) - hojd(x, z - e)) / (2 * e); return { gx, gz, g: Math.hypot(gx, gz) }; };
  const P = []; for (let x = BACKE.x - BACKE.r; x < BACKE.x + BACKE.r; x += 2) for (let z = BACKE.z - BACKE.r; z < BACKE.z + BACKE.r; z += 2) { const a = x + R() * 2, b = z + R() * 2, r = R(); if (iBacke(a, b, -12) && fin(a, b)) P.push({ x: a, z: b, r, ...lut(a, b) }); }
  const sten = (x, z, s) => { if (!iBacke(x, z, -6) || !fri(x, z, 4)) return; STENAR.push({ x, z, y: hojd(x, z), s, ry: R() * 6.28, k: STENAR.length % 4 }); };
  // Nedrasade block och småsten nedanför klipporna.
  for (const c of P.filter(p => p.g > 1.3 && p.r > 0.62)) { const l = lut(c.x, c.z), dx = -l.gx / (l.g || 1), dz = -l.gz / (l.g || 1); if (R() < 0.75) for (let i = 0, n = 1 + R() * 3 | 0; i < n; i++) { const q = 4.5 + R() * R() * 11, w = (R() - 0.5) * 8, x = c.x + dx * q - dz * w, z = c.z + dz * q + dx * w; if (lut(x, z).g < 0.8) sten(x, z, 0.25 + R() * R() * 1.5); } }
  // Hällar och block uppe på höjden och i slänterna, i små grupper.
  for (let i = 0, n = 0; i < 400 && n < 13; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * BACKE.r * 0.85, x = BACKE.x + Math.cos(a) * r, z = BACKE.z + Math.sin(a) * r, l = lut(x, z); if (l.g > 0.55 || !fri(x, z, 9) || KLIPPOR.some(o => Math.hypot(o.x - x, o.z - z) < 11)) continue; n++; const s = 1.6 + R() * 2.2; KLIPPOR.push({ x, z, y: hojd(x, z) - s * 0.25, s, b: s * 1.25, h: s * 0.8, d: s * 0.95, ry: R() * 6.28, k: KLIPPOR.length % 4 }); for (let j = 0; j < 5; j++) { const b = R() * 6.283, q = s * (1 + R() * 1.1); sten(x + Math.cos(b) * q, z + Math.sin(b) * q, 0.25 + R() * 0.8); } }
  // Träden står i grupper: på krönen, i sänkorna och vid klippornas fot. Mellan grupperna är det öppet.
  const ledig = (x, z, m) => iBacke(x, z, -4) && fri(x, z, 6) && lut(x, z).g < 0.75 && !KLIPPOR.some(o => Math.hypot(o.x - x, o.z - z) < o.s * 0.9 + 1.2) && !TRAD.some(o => Math.hypot(o.x - x, o.z - z) < m);
  for (let i = 0, n = 0; i < 900 && n < 25; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * BACKE.r * 0.95, cx = BACKE.x + Math.cos(a) * r, cz = BACKE.z + Math.sin(a) * r, gran = R() < 0.55, m = 4 + R() * 7 | 0; if (!ledig(cx, cz, 17)) continue; n++;
    for (let j = 0; j < m * 3 && j >= 0; j++) { if (TRAD.filter(t => t.g === n).length >= m) break; const b = R() * 6.283, q = Math.sqrt(R()) * (5 + m), x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q, s = R(), rot = R() * 6.28, mix = R(); if (ledig(x, z, 3.3)) TRAD.push({ g: n, x, z, h: hojd(x, z), s: gran ? 0.8 + s * 0.95 : 0.7 + s * 0.6, rot, pine: false, sp: mix < 0.85 ? gran : !gran }); }
    for (let j = 0; j < 5; j++) { const b = R() * 6.283, q = 5 + m * 0.8 + R() * 4, x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; if (fri(x, z, 4) && iBacke(x, z, -4) && lut(x, z).g < 0.8) BUSK.push({ x, z, h: hojd(x, z), s: 0.9 + R() * 1.3, rot: R() * 6 }); } }
  for (const c of P.filter(p => p.g > 1.2 && p.r > 0.8)) if (R() < 0.5) { const l = lut(c.x, c.z), q = 5 + R() * 3, x = c.x - l.gx / (l.g || 1) * q, z = c.z - l.gz / (l.g || 1) * q; if (fri(x, z, 4) && lut(x, z).g < 1) BUSK.push({ x, z, h: hojd(x, z), s: 0.7 + R() * 1.1, rot: R() * 6 }); }
  return { KLIPPOR, STENAR, TRAD, BUSK }; }
// Ljust berg i branterna, med en smal övergång så att gränsen mot gräset blir tydlig.
export function backeFarg(x, z, g) { if (backeK(x, z) < 0.05) return null; const a = smooth(0.78, 1.05, g + 0.25 * (noise(x * 0.5, z * 0.5) - 0.5)); if (a < 0.01) return null; const n = noise(x * 0.11, z * 0.11); return [158 + 22 * n, 152 + 20 * n, 143 + 18 * n, a]; }
