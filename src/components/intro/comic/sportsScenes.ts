import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import {
  arena,
  athlete,
  ATHLETE_W,
  bgPoint,
  frameAt,
  glueBall,
  impact,
  runCycle,
  slowmo,
  splashSprite,
  whipIn,
  whipOut,
  type SceneCtx,
  type SportArt,
} from './kit'

/*
 * Cenas do vôlei, handebol e tênis. Os pontos (u, v) são frações do quadro de 1024 px
 * de cada pose (0,0 = canto de baixo à esquerda), medidos na arte.
 */

const at = (x: number, lift: number, p: { u: number; v: number }) => ({ x: x + (p.u - 0.5) * ATHLETE_W, y: lift + p.v * ATHLETE_W })

/** 02 · Vôlei: manchete e cortada. Poses: espera, manchete, corrida, salto, cortada, aterrissando. */
export function buildVolei(ctx: SceneCtx, a: SportArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.2
  const MANCHETE = { u: 0.725, v: 0.53 }
  const CORTADA = { u: 0.86, v: 0.81 }
  arena(stage, a.bg, ox, 0.69)
  const splash = splashSprite(stage, a.splash, ox + 0.6, 2.6)
  const X0 = ox - 1.5
  const P = athlete(stage, a.poses, X0)

  // ───── manchete ─────
  whipIn(ctx, tl, 0, { tx: ox - 0.5, ty: 1.3, tz: 0, yaw: 18, pitch: 2, dist: 8.5, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0 }, 0)
  frameAt(tl, stage, P, 0, 0)
  tl.call(() => ctx.fx.caption({ n: '02', sport: 'Vôlei', move: 'manchete e cortada' }), [], 0.2)
  const m = at(X0, 0, MANCHETE)
  tl.set(ball, { x: ox + 3, y: 6.5, z: 0.1, r: R, visible: true, skinA: skinIndex('volei'), skinB: skinIndex('volei'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 2, y: 1, z: 0.5 }, 0)
  tl.to(ball, { x: m.x + 0.05, duration: 0.75, ease: 'none' }, 0)
  tl.to(ball, { y: m.y + R, duration: 0.75, ease: 'power2.in' }, 0)
  frameAt(tl, stage, P, 0.5, 1)
  tl.to(rig, { tx: m.x + 0.4, ty: 1.4, dist: 6.4, yaw: 8, duration: 0.7, ease: 'power2.inOut' }, 0.15)
  const toque = 0.75
  glueBall(tl, stage, P, MANCHETE.u, MANCHETE.v, toque, toque + 0.05, 0.06)
  impact(ctx, tl, toque, { x: m.x, y: m.y, text: 'TOC!', squashDeg: 90, squash: 0.3, strength: 0.45, shake: 0.08 })
  tl.to(ball.spin, { x: -3, y: 0.5, z: 0, duration: 0.05 }, toque)

  // ───── a bola sobe; ela corre, salta e corta ─────
  const X1 = ox - 0.2
  const LIFT = 1.1
  const c = at(X1, LIFT, CORTADA)
  const hit = 2.25
  tl.to(ball, { x: c.x + 0.1, duration: hit - toque - 0.05, ease: 'none' }, toque + 0.05)
  tl.to(ball, { keyframes: [{ y: 6.4, duration: 0.7, ease: 'power2.out' }, { y: c.y + R, duration: hit - toque - 0.75, ease: 'power2.in' }] }, toque + 0.05)
  frameAt(tl, stage, P, 1.05, 2)
  tl.to(P.pos, { x: X1 - X0, duration: 0.6, ease: 'power1.in' }, 1.05)
  tl.to(rig, { tx: ox + 0.2, ty: 2.6, pitch: -10, yaw: -12, dist: 7.5, duration: 0.8, ease: 'power2.inOut' }, 1.0)
  frameAt(tl, stage, P, 1.6, 3)
  tl.to(P.pos, { y: LIFT, duration: 0.5, ease: 'power2.out' }, 1.6)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, 1.7)
  frameAt(tl, stage, P, 2.0, 4)
  tl.to(rig, { tx: c.x - 0.3, ty: c.y - 0.6, yaw: 26, pitch: -12, dist: 5.4, roll: 5, fov: 34, duration: 0.4, ease: 'power3.inOut' }, 1.85)
  glueBall(tl, stage, P, CORTADA.u, CORTADA.v, hit, hit + 0.1, 0.08)
  slowmo(ctx, tl, hit - 0.05, 0.9, 0.12)
  impact(ctx, tl, hit, { x: c.x, y: c.y, text: 'PÁ!', squashDeg: 300 })
  tl.to(ball.spin, { x: 14, y: -3, z: 1, duration: 0.05 }, hit)
  tl.to(rig, { yaw: -12, pitch: -4, roll: -3, dist: 5, duration: 0.5, ease: 'sine.inOut' }, hit + 0.02)

  // ───── a bola explode no chão ─────
  const shot = hit + 0.1
  const chao = { x: ox + 4.2, z: 2.6 }
  tl.to(ball, { x: chao.x, y: R, z: chao.z, duration: 0.22, ease: 'power2.in' }, shot)
  tl.to(rig, { tx: ox + 2.4, ty: 1.2, tz: 1, yaw: 4, pitch: 4, roll: 0, dist: 9, fov: 38, duration: 0.45, ease: 'power3.out' }, shot)
  impact(ctx, tl, shot + 0.22, { x: chao.x, y: R, z: chao.z, text: 'BUM!', squashDeg: 90, squash: 0.5, strength: 0.6, shake: 0.25 })
  tl.to(ball, { x: chao.x + 3, y: 4.2, z: chao.z + 3, duration: 0.55, ease: 'power2.out' }, shot + 0.24)
  frameAt(tl, stage, P, shot + 0.12, 5)
  tl.to(P.pos, { y: 0, duration: 0.3, ease: 'power2.in' }, shot + 0.1)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, shot + 0.3)
  const end = shot + 1.05
  whipOut(ctx, tl, end - 0.22)
  tl.addLabel('fim', end)
  return tl
}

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
export function buildHandebol(ctx: SceneCtx, a: SportArt) {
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
  tl.call(() => ctx.fx.caption({ n: '03', sport: 'Handebol', move: 'arremesso' }), [], 0.2)
  frameAt(tl, stage, P, 0, 0)

  // corrida com a bola na mão
  const RUN0 = 0.3
  const RUN1 = 1.25
  runCycle(tl, stage, P, RUN0, RUN1, 1, 2, 0.13)
  tl.to(P.pos, { x: X1 - X0, duration: RUN1 - 0.1, ease: 'power1.in' }, 0.1)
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
  impact(ctx, tl, REL + 0.02, { x: h.x, y: h.y, text: 'ZUM!', squashDeg: 0, squash: 0.3, strength: 0.7 })
  tl.to(rig, { yaw: 10, pitch: -2, roll: 2, duration: 0.4, ease: 'sine.inOut' }, REL + 0.02)

  const fly = 0.55
  tl.to(ball, { x: goal.x, y: goal.y, z: goal.z, duration: fly, ease: 'power1.in' }, REL + 0.04)
  // o gol está pintado bem no fundo: a bola cresce no caminho para não sumir de tão longe
  tl.to(ball, { r: 0.42, duration: fly, ease: 'power1.in' }, REL + 0.04)
  tl.to(rig, { tx: goal.x - 3, ty: goal.y - 0.6, tz: goal.z + 4, yaw: 24, pitch: 2, roll: 0, dist: 8, fov: 40, duration: fly + 0.1, ease: 'power3.in' }, REL + 0.08)
  impact(ctx, tl, REL + 0.04 + fly, { x: goal.x, y: goal.y, z: goal.z, text: 'GOL!', squashDeg: 0, squash: 0.4, strength: 0.6, shake: 0.2 })
  tl.to(ball, { y: 0.45, duration: 0.5, ease: 'bounce.out' }, REL + 0.06 + fly)
  frameAt(tl, stage, P, REL + 0.3, 7)
  tl.to(P.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, REL + 0.1)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, REL + 0.3)
  const end = REL + fly + 0.9
  whipOut(ctx, tl, end - 0.22)
  tl.addLabel('fim', end)
  return tl
}

export interface BasketArt extends SportArt {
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
  const front = stage.addSprite([a.hoopFront], { w: HOOP_W, x: hoopX, y: 0, z: 0.35, anchor: 'bottom', renderOrder: 6 })
  const X0 = ox - 4.6
  const XS = ox - 3.9
  const P = stage.addSprite(a.poses, { w: PW, x: X0, y: 0, z: 0, billboard: 0.9, anchor: 'bottom', renderOrder: 5 })

  whipIn(ctx, tl, 0, { tx: X0 + 0.2, ty: 1.7, tz: 0, yaw: -14, pitch: 2, dist: 7.2, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0, scale: 1 }, 0)
  tl.set([back.pos, front.pos], { y: 0, rot: 0, scale: 1 }, 0)
  tl.call(() => ctx.fx.caption({ n: '05', sport: 'Basquete', move: 'drible e arremesso' }), [], 0.2)
  tl.call(() => { stage.ballOrder = 5.5 }, [], 0)
  frameAt(tl, stage, P, 0, 7)

  // o passe chega da esquerda até a mão; na hora em que pega, vale a bola desenhada
  const CATCH = 0.55
  tl.set(ball, { x: X0 - 6, y: 2.4, z: 0.6, r: R, visible: true, skinA: skinIndex('basquete'), skinB: skinIndex('basquete'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 0, y: 0, z: 9 }, 0)
  const p1 = { x: X0 + (BOLA[0].u - 0.5) * PW, y: BOLA[0].v * PH }
  tl.to(ball, { x: p1.x, z: 0.02, duration: CATCH, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 2.9, duration: CATCH * 0.45, ease: 'power1.out' }, { y: p1.y, duration: CATCH * 0.55, ease: 'power1.in' }] }, 0)
  frameAt(tl, stage, P, CATCH - 0.08, 0)
  tl.set(ball, { visible: false }, CATCH)

  // quica três vezes andando até o lugar do arremesso
  const D0 = CATCH + 0.12
  const DRIB = 0.17
  for (let k = 0; k < 6; k++) frameAt(tl, stage, P, D0 + k * DRIB, k % 2 ? 0 : 1)
  tl.to(P.pos, { x: XS - X0, duration: 6 * DRIB, ease: 'power1.inOut' }, D0)
  tl.to(rig, { tx: XS + 0.6, ty: 1.9, yaw: -8, dist: 6.2, duration: 1.4, ease: 'power2.inOut' }, 0.3)

  // junta, sobe e arremessa no alto do salto
  const G = D0 + 6 * DRIB
  frameAt(tl, stage, P, G, 2)
  frameAt(tl, stage, P, G + 0.16, 3)
  const JUMP = G + 0.32
  const LIFT = 0.75
  frameAt(tl, stage, P, JUMP, 4)
  tl.to(P.pos, { y: LIFT, duration: 0.3, ease: 'power2.out' }, JUMP)
  const REL = JUMP + 0.26
  frameAt(tl, stage, P, REL, 5)
  tl.to(rig, { tx: XS + 0.9, ty: 2.6, yaw: 6, pitch: -4, dist: 5.2, roll: -2, duration: 0.5, ease: 'power2.inOut' }, JUMP - 0.1)
  slowmo(ctx, tl, REL - 0.02, 0.35, 0.25)

  // solta: a bola 3D toma o lugar da desenhada e voa em arco até o aro
  const OUT = REL + 0.12
  const rel = { x: XS + (BOLA[5].u - 0.5) * PW, y: LIFT + BOLA[5].v * PH, z: 0.02 }
  tl.set(ball, { ...rel, visible: true }, OUT - 0.001)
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
  tl.to(rig, { tx: rim.x - 0.1, ty: rim.y - 0.2, yaw: 10, pitch: -8, dist: 4.6, roll: 3, duration: 0.55, ease: 'power2.inOut' }, OUT + 0.6)

  // chuá: passa por dentro do aro e estica a rede
  const IN = OUT + 0.02 + FLY
  tl.to(ball, { y: rim.y - 1.05, duration: 0.36, ease: 'power1.in' }, IN)
  tl.to(ball.spin, { x: -6, y: 0, z: 3, duration: 0.1 }, IN)
  tl.call(() => ctx.fx.pow('CHUÁ!', rim.x, rim.y + 0.3, rim.z), [], IN + 0.12)
  tl.call(() => ctx.fx.speed(0.6, 0.8), [], IN + 0.12)
  tl.to(front.pos, { scale: 1.025, y: -0.1, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, IN + 0.1)

  // a bola sai da rede girando e cai bem no meio da tela, crescendo para a câmera;
  // o login pega a bola dali e leva para o lado
  const DROP = IN + 0.36
  const DUR = 1.0
  const fall = { t: 0 }
  const f0 = { x: rim.x, y: rim.y - 1.05, z: rim.z }
  const f1 = { x: rim.x - 0.3, y: 1.4, z: 1.2 }
  const c0 = { x: rim.x - 0.1, y: rim.y - 0.2, z: 0 }
  const endR = 0.6
  tl.to(ball.spin, { x: 1.5, y: 18, z: 1, duration: DUR, ease: 'power2.in' }, DROP)
  tl.fromTo(fall, { t: 0 }, {
    t: 1,
    duration: DUR,
    ease: 'power2.inOut',
    immediateRender: false,
    onUpdate: () => {
      const t = fall.t
      ball.x = f0.x + (f1.x - f0.x) * t
      ball.y = f0.y + (f1.y - f0.y) * t
      ball.z = f0.z + (f1.z - f0.z) * t
      ball.r = R + (endR - R) * t
      // a câmera fica de frente e mantém a bola no centro
      const k = Math.min(1, t * 2)
      rig.tx = c0.x + (ball.x - c0.x) * k
      rig.ty = c0.y + (ball.y - c0.y) * k
      rig.tz = c0.z + (ball.z - c0.z) * k
    },
  }, DROP)
  tl.to(rig, { yaw: 0, pitch: 0, roll: 0, dist: 3.2, fov: 34, duration: DUR, ease: 'power2.inOut' }, DROP)
  tl.call(() => ctx.fx.caption(null), [], DROP)
  const end = DROP + DUR
  tl.addLabel('fim', end)
  return tl
}
