// Água: entrar, nadar, molhar e secar. Vale para qualquer ator com p, v, h (corpo) e modo de andar.
import { G, V, clamp, lerp, damp, smooth, rnd, emit } from './core.js';
import { ground, floorAt, WATER } from './world.js';
import { burst, wave, snd, buzz } from './fx.js';

const NADA = .69, SECA = 14, ASA = 12; // NADA: parte da altura em que os pés largam o fundo. SECA e ASA: segundos até secar
export const funda = a => a.h.alt * NADA; // profundidade em que ela passa a nadar
// Piso para quem está dentro da água: o fundo, até onde dá pé.
export const pisoDe = (a, x, z, y) => floorAt(x, z, y, funda(a));
export const naAgua = (x, z, y) => ground(x, z) < WATER - .05 && y <= WATER + .05;

export function respinga(p, forca) {
  const s = V(p.x, WATER + .06, p.z); wave(s, '#ffffff', 1.2 + forca * 3, .5); if (forca > .35) wave(s, '#c9fbff', .7 + forca * 1.8, .7);
  burst(s, '#dffcff', Math.round(5 + forca * 20), 2.5 + forca * 6, .09 + forca * .05, .55, 12); snd(forca > .35 ? 'splash' : 'agua');
}
// Cair na água amortece: sem dano, com espirro, e o corpo afunda um pouco antes de boiar.
export function mergulha(a, vy) {
  const f = clamp(-vy / 24, .15, 1); respinga(a.p, f); a.boiaV = -Math.min(7, -vy * .35); a.boia = clamp(a.p.y - pisoDe(a, a.p.x, a.p.z, a.p.y), -.3, 1.2); if (f > .5) { buzz(25); G.shake = Math.max(G.shake, .2); }
}
export function molhaAtor(a, dt) {
  const chao = ground(a.p.x, a.p.z), dentro = a.mode === 'ground' && chao < WATER - .05 && a.p.y < WATER - .04, antes = a.agua;
  a.agua = dentro ? clamp((WATER - a.p.y) / funda(a), 0, 1.2) : 0; const eraNado = a.nada; a.nada = dentro && WATER - chao > funda(a) + (a.nada ? -.12 : .05);
  if (a.nada && !eraNado) emit('entra_rio');
  if (dentro && antes <= 0 && a.boiaV === 0) respinga(a.p, .15);
  a.boiaV += (-55 * a.boia - 8 * a.boiaV) * dt; a.boia += a.boiaV * dt; if (!dentro) a.boia = damp(a.boia, 0, 10, dt); if (Math.abs(a.boia) + Math.abs(a.boiaV) < .01) a.boia = a.boiaV = 0;
  const sp = Math.hypot(a.v.x, a.v.z);
  if (dentro) { // rastro na superfície
    if ((a.ondaT -= dt * (1 + sp * .7)) <= 0) { a.ondaT = 1.5; wave(V(a.p.x, WATER + .05, a.p.z), '#ffffff', a.nada ? 1.3 : .9, .8); }
    if (sp > 1.5 && Math.random() < dt * 9) burst(V(a.p.x, WATER + .1, a.p.z), '#dffcff', 2, 2, .06, .4, 9);
    if (a.nada && sp > 1) { a.nadou += sp * dt; if (a.nadou > 12) { a.nadou = -1e9; emit('nada'); } }
  }
  if (a.agua > a.molhada) a.molhada = Math.min(1, a.molhada + dt * 2); else a.molhada = Math.max(0, a.molhada - dt / SECA);
  if (a.agua > .8) a.asaM = Math.min(1, a.asaM + dt * 1.6); else a.asaM = Math.max(0, a.asaM - dt / ASA);
  if (!dentro && a.molhada > .12 && Math.random() < dt * 16 * a.molhada) burst(V(a.c.x + rnd(-.25, .25), a.c.y + rnd(-.5, .5), a.c.z + rnd(-.25, .25)), '#dffcff', 1, .3, .045, .6, 9); // pinga
  a.h.molha(smooth(0, .5, a.molhada));
}
// Asas encharcadas cansam mais e levantam menos.
export const peso = a => 1 + a.asaM;
export const forcaAsa = a => 1 - .4 * a.asaM;
export const podeSacudir = a => a.mode === 'ground' && !a.act && !a.dead && a.asaM > .15 && a.agua < .35;
export function sacode(a, q, dt) {
  a.v.x = damp(a.v.x, 0, 10, dt); a.v.z = damp(a.v.z, 0, 10, dt); if (Math.random() < dt * 40) burst(V(a.c.x, a.c.y + .35, a.c.z), '#dffcff', 3, 6, .07, .5, 10); a.asaM = Math.max(0, a.asaM - dt * 1.7); if (a.molhada > .4) a.molhada -= dt * .8;
}
// Nado de peito: desliza esticada, puxa a água para os lados e chuta. Parada, ela boia em pé mexendo braços e pernas.
export function poseNado(a, sp, dt) {
  const anda = clamp((sp - .5) / 1.6, 0, 1); a.nadoF = (a.nadoF + dt * lerp(.55, .95 + a.braca * .8, anda)) % 1; const f = a.nadoF, t = G.time;
  const puxa = smooth(0, .35, f) * (1 - smooth(.45, .7, f)), junta = smooth(.3, .5, f) * (1 - smooth(.55, .78, f)), chuta = smooth(.4, .6, f) * (1 - smooth(.62, .74, f));
  const nado = { chest: [-.15 - puxa * .15, 0, 0], head: [-.75 - puxa * .15, 0, 0], pelvis: [.05, 0, 0] }, boia = { chest: [.04, 0, 0], head: [-.05, 0, 0] };
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    nado['arm' + k] = [-2.95 + puxa * .9 + junta * 1.5, 0, s * (.08 + puxa * 1.05 - junta * .5)]; nado['elbow' + k] = [-.1 - junta * 1.9, 0, 0];
    nado['leg' + k] = [.05 - chuta * 1, 0, s * (.05 + chuta * .55)]; nado['knee' + k] = [.1 + chuta * 1.75, 0, 0]; nado['foot' + k] = [.8, 0, 0];
    const w = Math.sin(t * 3.4 + (s > 0 ? 0 : 3.14)); boia['arm' + k] = [-.65 + Math.sin(t * 3) * .1, 0, s * (.85 + Math.sin(t * 3) * .28)]; boia['elbow' + k] = [-.5, 0, 0]; boia['leg' + k] = [-.45 + w * .4, 0, s * .12]; boia['knee' + k] = [.75 - w * .45, 0, 0]; boia['foot' + k] = [.7, 0, 0];
  }
  const pose = {}; for (const k of new Set([...Object.keys(nado), ...Object.keys(boia)])) pose[k] = [0, 1, 2].map(i => lerp((boia[k] || [0, 0, 0])[i], (nado[k] || [0, 0, 0])[i], anda));
  return { pose, lean: lerp(.12, 1.38, anda), sobe: lerp(Math.sin(t * 2) * .03, .14 + puxa * .06, anda), impulso: lerp(1, .75 + smooth(.3, .6, f) * (1 - smooth(.7, 1, f)) * .7, anda) };
}
