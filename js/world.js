// Vale, colunas de pedra, ilhas flutuantes, céu e colisão com o cenário.
import { T, G, V, clamp, lerp, smooth, noise, seeded, merge } from './core.js';

const N = 140, CELL = 4, HALF = N * CELL / 2;
const H = new Float32Array((N + 1) * (N + 1));
export const LIMIT = 185, CEIL = 125, WATER = -4;
export const solids = [], caixas = []; // caixas: paredes, porta e móveis { x, z, hx, hz, y0, y1, rad }
const lake = V(-70, 0, 55);

// Rio: sai do lago, passa em frente à praça e vai até o pé das montanhas. O leito é cavado no terreno.
const RIO = [[-70, 55], [-44, 32], [-20, 41], [2, 44], [30, 36], [62, 12], [96, -4], [128, -30]];
export function distRio(x, z) {
  let m = 1e9; for (let i = 1; i < RIO.length; i++) { const [a, b] = RIO[i - 1], u = RIO[i][0] - a, v = RIO[i][1] - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1); m = Math.min(m, Math.hypot(x - a - u * t, z - b - v * t)); } return m;
}
function shape(x, z) {
  const d = Math.hypot(x, z);
  let h = (noise(x * .02 + 9, z * .02 + 4) - .5) * 16 + (noise(x * .07, z * .07) - .5) * 3;
  h *= smooth(26, 70, d);
  h -= 14 * (1 - smooth(14, 44, Math.hypot(x - lake.x, z - lake.z)));
  h += smooth(150, 235, d) * (45 + noise(x * .025 + 40, z * .025) * 75);
  h = Math.min(h, lerp(-6.3, h, smooth(3.5, 17, distRio(x, z))));
  return h;
}
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = shape(i * CELL - HALF, j * CELL - HALF);

export function ground(x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - .001), v = clamp((z + HALF) / CELL, 0, N - .001);
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, o = j * (N + 1) + i;
  const a = H[o], b = H[o + 1], c = H[o + N + 1], d = H[o + N + 2];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
const radAt = (s, y) => s.r * lerp(s.k, 1, clamp((y - s.y0) / (s.y1 - s.y0), 0, 1));
// Altura do piso sob um ponto. Sem y, ignora as plataformas. fundo: quanto dá para afundar na água, em metros.
export function floorAt(x, z, y = -99, fundo = 0) {
  let f = Math.max(ground(x, z), WATER - fundo);
  for (const s of solids) if (y >= s.y1 - 1.3 && s.y1 > f && Math.hypot(x - s.x, z - s.z) < s.r) f = s.y1;
  for (const b of caixas) if (!b.fora && y >= b.y1 - (b.sobe ?? .5) && b.y1 > f && Math.abs(x - b.x) < b.hx + .15 && Math.abs(z - b.z) < b.hz + .15) f = b.y1;
  return f;
}
export function collide(p, rad = .5) {
  let hit = false;
  for (const s of solids) {
    if (p.y > s.y1 - 1.2 || p.y + 1.5 < s.y0) continue;
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || .01, R = radAt(s, p.y) + rad;
    if (d < R) { p.x = s.x + dx / d * R; p.z = s.z + dz / d * R; hit = true; }
  }
  for (const b of caixas) {
    if (b.fora || p.y > b.y1 - (b.sobe ?? .5) || p.y + 1.6 < b.y0) continue;
    const R = Math.min(rad, b.rad ?? .4), dx = p.x - b.x, dz = p.z - b.z, px = b.hx + R - Math.abs(dx), pz = b.hz + R - Math.abs(dz);
    if (px > 0 && pz > 0) { if (px < pz) p.x += Math.sign(dx || 1) * px; else p.z += Math.sign(dz || 1) * pz; hit = true; }
  }
  const d = Math.hypot(p.x, p.z);
  if (d > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; hit = true; }
  if (p.y > CEIL) p.y = CEIL;
  return hit;
}
export function blocked(p) {
  if (p.y < ground(p.x, p.z) + .3) return true;
  if (caixas.some(b => !b.fora && !b.baixo && p.y < b.y1 && p.y > b.y0 && Math.abs(p.x - b.x) < b.hx + .15 && Math.abs(p.z - b.z) < b.hz + .15)) return true;
  return solids.some(s => p.y < s.y1 + .2 && p.y > s.y0 && Math.hypot(p.x - s.x, p.z - s.z) < radAt(s, p.y) + .3);
}

function terrain() {
  const pos = [], col = [], idx = [], c = new T.Color();
  const grass = new T.Color('#79a84a'), dry = new T.Color('#c0b257'), deep = new T.Color('#3f7d55'), rock = new T.Color('#85809a'), sand = new T.Color('#dcc693'), snow = new T.Color('#f3efec');
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, h = H[j * (N + 1) + i];
    const slope = Math.hypot(ground(x + 2, z) - ground(x - 2, z), ground(x, z + 2) - ground(x, z - 2)) / 4;
    const n = noise(x * .05 + 70, z * .05);
    c.copy(grass).lerp(dry, smooth(.45, .8, n)).lerp(deep, (1 - smooth(.2, .55, n)) * .8);
    c.lerp(rock, smooth(.6, 1.1, slope)).lerp(sand, 1 - smooth(-3.5, -1.5, h)).lerp(snow, smooth(62, 82, h));
    c.offsetHSL(0, 0, (noise(x * 3.3, z * 3.3) - .5) * .05);
    pos.push(x, h, z); col.push(c.r, c.g, c.b);
    if (i < N && j < N) { const o = j * (N + 1) + i; idx.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // Em blocos, para a placa de vídeo pular o que está fora da tela.
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), all = new T.Group(), B = N / 5;
  for (let bj = 0; bj < N; bj += B) for (let bi = 0; bi < N; bi += B) {
    const part = [], box = new T.Box3();
    for (let j = bj; j < bj + B; j++) part.push(...idx.slice((j * N + bi) * 6, (j * N + bi + B) * 6));
    for (const i of part) box.expandByPoint(V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    const b = new T.BufferGeometry(); for (const k in g.attributes) b.setAttribute(k, g.attributes[k]);
    b.setIndex(part); b.boundingBox = box; b.boundingSphere = box.getBoundingSphere(new T.Sphere());
    const m = new T.Mesh(b, mat); m.receiveShadow = true; all.add(m);
  }
  return all;
}

function rockGeo(r, r2, h, seed, top, low) {
  const g = new T.CylinderGeometry(r, r2, h, 13, 7).toNonIndexed(), P = g.attributes.position;
  const col = [], c = new T.Color(), a = new T.Color(top), b = new T.Color('#8f88a3'), d = new T.Color(low);
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const t = y / h + .5;
    if (t < .99) {
      const ang = Math.atan2(z, x), n = noise(Math.cos(ang) * 1.6 + seed, Math.sin(ang) * 1.6 + y * .16 + seed);
      const k = 1 + (n - .5) * .45 * Math.min(1, (1 - t) * 6); x *= k; z *= k;
    }
    P.setXYZ(i, x, y, z);
    c.copy(d).lerp(b, smooth(0, .5, t)).lerp(a, smooth(.86, .97, t)); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// Superfície da água só onde o terreno está abaixo dela, numa malha única. Mais clara no raso.
let aguaTex;
function agua() {
  const pos = [], col = [], uv = [], c = new T.Color(), raso = new T.Color('#a6efdc'), fundo = new T.Color('#2f93ad'), n = N + 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * n + i, k = [o, o + n, o + 1, o + 1, o + n, o + n + 1]; if (Math.min(H[o], H[o + 1], H[o + n], H[o + n + 1]) > WATER) continue;
    for (const q of k) { const x = q % n * CELL - HALF, z = (q / n | 0) * CELL - HALF; pos.push(x, WATER, z); uv.push(x / 11, z / 11); c.copy(raso).lerp(fundo, smooth(0, 3, WATER - H[q])); col.push(c.r, c.g, c.b); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), r = seeded(5); x.fillStyle = '#d9e6ea'; x.fillRect(0, 0, 128, 128); x.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const a = r() * 128, b = r() * 128, l = 8 + r() * 20; x.strokeStyle = i % 3 ? '#ffffff' : '#c3d8df'; x.lineWidth = 1.5 + r() * 2; for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) { x.beginPath(); x.moveTo(a + dx - l, b + dy); x.quadraticCurveTo(a + dx, b + dy + (i % 2 ? 7 : -7), a + dx + l, b + dy); x.stroke(); } }
  aguaTex = new T.CanvasTexture(cv); aguaTex.wrapS = aguaTex.wrapT = T.RepeatWrapping; aguaTex.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: aguaTex, transparent: true, opacity: .74, emissive: '#1b5866', emissiveIntensity: .35 }));
}

export const rings = [], tufos = [];
export function buildWorld(scene) {
  const R = seeded(77), rr = (a, b) => a + R() * (b - a);
  scene.add(terrain());

  scene.add(agua());

  const rockMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), trees = [];
  const put = (geo, x, y, z) => { const m = new T.Mesh(geo, rockMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); };
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.28 + rr(-.15, .15), d = rr(52, 135), x = Math.sin(a) * d, z = Math.cos(a) * d;
    const r = rr(4, 8), y0 = ground(x, z) - 6, h = rr(24, 58);
    put(rockGeo(r, r * 1.25, h, i * 9, '#7fae52', '#5b5572'), x, y0 + h / 2, z);
    solids.push({ x, z, r: r * 1.02, y0, y1: y0 + h, k: 1.2 }); trees.push([x + r * .3, y0 + h, z, 1]);
  }
  [[0, 24, 46, 13], [48, 38, 12, 15], [-38, 34, -34, 14], [20, 56, -48, 12], [-62, 54, 20, 11], [74, 66, -56, 14], [-16, 78, 62, 12], [92, 46, 66, 13], [-96, 70, -62, 15]].forEach(([x, y, z, r], i) => {
    const h = r * 1.25;
    put(rockGeo(r, r * .12, h, i * 5 + 3, '#86b855', '#675f80'), x, y - h / 2, z);
    solids.push({ x, z, r: r * .98, y0: y - h, y1: y, k: .2 });
    for (let k = 0; k < 4; k++) { const a = rr(0, 6.28), d = rr(.5, .82) * r; trees.push([x + Math.sin(a) * d, y, z + Math.cos(a) * d, rr(.6, 1)]); }
  });
  for (let i = 0; i < 260; i++) {
    const a = rr(0, 6.28), d = rr(38, 175), x = Math.sin(a) * d, z = Math.cos(a) * d, y = ground(x, z);
    if (y > -2 && y < 34 && distRio(x, z) > 9) trees.push([x, y - .2, z, rr(.8, 1.7)]);
  }
  // Duas espécies: pinheiros azulados e copas douradas.
  const cone = (r, h) => new T.ConeGeometry(r, h, 7), ico = r => new T.IcosahedronGeometry(r, 0), trunk = new T.CylinderGeometry(.16, .3, 2.4, 5);
  const kinds = [
    merge([{ g: trunk, c: '#5a4148', p: [0, 1, 0] }, { g: cone(1.9, 3), c: '#1f5a57', c2: '#4b9a76', p: [0, 3, 0] }, { g: cone(1.45, 2.6), c: '#2a6b5f', c2: '#62ad7d', p: [0, 4.6, 0] }, { g: cone(.95, 2.2), c: '#357b68', c2: '#8cc98d', p: [0, 6.1, 0] }], true),
    merge([{ g: trunk, c: '#6b4a45', p: [0, 1, 0] }, { g: ico(1.7), c: '#c9712f', c2: '#f3bb4c', p: [0, 3.5, 0] }, { g: ico(1.2), c: '#d98436', c2: '#ffd468', p: [1, 4.5, .4] }, { g: ico(1.1), c: '#c9712f', c2: '#f7c655', p: [-.9, 4.3, -.4] }], true)];
  const M = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0);
  const inst = (geo, mat, list, shadow) => {
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, s], i) => m.setMatrixAt(i, M.compose(V(x, y, z), q.setFromAxisAngle(up, i * 2.4), V(s, s, s))));
    m.castShadow = shadow; m.computeBoundingSphere(); scene.add(m); return m;
  };
  // Divide uma lista em quadras do mapa. Cada quadra some quando sai da tela.
  const quadras = (geo, list, shadow, size) => {
    const map = new Map(); for (const o of list) { const k = Math.round(o[0] / size) + ',' + Math.round(o[2] / size); if (!map.has(k)) map.set(k, []); map.get(k).push(o); }
    return [...map.values()].map(l => inst(geo, rockMat, l, shadow));
  };
  kinds.forEach((g, k) => quadras(g, trees.filter((_, i) => (i % 3 === 0) === !!k), true, 110));

  const tuft = [], blade = new T.ConeGeometry(.07, .7, 3);
  for (let i = 0; i < 1700; i++) {
    const a = rr(0, 6.28), d = 6 + Math.sqrt(R()) * 85, x = Math.sin(a) * d, z = Math.cos(a) * d, y = ground(x, z);
    if (y > -1.5) tuft.push([x, y + .15, z, rr(.7, 1.6)]);
  }
  tufos.push(...quadras(merge([-.25, 0, .25].map((t, i) => ({ g: blade, c: '#5b9147', c2: '#d6d977', p: [t * .6, .1, i % 2 * .1], r: [0, i, -t * 1.6] }))), tuft, false, 44));

  // Praça élfica: círculo de pedras com runas acesas.
  const stones = [], runes = [];
  for (let i = 0; i < 10; i++) {
    const a = (i + .5) / 10 * 6.28, x = Math.sin(a) * 25, z = Math.cos(a) * 25, h = 3.4 + (i % 3) * 1.1;
    stones.push({ g: new T.BoxGeometry(1.5, h, .9), c: '#a59cad', c2: '#e6dccf', p: [x, h / 2 - .3, z], r: [0, a, (i % 2 - .5) * .09] });
    runes.push({ g: new T.OctahedronGeometry(.3), c: '#7dffe0', p: [x * .977, h * .62, z * .977], r: [0, a, 0], s: [.7, 1.8, .4] });
    solids.push({ x, z, r: .95, y0: -2, y1: h - .3, k: 1 });
  }
  const sm = new T.Mesh(merge(stones, true), rockMat); sm.castShadow = true; scene.add(sm);
  scene.add(new T.Mesh(merge(runes), new T.MeshBasicMaterial({ vertexColors: true })));
  const disc = new T.Mesh(new T.RingGeometry(11, 11.5, 48), new T.MeshBasicMaterial({ color: '#8ff5dc', transparent: true, opacity: .5 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = .06; scene.add(disc);

  const puffs = [];
  for (let i = 0; i < 34; i++) {
    const far = i > 16, a = rr(0, 6.28), d = far ? rr(230, 330) : rr(50, 170), y = far ? rr(30, 120) : rr(62, 105), s = far ? rr(9, 20) : rr(3.5, 7);
    for (let k = 0; k < 5; k++) puffs.push([Math.sin(a) * d + (k - 2) * s * .9, y + rr(-.2, .3) * s, Math.cos(a) * d + rr(-.5, .5) * s, s * (1.15 - Math.abs(k - 2) * .28)]);
  }
  inst(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#fff6ee', emissive: '#c79fa8', emissiveIntensity: .35 }), puffs, false);

  // Anéis de vento: recuperam fôlego e dão velocidade.
  const ringGeo = new T.TorusGeometry(3.4, .13, 6, 36);
  [[0, 14, 28], [24, 22, 46], [50, 32, 42], [68, 46, 4], [54, 50, -26], [20, 62, -26], [-20, 52, -56], [-56, 44, -30], [-72, 38, 4], [-34, 26, 38]].forEach((p, i, all) => {
    const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: .9 }));
    const n = all[(i + 1) % all.length], b = all[(i + all.length - 1) % all.length];
    m.position.set(...p); m.lookAt(p[0] + n[0] - b[0], p[1] + (n[1] - b[1]) * .6, p[2] + n[2] - b[2]); scene.add(m);
    rings.push({ m, cd: 0 });
  });

  const sun = V(-.55, .5, .67).normalize();
  const sky = new T.Mesh(new T.SphereGeometry(480, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sun } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;void main(){vec3 n=normalize(d);float h=n.y;
      vec3 c=mix(vec3(1.,.84,.68),vec3(.56,.79,.88),smoothstep(-.02,.3,h));c=mix(c,vec3(.17,.42,.72),smoothstep(.25,.95,h));
      float s=max(dot(n,sun),0.);c+=vec3(1.,.75,.4)*(pow(s,6.)*.25+pow(s,90.)*.5+smoothstep(.9985,.999,s));gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = 1; // por último: só pinta onde não há montanha na frente
  scene.add(sky); G.sky = sky;
  scene.fog = new T.Fog('#e8d3c0', 90, 420);
  scene.add(new T.HemisphereLight('#cfe8ff', '#8a7a62', 1.5));
  const L = new T.DirectionalLight('#ffe3b8', 2.6);
  L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -.002; L.shadow.normalBias = .05;
  Object.assign(L.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 140 });
  scene.add(L, L.target); G.sun = L; G.sunDir = sun;
}

export function updateWorld(dt) {
  const p = G.player.p;
  G.sun.target.position.copy(p); G.sun.position.copy(p).addScaledVector(G.sunDir, 70);
  G.sky.position.copy(G.camera.position);
  for (const m of tufos) m.visible = m.boundingSphere.center.distanceTo(p) - m.boundingSphere.radius < G.capim; // mato longe nem aparece
  aguaTex.offset.set(Math.sin(G.time * .25) * .05, G.time * .035 % 1);
  for (const r of rings) { r.cd -= dt; r.m.material.opacity = r.cd > 0 ? .15 : .7 + Math.sin(G.time * 3) * .2; }
}
