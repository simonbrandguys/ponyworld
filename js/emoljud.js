// Ljuden till emotes: vad som låter och när. Själva ljudgörandet finns i audio.js.
// SOUNDS[id] är en lista i tidsordning: [sekund, ljud]. Ljudet är antingen ett namn som sfx i audio.js känner till,
// eller en lista med byggstenar som låter samtidigt:
//   ['t', ton i Hz, längd, styrka, vågform, glidning]   en ton
//   ['b', frekvens, q, längd, styrka, filter]            brus
//   ['v', vokal, ton från, ton till, längd, styrka]       en röst
//   ['g', ton i Hz, längd, styrka]                       elgitarr
// Långa ljud är uppdelade i korta bitar, så att det blir tyst direkt när man avbryter en emote.
const N = n => 440 * 2 ** ((n - 69) / 12);   // tonhöjd från notnummer, 60 är ett c
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const at = (t, ...s) => [[t, s]];

const bell = (n, v = 0.1, d = 0.5) => [['t', N(n), d, v, 'sine'], ['t', N(n + 12), d * 0.5, v * 0.3, 'sine']];
const box = (n, v = 0.1) => [['t', N(n), 0.5, v, 'triangle'], ['t', N(n + 24), 0.14, v * 0.25, 'sine']];      // speldosa
const pluck = (n, v = 0.1, d = 0.22) => [['t', N(n), d, v, 'triangle'], ['t', N(n) * 2.01, d * 0.4, v * 0.35, 'sawtooth']];
const brass = (n, d, v = 0.09) => [['t', N(n), d, v, 'sawtooth'], ['t', N(n) * 1.004, d, v * 0.7, 'square'], ['t', N(n + 12), d * 0.8, v * 0.3, 'triangle']];
const reed = (n, d, v = 0.035) => [['t', N(n), d, v, 'square'], ['t', N(n) * 1.007, d, v, 'sawtooth']];      // dragspel
const kick = (v = 0.4) => [['t', 130, 0.16, v, 'sine', 0.35]], hat = (v = 0.06) => [['b', 7500, 0.7, 0.04, v, 'highpass']], snare = (v = 0.16) => [['b', 1900, 0.7, 0.11, v], ['t', 190, 0.07, v * 0.5, 'triangle', 0.7]];
const whoosh = (v = 0.2) => [['b', 700, 0.8, 0.28, v], ['b', 1700, 0.9, 0.2, v * 0.5]];
const sparkle = (t, n, v = 0.06) => [0, 4, 7, 12, 16].flatMap((q, i) => at(t + i * 0.06, ...bell(n + q, v, 0.4)));
const tada = (t, n = 67) => [...at(t, ...brass(n, 0.13), ...brass(n + 4, 0.13, 0.055)), ...at(t + 0.18, ...brass(n + 5, 0.7), ...brass(n + 9, 0.7, 0.06), ...brass(n + 12, 0.7, 0.045))];
const grass = (v = 0.1) => [['b', 2600, 0.6, 0.22, v, 'highpass'], ['b', 700, 0.8, 0.14, v]];

// Trummor och bas till danserna. beat: längden på ett taktslag.
const funk = (t0, n, beat, bass) => row(n, i => { const t = t0 + i * beat; return [...at(t, ...(i % 2 ? snare() : kick()), ['t', N(bass[i % bass.length]), 0.2, 0.15, 'triangle']), ...at(t + beat / 2, ...hat(), ['t', N(bass[(i + 1) % bass.length] + 12), 0.1, 0.07, 'triangle'])]; });

const DANCE = 1 / 1.9, KO = 0.44, CIRK = [72, 71, 72, 71, 70, 71, 70, 69, 67, 69, 71, 72, 74, 76, 74, 72];
const raw = {
  hej: [...at(0.1, ['v', 'e', 300, 390, 0.17, 0.2]), ...at(0.28, ['v', 'i', 400, 330, 0.16, 0.14])],
  jubel: [...at(0.15, ['v', 'o', 300, 520, 0.42, 0.2]), ...at(0.87, ['v', 'o', 340, 600, 0.42, 0.2]), ...at(1.59, ['v', 'a', 380, 680, 0.55, 0.22]), ...sparkle(1.7, 72)],
  dans: [...funk(0.05, 12, DANCE, [43, 43, 46, 48]), ...row(12, i => (i % 4 === 3 ? at(0.05 + i * DANCE + DANCE / 2, ...pluck(74, 0.07), ...pluck(77, 0.06)) : i % 4 === 1 ? at(0.05 + i * DANCE, ...pluck(70, 0.06), ...pluck(74, 0.05)) : []))],
  klapp: row(8, i => [[0.3 + i * 0.3, 'clap']]),
  tumme: at(0.22, ['t', 420, 0.09, 0.2, 'sine', 2.2], ...bell(84, 0.08, 0.5)),
  hjarta: [[0.1, 'heart'], [0.75, 'heart'], ...[64, 67, 71, 76].flatMap((n, i) => at(1.3 + i * 0.13, ...bell(n, 0.09, 1)))],
  stegra: [[0.05, 'snort'], [0.3, 'whinny']],
  snurra: row(4, i => at(0.1 + i * 0.3, ['b', 500 + i * 220, 1.2, 0.26, 0.2], ['t', N(62 + i * 4), 0.24, 0.07, 'triangle', 1.3])),
  kyss: [...at(1.0, ['b', 2600, 2.5, 0.05, 0.3], ['t', 620, 0.07, 0.18, 'sine', 2.1]), ...sparkle(1.25, 79, 0.045)],
  bug: [67, 72, 76, 79].flatMap((n, i) => at(0.55 + [0, 0.16, 0.32, 0.48][i], ...brass(n, i === 3 ? 0.8 : 0.14))),
  sitt: [...at(0.45, ...grass(0.13)), ...at(0.75, ...grass(0.08)), ...at(1.2, ['v', 'a', 300, 190, 0.5, 0.1], ['b', 900, 0.7, 0.5, 0.05])],
  piruett: [76, 79, 84, 83, 79, 76, 77, 81, 86, 84, 81, 77, 79, 83].flatMap((n, i) => at(0.55 + i * 0.17, ...box(n))).concat(at(3.1, ...box(84, 0.12), ...box(76, 0.08), ...box(72, 0.08))),
  blomma: [...at(1.0, ...grass(0.1), ['t', 500, 0.06, 0.14, 'sine', 1.8]), ...at(2.55, ['b', 1500, 1, 0.3, 0.09]), ...at(2.95, ['b', 1700, 1, 0.34, 0.11]), ...at(3.5, ['v', 'a', 330, 250, 0.45, 0.1]), ...sparkle(4.2, 76, 0.05)],
  kyckling: [...row(8, i => at(0.1 + i * 0.345, ['v', 'o', 460, 640, 0.07, 0.2], ['b', 1800, 2, 0.03, 0.08])), ...row(4, i => at(3.2 + i * 0.345, ['t', N(67 + (i % 2) * 4), 0.2, 0.1, 'square', 1.2])), ...at(4.5, ['v', 'a', 520, 800, 0.3, 0.2]), ...row(4, i => [[4.8 + i * 0.35, 'clap']])],
  robot: row(12, i => at(i * 0.5, ['t', [300, 420, 360, 500, 260, 440][i % 6], 0.12, 0.05, 'sawtooth', [1.6, 0.6, 1.4][i % 3]], ['t', 95, 0.12, 0.09, 'square', 1.1]).concat(at(i * 0.5 + 0.14, ['t', 1250 + (i % 3) * 220, 0.04, 0.05, 'square'], ['b', 2600, 3, 0.03, 0.12]))),
  floss: row(10, i => [...at(i / 2.1 + 0.05, ...kick(0.36), ['t', N([45, 45, 48, 50, 52][i % 5]), 0.16, 0.08, 'sawtooth']), ...at(i / 2.1 + 0.29, ...snare(0.12), ['t', N([69, 72, 74, 76, 74][i % 5]), 0.12, 0.05, 'square'])]),
  kapphast: [...row(14, i => at(0.5 + i * 0.3, ['t', i % 2 ? 1050 : 820, 0.05, 0.16, 'triangle', 0.8], ['b', 1500, 3, 0.03, 0.14])), [4.9, 'neigh2']],
  gitarr: [[40, 0.34], [40, 0.16], [43, 0.34], [45, 0.34], [40, 0.34], [43, 0.16], [46, 0.16], [45, 0.5]].reduce((a, [n, d]) => { a.l.push(...at(a.t, ['g', N(n), d, 0.14]), ...at(a.t, ...kick(0.25))); a.t += d + 0.045; return a; }, { l: [], t: 0.15 }).l.concat([64, 67, 69, 72, 76, 79].flatMap((n, i) => at(3.35 + i * 0.19, ['g', N(n - 12), 0.18, 0.1])), at(4.6, ['g', N(40), 0.9, 0.17], ...kick(0.3))),
  skratt: [...row(6, i => at(0.3 + i * 0.19, ['v', 'a', 400 - i * 14, 320 - i * 14, 0.12, 0.22], ['b', 1600, 0.8, 0.07, 0.05])), ...at(1.75, ['b', 1300, 0.8, 0.28, 0.1]), ...row(6, i => at(2.1 + i * 0.17, ['v', i % 2 ? 'a' : 'e', 470 - i * 24, 370 - i * 22, 0.11, 0.2 - i * 0.018]))],
  somna: [[0.45, 'yawn'], ...[1.75, 2.75].flatMap(t => [...row(7, i => at(t + i * 0.055, ['b', 190 + i * 12, 1.6, 0.06, 0.34, 'lowpass'], ['t', 88 + i * 2, 0.05, 0.08, 'sawtooth'])), ...at(t + 0.5, ['t', 760, 0.34, 0.035, 'sine', 0.72])]), ...at(3.74, ['v', 'a', 420, 760, 0.22, 0.24])],
  kosack: [...row(9, i => { const t = 0.5 + i * KO, b = [45, 52][i % 2], m = [[69, 72], [76, 72], [71, 74], [76, 74], [72, 69], [71, 68], [69, 72], [71, 68], [69, 69]][i]; return [...at(t, ['t', N(b), 0.16, 0.16, 'triangle'], ...reed(m[0], 0.18), ...kick(0.2)), ...at(t + KO / 2, ...reed(m[1], 0.16), ...reed(60, 0.1, 0.014), ...reed(64, 0.1, 0.014), ...hat(0.05))]; }), ...at(4.55, ['v', 'e', 420, 660, 0.34, 0.24]), [4.95, 'land'], ...at(4.97, ...reed(69, 0.4), ...reed(73, 0.4, 0.025), ...reed(76, 0.4, 0.025))],
  volt: [...at(0.48, ['t', 240, 0.3, 0.13, 'triangle', 2.6]), [0.5, 'hop'], ...at(0.66, ...whoosh(0.26)), ...at(0.92, ...whoosh(0.18)), [1.38, 'land'], ...tada(1.6)],
  hjulning: [[0.75, 'hop'], ...at(0.8, ...whoosh(0.2), ['t', 420, 0.5, 0.07, 'triangle', 1.9]), [1.45, 'land'], [2.3, 'hop'], ...at(2.35, ...whoosh(0.2), ['t', 800, 0.5, 0.07, 'triangle', 0.55]), [3, 'land'], ...at(3.15, ['v', 'e', 360, 560, 0.3, 0.18])],
  jonglera: [...row(16, i => [...at(0.5 + i * 0.3, ['t', N(CIRK[i]), 0.2, 0.05, 'square'], ['t', N(CIRK[i] + 12), 0.14, 0.03, 'triangle']), ...at(0.5 + i * 0.3, ['t', N(i % 2 ? 55 : 48), 0.1, 0.11, 'triangle'])]), ...at(5.3, ['t', 1300, 0.9, 0.05, 'sine', 0.42]), [5.66, 'crunch'], ...sparkle(6.9, 72)],
  cirkus: [...row(26, i => at(0.7 + i * 0.075, ['b', 1500, 0.8, 0.06, 0.035 + i * 0.0035], ['b', 260, 1.2, 0.05, 0.05 + i * 0.004])), ...at(2.72, ...kick(0.3), ['b', 5200, 0.5, 0.9, 0.16, 'highpass']), ...tada(2.75, 65), ...row(6, i => [[4.0 + i * 0.17, 'clap']])],
  hastdans: [...row(12, i => { const t = 0.05 + i * DANCE, r = [55, 55, 60, 62][(i >> 1) % 4]; return [...at(t, ['t', N(r - 12), 0.18, 0.16, 'triangle'], ['t', 900, 0.05, 0.13, 'triangle', 0.8], ['b', 1500, 3, 0.03, 0.1]), ...[0, 1, 2, 3].flatMap(k => at(t + k * DANCE / 4, ...pluck(r + [12, 16, 19, 16][k], k ? 0.06 : 0.09, 0.14))), ...at(t + DANCE / 2, ['t', 700, 0.05, 0.11, 'triangle', 0.8])]; }), [6.2, 'nicker']],
  flin: [[0.15, 'nicker'], ...at(1.05, ['t', 260, 0.34, 0.12, 'triangle', 1.9], ['t', 265, 0.34, 0.05, 'square', 1.9]), ...at(1.5, ['t', 340, 0.3, 0.1, 'triangle', 1.8]), ...at(1.95, ...bell(91, 0.08, 0.7))],
};
export const SOUNDS = Object.fromEntries(Object.entries(raw).map(([id, l]) => [id, l.sort((a, b) => a[0] - b[0])]));
