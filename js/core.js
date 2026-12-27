// Base comum: matemática, estado global (G), geometria e materiais.
import * as T from '../lib/three.module.min.js';
export { T };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Convenção: o modelo olha para +Z. A direita dele é -X.
export const fwd = (yaw, pitch = 0) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
export const right = yaw => V(-Math.cos(yaw), 0, Math.sin(yaw));
export const yawOf = v => Math.atan2(v.x, v.z);
export const pitchOf = v => Math.atan2(v.y, Math.hypot(v.x, v.z));

export const G = {
  time: 0, enemies: [], player: null, scene: null, mode: 'menu', nivel: 1, xp: 0, voo: 1, vxp: 0,
  stop: 0, slow: 0, shake: 0, combo: 0, comboT: 0, ev: {},
  opt: { asas: true, inverter: false, som: true, vel: 'media', trava: true, girar: true, calma: false, qualidade: '', medidor: true, olhos: false },
  fp: false, // vendo pelos olhos da elfa neste quadro
  toast() {}, number() {},
};
export const emit = name => { G.ev[name] = (G.ev[name] || 0) + 1; };

// Ruído de valor com semente fixa: o mapa é sempre o mesmo.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const steps = new Uint8Array([110, 175, 232, 255]);
const grad = new T.DataTexture(steps, 4, 1, T.RedFormat);
grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
export const toon = (o = {}) => new T.MeshToonMaterial({ vertexColors: true, gradientMap: grad, ...o });

const outlineMat = new T.MeshBasicMaterial({ color: 0x1c1626, side: T.BackSide });
const contorno = (m, e) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${e.toFixed(4)};`); }; m.customProgramCacheKey = () => 'contorno' + e; return m; };
contorno(outlineMat, .011); const finos = {};
export function solid(geo, mat, outline = true) {
  const m = new T.Mesh(geo, mat); m.castShadow = true;
  if (outline) m.add(new T.Mesh(geo, outline === true ? outlineMat : finos[outline] ||= contorno(outlineMat.clone(), outline))); // outline: true ou a espessura
  return m;
}

// Junta várias formas numa malha só, com cor por vértice.
// parte: { g: geometria, c: cor, c2: cor no topo, p: posição, r: rotação, s: escala }
export function merge(parts, flat = false) {
  const pos = [], nor = [], col = [], uv = [];
  const a = new T.Color(), b = new T.Color(), k = new T.Color(), v = V(), n = V();
  const M = new T.Matrix4(), N = new T.Matrix3(), q = new T.Quaternion(), e = new T.Euler();
  for (const { g, c, c2, p = [0, 0, 0], r = [0, 0, 0], s = 1, cel } of parts) { // cel: pedaço da textura { u, v, t }
    const geo = g.index ? g.toNonIndexed() : g;
    if (flat) geo.computeVertexNormals();
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox, P = geo.attributes.position, R = geo.attributes.normal, U = cel && geo.attributes.uv; const plano = cel && (!U || geo.type === 'ShapeGeometry' || g.type === 'ShapeGeometry');
    M.compose(V(...p), q.setFromEuler(e.set(...r)), Array.isArray(s) ? V(...s) : V(s, s, s));
    N.getNormalMatrix(M); a.set(c); b.set(c2 ?? c);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (cel) { const x = plano ? (v.x - min.x) / (max.x - min.x || 1) : U.getX(i), y = plano ? (v.y - min.y) / (max.y - min.y || 1) : U.getY(i); uv.push(cel.u + clamp(x, .01, .99) * cel.t, cel.v + clamp(y, .01, .99) * (cel.th || cel.t)); }
      k.copy(a).lerp(b, (v.y - min.y) / (max.y - min.y || 1));
      v.applyMatrix4(M); n.fromBufferAttribute(R, i).applyMatrix3(N).normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(k.r, k.g, k.b);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); if (uv.length * 3 === pos.length * 2) out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return out;
}
