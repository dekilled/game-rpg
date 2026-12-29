// Criaturas com malha e esqueleto em arquivo (personagens/modelos/). O arquivo é baixado uma vez; cada criatura em cena divide a mesma malha e textura.
import { T } from './core.js';
import { macio } from './roupeiro.js';

const ARQUIVOS = { ogro: { arquivo: 'ogro.glb', altura: 3 } }, prontas = {}, indo = {}, falhou = {};
export const pronta = nome => !!prontas[nome];
// Vira false quando já não adianta esperar.
export const chegando = nome => !prontas[nome] && !falhou[nome];
export function traz(nome) {
  return indo[nome] ??= (async () => {
    try {
      const { GLTFLoader } = await import('../lib/gltf/GLTFLoader.js'), L = new GLTFLoader(); L.register(p => { p.textureLoader = new T.TextureLoader(p.options.manager); return { name: 'imagens' }; });
      const r = await fetch(new URL(`../personagens/modelos/${ARQUIVOS[nome].arquivo}`, import.meta.url)); if (!r.ok) throw new Error('sem arquivo');
      const g = await L.parseAsync(await r.arrayBuffer(), ''); let m; g.scene.traverse(o => { if (o.isSkinnedMesh) m = o; }); const map = m.material.map; map.anisotropy = 2; m.geometry.computeBoundingBox(); m.material.dispose();
      const ossos = m.skeleton.bones, alto = m.geometry.boundingBox.max.y; prontas[nome] = { geo: m.geometry, map, inv: m.skeleton.boneInverses, ossos: ossos.map(b => ({ nome: b.name, pai: ossos.indexOf(b.parent), p: b.position.clone() })), escala: ARQUIVOS[nome].altura / alto, alto };
    } catch { falhou[nome] = true; delete indo[nome]; }
  })();
}
// Um corpo novo: g vai para a cena, J são as juntas pelo nome.
export function corpoDe(nome, tam = 1) {
  const c = prontas[nome], g = new T.Group(), dentro = new T.Group(), J = {}, ossos = c.ossos.map(o => { const b = new T.Bone(); b.position.copy(o.p); return J[o.nome] = b; });
  c.ossos.forEach((o, i) => (o.pai < 0 ? dentro : ossos[o.pai]).add(ossos[i]));
  const mat = new T.MeshToonMaterial({ map: c.map, gradientMap: macio }), m = new T.SkinnedMesh(c.geo, mat); m.castShadow = true; m.boundingSphere = new T.Sphere(new T.Vector3(0, c.alto * .5, 0), c.alto); // folga para os braços e a queda
  dentro.add(m); dentro.scale.setScalar(c.escala * tam); g.add(dentro); m.bind(new T.Skeleton(ossos, c.inv), new T.Matrix4());
  return { g, mat, J, dentro, esq: m.skeleton, base: J.pelvis.position.clone() };
}
