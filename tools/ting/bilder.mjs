// Gör bilderna på allt man kan välja och köpa (assets/ting/<del>_<sak>.webp) ur spelets egna modeller.
// Kör från repots rot när en ny sak har lagts till i js/data.js:  node tools/ting/bilder.mjs [del ...]
// Kräver playwright, python3 med Pillow, och three 0.160 uppackat (sätt THREE_DIR till mappen).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.cwd(), THREE_DIR = process.env.THREE_DIR || '/tmp/three/package', OUT = path.join(ROOT, 'assets/ting'), TMP = fs.mkdtempSync('/tmp/ting-'), only = process.argv.slice(2);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.gltf': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!DOCTYPE html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'); }
  const f = [u.startsWith('/three/') ? path.join(THREE_DIR, u.slice(7)) : path.join(ROOT, u), path.join(ROOT, 'docs/play', u)].find(p => fs.existsSync(p)); if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 320 } });
p.on('pageerror', e => console.log('fel', e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
const jobs = await p.evaluate(async () => {
  const THREE = await import('three'), { buildHorse, loadHorseModel, HORSE_OPT } = await import('/js/horse.js'), { buildRider, loadRiderModels } = await import('/js/rider.js'), { tackGeos } = await import('/js/tackmesh.js'), { OPTIONS, defaultSave } = await import('/js/data.js');
  await Promise.all([loadHorseModel(), loadRiderModels()]);
  const R3 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R3.setSize(320, 320); R3.toneMapping = THREE.ACESFilmicToneMapping; R3.toneMappingExposure = 1;
  HORSE_OPT.blob = false; const H = buildHorse(), R = buildRider(), hold = new THREE.Group(), sc = new THREE.Scene(), item = new THREE.Group(), T = tackGeos(); hold.add(R.root); H.seat.add(hold); sc.add(H.root, item, new THREE.HemisphereLight('#eaf2ff', '#a08a68', 1.6));
  for (const [c, i, x, y, z] of [['#fff1d8', 2.6, -3, 6, 6], ['#cfe2ff', 1.2, 6, 3, -2]]) { const s = new THREE.DirectionalLight(c, i); s.position.set(x, y, z); sc.add(s); }
  const base = { ...defaultSave().look, coat: 'fux', mane: 'ljus', maneStyle: 'lang', pattern: 'ingen', blaze: 'ingen', legs: 'strumpor', saddle: 'brun', pad: 'vit', rug: 'inget', wraps: 'inga', bridle: 'brun', top: 'vit', helmet: 'svart', pants: 'beige', boots: 'svart', hair: 'blond', hairStyle: 'svans', skin: 'a', body: 'tjej' };
  const MANE = { fux: 'ljus', brun: 'svart', morkbrun: 'svart', svart: 'svart', skimmel: 'gra', isabell: 'vit', black: 'svart', vit: 'vit', palomino: 'vit', silver: 'vit', rodskimmel: 'rod', natt: 'svart', guld: 'vit' };
  // vad som visas, kamerans plats, vad den tittar på, hur vid bilden är, och vad hästen har på sig
  const HEAD = [[2.1, 2.0, 2.7], [0, 1.88, .95], 29], V = { coat: HEAD, mane: HEAD, bridle: HEAD, blaze: [[.75, 2.05, 3.6], [0, 1.9, 1.2], 20], maneStyle: [[3.2, 2.2, 1.3], [0, 1.85, .7], 25], pattern: [[4.4, 1.6, 1.2], [0, 1.35, .1], 33], rug: [[4.6, 2, 2.4], [0, 1.3, .16], 36], legs: [[3, .9, 2.5], [0, .5, .55], 23], wraps: [[3, .9, 2.5], [0, .5, .55], 23],
    helmet: [[.75, 2.58, 1.6], [0, 2.44, -.05], 15], hair: [[1.25, 2.62, .5], [0, 2.38, -.08], 24], hairStyle: [[1.25, 2.62, .5], [0, 2.38, -.08], 24], skin: [[.5, 2.5, 1.6], [0, 2.42, -.05], 14], top: [[.95, 2.5, 2.1], [0, 2.3, -.05], 25], body: [[1.1, 2.4, 2.8], [0, 2.15, 0], 27], pants: [[2.4, 1.75, 1.0], [0, 1.62, .08], 24], boots: [[2.4, 1.3, 1.2], [0, 1.17, .1], 21] };
  const RID = ['helmet', 'top', 'pants', 'boots', 'hair', 'hairStyle', 'skin', 'body'], MASK = { coat: 0, mane: 0, maneStyle: 0, blaze: 0, legs: 0, pattern: 0, bridle: 4, wraps: 16, rug: 8 };
  const cv = document.createElement('canvas'); cv.width = cv.height = 320; const x = cv.getContext('2d', { willReadFrequently: true });
  const snap = ([pos, at, fov]) => { const c = new THREE.PerspectiveCamera(fov, 1, .05, 50); c.position.set(...pos); c.lookAt(...at); sc.updateMatrixWorld(true);
    const g = col => { sc.background = new THREE.Color(col); R3.render(sc, c); x.drawImage(R3.domElement, 0, 0); return x.getImageData(0, 0, 320, 320); }, B = g('#000'), W = g('#fff'), O = x.createImageData(320, 320);
    for (let i = 0; i < B.data.length; i += 4) { const px = i / 4 % 320, py = i / 1280 | 0, e = Math.min(1, px / 44, (319 - px) / 44, (319 - py) / 44, py / 26), soft = e * e * (3 - 2 * e);   // det som går utanför bilden tonar ut i stället för att klippas rakt av
      const a = 255 - Math.max(0, (W.data[i] - B.data[i] + W.data[i + 1] - B.data[i + 1] + W.data[i + 2] - B.data[i + 2]) / 3); O.data[i + 3] = a * soft; for (let k = 0; k < 3; k++) O.data[i + k] = a > 3 ? Math.min(255, B.data[i + k] * 255 / a) : 0; } x.putImageData(O, 0, 0); return cv.toDataURL('image/png'); };
  window.ting = (key, id) => { const it = OPTIONS[key].items.find(i => i.id === id), tack = key === 'saddle' || key === 'pad', rid = RID.includes(key);
    H.root.visible = !tack; item.visible = tack; item.clear();
    if (tack) { const m = new THREE.MeshStandardMaterial({ color: it.c, roughness: key === 'pad' ? .9 : .45, vertexColors: true, side: THREE.DoubleSide }); item.add(new THREE.Mesh(T[key], m)); if (key === 'saddle') item.add(new THREE.Mesh(T.strapDown, m), new THREE.Mesh(T.ironDown, new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: .6, roughness: .3, vertexColors: true, side: THREE.DoubleSide }))); return snap([[2.3, 2.1, 1.5], key === 'pad' ? [0, 1.38, -.06] : [0, 1.33, -.06], key === 'pad' ? 23 : 25]); }
    const lk = { ...base, [key]: id }; if (key === 'coat') { lk.mane = MANE[id] || 'svart'; lk.legs = 'pals'; } if (key === 'wraps') { lk.legs = 'pals'; if (id === 'match') lk.pad = 'marin'; } if (['hair', 'hairStyle', 'skin'].includes(key)) lk.helmet = 'svart';
    H.setLook(lk, rid ? 55 : MASK[key], rid); R.setLook(lk); hold.visible = rid;
    for (let i = 0; i < 20; i++) { H.update(1 / 30, { speed: 0, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 }); R.update(1 / 30, { mounted: true, speed: 0, gait: 0, stride: 0, action: null, wave: -1, jump: -1, emote: null }); }
    H.root.traverse(o => { if (!o.isMesh) return; let q = o, r = false; while (q) { if (q === hold) r = true; q = q.parent; } if (o.userData.lm === undefined) o.userData.lm = o.layers.mask; o.layers.mask = rid && !r ? 0 : o.userData.lm; });
    return snap(V[key]); };
  return Object.keys(OPTIONS).flatMap(k => OPTIONS[k].items.map(i => [k, i.id]));
});
fs.mkdirSync(OUT, { recursive: true }); let n = 0;
for (const [k, id] of jobs) { if (only.length && !only.includes(k)) continue; fs.writeFileSync(`${TMP}/${k}_${id}.png`, Buffer.from((await p.evaluate(([k, id]) => ting(k, id), [k, id])).split(',')[1], 'base64')); n++; }
await b.close(); srv.close();
execFileSync('python3', ['-c', `import sys,glob,os\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+'/*.png'):\n Image.open(f).resize((192,192),Image.LANCZOS).save(os.path.join(sys.argv[2],os.path.basename(f)[:-3]+'webp'),quality=82,method=6)`, TMP, OUT]); fs.rmSync(TMP, { recursive: true }); console.log(n, 'bilder');
