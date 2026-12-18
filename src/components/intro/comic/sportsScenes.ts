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
  moveGlue,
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

/** 03 · Handebol: corrida com a bola e arremesso no ar. Poses: pronto, corrida 1 e 2, impulso, arremesso, queda. */
export function buildHandebol(ctx: SceneCtx, a: SportArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.17
  const FLOOR_V = 0.585
  const HAND_RUN = { u: 0.8, v: 0.64 }
  const HAND_THROW = { u: 0.89, v: 0.78 }
  const { bgH } = arena(stage, a.bg, ox, FLOOR_V)
  const splash = splashSprite(stage, a.splash, ox + 0.4, 2.4)
  const X0 = ox - 4.6
  const X1 = ox - 1.2
  const LIFT = 1.0
  const P = athlete(stage, a.poses, X0)
  const goal = bgPoint(ox, bgH, FLOOR_V, 0.87, 0.47, 0.6)

  whipIn(ctx, tl, 0, { tx: ox - 3.2, ty: 1.4, tz: 0, yaw: -22, pitch: 4, dist: 9.5, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.set(ball, { x: X0, y: 1.6, z: 0.1, r: R, visible: true, skinA: skinIndex('handebol'), skinB: skinIndex('handebol'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 0, y: 0, z: 0 }, 0)
  tl.call(() => ctx.fx.caption({ n: '03', sport: 'Handebol', move: 'arremesso' }), [], 0.2)
  frameAt(tl, stage, P, 0, 1)
  glueBall(tl, stage, P, HAND_RUN.u, HAND_RUN.v, 0.001, 1.85, 0)
  runCycle(tl, stage, P, 0, 1.25, 1, 2, 0.12)
  tl.to(P.pos, { x: X1 - X0, duration: 1.3, ease: 'power1.in' }, 0)
  tl.to(rig, { tx: X1 + 0.5, yaw: -4, dist: 7.6, duration: 1.4, ease: 'power2.inOut' }, 0.1)

  // impulso e arremesso no ar
  frameAt(tl, stage, P, 1.25, 3)
  tl.to(P.pos, { x: X1 - X0 + 0.5, y: LIFT, duration: 0.45, ease: 'power2.out' }, 1.25)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, 1.35)
  frameAt(tl, stage, P, 1.6, 4)
  moveGlue(tl, stage, HAND_THROW.u, HAND_THROW.v, 1.6)
  const h = at(X1 + 0.5, LIFT, HAND_THROW)
  tl.to(rig, { tx: h.x - 0.4, ty: h.y - 0.7, yaw: -26, pitch: -8, dist: 5.4, roll: -4, fov: 34, duration: 0.45, ease: 'power3.inOut' }, 1.4)
  const rel = 1.85
  slowmo(ctx, tl, rel - 0.08, 0.8, 0.14)
  impact(ctx, tl, rel, { x: h.x, y: h.y, text: 'ZUM!', squashDeg: 0, squash: 0.3, strength: 0.7 })
  tl.to(ball.spin, { x: 0, y: 4, z: -16, duration: 0.05 }, rel)
  tl.to(rig, { yaw: 14, pitch: -2, roll: 2, duration: 0.5, ease: 'sine.inOut' }, rel + 0.02)

  // a bola voa até o gol no fundo; a câmera vai atrás
  const fly = 0.55
  tl.to(ball, { x: goal.x, y: goal.y, z: goal.z, duration: fly, ease: 'power1.in' }, rel + 0.05)
  // o gol está pintado bem no fundo: a bola cresce no caminho para não sumir de tão longe
  tl.to(ball, { r: 0.42, duration: fly, ease: 'power1.in' }, rel + 0.05)
  tl.to(rig, { tx: goal.x - 3, ty: goal.y - 0.6, tz: goal.z + 4, yaw: 24, pitch: 2, roll: 0, dist: 8, fov: 40, duration: fly + 0.1, ease: 'power3.in' }, rel + 0.08)
  impact(ctx, tl, rel + 0.05 + fly, { x: goal.x, y: goal.y, z: goal.z, text: 'GOL!', squashDeg: 0, squash: 0.4, strength: 0.6, shake: 0.2 })
  tl.to(ball, { y: 0.45, duration: 0.5, ease: 'bounce.out' }, rel + 0.05 + fly + 0.02)
  frameAt(tl, stage, P, rel + 0.15, 5)
  tl.to(P.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, rel + 0.12)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, rel + 0.3)
  const end = rel + fly + 0.9
  whipOut(ctx, tl, end - 0.22)
  tl.addLabel('fim', end)
  return tl
}

/** 04 · Tênis: corrida e smash no ar. Poses: pronta, corrida 1 e 2, preparação, smash, queda. */
export function buildTenis(ctx: SceneCtx, a: SportArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.1
  const RAQUETE = { u: 0.875, v: 0.79 }
  arena(stage, a.bg, ox, 0.56)
  const splash = splashSprite(stage, a.splash, ox + 0.4, 2.6)
  const X0 = ox - 4.5
  const X1 = ox - 1.2
  const LIFT = 0.6
  const P = athlete(stage, a.poses, X0)
  const c = at(X1, LIFT, RAQUETE)
  const hit = 1.7

  whipIn(ctx, tl, 0, { tx: ox - 2, ty: 1.4, tz: 0, yaw: 20, pitch: 2, dist: 9, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.call(() => ctx.fx.caption({ n: '04', sport: 'Tênis', move: 'smash' }), [], 0.2)
  tl.set(ball, { x: ox + 7, y: 1.2, z: -3, r: R, visible: true, skinA: skinIndex('tenis'), skinB: skinIndex('tenis'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 1, y: 3, z: 0 }, 0)
  // balão: a bola sobe alto e cai em cima dela
  tl.to(ball, { x: c.x + 0.05, z: 0.05, duration: hit, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 7.5, duration: 0.85, ease: 'power2.out' }, { y: c.y + R, duration: hit - 0.85, ease: 'power2.in' }] }, 0)
  frameAt(tl, stage, P, 0, 0)
  runCycle(tl, stage, P, 0.12, 1.1, 1, 2, 0.12)
  tl.to(P.pos, { x: X1 - X0, duration: 1.05, ease: 'power1.inOut' }, 0.1)
  tl.to(rig, { tx: X1 + 0.6, ty: 2.2, pitch: -8, yaw: 6, dist: 7.6, duration: 1.2, ease: 'power2.inOut' }, 0.1)
  frameAt(tl, stage, P, 1.1, 3)
  tl.to(P.pos, { y: LIFT, duration: 0.45, ease: 'power2.out' }, 1.15)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, 1.2)
  frameAt(tl, stage, P, 1.48, 4)
  tl.to(rig, { tx: c.x - 0.4, ty: c.y - 0.7, yaw: -24, pitch: -12, dist: 5, roll: -5, fov: 34, duration: 0.4, ease: 'power3.inOut' }, 1.3)
  glueBall(tl, stage, P, RAQUETE.u, RAQUETE.v, hit, hit + 0.08, 0.06)
  slowmo(ctx, tl, hit - 0.05, 0.85, 0.12)
  impact(ctx, tl, hit, { x: c.x, y: c.y, text: 'PLÁ!', squashDeg: 300, squash: 0.55 })
  tl.to(ball.spin, { x: 20, y: 2, z: 0, duration: 0.05 }, hit)
  tl.to(rig, { yaw: 12, pitch: -6, roll: 3, dist: 4.8, duration: 0.5, ease: 'sine.inOut' }, hit + 0.02)

  const shot = hit + 0.08
  const chao = { x: ox + 4.5, z: 2.2 }
  tl.to(ball, { x: chao.x, y: R, z: chao.z, duration: 0.2, ease: 'power2.in' }, shot)
  tl.to(rig, { tx: ox + 2.2, ty: 1.2, tz: 1, yaw: -6, pitch: 4, roll: 0, dist: 8.6, fov: 38, duration: 0.45, ease: 'power3.out' }, shot)
  impact(ctx, tl, shot + 0.2, { x: chao.x, y: R, z: chao.z, text: 'TOC!', squashDeg: 90, squash: 0.5, strength: 0.4, shake: 0.12 })
  tl.to(ball, { x: chao.x + 5, y: 3.6, z: chao.z + 3, duration: 0.5, ease: 'power2.out' }, shot + 0.22)
  frameAt(tl, stage, P, shot + 0.12, 5)
  tl.to(P.pos, { y: 0, duration: 0.3, ease: 'power2.in' }, shot + 0.1)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, shot + 0.3)
  const end = shot + 1.0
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
 * 05 · Basquete: drible, salto e enterrada. A cesta é um plano de verdade e a frente do aro
 * fica numa camada à parte, na frente da bola: assim a bola passa por dentro do aro.
 * Poses: pronto, corrida 1 e 2, impulso, enterrada, aterrissando.
 */
export function buildBasquete(ctx: SceneCtx, a: BasketArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.24
  const MAO = { u: 0.36, v: 0.82 }
  // cesta: imagem 1024x1536, aro com centro em u 0,173 e v 0,704 da imagem
  const HOOP_W = 3.41
  const hoopX = ox + 2.0
  const rim = { x: hoopX + (0.173 - 0.5) * HOOP_W, y: 0.704 * HOOP_W * 1.5, z: 0.08 }
  arena(stage, a.bg, ox, 0.58)
  const back = stage.addSprite([a.hoop], { w: HOOP_W, x: hoopX, y: 0, z: -0.4, anchor: 'bottom', renderOrder: 3 })
  const front = stage.addSprite([a.hoopFront], { w: HOOP_W, x: hoopX, y: 0, z: 0.35, anchor: 'bottom', renderOrder: 6 })
  const splash = splashSprite(stage, a.splash, rim.x - 0.4, 3.2)
  const LIFT = 1.65
  // a mão da enterrada fica bem em cima do aro
  const X1 = rim.x - (MAO.u - 0.5) * ATHLETE_W
  const X0 = ox - 5.2
  const XT = ox - 1.4
  // o atleta fica entre a tabela e a bola; a frente do aro passa na frente dele e da bola
  const P = athlete(stage, a.poses, X0, -0.15)

  whipIn(ctx, tl, 0, { tx: ox - 2.6, ty: 1.8, tz: 0, yaw: -18, pitch: 0, dist: 10, roll: 0, fov: 32 })
  tl.set(P.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.set([back.pos, front.pos], { y: 0, rot: 0, scale: 1 }, 0)
  tl.call(() => ctx.fx.caption({ n: '05', sport: 'Basquete', move: 'enterrada' }), [], 0.2)
  tl.call(() => { stage.ballOrder = 5.5 }, [], 0)
  tl.set(ball, { x: X0 + 0.75, y: 1.2, z: 0.3, r: R, visible: true, skinA: skinIndex('basquete'), skinB: skinIndex('basquete'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 4, y: 0, z: 0 }, 0)

  // drible na corrida
  const run = 1.2
  frameAt(tl, stage, P, 0, 1)
  runCycle(tl, stage, P, 0, run, 1, 2, 0.12)
  tl.to(P.pos, { x: XT - X0, duration: run, ease: 'power1.in' }, 0)
  tl.to(ball, { x: XT + 0.75, duration: run, ease: 'power1.in' }, 0)
  tl.to(ball, { y: R, duration: 0.15, ease: 'power2.in', yoyo: true, repeat: 7 }, 0)
  tl.to(rig, { tx: ox - 0.6, dist: 8.4, yaw: -8, duration: 1.3, ease: 'power2.inOut' }, 0.1)

  // impulso: a bola sobe para a mão e ele voa até o aro
  frameAt(tl, stage, P, run, 3)
  tl.to(P.pos, { x: X1 - X0, y: LIFT, duration: 0.55, ease: 'power2.out' }, run)
  frameAt(tl, stage, P, run + 0.15, 4)
  glueBall(tl, stage, P, MAO.u, MAO.v, run + 0.27, 1.85, 0.12)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, run + 0.1)
  tl.to(rig, { tx: rim.x + 0.2, ty: rim.y - 0.6, yaw: 18, pitch: -14, dist: 6.4, roll: 4, fov: 36, duration: 0.6, ease: 'power3.inOut' }, run)

  // enterrada: a bola desce por dentro do aro, entre a parte de trás e a frente
  const dunk = 1.85
  slowmo(ctx, tl, dunk - 0.06, 0.9, 0.12)
  tl.to(ball, { x: rim.x, z: rim.z, duration: 0.08, ease: 'power2.in' }, dunk)
  tl.to(ball, { y: rim.y - 1.15, duration: 0.32, ease: 'power2.in' }, dunk)
  impact(ctx, tl, dunk + 0.06, { x: rim.x, y: rim.y, text: 'BAM!', squashDeg: 270, squash: 0.35 })
  tl.to(ball.spin, { x: -10, y: 0, z: 0, duration: 0.05 }, dunk)
  // a rede estica e o aro balança
  tl.to(front.pos, { scale: 1.02, y: -0.08, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, dunk + 0.12)
  tl.fromTo([back.pos, front.pos], { rot: 0 }, { rot: 1.6, duration: 0.5, ease: 'elastic.out(1, 0.25)', immediateRender: false }, dunk + 0.06)
  tl.to([back.pos, front.pos], { rot: 0, duration: 0.4 }, dunk + 0.6)
  tl.to(rig, { yaw: -10, pitch: -6, roll: -3, dist: 5.8, duration: 0.6, ease: 'sine.inOut' }, dunk + 0.05)

  // ele fica pendurado um instante e desce; a bola quica no chão
  tl.to(ball, { y: R, duration: 0.35, ease: 'power2.in' }, dunk + 0.32)
  tl.to(ball, { keyframes: [{ y: 1.4, duration: 0.3, ease: 'power2.out' }, { y: R, duration: 0.3, ease: 'power2.in' }, { y: 0.7, duration: 0.2, ease: 'power2.out' }, { y: R, duration: 0.2, ease: 'power2.in' }] }, dunk + 0.67)
  tl.to(ball, { x: rim.x - 1.6, z: 1.5, duration: 1.0, ease: 'none' }, dunk + 0.67)
  frameAt(tl, stage, P, dunk + 0.45, 5)
  tl.to(P.pos, { y: 0, duration: 0.35, ease: 'power2.in' }, dunk + 0.45)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, dunk + 0.4)
  tl.to(rig, { tx: rim.x - 0.4, ty: 2.2, yaw: 0, pitch: 2, roll: 0, dist: 10, fov: 34, duration: 0.9, ease: 'power2.inOut' }, dunk + 0.5)
  const end = dunk + 1.7
  tl.addLabel('fim', end)
  return tl
}
