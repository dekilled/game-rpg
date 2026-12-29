// Laço do jogo, câmera, interface, treino e ondas.
import { T, G, V, clamp, lerp, damp, dampAng, angDiff, fwd, yawOf, rnd } from './core.js';
import { I, initInput, layout, view, clearInput } from './input.js';
import { buildWorld, updateWorld, floorAt, ground, blocked, rings, WATER } from './world.js';
import { initFx, updateFx, startAudio, windSound, snd } from './fx.js';
import { CONJUNTOS } from './armas.js';
import { POSES } from './hero.js';
import { Player, ABRE, folAt, tetoAt, maxAt, tempoAt, manaAt } from './player.js';
import { montaObjetos, zeraObjetos, atualizaObjetos, olhar } from './objetos.js';
import { podeSacudir } from './agua.js';
import { montaGuardaRoupa } from './guardaroupa.js';
import { MAGIAS, montaMagias, zeraMagias, atualizaMagias } from './magias.js';
import { Enemy, updateShots, clearAll } from './enemies.js';
import { traz, pronta, chegando } from './criatura.js';

const $ = id => document.getElementById(id);
const save = (k, v) => { try { localStorage.setItem('elfa.' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
const load = k => { try { return JSON.parse(localStorage.getItem('elfa.' + k)); } catch { return null; } };
Object.assign(G.opt, { calma: matchMedia('(prefers-reduced-motion:reduce)').matches }, load('opt'));
// Qualidade: quadros por segundo, resolução máxima, sombras e alcance do mato. No celular começa no leve, para não esquentar.
// Aparelho com caneta (S Pen) pode dizer que o ponteiro principal é um mouse, por isso olha também o toque.
const TOQUE = navigator.maxTouchPoints > 0 || matchMedia('(any-pointer:coarse)').matches;
const GRAF = { leve: { nome: 'Leve', fps: 30, res: 1, min: .7, capim: 38 }, medio: { nome: 'Equilibrado', fps: 60, res: 1.25, min: .8, sombra: 512, capim: 60 }, alto: { nome: 'Bonito', fps: 60, res: 1.75, min: .8, sombra: 1024, capim: 90 } };
if (!GRAF[G.opt.qualidade]) G.opt.qualidade = TOQUE ? 'leve' : 'alto';

const stage = $('stage'), renderer = new T.WebGLRenderer({ canvas: $('cena'), antialias: devicePixelRatio < 2 });
renderer.shadowMap.enabled = true; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
let res = 1, graf, sujo = true;
const scene = G.scene = new T.Scene(), camera = G.camera = new T.PerspectiveCamera(60, 1, .1, 900);
const cam = G.cam = { yaw: 0, pitch: .2, dist: 6, d: 6, look: V(), fov: 60 };
buildWorld(scene); montaObjetos(scene); montaMagias(scene); initFx(scene); const P = G.player = new Player(scene); let vestida;
document.querySelectorAll('.nome').forEach(e => e.textContent = P.h.ficha.nome); // o nome vem da ficha do personagem

// Mostra o modo gráfico e os quadros que o aparelho está entregando de verdade.
function medir(fps) { $('qps').textContent = G.opt.medidor ? GRAF[G.opt.qualidade].nome + (fps ? ` · ${Math.round(fps)} q/s` : '') : ''; }
function qualidade() {
  medir(0); graf = GRAF[G.opt.qualidade]; res = Math.min(devicePixelRatio, graf.res); G.capim = graf.capim;
  G.sun.castShadow = !!graf.sombra;
  if (graf.sombra && G.sun.shadow.mapSize.x !== graf.sombra) { G.sun.shadow.mapSize.set(graf.sombra, graf.sombra); G.sun.shadow.map?.dispose(); G.sun.shadow.map = null; }
  document.querySelectorAll('.grafico').forEach(b => b.textContent = b.dataset.pre + graf.nome); resize();
}
function resize() {
  sujo = true;
  layout(); renderer.setPixelRatio(res); renderer.setSize(view.w, view.h, false);
  camera.aspect = view.w / view.h; camera.updateProjectionMatrix();
}
initInput(stage); addEventListener('resize', resize);

// ---------- câmera ----------
function setFov(f, k) {
  if (view.w < view.h) f = Math.min(88, f * 1.2);
  cam.fov = lerp(cam.fov, f, k); if (Math.abs(camera.fov - cam.fov) > .02) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
}
// ---------- primeira pessoa ----------
const olho = { off: V(), rot: 0, gira: false, e: new T.Euler(0, 0, 0, 'YXZ'), q: new T.Quaternion(), meia: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI) };
const manobra = () => P.act?.k === 'manobra' ? P.act : null;
// Com "menos efeitos", as acrobacias são vistas de fora, para não enjoar.
const pelosOlhos = () => G.opt.olhos && G.mode !== 'menu' && !P.dead && !(G.opt.calma && ['tonneau', 'looping', 'reversao', 'mortal'].includes(manobra()?.nome));
G.guardaOpt = () => save('opt', G.opt); vestida = montaGuardaRoupa(P.h);
G.trocaVisao = () => { G.opt.olhos = !G.opt.olhos; save('opt', G.opt); I.lookT = -9; $('visao').setAttribute('aria-pressed', G.opt.olhos); };
function cameraOlhos(dt, entrou) {
  const fly = P.mode === 'fly', a = manobra(), gira = fly && ['looping', 'reversao'].includes(a?.nome), calma = G.opt.calma, sens = 2.9 / Math.min(view.w, view.h);
  if (olho.gira && !gira) { cam.yaw = P.yaw; cam.pitch = -P.pitch; } // a manobra terminou: a vista continua de onde parou
  olho.gira = gira;
  cam.yaw -= I.lookX * sens; cam.pitch = clamp(cam.pitch + I.lookY * sens * .8, -1.35, 1.35); I.lookX = I.lookY = 0;
  const livre = G.time - I.lookT > (fly ? .7 : 1.6), t = P.lock, uso = P.act?.k === 'interage' && P.act.a;
  if (uso) { // a vista acompanha as mãos e depois volta à altura de antes
    olho.antes ??= cam.pitch; const o = olhar(P, uso); cam.yaw = dampAng(cam.yaw, o ? yawOf(V().copy(o).sub(P.c)) : P.yaw, 7, dt);
    if (o) { const d = V().copy(o).sub(camera.position); cam.pitch = damp(cam.pitch, clamp(Math.atan2(-d.y, Math.max(.12, Math.hypot(d.x, d.z))) - .06, -.2, 1.3), 7, dt); }
  } else if (olho.antes != null) { cam.pitch = damp(cam.pitch, olho.antes, 6, dt); if (G.time - I.lookT < .1 || Math.abs(cam.pitch - olho.antes) < .02) olho.antes = null; }
  else if (t && livre) {
    const d = V().copy(t.c).sub(camera.position);
    if (d.length() > 1.5) { cam.yaw += clamp(angDiff(cam.yaw, yawOf(d)) * (1 - Math.exp(-5 * dt)), -2.6 * dt, 2.6 * dt); cam.pitch = damp(cam.pitch, clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.1, 1.1), 5, dt); }
  } else if (fly && livre) { cam.yaw = dampAng(cam.yaw, P.yaw, 9, dt); cam.pitch = damp(cam.pitch, .04 - P.pitch * .9, 8, dt); }
  else if (P.act?.k === 'mergulho') cam.pitch = damp(cam.pitch, .95, 5, dt);
  // No chão e pairando, só o dedo na visão vira o olhar: o direcional para o lado é passo lateral puro.
  // O horizonte inclina na curva, menos do que o corpo, e só gira inteiro nas acrobacias.
  olho.rot = damp(olho.rot, fly && !gira ? P.roll * (calma ? .1 : .42) : 0, 9, dt);
  const mola = calma || P.mode !== 'hover' ? 0 : clamp(-P.leanX, 0, 1.2) * .13; // freada: a vista levanta e balança com o corpo
  olho.e.set((gira ? -P.pitch : cam.pitch - mola) + (a?.nome === 'mortal' ? P.spinX : 0), gira ? P.yaw : cam.yaw, olho.rot + (fly && a ? P.spinZ : 0));
  olho.q.setFromEuler(olho.e); camera.quaternion.copy(olho.q).multiply(olho.meia);
  // Voando, o ponto de vista acompanha o corpo deitado; em pé, segue a cabeça com o balanço amaciado.
  const alvo = V();
  if (fly) alvo.set(0, .14, .3).applyQuaternion(olho.q);
  else { P.h.head.localToWorld(alvo.set(0, .13, .06)).sub(P.c).addScaledVector(fwd(cam.yaw), .08); alvo.y -= P.bob * .6; if (a) alvo.set(0, .6 - Math.sin(clamp(a.t / a.dur, 0, 1) * Math.PI) * (a.nome === 'rola' || a.toque ? .75 : .1), 0); }
  if (entrou || gira) olho.off.copy(alvo); else for (const k of ['x', 'y', 'z']) olho.off[k] = damp(olho.off[k], alvo[k], 14, dt);
  camera.position.copy(P.c).add(olho.off); camera.position.y = Math.max(camera.position.y, Math.max(ground(camera.position.x, camera.position.z), WATER) + .3);
  if (G.shake > 0 && !calma) { const s = G.shake * .1; camera.position.add(V(rnd(-s, s), rnd(-s, s), rnd(-s, s))); }
  // Bordas escurecem nos giros: ajuda contra enjoo.
  set('giro', !!a && a.nome !== 'surto', v => stage.classList.toggle('giro', v));
  cam.look.set(P.c.x, P.c.y + .65, P.c.z); cam.d = .6; cam.dist = 5.5; // ao sair, a câmera recua a partir da cabeça
  setFov(72 + (calma ? 0 : clamp((P.v.length() - 11) / 22, 0, 1) * 16), entrou ? 1 : 1 - Math.exp(-4 * dt));
}
function updateCamera(dt) {
  const antes = G.fp; G.fp = pelosOlhos();
  if (G.fp && !antes && P.lockAuto) P.lock = null; // trava automática giraria a vista sozinha
  if (antes !== G.fp) { stage.classList.toggle('olhos', G.fp); camera.near = G.fp ? .06 : .1; camera.updateProjectionMatrix(); P.h.dentro(G.fp, G.fp && P.mode === 'fly', G.fp && P.mode === 'fly'); if (!G.fp) { set('giro', false, () => stage.classList.remove('giro')); olho.gira = false; if (P.mode === 'fly') { cam.yaw = P.yaw; } } }
  if (G.fp) return cameraOlhos(dt, !antes);
  if (G.mode === 'menu') {
    const wide = view.w > view.h, a = Math.sin(G.time * .18) * .7 + .5, s = wide ? 1.25 : 0, d = wide ? 4.3 : 5.6;
    camera.position.set(P.c.x + Math.sin(a) * d, P.c.y + .5, P.c.z + Math.cos(a) * d);
    camera.lookAt(P.c.x - Math.cos(a) * s, P.c.y + (wide ? .15 : -.55), P.c.z + Math.sin(a) * s); setFov(50, 1); return;
  }
  const fly = P.mode === 'fly', man = ['looping', 'reversao'].includes(P.act?.nome), sens = 2.9 / Math.min(view.w, view.h);
  cam.yaw -= I.lookX * sens; cam.pitch = clamp(cam.pitch + I.lookY * sens * .8, -1, 1.25); I.lookX = I.lookY = 0;
  const free = G.time - I.lookT > (fly ? .7 : 1.6), t = P.lock;
  if (t && free) {
    const d = V().copy(t.c).sub(P.c);
    if (d.length() > 3) { cam.yaw += clamp(angDiff(cam.yaw, yawOf(d)) * (1 - Math.exp(-3.6 * dt)), -2.4 * dt, 2.4 * dt); cam.pitch = damp(cam.pitch, clamp(-Math.atan2(d.y, Math.max(5, Math.hypot(d.x, d.z))) * .75 + .17, -.75, 1.05), 4, dt); }
  } else if (fly && free) {
    const yaw = P.act?.nome === 'reversao' && P.act.t > .45 ? P.yaw + Math.PI : P.yaw;
    cam.yaw = dampAng(cam.yaw, yaw, 3.2, dt); if (!man) cam.pitch = damp(cam.pitch, .13 - P.pitch * .62, 3, dt);
  } else if (P.flare) cam.pitch = damp(cam.pitch, .2, 3, dt);
  else if (free && P.mode === 'ground' && !P.trilho && P.act?.nome !== 'rolamento' && I.sy > -.5) cam.yaw -= I.sx * .9 * dt;
  cam.dist = damp(cam.dist, (P.mode === 'ground' ? 5.4 : fly ? 5.6 + P.speed * .05 + (man ? 5 : 0) : 6) * (view.w < view.h ? 1.35 : 1) + (t ? 1 : 0), 4, dt);
  // Persegue de perto, com folga máxima para a elfa nunca sair do quadro.
  const goal = V(P.c.x, P.c.y + .65, P.c.z), gap = V().copy(cam.look).sub(goal).multiplyScalar(Math.exp(-(man ? 6 : 14) * dt));
  if (gap.length() > 5) gap.setLength(5); cam.look.copy(goal).add(gap);
  const back = fwd(cam.yaw, -cam.pitch).multiplyScalar(-1), q = V(); let d = cam.dist;
  for (let s = 1; s <= cam.dist; s += .6) { q.copy(cam.look).addScaledVector(back, s); if (blocked(q)) { d = Math.max(1.4, s - .7); break; } }
  cam.d = d < cam.d ? d : damp(cam.d, d, 5, dt);
  camera.position.copy(cam.look).addScaledVector(back, cam.d);
  camera.position.y = Math.max(camera.position.y, Math.max(ground(camera.position.x, camera.position.z), WATER) + .35);
  if (G.shake > 0 && !G.opt.calma) { const s = G.shake * .28; camera.position.add(V(rnd(-s, s), rnd(-s, s), rnd(-s, s))); }
  camera.lookAt(cam.look); if (!G.opt.calma && fly) camera.rotateZ(-P.roll * .2);
  setFov(62 + (G.opt.calma ? 0 : clamp((P.v.length() - 13) / 22, 0, 1) * 20), 1 - Math.exp(-4 * dt));
}

// ---------- interface ----------
let toastT;
G.toast = (txt, cls = '') => { const e = $('aviso'); e.textContent = txt; e.className = 'hud on ' + cls; clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1100); };
G.flash = () => { const e = $('dor'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
const nums = Array.from({ length: 14 }, () => { const el = document.createElement('i'); $('nums').append(el); return { el, t: 0, p: V() }; }); let ni = 0;
G.number = (p, n, big) => { const o = nums[ni = (ni + 1) % nums.length]; o.p.copy(p).add(V(rnd(-.6, .6), rnd(.4, 1), rnd(-.6, .6))); o.t = .75; o.el.textContent = n; o.el.className = big ? 'g' : ''; };
const arrows = Array.from({ length: 6 }, () => { const e = document.createElement('b'); $('nums').append(e); return e; });
const pr = V();
const project = p => { pr.copy(p).project(camera); return { x: (pr.x * .5 + .5) * view.w, y: (-pr.y * .5 + .5) * view.h, behind: pr.z > 1 }; };
let hud = {}; const set = (k, v, f) => { if (hud[k] !== v) { hud[k] = v; f(v); } };
const ICONES = ['M20 3l-1 5L9 18l-3-3L16 4zM5 13l6 6M7.500 16.500L3 21', 'M12 3l8 3c0 7-3 12-8 15-5-3-8-8-8-15zM12 7v9M8.500 11h7', 'M5 21L15 6M13 3c3-1 7 1 8 5-3 0-5 1-6 4-2-2-4-3-7-3 0-3 2-5 5-6z', 'M6 3c10 2 13 8 12 18M6 3l12 18M3 21L14 10M10 10h4v4'];
const ACTION = { ground: ['Saltar', 'Decolar'], fall: ['Abrir asas', 'Voar'], hover: ['Subir', 'Voar'], fly: ['Impulso', 'Pairar'] };

function updateHud(dt) {
  const bar = (k, v) => set(k, Math.round(v), n => $(k).style.transform = `scaleX(${n / 100})`);
  bar('hp', P.hp); bar('fol', P.fol / P.folMax * 100); set('folw', P.folMax, v => $('fol').parentElement.style.width = Math.min(100, 40 + v * .43) + '%'); set('alto', P.alto, v => $('voo').classList.toggle('teto', v));
  set('nv', G.mode === 'treino' ? '' : `Nível ${G.nivel}`, v => { $('nvT').textContent = v; $('nvT').hidden = $('xp').parentElement.hidden = !v; }); set('xp', G.xp / precisa(), v => $('xp').style.transform = `scaleX(${v})`);
  set('vn', G.voo, v => $('vooT').textContent = `Voo ${v}`); set('vx', G.voo >= 10 ? 1 : Math.round(G.vxp / precisaVoo() * 50) / 50, v => $('vxp').style.transform = `scaleX(${v})`);
  const ma = P.act?.k === 'manobra' && P.mode === 'fly' && P.act.dir ? P.act : null; set('guia', ma ? ma.dir : '', v => $('guia').className = v); set('firme', !!ma && P.segura(ma), v => $('guia').parentElement.classList.toggle('firme', v)); bar('mana', P.mana / P.manaMax * 100); set('manaw', P.manaMax, v => $('mana').parentElement.style.width = Math.min(100, 40 + v * .43) + '%'); bar('foco', P.foco); set('cheio', P.foco >= 100, v => $('bEspecial').classList.toggle('cheio', v));
  set('mode', P.mode, v => { $('lAsa').textContent = ACTION[v][0]; $('lVoo').textContent = ACTION[v][1]; $('bVoo').classList.toggle('ativo', v === 'fly'); $('voo').classList.toggle('on', v !== 'ground'); $('bDescer').classList.toggle('some', v === 'ground'); });
  set('rolar', P.podeRolar, v => { $('lVoo').textContent = v ? 'Rolar' : ACTION[P.mode][1]; $('bVoo').classList.toggle('pulsa', v); });
  // Anel em volta do botão: quanto resta do tempo de voo. Vermelho nos últimos segundos e enquanto as asas descansam.
  set('tv', Math.round(P.tv * 50), v => $('bVoo').style.setProperty('--t', v * 2 + '%')); set('tvc', P.tv < 1 || P.mode === 'fly', v => $('bVoo').classList.toggle('tempo', v)); set('tvf', P.semVoo || (P.mode === 'fly' && P.tv * tempoAt(P.nivel) <= 4), v => $('bVoo').classList.toggle('fim', v));
  set('jogada', P.jogada > .7 && !P.dead, v => $('bAsa').classList.toggle('pulsa', v));
  set('estol', P.mode === 'fly' ? P.aviso : 0, v => { $('estol').className = 'hud' + (v ? ' on' : '') + (v === 1 ? ' leve' : ''); $('bAsa').classList.toggle('pulsa', v > 0); if (v) $('estolT').textContent = ['', 'Subindo sem força', 'Vai perder sustentação!', 'Caindo: ganhando velocidade'][v]; });
  if (P.aviso) $('estolB').style.transform = `scaleX(${P.aviso === 3 ? 0 : P.aviso === 1 ? 1 : 1 - P.stall})`;
  set('atk', P.preso || (P.tk && P.tk.tipo !== 'item') ? 'Arremessar' : P.carrega ? 'Usar' : P.arqueira ? 'Puxar' : P.contra > 0 ? 'Contra!' : 'Atacar', v => { $('lAtaque').textContent = v; $('bAtaque').classList.toggle('pulsa', v === 'Arremessar' || v === 'Contra!'); });
  set('uso', P.alvoUso?.acao || (podeSacudir(P) ? 'Sacudir' : ''), v => { $('bAcao').classList.toggle('some', !v); if (v) $('lAcao').textContent = v; });
  set('arma', P.ars.sel, v => { $('icArma').setAttribute('d', ICONES[v]); $('lArma').textContent = CONJUNTOS[v].curto || CONJUNTOS[v].nome; }); set('naMao', P.ars.naMao, v => $('bArma').classList.toggle('vazia', !v));
  set('mag', P.magia, v => { const m = MAGIAS[v]; $('icMagia').setAttribute('d', m.icone); $('bFlecha').style.setProperty('--cor', m.cor); }); set('magT', P.tk ? 'Lançar' : MAGIAS[P.magia].curto, v => $('lMagia').textContent = v);
  set('carga', P.carga > .55 && MAGIAS[P.magia].forte ? 2 : P.carga > .12 ? 1 : 0, v => $('bFlecha').classList.toggle('pulsa', v === 2));
  set('sp', Math.round((P.mode === 'fly' && !P.act ? P.speed : P.v.length()) * 1.8) * 2, v => $('vel').textContent = v); set('alt', Math.round(P.alt), v => $('alt').textContent = v);
  const t = P.lock; set('lock', !!t, v => { $('bAlvo').classList.toggle('ativo', v); $('alvo').classList.toggle('on', v); });
  const s = t && project(t.c); $('mira').style.display = s && !s.behind ? '' : 'none';
  if (t) { $('mira').style.transform = `translate(${s.x}px,${s.y}px)`; set('nome', t.name, v => $('alvoNome').textContent = v); bar('alvoHp', Math.max(0, t.hp / t.max * 100)); }
  if ((G.comboT -= dt) <= 0) G.combo = 0;
  set('combo', G.combo > 2 ? G.combo : 0, v => { $('combo').classList.toggle('on', v > 0); if (v) $('combo').firstElementChild.textContent = v; });
  for (const o of nums) if (o.t > 0) { o.t -= dt; o.p.y += dt * 1.4; const s = project(o.p); o.el.style.opacity = s.behind ? 0 : clamp(o.t * 3, 0, 1); o.el.style.transform = `translate(${s.x}px,${s.y}px)`; }
  // Setas na borda para inimigos fora da tela, vermelhas quando vão atacar.
  let n = 0; const m = 34, cx = view.w / 2, cy = view.h / 2;
  if (G.mode === 'combate') for (const e of G.enemies) {
    if (n >= arrows.length) break;
    const s = project(e.c); if (!s.behind && s.x > 0 && s.x < view.w && s.y > 0 && s.y < view.h) continue;
    let dx = s.x - cx, dy = s.y - cy; if (s.behind) { dx = -dx; dy = -dy; }
    const k = Math.min((cx - m) / Math.abs(dx || .01), (cy - m) / Math.abs(dy || .01)), a = arrows[n++];
    a.style.display = 'block'; a.className = e.danger ? 'mal' : ''; a.style.transform = `translate(${cx + dx * k}px,${cy + dy * k}px) rotate(${Math.atan2(dy, dx)}rad)`;
  }
  for (; n < arrows.length; n++) arrows[n].style.display = 'none';
}

// ---------- evolução ----------
{ const e = load('evolucao'); if (e) Object.assign(G, { voo: e.nivel, vxp: 0 }, e); } // quem já tinha nível começa o voo no mesmo ponto
const NOMES = { mortal: 'mortal liberado', looping: 'looping liberado', reversao: 'reversão liberada' }, precisa = () => 80 + 60 * (G.nivel - 1), precisaVoo = () => 45 + 25 * (G.voo - 1);
const guarda = () => save('evolucao', { nivel: G.nivel, xp: G.xp, voo: G.voo, vxp: G.vxp });
function cartao(titulo, extra) {
  const n = (G.nivel + G.voo) / 2; if (G.mode === 'combate') { P.fol = P.folMax; P.mana = P.manaMax; P.hp = 100; } snd('perfeita'); guarda();
  $('subiuT').textContent = titulo; $('subiuD').textContent = `Fôlego ${folAt(n)} · mana ${manaAt(G.nivel)} · altura ${tetoAt(n)} m · ${Math.round(maxAt(n) * 3.6)} km/h · voo de ${tempoAt(n)} s${extra ? ' · ' + extra : ''}`;
  $('subiu').classList.add('on'); clearTimeout(subiuT); subiuT = setTimeout(() => $('subiu').classList.remove('on'), 3200);
}
G.ganhaXp = n => {
  if (G.mode !== 'combate' || G.nivel >= 10) return; G.xp += n; let subiu = false;
  while (G.nivel < 10 && G.xp >= precisa()) { G.xp -= precisa(); G.nivel++; subiu = true; }
  if (G.nivel >= 10) G.xp = 0; if (subiu) cartao(`Nível ${G.nivel}`); else guarda();
};
// Voar ensina a voar: tempo no ar, anéis e acrobacias limpas, no treino também.
G.ganhaVoo = n => {
  if (G.mode === 'menu' || G.voo >= 10) return; G.vxp += n; if (G.vxp < precisaVoo()) return;
  G.vxp -= precisaVoo(); G.voo++; if (G.voo >= 10) G.vxp = 0; cartao(`Voo nível ${G.voo}`, NOMES[Object.keys(ABRE).find(k => ABRE[k] === G.voo)]);
};
setInterval(() => { if (G.mode !== 'menu' && !G.paused) guarda(); }, 5000);
let subiuT;

// ---------- modos ----------
const LESSONS = [
  ['anda', 'Ande', 'Arraste o dedo no lado esquerdo da tela. No lado direito, arraste para girar a câmera.'],
  ['decola', 'Decole', 'Segure o botão SALTAR até ela subir para o céu.'],
  ['voo', 'Voe rápido', 'Toque em VOAR. O direcional passa a inclinar, subir e mergulhar. O anel em volta do botão mostra o tempo de voo, que recarrega planando ou no chão.'],
  ['bate', 'Bata as asas', 'Em movimento ela plana e perde altura. Cada toque em SUBIR é uma batida: gasta fôlego e recupera altura. Voando, é IMPULSO mirando para cima. Segure SUBIR para emendar batidas. Planar descansa.', 4],
  ['pousa', 'Pouse em pé', 'Segure DESCER até ela tocar o chão. Funciona voando ou pairando.'],
  ['anel', 'Passe por 3 anéis de vento', 'Decole e voe de novo. IMPULSO mirando para cima dá só altura, mirando para a frente dá só velocidade, que se perde aos poucos.', 3],
  ['olhos', 'Visão de pássaro', 'Toque no olho, ao lado da pausa, e passe por um anel vendo pelos olhos dela. Toque de novo para voltar.'],
  ['freada', 'Freada no ar', 'Voando com velocidade, toque em PAIRAR. Ela joga as pernas à frente e freia batendo as asas.'],
  ['rolamento', 'Pouso com rolamento', 'Desça rápido apontando para o chão. Quando PAIRAR virar ROLAR, toque: ela põe os pés no chão, rola e sai correndo para a frente. Devagar, ela pousa sozinha.'],
  ['mergulha', 'Mergulho com impulso', 'Lá do alto, aponte para baixo e toque em IMPULSO. A queda passa do limite, mas a freada fica bruta: freie cedo ou ela se machuca no chão.'],
  ['tonneau_ok', 'Tonneau limpo', 'Voando, deslize ESQUIVA para um lado e segure o direcional para o mesmo lado até terminar.'],
  ['looping_ok', 'Looping limpo', 'Voando com velocidade, deslize ESQUIVA para cima e segure o direcional para cima até completar.'],
  ['reversao_ok', 'Reversão limpa', 'Voando, deslize ESQUIVA para baixo e segure o direcional para baixo. Ela volta na direção contrária.'],
  ['rasante', 'Ataque rasante', 'Voe na direção de um balão e toque em ATACAR ao passar. Mais velocidade, mais dano.'],
  ['comboaereo', 'Combo no ar', 'Toque em PAIRAR, chegue perto de um balão e acerte 4 golpes seguidos. O último joga para o chão.'],
  ['meteoro', 'Meteoro', 'Pairando, segure ATACAR e mire a queda com o direcional. Quanto mais alto, mais forte.'],
  ['rajada', 'Rajada de asas', 'Toque em RAJADA virada para um alvo. Empurra inimigos, devolve tiros e machuca quem bater nas pedras.'],
  ['flechaforte', 'Flecha carregada', 'Deslize o botão de magia até FLECHA, segure até ele pulsar e solte. Ela atravessa os inimigos.'],
  ['arremessa', 'Agarre e arremesse', 'Perto de um alvo, deslize GUARDA para cima. Voe com ele se quiser e toque em ARREMESSAR.'],
  ['estocada', 'Estocada', 'Corra ou avance na direção de um alvo e toque em ATACAR.'],
  ['mortal', 'Mortal', 'No chão, deslize ESQUIVA para cima ou para baixo.'],
  ['lanca', 'Lance para o céu', 'No chão, perto do boneco, segure ATACAR para subir junto com ele.'],
  ['apara', 'Apare um tiro', 'Toque em GUARDA no instante em que o tiro chegar. Ele volta para quem atirou.'],
  ['perfeita', 'Esquiva perfeita', 'Esquive bem na hora do golpe e o tempo desacelera.'],
  ['contra', 'Contragolpe', 'Depois de aparar ou esquivar na hora certa, chegue perto e toque em CONTRA! enquanto o botão pulsa.'],
  ['embainha', 'Guarde e saque a espada', 'Toque no botão da arma, ao lado de Rajada. Toque de novo para sacar.', 2],
  ['escudo', 'Bloqueie com o escudo', 'Deslize o botão da arma para o lado até o escudo e segure GUARDA quando o tiro chegar.'],
  ['racha', 'Machado de duas mãos', 'Deslize o botão da arma até o machado e ataque 3 vezes seguidas. O último golpe racha o chão.'],
  ['arco_forte', 'Puxe a corda do arco', 'Deslize até o arco. Segure PUXAR para esticar a corda, até o botão pulsar, e solte.'],
  ['pega_mesa', 'Pegue algo na mesa', 'Siga até a mesa, à direita de onde ela começa. Chegando perto, aparece o botão PEGAR.'],
  ['coloca', 'Coloque em outro lugar', 'Com algo na mão, o botão vira COLOCAR. Leve até a mesa, a pedra baixa ou qualquer ponto do chão.'],
  ['pega_baixo', 'Pegue algo na pedra baixa', 'O cristal está na pedra baixa, depois da mesa. Ela se abaixa só o necessário.'],
  ['usa_item', 'Use o que está na mão', 'Com algo na mão, ATACAR vira USAR. Poção dá vida, fruta dá fôlego e cristal dá mana.'],
  ['pega_chao', 'Pegue algo no chão', 'A fruta está no pano vermelho, no chão, perto da mesa.'],
  ['porta', 'Empurre a porta', 'Vá até a casinha de pedra e toque em EMPURRAR perto da porta.'],
  ['fecha', 'Feche a porta', 'Com a porta aberta, chegue perto, olhe para ela e toque em FECHAR. Funciona por dentro e por fora.'],
  ['bau', 'Abra o baú', 'O baú está dentro da casinha. Com as mãos livres, chegue pela frente e toque em ABRIR.'],
  ['fogo', 'Bola de fogo', 'Deslize o botão de magia para os lados até FOGO e toque. Gasta mana, a barra azul. Explode e deixa queimando. Segurar deixa maior.', 2],
  ['congela', 'Congele um alvo', 'Deslize até GELO. Um toque deixa lento. Segure até pulsar e solte para congelar. Bater em quem está congelado dói mais.'],
  ['salto', 'Raio que salta', 'Deslize até RAIO e toque perto de dois alvos. Ele acerta na hora e salta de um para o outro.'],
  ['tk_lanca', 'Telecinese', 'Deslize até MOVER. Olhe para uma pedra ou inimigo e toque para erguer. Toque de novo para lançar.'],
  ['tk_item', 'Puxe um objeto', 'Com MOVER, olhe para a poção ou a fruta na mesa, à direita, e toque. Ela vem até a mão.'],
  ['mente', 'Controle da mente', 'Deslize até MENTE, olhe para a sentinela voadora e toque. Por um tempo, ela luta por você.'],
  ['entra_rio', 'Entre no rio', 'O rio passa logo à frente de onde ela começa. Ande até a água passar do peito.'],
  ['nada', 'Nade', 'Use o direcional. ESQUIVA vira uma braçada forte. Na água o fôlego volta quase duas vezes mais rápido.'],
  ['sacode', 'Sacuda as asas', 'Asa molhada pesa: gasta mais fôlego e sobe menos. Saia do rio e toque em SACUDIR, ou espere secar.'],
];
const RIO1 = LESSONS.findIndex(l => l[0] === 'entra_rio');
const ARMAS1 = LESSONS.findIndex(l => l[0] === 'embainha'), MAGIAS1 = LESSONS.findIndex(l => l[0] === 'fogo');
const SHOOTER = ['apara', 'perfeita', 'contra', 'escudo', 'mente'];
let lesson = 0, base = 0, waveN = 0, waveT = 0, spawnT = 0;
// A explicação fica alguns segundos e se recolhe, deixando só o título. Fica no alto, longe dos controles, e não segura toques.
let dicaT;
function abreDica() { $('licao').classList.remove('curta'); clearTimeout(dicaT); if (LESSONS[lesson]) dicaT = setTimeout(() => $('licao').classList.add('curta'), 9000); }
function showLesson() {
  abreDica();
  const l = LESSONS[lesson]; base = G.ev[l?.[0]] || 0; $('licao').hidden = false; $('pular').hidden = !l; hud.lp = null;
  $('lt').textContent = l ? l[1] : 'Treino completo'; $('ld').textContent = l ? l[2] : 'Você domina o básico. Continue treinando ou vá para o combate no menu de pausa.';
  $('ln').textContent = l ? `${lesson + 1} de ${LESSONS.length}` : '';
  if (!SHOOTER.includes(l?.[0])) for (const e of G.enemies) if (e.type === 'olho' && e.alive && !(e.aliado > 0)) e.remove();
}
const near = (d, y) => { const a = rnd(6.28), x = clamp(P.p.x + Math.sin(a) * d, -125, 125), z = clamp(P.p.z + Math.cos(a) * d, -125, 125); return [x, floorAt(x, z) + y, z]; };
const DUMMIES = [['boneco', 0, 0, 6], ['boneco', 7, 0, 2], ['balao', 0, 15, 12], ['balao', -14, 20, -6], ['balao', 26, 31, 30], ['balao', -36, 48, -28]];
function training(dt) {
  const alive = G.enemies.filter(e => e.alive);
  if ((spawnT -= dt) <= 0) { spawnT = 2; for (const [t, x, y, z] of DUMMIES) if (!alive.some(e => e.type === t && e.home.x === x)) G.enemies.push(new Enemy(t, x, y, z)); }
  if (P.hp < 40) P.hp = 100;
  const l = LESSONS[lesson]; if (!l) return;
  if (SHOOTER.includes(l[0]) && !alive.some(e => e.type === 'olho')) G.enemies.push(new Enemy('olho', ...near(14, 6), { hp: 3, pow: .3 }));
  const need = l[3] || 1, got = (G.ev[l[0]] || 0) - base;
  if (need > 1) set('lp', got, v => $('ln').textContent = `${v} de ${need}`);
  if (got >= need) { G.toast(l[1] + ' ✓', 'bom'); snd('anel'); lesson++; showLesson(); }
}
function waves(dt) {
  if (P.dead) return;
  const label = s => set('onda', s, v => $('onda').textContent = v), left = G.enemies.filter(e => e.alive).length;
  if (left) return label(`Onda ${waveN} · restam ${left}`);
  if ((waveT -= dt) > 0) return label(`Onda ${waveN + 1} em ${Math.ceil(waveT)}`);
  if (chegando('ogro') && waveT > -8) return label('O ogro está chegando…'); // só na primeira vez, enquanto o arquivo baixa
  const n = ++waveN; waveT = 4; if (n > (load('recorde') || 0)) save('recorde', n); if (n > 1) P.hp = Math.min(100, P.hp + 30);
  const o = { hp: 1 + n * .06, pow: 1 + n * .04 }, add = (t, d, y, x) => G.enemies.push(new Enemy(t, ...near(d, y), { ...o, ...x }));
  if (n % 5 === 0) { if (n % 10) add('corvo', 26, 14, { boss: true }); else add('golem', 26, 0, { boss: true }); add('olho', 24, 12); if (n > 5) add('corvo', 22, 10); G.toast('Chefe!', 'ruim'); return; }
  const og = pronta('ogro') ? n === 1 ? 1 : Math.min(2, n % 2 + Math.floor(n / 6)) : 0; if (n === 1 && og) { add('ogro', 17, 0); G.toast('Um ogro!', 'ruim'); return; } // a primeira onda é só ele
  for (let i = 0; i < og; i++) add('ogro', rnd(16, 26), 0);
  for (let i = og; i < Math.min(3, 1 + Math.floor(n / 4)); i++) add('golem', rnd(16, 26), 0);
  for (let i = 0; i < Math.min(4, Math.ceil(n / 2)); i++) add('corvo', rnd(18, 28), rnd(8, 16));
  for (let i = 0; i < Math.min(3, Math.floor(n / 2)); i++) add('olho', rnd(20, 30), rnd(8, 14));
  G.toast('Onda ' + n);
}
G.onDeath = () => { G.slow = 1.5; setTimeout(() => { if (P.dead && G.mode === 'combate') { $('fimTxt').textContent = `Você chegou à onda ${waveN}. Recorde: ${load('recorde') || waveN}.`; panel('fim'); } }, 1500); };

function panel(id) {
  sujo = true; G.paused = !!id && id !== 'inicio'; for (const p of ['inicio', 'pausa', 'fim', 'roupas']) $(p).hidden = p !== id;
  stage.classList.toggle('jogando', !id); if (id) clearInput(); windSound(0, false);
}
function start(mode, from = 0) {
  startAudio(); clearAll(); G.mode = mode; P.reset(); clearInput(); hud = {}; G.ev = {}; G.combo = G.slow = G.stop = G.shake = 0; zeraObjetos(); zeraMagias(); for (const r of rings) r.cd = 0;
  cam.yaw = 0; cam.pitch = .18; cam.look.copy(P.c); I.lookT = -9; spawnT = 0; lesson = from; waveN = from; waveT = 2.5; if (mode === 'combate') traz('ogro');
  $('licao').hidden = true; $('onda').textContent = mode === 'treino' ? 'Treino' : ''; if (mode === 'treino') showLesson(); panel(null); resize();
}
function menu() { clearAll(); P.reset(); P.p.set(0, 9, -8); P.mode = 'hover'; P.yaw = .25; G.mode = 'menu'; panel('inicio'); $('rec').textContent = load('recorde') ? `Nível ${G.nivel} · voo ${G.voo} · recorde: onda ${load('recorde')}` : ''; resize(); }
async function full() {
  if (!TOQUE) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* o giro por CSS cobre este caso */ }
  resize();
}
const OPTS = [['asas', 'Voar com asas (desligado: magia)'], ['trava', 'Trava de câmera automática (terceira pessoa)'], ['inverter', 'Inverter subir e descer no voo'], ['girar', 'Jogar deitado (paisagem)'], ['som', 'Som'], ['calma', 'Menos tremor e giros de câmera (anti-enjoo)'], ['medidor', 'Mostrar quadros por segundo']];
$('opcoes').innerHTML = OPTS.map(([k, t]) => `<label><span>${t}</span><input type="checkbox" id="o-${k}"></label>`).join('');
for (const [k] of OPTS) { const e = $('o-' + k); e.checked = G.opt[k]; e.onchange = () => { G.opt[k] = e.checked; save('opt', G.opt); sujo = true; medir(0); if (k === 'girar') resize(); }; }
const VELS = { calma: 'Calma', media: 'Média', rapida: 'Rápida' };
$('velocidade').onclick = () => { const k = Object.keys(VELS); G.opt.vel = k[(k.indexOf(G.opt.vel) + 1) % 3]; save('opt', G.opt); showVel(); };
const showVel = () => $('velocidade').textContent = VELS[G.opt.vel]; showVel();
document.querySelectorAll('.grafico').forEach(b => b.onclick = () => { const k = Object.keys(GRAF); G.opt.qualidade = k[(k.indexOf(G.opt.qualidade) + 1) % 3]; save('opt', G.opt); qualidade(); });
qualidade();
let certeza = 0;
$('zerar').onclick = () => { if (Date.now() - certeza > 3000) { certeza = Date.now(); $('zerar').textContent = 'Toque de novo'; setTimeout(() => $('zerar').textContent = 'Zerar', 3000); return; } certeza = 0; Object.assign(G, { nivel: 1, xp: 0, voo: 1, vxp: 0 }); guarda(); P.fol = Math.min(P.fol, P.folMax); $('zerar').textContent = 'Zerado'; };
$('treinar').onclick = () => { start('treino'); full(); }; $('armas').onclick = () => { start('treino', ARMAS1); full(); }; $('irArmas').onclick = () => start('treino', ARMAS1); $('magias').onclick = () => { start('treino', MAGIAS1); full(); }; $('irMagias').onclick = () => start('treino', MAGIAS1); $('rio').onclick = () => { start('treino', RIO1); full(); }; $('irRio').onclick = () => start('treino', RIO1); $('lutar').onclick = () => { start('combate'); full(); };
// pointerdown: com outro dedo na tela o navegador não gera clique
$('visao').onpointerdown = e => { e.preventDefault(); G.trocaVisao(); }; $('visao').setAttribute('aria-pressed', G.opt.olhos);
$('pausar').onpointerdown = e => { e.preventDefault(); panel('pausa'); }; $('pausar').onclick = () => { if (!G.paused) panel('pausa'); }; $('voltar').onclick = () => { startAudio(); panel(null); };
$('irTreino').onclick = () => start('treino'); $('irCombate').onclick = $('denovo').onclick = () => start('combate'); $('sair').onclick = $('sair2').onclick = menu;
$('dica').onpointerdown = abreDica; $('dica').onkeydown = e => { if (e.code === 'Enter') abreDica(); };
$('pular').onpointerdown = () => { lesson++; showLesson(); }; $('pular').onkeydown = e => { if (e.code === 'Enter') { lesson++; showLesson(); } };
document.addEventListener('visibilitychange', () => { sujo = true; if (document.hidden && G.mode !== 'menu' && !P.dead) panel('pausa'); });

// ---------- guarda-roupa ----------
// Ela fica de frente, girando com o dedo. O jogo continua parado por trás.
const vitrine = { on: false, giro: 0, perto: 0, volta: null };
G.redesenha = () => { sujo = true; };
function abreRoupas() { vitrine.volta = G.mode === 'menu' ? 'inicio' : 'pausa'; vitrine.on = true; vitrine.giro = .35; panel('roupas'); }
function fechaRoupas() { vitrine.on = false; const v = vitrine.volta; if (v === 'inicio') menu(); else panel(v); }
$('irRoupas').onclick = $('irRoupas2').onclick = abreRoupas; $('rFecha').onclick = fechaRoupas;
{ let x0 = null; const e = $('gira'), onde = ev => view.rot ? ev.clientY : ev.clientX; e.onpointerdown = ev => { x0 = onde(ev); e.setPointerCapture(ev.pointerId); }; e.onpointermove = ev => { if (x0 === null) return; vitrine.giro += (onde(ev) - x0) * .012; x0 = onde(ev); }; e.onpointerup = e.onpointercancel = () => x0 = null; }
G.vitrine = dt => {
  G.time += dt; const h = P.h, wide = view.w > view.h, p = vitrine.perto += ((G.olhaRosto ? 1 : 0) - vitrine.perto) * Math.min(1, dt * 7), d = lerp(wide ? 3.7 : 6.4, wide ? 1.25 : 2.1, p), a = P.yaw, y = P.p.y + h.esc;
  h.dentro(false, false, false); h.J.armR.position.set(-.185, .29, 0); h.J.armL.position.set(.185, .29, 0); h.J.armR.visible = h.J.armL.visible = h.root.visible = true;
  h.pose(POSES.idle(G.time), 10, dt); h.J.pelvis.position.x = 0; h.setWing(1.2, .95, -1.25, 10, dt); h.lean.rotation.x = 0; h.root.position.set(P.p.x, y, P.p.z); h.root.rotation.set(0, a + vitrine.giro, 0); h.flow(1.2, false, 0, dt);
  const s = wide ? lerp(.95, .32, p) : 0, f = fwd(a), r = V(-f.z, 0, f.x); camera.near = .1; camera.position.set(P.p.x, y + lerp(.25, .5, p), P.p.z).addScaledVector(f, d).addScaledVector(r, -s); camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + .3);
  camera.lookAt(V(P.p.x, y + lerp(wide ? -.02 : -1.25, wide ? .5 : .08, p), P.p.z).addScaledVector(r, -s)); setFov(42, 1); updateWorld(0);
};

// ---------- laço ----------
G.step = real => {
  if (G.paused) return;
  let dtE = real, dtP = real; G.shake = Math.max(0, G.shake - real * 1.8);
  if (G.stop > 0) { G.stop -= real; dtE = dtP = real * .06; } else if (G.slow > 0) { G.slow -= real; dtE = real * .25; dtP = real * .75; }
  stage.classList.toggle('lento', G.slow > 0 && !P.dead); G.time += dtP;
  P.update(dtP); for (const e of [...G.enemies]) if (e.alive) e.update(dtE); G.enemies = G.enemies.filter(e => e.alive); updateShots(dtE);
  if (G.mode === 'treino') training(real); if (G.mode === 'combate') waves(real);
  updateFx(dtP); updateCamera(real); updateWorld(real); if (G.mode !== 'menu') { camera.updateMatrixWorld(); updateHud(real); }
  atualizaMagias(dtP); atualizaObjetos(real, P, G.mode === 'menu' ? null : P.alvoUso); windSound(P.v.length(), P.air && G.mode !== 'menu');
};
G.renderer = renderer; G.render = () => renderer.render(scene, camera);
// Reduz a resolução e depois as sombras se o aparelho não segurar o ritmo.
// O limite de quadros segura também telas de 90 e 120 Hz. Em pausa nada é redesenhado.
let last = 0, prox = 0, acc = 0, cnt = 0;
function loop(now) {
  if (G.manual) return; requestAnimationFrame(loop);
  if (vitrine.on) { if (now >= prox - 2) { prox = Math.max(prox + 33, now); G.vitrine(.033); G.render(); } last = now; return; }
  if (G.paused) { last = now; acc = cnt = 0; if (sujo) { sujo = false; G.render(); } return; }
  const alvo = G.mode === 'menu' ? 30 : graf.fps; if (now < prox - 2) return;
  prox = Math.max(prox + 1000 / alvo, now);
  const gap = Math.max(0, (now - last) / 1000); last = now; acc += Math.min(.2, gap);
  if (++cnt >= alvo * 2) { const fps = cnt / acc; cnt = acc = 0; medir(fps); if (fps < alvo * .75 && res > graf.min) { res = Math.max(graf.min, res * .82); resize(); } else if (fps < alvo * .6 && G.sun.castShadow) G.sun.castShadow = false; }
  G.step(Math.min(.05, gap)); G.render();
}
window.jogo = Object.assign(G, { start, input: I });
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ modo: G.mode, n: G.mode === 'treino' ? lesson : Math.max(0, waveN - 1) }));
const boot = async d => { await Promise.race([vestida, new Promise(r => setTimeout(r, 8000))]); menu(); // espera o corpo dela chegar, mas não para sempre
  if (d?.modo && d.modo !== 'menu') { start(d.modo, d.n | 0); panel('pausa'); } $('carrega').remove(); requestAnimationFrame(loop); };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
