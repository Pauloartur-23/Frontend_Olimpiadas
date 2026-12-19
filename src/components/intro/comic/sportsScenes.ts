import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import {
  arena,
  bgPoint,
  frameAt,
  impact,
  slowmo,
  splashSprite,
  whipIn,
  whipOut,
  type SceneCtx,
  type SportArt,
} from './kit'

/*
 * Cenas do handebol e do basquete, num ginásio com piso 3D. Os atletas são folhas de
 * 8 quadros; os pontos (u, v) são frações do quadro (u da esquerda, v de baixo).
 */

/**
 * Ponto (u da esquerda, v de baixo) de um quadro de largura pw e altura ph, com o atleta
 * em (x, lift) e a câmera girada yawDeg (o quadro gira bb dessa volta para a câmera).
 */
function framePoint(x: number, lift: number, u: number, v: number, pw: number, ph: number, yawDeg = 0, bb = 0.9) {
  const th = (yawDeg * bb * Math.PI) / 180
  const dx = (u - 0.5) * pw
  return { x: x + dx * Math.cos(th), y: lift + v * ph, z: -dx * Math.sin(th) + 0.02 }
}

/**
 * 03 · Handebol: corre com a bola, salta e arremessa no gol. Folha 4x2 com a bola desenhada
 * do quadro 1 ao 6; a bola 3D aparece quando sai da mão.
 * Quadros: 1 parado, 2-3 corrida, 4 impulso, 5 armado no ar, 6 braço vindo, 7 soltou, 8 caindo.
 */
export function buildHandebol(ctx: SceneCtx, a: HandArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.13
  const FLOOR_V = 0.585
  const PW = 2.27
  const PH = PW * (427 / 346)
  // mão do quadro 7 (braço esticado para a frente): é dali que a bola sai
  const SOLTA = { u: 0.88, v: 0.79 }
  const { bgH } = arena(stage, a.bg, ox, FLOOR_V)
  const splash = splashSprite(stage, a.splash, ox + 0.4, 2.4)
  const X0 = ox - 4.8
  const X1 = ox - 1.6
  const LIFT = 0.55
  const P = stage.addSprite(a.poses, { w: PW, x: X0, y: 0, z: 0, billboard: 0.9, anchor: 'bottom', renderOrder: 5 })
  const goal = bgPoint(ox, bgH, FLOOR_V, 0.87, 0.47, 0.6)

  whipIn(ctx, tl, 0, { tx: ox - 3.4, ty: 1.4, tz: 0, yaw: -18, pitch: 3, dist: 8.6, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0, scale: 1 }, 0)
  tl.set(ball, { visible: false, r: R, skinA: skinIndex('handebol'), skinB: skinIndex('handebol'), mix: 0, squash: 0 }, 0)
  tl.call(() => ctx.fx.caption({ n: '03', sport: 'Handebol', move: 'arremesso' }), [], 0)
  frameAt(tl, stage, P, 0, 0)

  // corrida com a bola na mão: folha própria de 8 quadros (duas passadas); no impulso entra a do arremesso
  const RW = 2.22
  const RN = stage.addSprite(a.run, { w: RW, x: X0, y: 0, z: 0, billboard: 0.9, anchor: 'bottom', renderOrder: 5 })
  const RUN1 = 1.25
  tl.set(RN.pos, { x: 0, y: 0, rot: 0, scale: 1, opacity: 1 }, 0)
  tl.set(P.pos, { opacity: 0 }, 0)
  for (let k = 0, t = 0; t < RUN1 - 0.01; k++, t += 0.1) frameAt(tl, stage, RN, t, k % 8)
  tl.to([P.pos, RN.pos], { x: X1 - X0, duration: RUN1 - 0.1, ease: 'power1.in' }, 0.1)
  tl.set(RN.pos, { opacity: 0 }, RUN1)
  tl.set(P.pos, { opacity: 1 }, RUN1)
  tl.to(rig, { tx: X1 + 0.6, ty: 1.6, yaw: -10, dist: 7.2, duration: 1.3, ease: 'power2.inOut' }, 0.1)

  // impulso, sobe armado e o braço vem por cima
  frameAt(tl, stage, P, RUN1, 3)
  const XA = X1 + 0.45
  tl.to(P.pos, { x: XA - X0, y: LIFT, duration: 0.42, ease: 'power2.out' }, RUN1 + 0.1)
  frameAt(tl, stage, P, RUN1 + 0.14, 4)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, RUN1 + 0.2)
  const YAW = -12
  tl.to(rig, { tx: XA + 0.2, ty: 2.3, yaw: YAW, pitch: -6, dist: 5.4, roll: -3, fov: 34, duration: 0.45, ease: 'power3.inOut' }, RUN1)
  const ARM = RUN1 + 0.5
  frameAt(tl, stage, P, ARM, 5)
  slowmo(ctx, tl, ARM - 0.03, 0.5, 0.18)

  // soltou: a bola 3D sai de onde estava a desenhada e voa até o gol
  const REL = ARM + 0.12
  frameAt(tl, stage, P, REL, 6)
  const h = framePoint(XA, LIFT, SOLTA.u, SOLTA.v, PW, PH, YAW)
  tl.set(ball, { x: h.x + R, y: h.y, z: h.z, visible: true }, REL)
  tl.set(ball.spin, { x: 0, y: 4, z: -16 }, REL)
  impact(ctx, tl, REL + 0.02, { x: h.x, y: h.y, text: 'ZUM!', squashDeg: 0, squash: 0.3, strength: 0.7, quiet: true })

  const fly = 0.55
  tl.to(ball, { x: goal.x, y: goal.y, z: goal.z, duration: fly, ease: 'power1.in' }, REL + 0.04)
  // o gol está pintado bem no fundo: a bola cresce no caminho para não sumir de tão longe
  tl.to(ball, { r: 0.42, duration: fly, ease: 'power1.in' }, REL + 0.04)
  // a câmera vai junto com a bola, para ela não sair da tela antes do gol
  const chase = { t: 0 }
  const c0 = { x: XA + 0.2, y: 2.3, z: 0 }
  tl.fromTo(chase, { t: 0 }, {
    t: 1,
    duration: fly,
    ease: 'none',
    immediateRender: false,
    onUpdate: () => {
      // alcança a bola logo no começo e depois anda colada nela
      const k = Math.min(1, chase.t * 3)
      rig.tx = c0.x + (ball.x - c0.x) * k
      rig.ty = c0.y + (ball.y - c0.y) * k
      rig.tz = c0.z + (ball.z - c0.z) * k
    },
  }, REL + 0.04)
  tl.to(rig, { yaw: 18, pitch: 0, roll: 0, dist: 6, fov: 40, duration: fly, ease: 'power1.in' }, REL + 0.04)
  impact(ctx, tl, REL + 0.04 + fly, { x: goal.x, y: goal.y, z: goal.z, text: 'GOL!', squashDeg: 0, squash: 0.4, strength: 0.7, shake: 0.2 })
  // a bola fica na rede e escorrega um pouco; a câmera desce junto para ela não sair da tela
  tl.to(ball, { y: goal.y - 0.9, duration: 0.35, ease: 'power2.in' }, REL + 0.08 + fly)
  // termina antes do corte: depois disso a câmera já é da cena do tênis
  tl.to(rig, { ty: goal.y - 0.9, duration: 0.35, ease: 'power2.in' }, REL + 0.08 + fly)
  frameAt(tl, stage, P, REL + 0.3, 7)
  tl.to(P.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, REL + 0.1)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, REL + 0.3)
  const end = REL + fly + 0.5
  whipOut(ctx, tl, end - 0.22)
  tl.addLabel('fim', end)
  return tl
}

export interface HandArt extends SportArt {
  /** corrida com a bola na mão (8 quadros) */
  run: Texture[]
}

export interface BasketArt extends SportArt {
  /** drible sem a bola desenhada (8 quadros): a bola 3D quica */
  dribble: Texture[]
  /** a cesta inteira (tabela, aro, rede e coluna) e só a frente do aro com a rede */
  hoop: Texture
  hoopFront: Texture
}

/**
 * 05 · Basquete: recebe o passe, quica, arremessa de longe e a bola cai dentro da cesta.
 * Os 8 quadros (folha 4x2) já trazem a bola desenhada do 1 ao 6: a bola 3D só aparece
 * no passe (até a mão) e depois que sai dos dedos. A frente do aro é outra camada,
 * na frente da bola, para ela passar por dentro do aro.
 * Quadros: 1-2 quicando, 3 junta, 4 subindo, 5 bola acima da cabeça, 6 soltando,
 * 7 braço estendido, 8 em pé.
 */
export function buildBasquete(ctx: SceneCtx, a: BasketArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.2
  const PW = 1.55
  const PH = PW * (430 / 196)
  // centro da bola desenhada em cada quadro (u da esquerda, v de baixo, fração do quadro)
  const BOLA = [
    { u: 0.81, v: 0.39 },
    { u: 0.74, v: 0.19 },
    { u: 0.78, v: 0.5 },
    { u: 0.71, v: 0.69 },
    { u: 0.63, v: 0.886 },
    { u: 0.74, v: 0.935 },
  ]
  const HOOP_W = 3.41
  const hoopX = ox + 2.0
  const rim = { x: hoopX + (0.173 - 0.5) * HOOP_W, y: 0.704 * HOOP_W * 1.5, z: 0.08 }
  arena(stage, a.bg, ox, 0.58)
  const back = stage.addSprite([a.hoop], { w: HOOP_W, x: hoopX, y: 0, z: -0.4, anchor: 'bottom', renderOrder: 3 })
  // as duas camadas no mesmo plano (não se separam quando a câmera passa por baixo);
  // a da frente ignora a profundidade e fica sobre a bola pela ordem de desenho
  const front = stage.addSprite([a.hoopFront], { w: HOOP_W, x: hoopX, y: 0, z: -0.4, anchor: 'bottom', renderOrder: 6 })
  front.mat.depthTest = false
  const X0 = ox - 4.6
  const XS = ox - 3.9
  const P = stage.addSprite(a.poses, { w: PW, x: X0, y: 0, z: 0, billboard: 0.9, anchor: 'bottom', renderOrder: 5 })

  whipIn(ctx, tl, 0, { tx: X0 + 0.2, ty: 1.7, tz: 0, yaw: -14, pitch: 2, dist: 7.2, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0, scale: 1 }, 0)
  tl.set([back.pos, front.pos], { y: 0, rot: 0, scale: 1 }, 0)
  // no giro de entrada as duas camadas do aro se separam: a da frente entra depois
  tl.set(front.pos, { opacity: 0 }, 0)
  tl.to(front.pos, { opacity: 1, duration: 0.2 }, 0.6)
  tl.call(() => ctx.fx.caption({ n: '05', sport: 'Basquete', move: 'drible e arremesso' }), [], 0)
  tl.call(() => { stage.ballOrder = 5.5 }, [], 0)
  // drible: folha sem bola (a bola 3D quica de verdade); no arremesso volta a folha com a bola desenhada
  const DW = 2.1
  const DH = DW * (373 / 302)
  // ponto logo abaixo da mão que dribla, em cada quadro (u da esquerda, v de baixo)
  const MAO = [
    { u: 0.884, v: 0.552 },
    { u: 0.833, v: 0.352 },
    { u: 0.769, v: 0.242 },
    { u: 0.795, v: 0.503 },
    { u: 0.884, v: 0.55 },
    { u: 0.833, v: 0.336 },
    { u: 0.769, v: 0.243 },
    { u: 0.807, v: 0.52 },
  ]
  const D = stage.addSprite(a.dribble, { w: DW, x: X0, y: 0, z: 0, billboard: 0.9, anchor: 'bottom', renderOrder: 5 })
  tl.set(D.pos, { x: 0, y: 0, rot: 0, scale: 1, opacity: 1 }, 0)
  tl.set(P.pos, { opacity: 0 }, 0)
  // esperando o passe: pés juntos e, perto da bola chegar, estica a mão
  frameAt(tl, stage, D, 0, 3)
  frameAt(tl, stage, D, 0.32, 0)
  const RB = 0.21
  const hand = (i: number) => ({ x: X0 + D.pos.x + (MAO[i].u - 0.5) * DW, y: MAO[i].v * DH - RB * 0.3 })

  // o passe vem da frente dele (da direita, do lado da cesta) e chega na mão estendida
  const CATCH = 0.55
  tl.set(ball, { x: X0 + 5.5, y: 2.4, z: 0.6, r: RB, visible: true, skinA: skinIndex('basquete'), skinB: skinIndex('basquete'), mix: 0, squash: 0, squashDeg: 90 }, 0)
  tl.set(ball.spin, { x: 0, y: 0, z: -9 }, 0)
  const h0 = { x: X0 + (MAO[0].u - 0.5) * DW, y: MAO[0].v * DH - RB * 0.3 }
  tl.to(ball, { x: h0.x, z: 0.02, duration: CATCH, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 2.9, duration: CATCH * 0.45, ease: 'power1.out' }, { y: h0.y, duration: CATCH * 0.55, ease: 'power1.in' }] }, 0)

  // dois quiques andando até o lugar do arremesso: a mão empurra (1 a 3), a bola bate
  // no chão entre o 3 e o 4 e volta para a mão no 4
  const STEP = 0.13
  const D0 = CATCH
  const G = D0 + 8 * STEP
  // cada pose entra meio passo antes, para a mão chegar junto com a bola
  for (let k = 0; k < 8; k++) frameAt(tl, stage, D, D0 + Math.max(0, k - 0.5) * STEP, k)
  tl.to(D.pos, { x: XS - X0, duration: 8 * STEP, ease: 'none' }, D0)
  tl.to(rig, { tx: XS + 0.6, ty: 1.9, yaw: -8, dist: 6.2, duration: 1.4, ease: 'power2.inOut' }, 0.3)
  // onde a bola desenhada está no quadro do arremesso em que ele junta a bola
  const gather = () => ({ x: XS + (BOLA[2].u - 0.5) * PW, y: BOLA[2].v * PH })
  const mix = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
  const drib = { s: 0 }
  tl.set(ball.spin, { x: -6, y: 0, z: 0 }, D0)
  tl.fromTo(drib, { s: 0 }, {
    s: 8,
    duration: 8 * STEP,
    ease: 'none',
    immediateRender: false,
    onUpdate: () => {
      const c = Math.min(1, Math.floor(drib.s / 4))
      const q = drib.s - c * 4
      const i = c * 4
      const next = (j: number) => (j < 8 ? hand(j) : gather())
      let p: { x: number; y: number }
      let sq = 0
      if (q < 2) {
        const f = Math.floor(q)
        p = mix(hand(i + f), hand(i + f + 1), q - f)
      } else if (q < 2.5) {
        const t = (q - 2) / 0.5
        const top = hand(i + 2)
        const low = mix(top, hand(i + 3), 0.5)
        p = { x: top.x + (low.x - top.x) * t, y: top.y + (RB - top.y) * t * t }
      } else if (q < 3) {
        const t = (q - 2.5) / 0.5
        const low = mix(hand(i + 2), hand(i + 3), 0.5)
        const up = hand(i + 3)
        p = { x: low.x + (up.x - low.x) * t, y: RB + (up.y - RB) * (1 - (1 - t) * (1 - t)) }
      } else {
        p = mix(hand(i + 3), next(i + 4), q - 3)
      }
      // achata um pouco no chão
      sq = Math.max(0, 1 - Math.abs(q - 2.5) / 0.12) * 0.25
      ball.x = p.x
      ball.y = p.y
      ball.z = 0.02
      ball.squash = sq
    },
  }, D0)

  // junta a bola: no mesmo instante a bola 3D some e entra o quadro com a bola desenhada
  tl.set(P.pos, { x: XS - X0, opacity: 1 }, G)
  tl.set(D.pos, { opacity: 0 }, G)
  tl.set(ball, { visible: false, r: R, squash: 0 }, G)
  frameAt(tl, stage, P, G, 2)
  frameAt(tl, stage, P, G + 0.16, 3)
  const JUMP = G + 0.32
  const LIFT = 0.75
  frameAt(tl, stage, P, JUMP, 4)
  tl.to(P.pos, { y: LIFT, duration: 0.3, ease: 'power2.out' }, JUMP)
  const REL = JUMP + 0.26
  frameAt(tl, stage, P, REL, 5)
  tl.to(rig, { tx: XS + 0.45, ty: 2.6, yaw: 6, pitch: -4, dist: 5.4, roll: -2, duration: 0.5, ease: 'power2.inOut' }, JUMP - 0.1)
  slowmo(ctx, tl, REL - 0.02, 0.35, 0.25)

  // solta: a bola 3D toma o lugar da desenhada e voa em arco até o aro
  const OUT = REL + 0.12
  const rel = { x: XS + (BOLA[5].u - 0.5) * PW, y: LIFT + BOLA[5].v * PH, z: 0.02 }
  tl.set(ball, { ...rel, r: 0.18, visible: true }, OUT - 0.001)
  tl.to(ball, { r: R, duration: 0.4, ease: 'none' }, OUT)
  tl.set(ball.spin, { x: 0, y: 0, z: 7 }, OUT)
  frameAt(tl, stage, P, OUT, 6)
  const FLY = 1.05
  const top = { x: rim.x, y: rim.y + R * 1.1, z: rim.z }
  const arc = { t: 0, x0: rel.x, y0: rel.y, z0: rel.z }
  tl.fromTo(arc, { t: 0 }, {
    t: 1,
    duration: FLY,
    ease: 'none',
    immediateRender: false,
    onUpdate: () => {
      const t = arc.t
      ball.x = arc.x0 + (top.x - arc.x0) * t
      ball.z = arc.z0 + (top.z - arc.z0) * t
      ball.y = arc.y0 + (top.y - arc.y0) * t + 4 * 1.3 * t * (1 - t)
    },
  }, OUT + 0.02)
  // ele desce e fica olhando
  tl.to(P.pos, { y: 0, duration: 0.32, ease: 'power2.in' }, OUT + 0.25)
  frameAt(tl, stage, P, OUT + 0.6, 7)
  // a câmera acompanha a bola até a cesta
  tl.to(rig, { tx: (XS + rim.x) / 2, ty: 3.3, yaw: -2, pitch: 0, roll: 0, dist: 11.5, duration: 0.45, ease: 'power2.out' }, OUT)
  tl.to(rig, { tx: rim.x - 0.1, ty: rim.y - 0.2, yaw: 10, pitch: -8, dist: 4.6, roll: 3, duration: 0.55, ease: 'power2.inOut' }, OUT + 0.52)

  // chuá: passa por dentro do aro e estica a rede
  const IN = OUT + 0.02 + FLY
  // sem parar no aro: desce pela rede quase na mesma velocidade com que chegou
  const NET = 0.26
  tl.to(ball, { x: rim.x + 0.04, y: rim.y - 1.05, duration: NET, ease: 'none' }, IN)
  // a câmera já desce junto: a bola vai do alto ao centro da tela sem voltar para cima
  tl.to(rig, { tx: rim.x + 0.04, ty: rim.y - 1.05, tz: rim.z, duration: NET, ease: 'none' }, IN)
  tl.to(ball.spin, { x: -6, y: 0, z: 3, duration: 0.1 }, IN)
  tl.call(() => ctx.fx.pow('CHUÁ!', rim.x, rim.y + 0.3, rim.z), [], IN + 0.12)
  tl.call(() => ctx.fx.speed(0.6, 0.8), [], IN + 0.12)
  tl.to(front.pos, { scale: 1.025, y: -0.1, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, IN + 0.06)

  // a bola sai da rede girando e cai bem no meio da tela, crescendo para a câmera;
  // o login pega a bola dali e leva para o lado
  const DROP = IN + NET
  const DUR = 1.0
  const fall = { t: 0 }
  const f0 = { x: rim.x + 0.04, y: rim.y - 1.05, z: rim.z }
  const f1 = { x: rim.x - 0.3, y: 1.4, z: 1.2 }
    const endR = 0.6
  tl.to(ball.spin, { x: 1.5, y: 18, z: 1, duration: DUR, ease: 'power2.in' }, DROP)
  tl.fromTo(fall, { t: 0 }, {
    t: 1,
    duration: DUR,
    // sai da rede já em movimento e vai freando até parar no centro
    ease: 'power2.out',
    immediateRender: false,
    onUpdate: () => {
      const t = fall.t
      ball.x = f0.x + (f1.x - f0.x) * t
      ball.y = f0.y + (f1.y - f0.y) * t
      ball.z = f0.z + (f1.z - f0.z) * t
      ball.r = R + (endR - R) * t
      // a câmera fica de frente, presa na bola: ela fica no centro da tela
      rig.tx = ball.x
      rig.ty = ball.y
      rig.tz = ball.z
    },
  }, DROP)
  tl.to(rig, { yaw: 0, pitch: 0, roll: 0, dist: 3.2, fov: 34, duration: DUR, ease: 'power2.inOut' }, DROP)
  tl.call(() => ctx.fx.caption(null), [], DROP)
  const end = DROP + DUR
  tl.addLabel('fim', end)
  return tl
}
