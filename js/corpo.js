// Corpo: mãos que alcançam, agachar e segurar. Vale para qualquer personagem que tenha as mesmas juntas
// (pelvis, chest, head, arm/elbow/hand e leg/knee/foot, com L e R). As medidas saem do próprio esqueleto.
import { T, V, clamp, damp } from './core.js';

const PALMA = .035, X = V(1, 0, 0);
const base = new T.Matrix4(), alvoM = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion();
const cos3 = (a, b, c) => Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1)); // ângulo entre os lados a e b

export class Corpo {
  constructor({ J, root }) {
    this.J = J; this.root = root;
    this.braco = J.elbowR.position.length(); this.ante = J.handR.position.length() + PALMA;
    this.coxa = J.kneeR.position.length(); this.canela = J.footR.position.length();
    this.quadril = this.coxa + this.canela + .09; // altura da articulação da perna em pé
    this.mao = {}; for (const l of ['L', 'R']) this.mao[l] = { w: 0, quer: 0, k: 14, alvo: V(), polo: V(), q: new T.Quaternion(), qw: 0, querQ: 0 };
  }
  get esc() { return this.root.scale.y; }
  get ombro() { return this.quadril + this.J.legR.position.y * -1 + this.J.chest.position.y + this.J.armR.position.y; } // altura do ombro em pé, sem escala
  get alcance() { return this.braco + this.ante; }
  // alvo pode ser uma função: ela é lida depois que a outra mão já chegou, para segurar algo que a outra mão carrega.
  // Pede a mão num ponto neste quadro. Sem pedido, ela volta sozinha para a pose. q: orientação da mão. polo: para onde o cotovelo aponta.
  // Tudo é guardado no espaço do tronco, para não atrasar quando o personagem corre.
  pede(lado, alvo, { local = false, q = null, polo = null, k = 14 } = {}) {
    const m = this.mao[lado], c = this.J.chest, s = lado === 'L' ? 1 : -1;
    m.quer = 1; m.k = k; m.tarde = typeof alvo === 'function' ? alvo : null; if (m.tarde) { /* resolvido em aplica */ } else if (local) m.alvo.copy(alvo); else c.worldToLocal(m.alvo.copy(alvo));
    if (polo) m.polo.copy(polo); else m.polo.set(s * .55, -1, -.25);
    if (q) { m.querQ = 1; if (local) m.q.copy(q); else m.q.copy(c.getWorldQuaternion(qa).invert()).multiply(q); }
  }
  // Aplica os pedidos por cima da pose. Chamar depois da pose e com as matrizes do corpo atualizadas.
  aplica(dt) {
    for (const lado of this.mao.L.tarde ? ['R', 'L'] : ['L', 'R']) {
      const m = this.mao[lado]; if (m.tarde) { this.J.chest.worldToLocal(m.alvo.copy(m.tarde())); m.tarde = null; }
      m.w = damp(m.w, m.quer, m.quer ? m.k : 9, dt); m.qw = damp(m.qw, m.quer && m.querQ, m.quer ? m.k : 9, dt); m.quer = m.querQ = 0;
      if (m.w > .004) this.dobra(lado, m);
    }
  }
  dobra(lado, m) {
    const arm = this.J['arm' + lado], elbow = this.J['elbow' + lado], hand = this.J['hand' + lado], a = this.braco, b = this.ante;
    const d = V().copy(m.alvo).sub(arm.position), D = clamp(d.length(), Math.abs(a - b) + .06, (a + b) * .998), U = d.normalize();
    const th = -(Math.PI - cos3(a, b, D)); // cotovelo: x negativo dobra
    const u = V(0, -a - b * Math.cos(th), -b * Math.sin(th)).normalize(), w = V().crossVectors(X, u); // base no espaço do braço
    const e = V(0, -a, 0), s = e.addScaledVector(u, -e.dot(u)).dot(w) < 0 ? -1 : 1;
    const W = V().copy(m.polo).addScaledVector(U, -m.polo.dot(U)); if (W.lengthSq() < 1e-4) W.set(0, 0, -1).addScaledVector(U, U.z); W.normalize().multiplyScalar(s);
    base.makeBasis(u, w, V().crossVectors(u, w)).transpose(); alvoM.makeBasis(U, W, V().crossVectors(U, W)).multiply(base);
    arm.quaternion.slerp(qa.setFromRotationMatrix(alvoM), m.w); elbow.quaternion.slerp(qb.setFromAxisAngle(X, th), m.w);
    if (m.qw > .004) hand.quaternion.slerp(qa.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(m.q), m.qw);
    else hand.quaternion.slerp(qa.identity(), m.w * .7);
    arm.updateMatrixWorld(true);
  }
  // Onde a palma está de verdade, no mundo.
  palma(lado, out = V()) { return this.J['hand' + lado].localToWorld(out.set(0, -PALMA, 0)); }

  // Pose para mexer em algo a uma altura (em metros, medida dos pés): alto fica em pé, no chão ajoelha com os pés plantados.
  agacha(altura) {
    const esc = this.esc, t = clamp((this.quadril * 1.06 - altura / esc) / (this.quadril * .95), 0, 1), q = Math.pow(t, .8), desce = .52 * this.quadril * q, bacia = .12 + .3 * q, pose = {};
    for (const [k, z, y] of [['L', .12 + .16 * q, .09], ['R', -.06 - .24 * q, .09 + .12 * q]]) {
      const dy = this.quadril - desce - y, D = Math.min(Math.hypot(dy, z), this.coxa + this.canela - .004);
      const coxa = -(Math.atan2(z, dy) + cos3(this.coxa, D, this.canela)), joelho = Math.PI - cos3(this.coxa, this.canela, D);
      pose['leg' + k] = [coxa - bacia, 0, k === 'L' ? .1 : -.12]; pose['knee' + k] = [joelho, 0, 0]; pose['foot' + k] = [-coxa - joelho + (k === 'R' ? .75 * q : 0), 0, 0];
    }
    const curva = .12 + .72 * q; pose.pelvis = [bacia, 0, 0]; pose.chest = [curva, 0, 0]; pose.head = [-curva * .35, 0, 0];
    pose.armL = [-.35 - .3 * q, 0, .2]; pose.elbowL = [-.7, 0, 0]; pose.armR = [-.35 - .3 * q, 0, -.2]; pose.elbowR = [-.7, 0, 0];
    return { pose, desce };
  }
}

// Passa um objeto para outro pai sem pular: ele mantém o lugar e desliza até o encaixe.
export function prende(obj, pai, p, q) { pai.attach(obj); obj.userData.enc = { p, q, t: 0 }; }
export function assenta(obj, dt) {
  const e = obj.userData.enc; if (!e || e.t > 1) return; e.t += dt * 2.5; const k = 1 - Math.exp(-22 * dt);
  if (e.t > 1) { obj.position.copy(e.p); obj.quaternion.copy(e.q); obj.scale.set(1, 1, 1); } else { obj.position.lerp(e.p, k); obj.quaternion.slerp(e.q, k); }
}
export const giro = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ'));
// Orientação em que a direção `frente` do objeto aponta para d, com `cima` virado para up.
export function olhaPara(d, up, frente = 'z') {
  const z = V().copy(d).normalize(), x = V().crossVectors(up, z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = V().crossVectors(z, x);
  if (frente === '-y') return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(V().copy(z).negate(), y), V().copy(z).negate(), y)); // arco: -Y é a flecha, +Z é para cima
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}
