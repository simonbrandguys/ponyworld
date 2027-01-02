// Emotes: allt ryttaren och hästen kan visa upp för andra. Här finns listan och rörelserna, bara som siffror.
// js/rider.js gör om siffrorna till en kropp: händer och fötter anges som platser, och armar och ben räknas ut efter dem.
//
// Måtten är meter från höften, sett från ryttaren: [utåt åt den egna sidan, uppåt, framåt]. Axeln sitter vid [0.14, 0.42, -0.05]
// och handflatan når ungefär en halv meter. Hakan är på 0.55 och hjälmens topp på 0.8.
// P.x, y, z   flyttar höften           P.r   vrider hela kroppen        P.sp  böjer ryggen      P.hd  vrider huvudet
// P.h[0, 1]   vänster och höger hand: { p: plats, e: dit armbågen pekar, palm: dit handflatan vänds, curl: knuten hand, idx: pekfingret, th: tummen ut, w: handleden }
// P.f[0, 1]   fötterna: { p: [utåt, höjd över marken, framåt], k: dit knät pekar, yaw, pitch }. P.fr: fötterna följer kroppen, som i en volt
// P.lw        hur mycket benen styrs (till häst sitter de annars kvar i stigbyglarna)
// P.prop      saker i bild: blomma, käpphäst och morötter

// old: rörelsen som äldre flikar visar i stället. cat: fliken i väljaren. on: till fots (foot), till häst (ride) eller båda.
// horse: det hästen gör, se trick i js/horse.js. hold: pågår tills man rör sig. Ljuden ligger i emoljud.js.
// cost: köps för så många hästskor. place: följer med när man hittar platsen (se PLACES i world.js), och tip är ledtråden. Utan något av dem är den gratis.
// Ordningen skickas över nätet. Lägg därför alltid nya SIST.
export const EMOTES = [
  { id: 'hej', name: 'Vinka', cat: 'fin', dur: 2.6, old: 0 },
  { id: 'jubel', name: 'Jubla', cat: 'fin', dur: 2.9, old: 1, still: true },
  { id: 'dans', name: 'Dansa', cat: 'tokig', dur: 7, old: 2, still: true },
  { id: 'klapp', name: 'Applådera', cat: 'fin', dur: 2.8, old: 3 },
  { id: 'tumme', name: 'Tummen upp', cat: 'fin', dur: 2.2, old: 4 },
  { id: 'hjarta', name: 'Hjärta', cat: 'fin', dur: 3.4, old: 5 },
  { id: 'stegra', name: 'Stegra', cat: 'hast', dur: 2.1, old: 6, still: true, horse: 'stegra' },
  { id: 'snurra', name: 'Snurra', cat: 'hast', dur: 1.9, old: 7, still: true, horse: 'snurra' },
  { id: 'kyss', name: 'Slängkyss', cat: 'fin', dur: 2.8, old: 5, cost: 50 },
  { id: 'bug', name: 'Buga', cat: 'fin', dur: 3.4, old: 0, still: true, horse: 'bock', cost: 40 },
  { id: 'sitt', name: 'Sitt ner', cat: 'fin', dur: 900, old: 0, on: 'foot', still: true, hold: true },
  { id: 'piruett', name: 'Piruett', cat: 'konst', dur: 4.4, old: 2, on: 'foot', still: true },
  { id: 'blomma', name: 'Plocka en blomma', cat: 'fin', dur: 6.2, old: 5, on: 'foot', still: true, place: 'orchard', tip: 'I en lund där det doftar äpplen.' },
  { id: 'kyckling', name: 'Kycklingdans', cat: 'tokig', dur: 6.4, old: 2, still: true, place: 'mill', tip: 'Vid en kvarn där ingen mal längre.' },
  { id: 'robot', name: 'Robot', cat: 'tokig', dur: 6, old: 2, still: true, cost: 80 },
  { id: 'floss', name: 'Floss', cat: 'tokig', dur: 5, old: 2, on: 'foot', still: true, cost: 100 },
  { id: 'kapphast', name: 'Käpphäst', cat: 'tokig', dur: 6.4, old: 2, on: 'foot', still: true, cost: 100 },
  { id: 'gitarr', name: 'Luftgitarr', cat: 'tokig', dur: 5.6, old: 2, still: true, cost: 120 },
  { id: 'skratt', name: 'Skratta', cat: 'tokig', dur: 3.8, old: 1, cost: 60 },
  { id: 'somna', name: 'Somna', cat: 'tokig', dur: 5.4, old: 0, still: true, place: 'oak', tip: 'Under ett riktigt gammalt träd.' },
  { id: 'kosack', name: 'Kosackdans', cat: 'konst', dur: 5.6, old: 2, on: 'foot', still: true, cost: 150 },
  { id: 'volt', name: 'Bakåtvolt', cat: 'konst', dur: 3, old: 1, still: true, place: 'vrak', tip: 'På en ö där ett skepp har gått på grund.' },
  { id: 'hjulning', name: 'Hjulning', cat: 'konst', dur: 4.6, old: 1, on: 'foot', still: true, cost: 150 },
  { id: 'jonglera', name: 'Jonglera morötter', cat: 'konst', dur: 7.6, old: 1, still: true, cost: 200 },
  { id: 'cirkus', name: 'Stå på hästryggen', cat: 'konst', dur: 7, old: 1, on: 'ride', still: true, place: 'ring', tip: 'I en cirkel av gamla stenar.' },
  { id: 'hastdans', name: 'Hästdans', cat: 'hast', dur: 6.4, old: 2, still: true, horse: 'dans', cost: 250 },
  { id: 'flin', name: 'Hästflin', cat: 'hast', dur: 3.2, old: 1, still: true, horse: 'flin', place: 'foals', tip: 'Där fölen springer och leker.' },
];
export const EMOTE = Object.fromEntries(EMOTES.map((e, i) => [e.id, Object.assign(e, { i })]));
// Äger spelaren den? Köpta står i save.owned, och de man hittar hör till platserna i save.places. En som läggs in i save.owned på annat sätt, som en belöning, räknas också.
export const ownsEmote = (e, save) => (!e.cost && !e.place) || save.owned.includes('emote:' + e.id) || (!!e.place && save.places.includes(e.place));
export const EMOTE_CATS = [['fin', 'Fina'], ['tokig', 'Tokiga'], ['konst', 'Konster'], ['hast', 'Hästen']];
// Går den att göra just nu? horseNear: hästen står stilla i närheten när man är till fots.
export const canEmote = (e, mounted, horseNear) => (e.on === 'foot' ? !mounted : e.on === 'ride' ? mounted : e.cat !== 'hast' || mounted || horseNear);

const { sin, cos, abs, max, min, PI, floor } = Math, TAU = PI * 2;
const cl = v => max(0, min(1, v)), ss = (a, b, t) => { const k = cl((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => v + (b[i] - v) * k));
const hold = (a, b, c, d, t) => ss(a, b, t) * (1 - ss(c, d, t));   // in mellan a och b, ut mellan c och d
const back = k => { k = cl(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };   // skjuter över målet lite och kommer tillbaka
// Nycklar: [[tid, värde], ...] där värdet är ett tal eller en lista med tal. Mjukt emellan.
const key = (t, K) => { let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return b ? mix(a[1], b[1], ss(a[0], b[0], t)) : a[1]; };

export function newPose() { return { x: 0, y: 0, z: 0, r: [0, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0], h: [null, null], f: [null, null], fr: false, lw: 1, prop: null }; }
const HANG = [0.2, -0.06, 0.02], HIPS = { p: [0.17, 0.1, 0.03], e: [1, 0, -0.5], palm: [-1, 0, -0.2], curl: 0.6 };
const foot = (p = [0.11, 0, 0], o) => ({ p, k: [0.12, 0, 1], yaw: 0.16, pitch: 0, ...o });
const two = (p, e, o) => [{ p, e, ...o }, { p, e, ...o }];
const TADA = { e: [0.6, -1, -0.3], palm: [0, 0.2, 1], curl: 0.1 };

// Dansstegen som både Dansa och Hästdans bygger på. b räknar takter.
function groove(P, b, m) {
  const s = sin(b * PI), d = abs(cos(b * PI)); P.x = 0.09 * s; P.y = -0.06 - 0.045 * (1 - d); P.r = [0, 0.22 * s, -0.07 * s]; P.sp = [0.04, -0.16 * s, 0.14 * s]; P.hd = [0.1 * sin(b * TAU), 0.1 * s, -0.1 * s];
  P.f = [foot([0.13 - 0.05 * max(0, -s), 0.07 * max(0, -s) ** 2, 0.03], { pitch: 0.5 * max(0, -s) }), foot([0.13 - 0.05 * max(0, s), 0.07 * max(0, s) ** 2, 0.03], { pitch: 0.5 * max(0, s) })];
  if (m) { P.x = 0.02 * s; P.y = 0.02 * (1 - d); P.r = [0, 0, -0.03 * s]; }
}

const MOVES = {
  hej(P, t, m) {
    const s = sin(t * 9.5); P.h[0] = { p: [0.36 + 0.1 * s, 0.76 - 0.03 * abs(s), 0.13], e: [0.9, -0.8, -0.1], palm: [0, 0.1, 1], curl: 0.08, w: [0, 0.35 * s] };
    if (!m) P.h[1] = HIPS; P.sp = [0, 0.05, -0.07 + 0.02 * s]; P.hd = [-0.04, 0, -0.14]; P.x = m ? 0 : -0.03; },
  jubel(P, t, m) {
    const T = 0.72, u = ((t - 0.1) / T) % 1, n = floor((t - 0.1) / T), on = t > 0.1 && n < 3, a = on ? hold(0, 0.25, 0.25, 0.4, u) + hold(0.8, 0.9, 0.9, 1, u) : 0, v = on ? cl((u - 0.34) / 0.5) : 0, up = 4 * v * (1 - v);
    P.y = m ? 0.1 * up : 0.26 * up - 0.13 * a; const h = max(0, P.y);
    if (!m) P.f = [foot([0.13 + 0.05 * up, h * 0.95, -0.12 * up], { pitch: 0.6 * up }), foot([0.13 + 0.05 * up, h * 0.95, -0.2 * up], { pitch: 0.7 * up })];
    P.h = [0, 1].map(i => ({ p: mix([0.24, 0.62, 0.2], [0.3, 0.9, 0.06], on ? cl(up * 1.6) : 1).map((q, k) => q + (on ? 0 : k === 1 ? 0.03 * sin(t * 12 + i * 2) : 0)), e: [1, -0.7, 0.1], palm: [0, 0, 1], curl: 1.5 }));
    P.sp = [-0.1 * up + 0.14 * a, 0, 0]; P.hd = [-0.25 * up - 0.05, 0, 0]; },
  dans(P, t, m) {
    const b = t * 1.9; groove(P, b, m); const s = sin(b * PI);
    if (t < 2.7) { const k = cl(0.5 + 0.9 * s), k2 = 1 - k;   // disco: pekar upp åt ena sidan och ner över höften
      P.h = [{ p: mix([-0.02, 0.02, 0.24], [0.36, 0.84, 0.1], k), e: [1, -0.4, 0], palm: [0, 0, 1], curl: 1.4, idx: 0 }, { ...HIPS }]; P.hd = [-0.1 * k, 0.35 * k - 0.1, 0]; P.sp[2] -= 0.1 * k - 0.05 * k2; }
    else if (t < 4.6 || m) { const w = b * PI;   // en våg genom armarna
      P.h = [0, 1].map(i => ({ p: [0.47, 0.42 + 0.17 * sin(w + (i ? PI : 0)), 0.05], e: [0.1, -1 - 0.5 * sin(w), -0.3], palm: [0, -1, 0.2], curl: 0.1, w: [0, 0.5 * sin(w + 1 + (i ? PI : 0))] })); }
    else { const k = ss(4.6, 5.8, t); P.r = [0, TAU * k, 0]; P.fr = k < 1; P.x = 0; P.y = -0.02; P.sp = [0, 0, 0]; const up = hold(4.6, 5, 5.5, 5.9, t), e = ss(5.7, 6.05, t);
      P.f = [foot([0.09, 0, 0]), foot([mix(0.06, 0.24, e), 0.1 * up, 0.05], { yaw: 0.16 + 0.5 * e })];
      P.h = [{ p: mix(mix([0.3, 0.3, 0.2], [0.1, 0.88, 0.05], up), [0.34, 0.84, 0.1], e), e: [1, -0.3, 0], palm: [0, 0, 1], curl: 1.4 * e, idx: 0 }, e > 0.5 ? { ...HIPS } : { p: mix([0.3, 0.3, 0.2], [0.1, 0.88, 0.05], up), e: [1, -0.3, 0], palm: [0, 0, 1] }]; P.hd = [-0.1 * e, 0.4 * e, 0]; } },
  klapp(P, t, m) {
    const c = abs(sin((t - 0.3) / 0.3 * PI)) ** 1.3, y = 0.33 + 0.02 * sin(t * 3); P.h = two([0.015 + 0.13 * c, y, 0.31], [0.7, -1, -0.3], { palm: [-1, 0, 0], curl: 0.05, w: [-0.15, 0] });
    P.sp = [0.02, 0.06 * sin(t * 2.4), 0]; P.hd = [0.07 * sin(t * 10.4), 0, 0.06 * sin(t * 2.4)]; },
  tumme(P, t, m) {
    const k = back(t / 0.45); P.h[1] = { p: mix([0.16, 0.2, 0.16], [0.12, 0.36, 0.44], k), e: [0.5, -1, -0.3], palm: [-1, 0, 0], curl: 1.6, th: 1, w: [-0.15, 0] }; if (!m) P.h[0] = HIPS;
    P.sp = [0.05 * k, 0.16 * k, 0]; P.hd = [0.1 * hold(0.7, 0.85, 0.9, 1.1, t), -0.1 * k, 0.16 * k]; },
  hjarta(P, t, m) {   // händerna på hjärtat, och sedan ett stort hjärta över huvudet
    const k = ss(0.9, 1.45, t), s = sin((t - 1.2) * 3.2) * k; P.h = two(mix([0.0, 0.34, 0.15], [0.06, 0.82, 0.03], k).map((v, i) => (i === 0 ? v + 0.25 * sin(k * PI) : v)), [1, mix(-0.6, 0.35, k), 0.1], { palm: mix([0, 0, -1], [-0.3, -1, 0], k), curl: 0.25, w: [0, -0.75 * k] });
    P.h[1].p[1] -= 0.035 * (1 - k); P.h[1].p[2] += 0.03 * (1 - k); P.sp = [0.04 * (1 - k), 0, 0.12 * s]; P.hd = [0.16 * (1 - k), 0, 0.12 * s]; P.x = m ? 0 : -0.05 * s; },
  stegra(P, t, m) {
    if (m) { const a = t * 9; P.h[0] = { p: [0.06, 0.16, 0.34], e: [1, -0.6, -0.3], curl: 1.4 }; P.h[1] = { p: [0.26 + 0.06 * cos(a), 0.86, 0.1 + 0.08 * sin(a)], e: [1, -0.5, 0], palm: [0, 0, 1], curl: 0.15 }; P.sp = [0.5 * hold(0.1, 0.5, 1.3, 1.9, t), 0, 0]; }
    else { const k = back(t / 0.5); P.h = two(mix([0.22, 0.1, 0.3], [0.24, 0.86, 0.16], k), [1, -0.6, 0], { palm: [0, 0, 1], curl: 0.1 }); P.hd = [-0.2 * k, 0, 0]; } },
  snurra(P, t, m) { const a = t * 10; P.h[1] = { p: [0.2 + 0.07 * cos(a), 0.84, 0.16 + 0.07 * sin(a)], e: [1, -0.7, 0], palm: [0, 0, 1], curl: 1.5, idx: 0 }; if (!m) P.h[0] = HIPS; P.hd = [-0.12, 0, 0]; },
  kyss(P, t, m) {
    const a = ss(0.05, 0.55, t), b = ss(0.95, 1.4, t); P.h[1] = { p: mix(mix([0.16, 0.2, 0.2], [0.0, 0.49, 0.17], a), [0.22, 0.58, 0.42], b), e: [1, -0.8, 0], palm: mix([0, 0.1, -1], [-0.2, 1, 0.3], b), curl: mix(0.5, 0.05, b), w: [mix(0.5, -0.5, b), 0] };
    if (!m) P.h[0] = { p: [0.24, 0.0, -0.12], e: [0.5, 0, -1], palm: [0, 0, -1], curl: 0.2 };
    P.hd = [0.14 * a * (1 - b) - 0.1 * b, 0, 0.16 * b]; P.sp = [0.12 * b, 0.14 * b, 0]; if (!m) { P.f = [foot(), foot([0.12, 0.09 * b, -0.22 * b], { pitch: 0.8 * b })]; P.z = 0.03 * b; } },
  bug(P, t, m) {
    const a = ss(0.05, 0.6, t), d = hold(0.6, 1.25, 2.1, 2.8, t), o = ss(0.6, 1.1, t);
    P.h[1] = { p: mix(mix([0.2, 0, 0.1], [0.4, 0.66, 0.16], a), [-0.06, 0.16, 0.17], o), e: [1, -0.3, 0], palm: mix([0, 0.3, 1], [0, 0, -1], o), curl: 0.15 };
    if (m) { P.sp = [0.55 * d, 0, 0]; P.hd = [0.35 * d, 0, 0]; return; }
    P.h[0] = { p: mix(HANG, [0.38, 0.3, -0.26], d), e: [0.4, 0.3, -1], palm: [0, -0.4, -1], curl: 0.1 }; P.y = -0.13 * d; P.z = -0.1 * d; P.r = [0.28 * d, 0, 0]; P.sp = [0.75 * d, 0, 0]; P.hd = [0.35 * d, 0, 0];
    P.f = [foot([0.11, 0, 0.08 * d]), foot([0.1, 0, -0.34 * d], { yaw: 0.16 + 0.5 * d, pitch: 0.25 * d, k: [0.5, 0, 1] })]; },
  sitt(P, t) {   // sätter sig i gräset, lutar sig bakåt på händerna och vickar på foten
    const a = ss(0, 0.55, t), d = ss(0.35, 1.05, t), b = ss(0.9, 1.5, t), q = max(0, t - 1.5), idle = ss(1.5, 2.5, t);
    P.y = -0.34 * a - 0.41 * d; P.z = -0.16 * d; P.sp = [0.5 * a * (1 - b) - 0.1 * b, 0, 0]; P.r = [-0.3 * d, 0, 0]; P.hd = [0.1 * b + 0.05 * sin(q * 0.9) * idle, 0.4 * idle * sin(q * 0.37), 0.08 * idle * sin(q * 0.5)];
    P.f = [foot([0.12, 0.05 * sin(d * PI), 0.34 * d]), foot([0.13, 0.08 * sin(d * PI), 0.6 * d], { pitch: -0.9 * d + 0.18 * idle * sin(q * 2.6), yaw: 0.35, k: [0.25, 1, 0.3] })];
    P.h = two(mix(mix(HANG, [0.24, 0.05, 0.28], a), [0.24, -0.02, -0.3], d), [0.4, 0.1, -1], { palm: mix([-1, 0, 0], [0, -1, 0], d), curl: 0.1, w: [0.9 * d, 0] }); },
  piruett(P, t) {
    const a = ss(0, 0.55, t), g = ss(0.55, 0.85, t), e = ss(2.9, 3.25, t), k = cl((t - 0.6) / 2.4), turn = 0.35 * k + 0.65 * ss(0, 1, k), on = g * (1 - e);
    P.r = [0, -TAU * 3 * turn, 0]; P.y = -0.13 * a * (1 - g) + 0.085 * on - 0.03 * e; P.fr = k > 0 && k < 1;
    P.f = [foot([mix(0.1, 0.02, on), 0, 0], { pitch: 0.95 * on, yaw: 0.4 }), foot(mix(mix([0.1, 0, -0.16 * a], [0.1, 0.36, 0.06], on), [0.1, 0, -0.3], e), { k: mix([0.3, 0, 1], [1, 0, 0.25], on), pitch: 1.1 * on + 0.5 * e, yaw: 0.5 })];
    const ring = mix([0.1, 0.24, 0.3], [0.08, 0.82, 0.12], ss(1.1, 1.7, t)); P.h = two(mix(mix(mix(HANG, [0.4, 0.3, 0.2], a), ring, g), [0.44, 0.6, 0.12], e), mix([1, -0.1, 0.1], [0.5, -1, 0], e), { palm: mix([-0.6, 0, -1], [0, 0.6, 1], e), curl: 0.15 });
    P.hd = [-0.1 * e, 0, 0]; P.sp = [-0.06 * on - 0.08 * e, 0, 0]; const c = hold(3.5, 3.75, 3.85, 4.2, t); P.sp[0] += 0.3 * c; P.hd[0] += 0.25 * c; },
  blomma(P, t) {
    const d = hold(0, 0.8, 1.35, 2.1, t), n = hold(2, 2.5, 3.5, 4, t), g = ss(3.6, 4.2, t), s = sin((t - 4.2) * 2.4) * g;
    P.y = -0.4 * d; P.z = 0.08 * d; P.r = [0.15 * d, 0, 0]; P.sp = [0.6 * d + 0.08 * n, 0, 0.06 * s]; P.hd = [0.2 * d + 0.24 * n - 0.1 * hold(2.6, 2.9, 3, 3.4, t), 0, 0.14 * s];
    P.f = [foot([0.12, 0, 0.16 * d]), foot([0.11, 0, -0.3 * d], { pitch: 0.95 * d })];
    P.h = [{ p: mix(mix(mix(HANG, [0.1, -0.02, 0.4], d), [0.0, 0.33, 0.24], n), [0.06, 0.3, 0.46], g), e: [0.9, -0.8, -0.2], palm: [-1, 0, 0], curl: 1.3, w: [0, 0] }, { p: mix(mix(HANG, [0.16, 0.06, 0.24], d), [0.2, 0.0, -0.12], g), e: [0.6, 0, -1], palm: [0, 0, -1], curl: 0.3 }];
    if (t > 1.05 && t < 6) P.prop = { k: 'blomma', s: ss(1.05, 1.2, t) * (1 - ss(5.8, 6, t)) }; },
  kyckling(P, t, m) {
    const ph = t < 1.6 ? 0 : t < 3.2 ? 1 : t < 4.7 ? 2 : 3, b = t * 2.9; P.y = -0.03 * abs(sin(b * PI)); P.hd = [0.12 * sin(b * TAU), 0, 0];
    if (ph === 0) { const o = 0.5 + 0.5 * sin(b * TAU); P.h = two([0.24, 0.52, 0.26], [1, -0.8, 0], { palm: [0, -0.3, 1], curl: 1.3 * o, w: [-0.6, 0] }); }                                     // näbben
    else if (ph === 1) { const f = sin(b * TAU); P.h = two([0.17, 0.35, 0.07], [1, 0.75 * f, 0.1], { palm: [0, 0, -1], curl: 1.2 }); P.hd = [0.1, 0.25 * sin(b * PI), 0]; P.y -= 0.03; }              // vingarna
    else if (ph === 2) { const w = sin(b * TAU * 0.9), k = hold(3.2, 3.5, 4.4, 4.7, t); P.r = [m ? 0 : 0.1 * k, 0.28 * w * k * (m ? 0.3 : 1), 0]; P.sp = [0.42 * k, -0.28 * w * k * (m ? 0.3 : 1), 0]; P.hd = [-0.3 * k, 0, 0]; P.y = (m ? 0 : -0.26) * k; P.h = two([0.2, 0.33, 0.02], [0.9, 0.35, -0.8], { palm: [0, 0, -1], curl: 1 }); }   // stjärten
    else { const c = abs(sin((t - 4.8) / 0.35 * PI)) ** 1.3; P.h = two([0.015 + 0.16 * c, 0.38, 0.31], [0.8, -0.9, -0.3], { palm: [-1, 0, 0], curl: 0.05, w: [-0.15, 0] }); }
    if (!m) P.f = [0, 1].map(i => foot([0.14, 0, 0.02], { yaw: 0.45, k: [0.5, 0, 1] })); },
  robot(P, t, m) {   // stela lägen med ryck emellan, och en liten studs när varje del stannar
    const K = [[[.2, .14, .27], [.2, .14, .27], 0, 0, 0], [[.2, .44, .25], [.2, .14, .27], .5, 0, 0], [[.2, .14, .27], [.2, .44, .25], -.5, 0, 0], [[.43, .2, 0], [.43, .6, 0], -.5, .5, 0], [[.43, .6, 0], [.43, .2, 0], .5, -.5, 0], [[.2, .44, .25], [.2, .44, .25], 0, 0, .5], [[.43, .17, .06], [.43, .17, .06], 0, 0, .75], [[.43, .17, .06], [.43, .17, .06], .7, 0, .75], [[.43, .17, .06], [.43, .17, .06], -.7, 0, .75], [[.2, .14, .27], [.2, .44, .25], 0, 0, 0], [[.2, .44, .25], [.2, .14, .27], 0, 0, 0], [[.43, .6, 0], [.43, .6, 0], 0, 0, 0]], D = 0.5;
    const i = min(K.length - 1, floor(t / D)), u = t - i * D, k = cl(u / 0.13), a = K[max(0, i - 1)], b = K[i], j = u > 0.13 ? 0.02 * Math.exp(-(u - 0.13) * 18) * sin((u - 0.13) * 70) : 0, q = n => mix(a[n], b[n], k);
    const side = p => p[0] > 0.35; P.h = [0, 1].map(n => { const p = q(n).slice(); p[1] += j * 1.5; const sd = side(b[n]); return { p, e: sd ? [1, b[n][1] > 0.42 ? 0.1 : 0.6, -0.1] : [0.15, -1, -0.5], palm: sd ? [0, 0, -1] : [-1, 0, 0], curl: 0 }; });
    P.sp = [q(4) * 0.9, q(3), 0]; P.hd = [-q(4) * 0.2, q(2) + j * 2, 0]; if (!m) { P.y = -0.02 + j; P.f = two([0.12, 0, 0], 0).map(() => foot([0.12, 0, 0], { yaw: 0 })); } },
  floss(P, t) {
    const b = t * 2.1, c = -cos(b * PI), n = floor(b), K = max(-1, min(1, c * 1.5)), sd = [1, -1].map(s => s * K), fr = n % 2 ? 1 : -1, pass = abs(sin(b * PI));
    P.x = -0.085 * K; P.r = [0, 0, 0.1 * K]; P.sp = [0.06, 0, -0.16 * K]; P.hd = [0, 0, 0.06 * K]; P.y = -0.06 - 0.02 * pass;
    P.h = [0, 1].map(i => { const f = (i ? -1 : 1) * fr; return { p: [0.05 + 0.42 * sd[i], -0.03 + 0.07 * abs(K), 0.02 + 0.27 * f * pass], e: [0.3, 0, -1], palm: [0, 0, -1], curl: 1.5 }; });
    P.f = [foot([0.15, 0, 0]), foot([0.15, 0, 0])]; },
  kapphast(P, t) {   // galopperar ett varv på käpphästen, och stegrar sig på slutet
    const R = 0.75;
    const a = TAU * ss(0.45, 4.45, t), run = hold(0.35, 0.7, 4.1, 4.5, t), ph = (t - 0.5) / 0.6 * TAU, rear = hold(4.7, 5.05, 5.5, 5.95, t);
    P.x = R - R * cos(a); P.z = R * sin(a); P.r = [0.1 * run - 0.28 * rear, a, -0.14 * run]; P.fr = run > 0.02 || rear > 0.02; P.y = run * (0.09 * abs(sin(ph)) - 0.04) - 0.03 * (1 - run) + 0.02 * rear;
    const st = o => { const q = ph + o; return foot([0.1, run * (0.02 + 0.22 * max(0, sin(q))) + 0, run * 0.27 * cos(q)], { pitch: run * (0.7 * max(0, sin(q)) - 0.15), yaw: 0.05, k: [0.35, 0, 1] }); };
    P.f = [st(0), st(2.2)]; if (rear > 0.02) P.f = [foot([0.1, 0.3 * rear, 0.3 * rear], { k: [0.2, 0, 1] }), foot([0.1, 0, 0.2 * rear], { pitch: 0.28 * rear })];
    P.sp = [0.08 * run, 0, 0]; P.hd = [-0.1 * run + 0.1 * rear, 0, 0]; const w = t * 11;
    P.h = [{ p: [0.02, 0.24 + 0.1 * rear, 0.3], e: [1, -0.6, -0.2], palm: [-1, 0, 0], curl: 1.4 }, { p: mix([0.03, 0.17, 0.25], [0.24 + 0.1 * cos(w), 0.8, 0.06 + 0.13 * sin(w)], hold(0.9, 1.3, 5.6, 6, t)), e: [1, -0.5, 0], palm: [0, 0, 1], curl: 1.3 }];
    P.prop = { k: 'kapp', s: ss(0, 0.25, t) * (1 - ss(6.1, 6.35, t)), rx: -0.3 * rear + 0.07 * run * sin(ph), y: 0.05 * rear }; },
  gitarr(P, t, m) {
    const b = t * 2.6, up = sin(b * TAU), jam = 1 - ss(3.3, 3.5, t), wm = hold(3.3, 3.5, 4.5, 4.7, t), f = ss(4.6, 4.9, t), a = (t - 3.4) * TAU * 1.75;
    P.h = [{ p: mix([0.34 + 0.05 * sin(t * 3.1), 0.36 + 0.04 * sin(t * 3.1), 0.2], [0.34, 0.72, 0.14], f), e: [0.3, -1, 0.1], palm: [-0.3, 0.3, -1], curl: 0.8 + 0.4 * sin(t * 13) },
      { p: f > 0 ? mix([0.04, 0.08, 0.2], [0.06, 0.05, 0.22], f) : wm > 0.5 ? [0.22, 0.4 + 0.46 * cos(a), 0.08 + 0.3 * sin(a)] : [0.05, 0.1 + 0.07 * up * jam, 0.21], e: [1, 0.2, -0.5], palm: [0, 0, -1], curl: 1.1 }];
    const hb = sin(b * PI) ** 2; P.sp = [-0.16 + 0.1 * hb * jam - 0.16 * f, 0.15, 0.06 * sin(t * 2)]; P.hd = [0.34 * hb * jam - 0.3 * f - 0.15 * wm, 0.1, 0];
    if (!m) { P.y = -0.13 - 0.03 * hb; P.r = [-0.06, -0.18 - 0.1 * sin(t * 1.4), 0]; P.f = [foot([0.24, 0, 0.1], { yaw: 0.5, k: [0.5, 0, 1] }), foot([0.2, 0.05 * hb * jam, -0.1], { yaw: 0.5, pitch: 0.3 * hb * jam, k: [0.5, 0, 1] })]; } },
  skratt(P, t, m) {
    const a = hold(0.1, 0.5, 1.7, 2.1, t), b = hold(1.9, 2.3, 2.9, 3.4, t), j = sin(t * 26) * 0.5 + 0.5, sl = abs(sin(t * 7));
    P.sp = [0.55 * a - 0.28 * b + 0.05 * j, 0, 0.05 * sin(t * 3)]; P.hd = [0.2 * a - 0.32 * b + 0.04 * j, 0.1 * sin(t * 4), 0]; P.y = m ? 0 : -0.07 * a - 0.008 * j;
    P.h = [{ p: [0.0, 0.16 + 0.012 * j, 0.16], e: [1, -0.3, 0], palm: [0, 0, -1], curl: 0.3 }, { p: mix([0.06, 0.2, 0.16], [0.14, 0.02 + 0.16 * sl, 0.3], a), e: [1, 0.2, -0.3], palm: mix([0, 0, -1], [0, -1, -0.3], a), curl: 0.15 }]; if (!m) P.r = [0.1 * a - 0.05 * b, 0, 0]; },
  somna(P, t, m) {
    const n = hold(0.4, 1.2, 1.3, 1.5, t) * 0.5, d = ss(1.6, 3.5, t), w = ss(3.72, 3.86, t), k = d * (1 - w), s = sin(t * 1.5) * (1 - w), j = w * Math.exp(-max(0, t - 3.86) * 2.6);   // nickar till, sjunker ihop och vaknar med ett ryck
    P.sp = [0.1 * n + (m ? 0.95 : 0.35) * k - 0.16 * j, 0, 0.05 * s + (m ? 0.14 : 0.25) * k]; P.hd = [0.5 * n + 0.45 * k - 0.1 * j, w * 0.75 * sin((t - 3.9) * 6) * (1 - ss(4.7, 5.2, t)), 0.25 * k];
    if (!m) { P.r = [0.05 * k, 0, -0.24 * k]; P.x = 0.14 * k; P.y = -0.1 * k + 0.05 * j; P.f = [foot([0.12, max(0, 0.05 * j), 0]), foot([0.14, max(0, 0.05 * j), 0])]; }
    const arm = mix(mix([0.2, 0.0, 0.06], m ? [0.24, -0.08, 0.3] : [0.16, -0.08, 0.12], k), [0.42, 0.44, 0.22], cl(j * 1.3)); P.h = two(arm, [0.5, -0.1, -1], { palm: mix([-1, 0, 0], [0, 0, 1], j), curl: 0.35 - 0.3 * j }); },
  kosack(P, t) {
    const d = hold(0, 0.5, 4.4, 4.6, t), T = 0.44, b = (t - 0.5) / T, on = t > 0.5 && t < 4.4, n = floor(b), u = b - n, kk = on ? sin(u * PI) ** 0.8 : 0, L = n % 2 ? 1 : 0, air = cl((t - 4.55) / 0.42), up = 4 * air * (1 - air), fin = ss(4.5, 4.7, t);
    P.y = -0.43 * d + 0.055 * kk * d - 0.06 * hold(4.95, 5.02, 5.05, 5.25, t) + 0.42 * up; const hh = max(0, 0.42 * up);
    P.f = [0, 1].map(i => (on && i === L ? foot([0.13 + 0.06 * kk, 0.02 + 0.13 * kk, 0.02 + 0.56 * kk], { pitch: -0.75 * kk, k: [0.5, 0.3, 1], yaw: 0.3 }) : foot([0.12 - 0.05 * kk * d + 0.34 * up, hh * 0.9 + 0.1 * up, 0.02], { pitch: 0.5 * d, k: [0.8, 0, 1], yaw: 0.4 })));
    P.sp = [0.05 * d, 0.1 * (L ? 1 : -1) * kk, 0]; P.hd = [-0.08, 0, 0]; const arms = mix([-0.1, 0.34, 0.2], [0.42, 0.72, 0.08], fin);
    P.h = two(arms, mix([1, 0, 0.5], [0.5, -1, 0], fin), { palm: mix([0, -1, 0], [0, 0, 1], fin), curl: 0.1 }); P.h[1].p = P.h[1].p.slice(); P.h[1].p[1] -= 0.05 * (1 - fin); P.h[1].p[2] += 0.04 * (1 - fin); },
  volt(P, t, m) {
    const c = hold(0, 0.36, 0.4, 0.52, t), u = cl((t - 0.5) / 0.86), up = 4 * u * (1 - u), tk = hold(0.1, 0.3, 0.66, 0.92, u), l = hold(1.34, 1.44, 1.5, 1.85, t), fin = ss(1.5, 1.85, t), air = u > 0 && u < 1;
    P.y = (m ? 1.0 : 1.05) * up - (m ? 0 : 0.24) * c - (m ? 0.02 : 0.2) * l; P.r = [-TAU * (u < 0.5 ? 2 * u * u * 0.9 + 0.1 * u : 1 - (2 * (1 - u) * (1 - u) * 0.9 + 0.1 * (1 - u))), 0, 0]; P.fr = air; P.lw = m ? (air ? cl(up * 2.2) : 0) : 1;
    P.f = two(0, 0).map(() => foot(mix([0.11, 0, 0], [0.13, 0.42, 0.24], tk), { pitch: air ? 0.7 * up : 0, k: [0.2, 0.2, 1] })); P.sp = [0.35 * c + 0.45 * tk + 0.3 * l - 0.08 * fin, 0, 0]; P.hd = [-0.1 * c + 0.3 * tk - 0.1 * fin, 0, 0];
    const sw = ss(0.38, 0.56, t); P.h = two(mix(mix(mix(mix(HANG, [0.22, 0.02, -0.3], c), [0.2, 0.9, 0.12], sw), [0.2, 0.0, 0.34], tk), t > 1.3 ? mix([0.34, 0.25, 0.3], [0.4, 0.76, 0.1], fin) : [0.2, 0.0, 0.34], t > 1.3 ? 1 : tk), t > 1.3 ? TADA.e : [0.7, 0, -1], { palm: fin > 0.3 ? TADA.palm : [-1, 0, 0], curl: 0.2 }); },
  hjulning(P, t) {
    const go = (a, t2) => cl((t - a) / t2), u1 = go(0.45, 1.05), u2 = go(2.0, 1.05), e = u => u * u * (3 - 2 * u) * 0.6 + u * 0.4, a = e(u1) - e(u2), u = u2 > 0 ? u2 : u1, air = u > 0 && u < 1, sgn = u2 > 0 ? -1 : 1, sp = air ? sin(u * PI) : 0, q = abs(sin(a * TAU)), fin = ss(3.1, 3.5, t), prep = hold(0, 0.4, 0.45, 0.7, t) + hold(1.6, 1.95, 2, 2.25, t);
    P.x = 1.95 * a; P.r = [0, 0, -TAU * a]; P.fr = a > 0.001; P.y = -0.2 * q * sp; const w = sp * 0.5;
    P.f = [0, 1].map(i => { const lead = (i ? -1 : 1) * sgn; return foot([0.14 + w * 0.72, 0.1 * sp + 0.16 * w, 0], { pitch: 0.7 * sp, yaw: 0.3, k: [0.6, 0, 1], lead }); });
    P.h = two(mix(mix([0.3, 0.84, 0.03], [0.22, 0.92, 0.0], sp), [0.4, 0.76, 0.1], fin), [1, -0.2, 0], { palm: [0, sp * 2, 1], curl: 0.05, w: [-0.7 * sp, 0] }); P.sp = [0, 0, -0.14 * prep * sgn]; P.hd = [-0.25 * sp - 0.08 * fin, 0, 0]; },
  jonglera(P, t, m) {   // tre morötter i en vanlig kaskad: varje morot hålls i 0,28 s och flyger i 0,62 s. Den sista fångas i munnen.
    const D = 0.28, F = 0.62, C = 0.9, t0 = 0.5, q = t - t0, END = 4.8, hp = (i, x) => { const h = (((x + (i ? 0.3 : 0)) % 0.6) + 0.6) % 0.6, k = h < D ? h / D : 1 - (h - D) / (0.6 - D), dip = h < D ? -0.07 * sin(k * PI) : 0.02 * sin(k * PI); return [mix(0.25, 0.1, k), 0.2 + dip, 0.33]; };
    const qe = max(0, min(q, END)), fin = ss(END + 1.15, END + 1.5, q), look = hold(END, END + 0.25, END + 1.0, END + 1.3, q), HL = q < END ? hp(0, qe) : [0.2, 0.17, 0.3], HR = q < END + 0.3 ? hp(1, max(0, q)) : [0.25, 0.2, 0.33];
    P.h = [HL, HR].map(p => ({ p: mix(p, [0.42, 0.58, 0.16], fin), e: [0.35, -1, -0.5], palm: [0, 1, 0.1], curl: 0.6 })); const carry = i => { const p = P.h[i].p; return [(i ? -1 : 1) * p[0], p[1] + 0.05, p[2]]; };
    const mouth = [0, 0.585, 0.17], C3 = [], arc = (a, b, u, top) => [mix(a[0], b[0], u), mix(a[1], b[1], u) + top * 4 * u * (1 - u), mix(a[2], b[2], u)];
    const at = (i, x) => { const p = hp(i, x); return [(i ? -1 : 1) * p[0], p[1] + 0.05, p[2]]; };
    for (let n = 0; n < 3; n++) { let p, spin = 0; const x = q - n * 0.6, b = ((x % 1.8) + 1.8) % 1.8;
      if (q < 0) { p = carry(n === 1 ? 1 : 0); p = [p[0] + (n === 2 ? 0.04 : 0), p[1], p[2] - (n === 2 ? 0.03 : 0)]; }
      else if (x < 0) p = n === 2 && q < 1.2 ? (q < 0.3 ? carry(1) : [-0.24, 0.24, 0.33]) : carry(0);
      else if (q >= END && n === 2) p = carry(0);
      else if (q >= END + 0.3 && n === 1) p = carry(1);
      else if (q >= END - 0.02 && n === 0) { const u = (q - END + 0.02) / 0.96; p = u < 1 ? arc(at(1, END - 0.02), mouth, u, 0.62) : mouth; spin = u < 1 ? u * 2 : 0; }
      else if (b < D) p = at(0, q); else if (b < C) { const u = (b - D) / F, s = q - b + D; p = arc(at(0, s), at(1, s + F), u, 0.5); spin = u; } else if (b < C + D) p = at(1, q); else { const u = (b - C - D) / F, s = q - b + C + D; p = arc(at(1, s), at(0, s + F), u, 0.5); spin = u; }
      C3.push({ p, spin, eat: n === 0 && q > END + 1 ? 1 - 0.3 * floor(max(0, q - END - 1) / 0.5) : 1, mouth: n === 0 && q > END + 0.94 }); }
    P.prop = { k: 'morot', s: ss(0, 0.2, t) * (1 - ss(7.3, 7.5, t)), c: C3 }; P.hd = [-0.14 - 0.3 * look + 0.05 * sin(t * 10) * fin, 0.07 * sin(q * 10.5) * (1 - fin), 0]; P.sp = [-0.1 * look - 0.04, 0, 0]; if (!m) { P.y = -0.05 - 0.02 * abs(sin(q * 5.2)); P.f = [foot([0.14, 0, 0]), foot([0.14, 0, 0])]; } },
  cirkus(P, t) {   // ställer sig på sadeln, hittar balansen, sträcker ut ett ben bakåt och sätter sig igen
    const a = hold(0, 0.75, 6.1, 6.8, t), u = hold(0.8, 1.5, 5.3, 6.0, t), wob = (hold(1.3, 1.5, 2, 2.6, t) * 0.14 + 0.02 * u) * sin(t * 8), g = hold(2.7, 3.4, 4.4, 5, t);
    P.lw = a; P.y = a * 0.42 + u * 0.43 - 0.03 * g; P.z = -0.06 * a; P.r = [0.45 * g, 0, wob]; P.sp = [0.5 * a * (1 - u) - 0.25 * g, 0, -wob * 1.4]; P.hd = [-0.25 * g, 0, -wob];
    P.f = [foot([0.09, 0.02, -0.02], { yaw: 0.12, k: [0.3, 0, 1] }), foot(mix([0.09, 0.02, -0.02], [0.08, 0.66, -0.74], g), { yaw: 0.12, pitch: 1.5 * g, k: mix([0.3, 0, 1], [0.3, -1, 0.2], g) })];
    P.h = two(mix(mix([0.14, 0.05, 0.34], [0.1, 0.0, 0.34], a), [0.5, 0.45, 0.04], u), mix([0.5, -0.2, -1], [0.1, -1, -0.3], u), { palm: [0, -1, 0], curl: 0.15 * u + 0.5 * (1 - u) }); P.h[0].p[1] += wob * 1.4; P.h[1].p = P.h[1].p.map((v, i) => (i === 1 ? v - wob * 2.8 : v)); },
  hastdans(P, t, m) {
    const b = t * 1.9, s = sin(b * PI); groove(P, b, m); const k = ss(3.1, 3.4, t);
    P.h = [0, 1].map(i => { const g = (i ? -1 : 1) * s; return { p: mix([0.24, 0.5 + 0.16 * g, 0.26], [0.26 + 0.08 * s * (i ? -1 : 1), 0.86, 0.06], k), e: [1, -0.8, 0], palm: [0, 0, 1], curl: mix(1.3, 0.1, k) }; }); },
  flin(P, t, m) {
    const j = sin(t * 24) * 0.5 + 0.5, k = hold(0.7, 1.1, 2.5, 3, t); P.h[1] = { p: mix([0.2, 0.1, 0.2], [0.0, 0.53, 0.18], k), e: [1, -0.7, 0], palm: [0, 0, -1], curl: 0.25, w: [0.3, 0] }; if (!m) P.h[0] = { p: mix(HANG, [0.12, 0.36, 0.44], k), e: [0.6, -1, 0], palm: [0, -1, 0], curl: 1.4, idx: 0 };
    P.sp = [0.14 * k + 0.03 * j * k, 0.12 * k, 0]; P.hd = [0.1 * k + 0.05 * j * k, 0, 0.14 * k]; },
};
// Fyller P med läget t sekunder in i rörelsen. mounted: sitter på hästen.
export function poseEmote(P, id, t, mounted) {
  P.x = P.y = P.z = 0; P.r = [0, 0, 0]; P.sp = [0, 0, 0]; P.hd = [0, 0, 0]; P.h = [null, null]; P.fr = false; P.lw = mounted ? 0 : 1; P.prop = null; P.f = [foot(), foot()];
  const f = MOVES[id]; if (f) f(P, t, mounted); return !!f;
}
