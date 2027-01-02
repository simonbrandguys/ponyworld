// Backarna: höjder med avsatser, klippor där berget går i dagen, grässlänter att rida upp för, raviner och trädgrupper. Den första ligger norr om stallgården.
// Här finns bara form och platser. Marken ritas och mäts av world.js, och klippblocken ritas i backarview.js.
import { clamp, lerp, smooth, noise, fbm, rng } from './util.js?v=1798893956';

// mot: punkten som klipporna vetter åt. ph ger varje höjd sina egna former. h1 och h2: avsatsernas höjd i meter. d1: hur långt ut den nedre kanten ligger, gap: avståndet mellan kanterna.
// boj: kantens båge, plus ger en udde och minus en gryta. klipp: plus ger mer klippa och minus mer grässlänt. gran: andelen trädgrupper med gran. De får inte överlappa varandra, vägarna eller vattnet.
export const BACKAR = [
  { x: -80, z: -440, r: 140, ph: 0, h1: 10.5, h2: 9.5, d1: 34, gap: 33, boj: 0, klipp: 0, gran: 0.55, rav: [[-38, 0.9], [46, 1.4]] },
  { x: -220, z: 350, r: 124, mot: [-60, 60], ph: 17.3, h1: 10.2, h2: 0, d1: 22, gap: 40, boj: 0.0032, klipp: 0.07, gran: 0.3, rav: [[30, 2.1]] },      // en udde med en hög vägg, sydväst om galoppbanan
  { x: 390, z: -80, r: 108, mot: [200, -60], ph: 41.9, h1: 6.5, h2: 11, d1: 36, gap: 30, boj: -0.004, klipp: 0, gran: 0.7, rav: [[-20, 0.3]] },           // en gryta: klipporna kröker sig runt en grön sänka
  { x: 160, z: 370, r: 114, mot: [20, 210], ph: 63.1, h1: 8, h2: 6, d1: 30, gap: 24, boj: 0.002, klipp: -0.05, gran: 0.2, rav: [[-34, 1.1], [28, 2.6]] },   // mest grässlänt, med små hällar
  { x: -480, z: 60, r: 106, mot: [-262, 118], ph: 88.7, h1: 12, h2: 8, d1: 28, gap: 27, boj: 0.001, klipp: 0.05, gran: 0.85, rav: [[8, 0.7]] },            // granklätt berg på andra sidan sjön
  { x: 552, z: 118, r: 122, mot: [340, 60], ph: 112.3, h1: 9, h2: 14, d1: 38, gap: 38, boj: 0, klipp: 0.03, gran: 0.6, rav: [[-42, 1.9], [20, 0.2]] },     // den högsta, med en bred avsats
  { x: -385, z: 535, r: 104, mot: [-120, 470], ph: 139.6, h1: 7, h2: 7.5, d1: 40, gap: 26, boj: -0.0025, klipp: 0.02, gran: 0.35, rav: [[36, 1.2]] },       // låga klippor väster om Äppellunden
  { x: 120, z: -612, r: 116, mot: [60, -430], ph: 171.2, h1: 11, h2: 10, d1: 30, gap: 30, boj: 0.0015, klipp: 0.04, gran: 0.9, rav: [[-26, 2.8]] },          // bakom Hästskoporten
];
for (const b of BACKAR) { const a = b.mot ? Math.atan2(b.mot[0] - b.x, b.mot[1] - b.z) : 0; b.c = Math.cos(a); b.s = Math.sin(a); }
export const backeVid = (x, z, pad = 0) => { for (const b of BACKAR) { const dx = x - b.x, dz = z - b.z, r = b.r + pad; if (dx * dx + dz * dz < r * r) return b; } return null; };
export const iBacke = (x, z, pad = 0) => backeVid(x, z, pad) !== null;
// Hur mycket av backens egen form som gäller: 1 inne på höjden, 0 där den möter den vanliga marken.
const styrka = (B, x, z) => { const d = Math.hypot(x - B.x, z - B.z); return d > B.r ? 0 : smooth(B.r, B.r * 0.5, d + 16 * (noise(x * 0.02 + 5, z * 0.02 + 9) - 0.5) * smooth(B.r, B.r * 0.8, d)); };
export function backeK(x, z) { const B = backeVid(x, z); return B ? styrka(B, x, z) : 0; }
// u går längs kanterna och v ut från höjden, åt det håll klipporna vetter.
// De två kanterna slingrar sig. s är hur långt in på höjden man är, räknat från kanten, och w hur lång backen upp är: några meter vid klipporna och en lång grässlänt emellan.
const kant = (B, u) => B.d1 - B.boj * u * u + 17 * Math.sin(u * 0.031 + 0.6 + B.ph) + 15 * (noise(u * 0.045 + 3 + B.ph, 2) - 0.5) + 5 * (noise(u * 0.16 + B.ph, 7) - 0.5);
const kant2 = (B, u) => kant(B, u) - B.gap - 15 * Math.sin(u * 0.043 + 2.2 + B.ph) * B.gap / 33 + 7 * (noise(u * 0.12 + 20 + B.ph, 5) - 0.5);
const brant1 = (B, u) => smooth(0.40, 0.53, noise(u * 0.024 + 11.3 + B.ph, 4.5) + B.klipp), brant2 = (B, u) => smooth(0.38, 0.52, noise(u * 0.027 + 31.9 + B.ph, 8.5) + B.klipp);
const steg = (s, w) => { const t = clamp((s + w) / w, 0, 1); return t * t * (3 - 2 * t); };
const vrid = (x, z) => 5 * (noise(x * 0.07 + 2, z * 0.07) - 0.5);
export function backe(x, z, h) { const B = backeVid(x, z); if (!B) return h; const k = styrka(B, x, z); if (k <= 0) return h; const dx = x - B.x, dz = z - B.z, u = dx * B.c - dz * B.s, v = dx * B.s + dz * B.c + vrid(x, z), e = kant(B, u);
  let q = B.h1 * steg(e - v, lerp(40, 4.2, brant1(B, u))) + (B.h2 ? B.h2 * steg(kant2(B, u) - v, lerp(32, 3.8, brant2(B, u))) : 0);
  // Åsar och sänkor i flera storlekar, och raviner som rinner ut från höjden.
  q += 6.5 * (fbm(x * 0.021 + 7, z * 0.021 + 31, 2) - 0.45) + 2.4 * (noise(x * 0.062 + 1, z * 0.062 + 4) - 0.5) + 0.8 * (noise(x * 0.17, z * 0.17 + 8) - 0.5);
  for (const [a, b] of B.rav) { const d = u - a - 9 * Math.sin(v * 0.045 + b); q -= 4.6 * Math.exp(-d * d / 42) * smooth(-45, 5, v) * smooth(95, 50, v); }
  return h + k * q; }

// Klippväggarna: två remsor som följer kanterna. Varje punkt ligger på marken och skjuts ut olika långt, i kantiga stycken, så att berget ser brutet ut.
// Där marken inte är brant ligger remsan under gräset och syns inte.
const h1 = (i, j, k) => { let n = Math.imul(i + 911, 374761393) ^ Math.imul(j + 77, 668265263) ^ Math.imul(k + 5, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function brott(a, b, k) { const i0 = Math.floor(a), j0 = Math.floor(b); let m = 9, c = null; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const px = i + 0.15 + 0.7 * h1(i, j, k), py = j + 0.15 + 0.7 * h1(i, j, k + 1), d = Math.abs(a - px) + Math.abs(b - py) * 0.8 + 0.25 * Math.hypot(a - px, b - py); if (d < m) { m = d; c = [i, j, a - px, b - py]; } }
  return h1(c[0], c[1], k + 2) + (h1(c[0], c[1], k + 3) - 0.5) * 1.1 * c[2] + (h1(c[0], c[1], k + 4) - 0.35) * 0.9 * c[3]; }
export function vaggar(hojd, tat) { const ut = [], N = tat ? 16 : 11, du = tat ? 0.8 : 1.1;
  for (const B of BACKAR) for (const [f, w] of B.h2 ? [[kant, 4.2], [kant2, 3.8]] : [[kant, 4.2]]) { const rad = []; for (let u = -B.r; u <= B.r; u += du) { const K = [], X = v => B.x + u * B.c + v * B.s, Z = v => B.z - u * B.s + v * B.c, f0 = f(B, u); let g = 0;
      // Där det bara är grässlänt behöver ingen vägg räknas ut.
      const br = f === kant ? brant1 : brant2; if (Math.max(br(B, u - 4), br(B, u), br(B, u + 4)) < 0.08 || styrka(B, X(f0), Z(f0)) < 0.08) { rad.push({ u: u + B.ph * 7, K: null, g: 0, nx: 0, nz: 0 }); continue; }
      for (let i = 0; i <= N; i++) { const s = lerp(2.4, -w - 2.2, i / N); let v = f0 - s; for (let n = 0; n < 3; n++) v = f0 - s - vrid(X(v), Z(v)); const x = X(v), z = Z(v); K.push({ x, z, y: hojd(x, z), s }); }
      for (let i = 2; i <= N; i++) g = Math.max(g, (K[i - 2].y - K[i].y) / Math.hypot(K[i].x - K[i - 2].x, K[i].z - K[i - 2].z)); const a = K[2], b = K[N - 2], e = 1.5, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, gx = hojd(mx + e, mz) - hojd(mx - e, mz), gz = hojd(mx, mz + e) - hojd(mx, mz - e), l = Math.hypot(gx, gz) || 1; rad.push({ u: u + B.ph * 7, K, g, nx: -gx / l, nz: -gz / l }); }
    // Jämna ut styrkan och riktningen längs kanten, så att klippan smalnar av mjukt ner i gräset.
    const M = Math.round(3 / du); rad.forEach((r, i) => { let g = 0, x = 0, z = 0, n = 0; for (let k = -M; k <= M; k++) { const q = rad[i + k]; if (!q) continue; g += smooth(0.7, 1.15, q.g); x += q.nx; z += q.nz; n++; } const l = Math.hypot(x, z) || 1; r.a = g / n; r.dx = x / l; r.dz = z / l; });
    for (const r of rad) if (r.K) for (const p of r.K) { const t = smooth(2.4, 0.9, p.s) * smooth(-w - 2.2, -w - 0.6, p.s), k = r.a * t, av = p.y / 2.6 + 0.35 * noise(r.u * 0.09, 3), d = brott(r.u / 4.6, p.y / 4.2, 3) * 2.9 + brott(r.u / 1.9 + 40, p.y / 1.7, 13) * 0.8 - 0.55 * (av - Math.floor(av)), upp = smooth(-1.6, 0.6, p.s); p.fx = p.x; p.fz = p.z; p.x += r.dx * d * k * (1 - 0.45 * upp); p.z += r.dz * d * k * (1 - 0.45 * upp); p.y += k * upp * brott(r.u / 3.4 + 80, 0.5, 23) * 1.3 - 0.5 * (1 - smooth(0.05, 0.4, k)); }
    // Inga djupa överhäng: varje punkt ligger minst lika långt ut som den ovanför, och foten går ner i marken.
    for (const r of rad) if (r.K) { let ute = -1e9; r.K.forEach((p, i) => { let o = (p.x - r.K[0].fx) * r.dx + (p.z - r.K[0].fz) * r.dz; if (o < ute - 0.15) { const m = ute - 0.15 - o; p.x += r.dx * m; p.z += r.dz * m; o += m; } ute = Math.max(ute, o); if (i > N - 3) p.y = Math.min(p.y, hojd(p.x, p.z) - 0.5); }); }
    // Varje sammanhängande klippa blir en egen remsa.
    let del = []; for (const r of [...rad, null]) { if (r && r.K) del.push(r); else { if (del.length > 1 && del.some(q => q.a > 0.02)) ut.push(del); del = []; } } } return ut; }

// Det som tar emot hästen: väggens fot, och de stenar på krönet som sticker upp nästan en meter. hor är hur högt stenen når, så att det går att hoppa över.
export function vaggKrock(hojd, lagg) { for (const rad of vaggar(hojd, false)) { let f0 = null, k0 = null; for (const r of rad) { let fot = null, kron = null; if (r.a > 0.12) for (const p of r.K) { const H = p.y - hojd(p.x, p.z), o = r.K[r.K.indexOf(p) - 1]; if (o && p.s < -1.5 && o.H > 1 && H <= 1) { const t = (o.H - 1) / (o.H - H); fot = [lerp(o.x, p.x, t), lerp(o.z, p.z, t)]; } p.H = H; if (r.a > 0.5 && p.s >= -1 && H > 1 && (!kron || H > kron[2])) kron = [p.x, p.z, H]; }
      if (fot && f0) lagg(f0[0], f0[1], fot[0], fot[1], 0.9, 3); if (kron && k0) lagg(k0[0], k0[1], kron[0], kron[1], 0.3, Math.min(kron[2], k0[2])); f0 = fot; k0 = kron; } } }

// Lutningen, uträknad av world.js när marken är klar. Platserna för sten och träd väljs efter den färdiga marken.
// fin: rutorna som har en kant. Klipporna finns bara där.
export function placera(hojd, fri, fin) {
  const KLIPPOR = [], STENAR = [], TRAD = [], BUSK = [], lut = (x, z, e = 1.2) => { const gx = (hojd(x + e, z) - hojd(x - e, z)) / (2 * e), gz = (hojd(x, z + e) - hojd(x, z - e)) / (2 * e); return { gx, gz, g: Math.hypot(gx, gz) }; };
  BACKAR.forEach((BACKE, nr) => { const R = rng(6161 + nr * 101), inne = (x, z, pad) => Math.hypot(x - BACKE.x, z - BACKE.z) < BACKE.r + pad;
  const P = []; for (let x = BACKE.x - BACKE.r; x < BACKE.x + BACKE.r; x += 2) for (let z = BACKE.z - BACKE.r; z < BACKE.z + BACKE.r; z += 2) { const a = x + R() * 2, b = z + R() * 2, r = R(); if (inne(a, b, -12) && fin(a, b)) P.push({ x: a, z: b, r, ...lut(a, b) }); }
  const sten = (x, z, s) => { if (!inne(x, z, -6) || !fri(x, z, 4)) return; STENAR.push({ x, z, y: hojd(x, z), s, ry: R() * 6.28, k: STENAR.length % 4 }); };
  // Nedrasade block och småsten nedanför klipporna.
  for (const c of P.filter(p => p.g > 1.3 && p.r > 0.62)) { const l = lut(c.x, c.z), dx = -l.gx / (l.g || 1), dz = -l.gz / (l.g || 1); if (R() < 0.75) for (let i = 0, n = 1 + R() * 3 | 0; i < n; i++) { const q = 4.5 + R() * R() * 11, w = (R() - 0.5) * 8, x = c.x + dx * q - dz * w, z = c.z + dz * q + dx * w; if (lut(x, z).g < 0.8) sten(x, z, 0.25 + R() * R() * 1.5); } }
  // Hällar och block uppe på höjden och i slänterna, i små grupper.
  for (let i = 0, n = 0; i < 400 && n < 13; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * BACKE.r * 0.85, x = BACKE.x + Math.cos(a) * r, z = BACKE.z + Math.sin(a) * r; if (KLIPPOR.some(o => Math.hypot(o.x - x, o.z - z) < 11) || !fri(x, z, 9) || lut(x, z).g > 0.55) continue; n++; const s = 1.6 + R() * 2.2; KLIPPOR.push({ x, z, y: hojd(x, z) - s * 0.25, s, b: s * 1.25, h: s * 0.8, d: s * 0.95, ry: R() * 6.28, k: KLIPPOR.length % 4 }); for (let j = 0; j < 5; j++) { const b = R() * 6.283, q = s * (1 + R() * 1.1); sten(x + Math.cos(b) * q, z + Math.sin(b) * q, 0.25 + R() * 0.8); } }
  // Träden står i grupper: på krönen, i sänkorna och vid klippornas fot. Mellan grupperna är det öppet.
  const ledig = (x, z, m) => inne(x, z, -4) && !TRAD.some(o => Math.hypot(o.x - x, o.z - z) < m) && !KLIPPOR.some(o => Math.hypot(o.x - x, o.z - z) < o.s * 0.9 + 1.2) && fri(x, z, 6) && lut(x, z).g < 0.75;   // lutningen sist, den tar längst tid
  for (let i = 0, n = 0; i < 900 && n < 25; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * BACKE.r * 0.95, cx = BACKE.x + Math.cos(a) * r, cz = BACKE.z + Math.sin(a) * r, gran = R() < BACKE.gran, m = 4 + R() * 7 | 0; if (!ledig(cx, cz, 17)) continue; n++;
    for (let j = 0; j < m * 3 && j >= 0; j++) { if (TRAD.filter(t => t.g === nr * 100 + n).length >= m) break; const b = R() * 6.283, q = Math.sqrt(R()) * (5 + m), x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q, s = R(), rot = R() * 6.28, mix = R(); if (ledig(x, z, 3.3)) TRAD.push({ g: nr * 100 + n, x, z, h: hojd(x, z), s: gran ? 0.8 + s * 0.95 : 0.7 + s * 0.6, rot, pine: false, sp: mix < 0.85 ? gran : !gran }); }
    for (let j = 0; j < 5; j++) { const b = R() * 6.283, q = 5 + m * 0.8 + R() * 4, x = cx + Math.cos(b) * q, z = cz + Math.sin(b) * q; if (fri(x, z, 4) && inne(x, z, -4) && lut(x, z).g < 0.8) BUSK.push({ x, z, h: hojd(x, z), s: 0.9 + R() * 1.3, rot: R() * 6 }); } }
  for (const c of P.filter(p => p.g > 1.2 && p.r > 0.8)) if (R() < 0.5) { const l = lut(c.x, c.z), q = 5 + R() * 3, x = c.x - l.gx / (l.g || 1) * q, z = c.z - l.gz / (l.g || 1) * q; if (fri(x, z, 4) && lut(x, z).g < 1) BUSK.push({ x, z, h: hojd(x, z), s: 0.7 + R() * 1.1, rot: R() * 6 }); }
  });
  return { KLIPPOR, STENAR, TRAD, BUSK }; }
// Ljust berg i branterna, med en smal övergång så att gränsen mot gräset blir tydlig.
export function backeFarg(x, z, g) { if (backeK(x, z) < 0.05) return null; const a = smooth(0.78, 1.05, g + 0.25 * (noise(x * 0.5, z * 0.5) - 0.5)); if (a < 0.01) return null; const n = noise(x * 0.11, z * 0.11); return [158 + 22 * n, 152 + 20 * n, 143 + 18 * n, a]; }
