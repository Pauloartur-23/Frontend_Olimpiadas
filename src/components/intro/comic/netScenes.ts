import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { actor, freeze } from './actor'
import { boxArena } from './boxArena'
import { impact, whipIn, whipOut, type SceneCtx } from './kit'
import { SERVE, SERVE_W, SETTER, SETTER_W, SPIKER, SPIKER_W } from './poses'

/*
 * Vôlei e tênis: quadra de verdade em metros (x para a direita, z na direção da câmera, rede em
 * z = 0), com o ginásio projetado em volta. Os atletas ficam de costas, olhando para a rede.
 */

export interface VoleiArt {
  bg: Texture
  net: Texture
  /** levantadora: 12 quadros */
  setter: Texture[]
  /** atacante: 16 quadros (1-4 corrida, 5-6 passada e apoio, 7-10 salto, 11-14 batida girando, 15-16 queda) */
  spiker: Texture[]
}

/** 02 · Vôlei: levanta, a atacante vem de trás, salta e crava por cima da rede. */
export function buildVolei(ctx: SceneCtx, a: VoleiArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const narrow = stage.camera.aspect < 1
  const R = 0.15

  boxArena(stage, a.bg, ox, { horizon: 0.33, focal: 1, eye: 3, net: 18, corner: [7.25, 29.6], edge: [9.4, 18.75], crowdBack: [0.31, 0.405], crowdEdge: [0.24, 0.37] })
  // 9 m entre as antenas: a faixa de cima fica a 2,4 m, como na quadra de verdade
  stage.addSprite([a.net], { w: 10.75, x: ox, y: 0, z: 0, anchor: 'bottom', renderOrder: 4 })
  const S = { x: ox + 2.5, z: 1.1 }
  const setter = actor(stage, a.setter, SETTER, SETTER_W, S, 5)
  const spiker = actor(stage, a.spiker, SPIKER, SPIKER_W, { x: ox - 5, z: 8.5 }, 6)

  tl.call(() => ctx.fx.caption({ n: '02', sport: 'Vôlei', move: 'levantamento e cortada' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: ox + (narrow ? 2.3 : 1.7), ty: 1.6, tz: 1.1, yaw: -12, pitch: 5, dist: 6.2, roll: 0, fov: 32 })

  // ───── o passe chega e a levantadora manda para o alto ─────
  const SET = 0.7
  const OUT = SET + 0.36
  ;[0, 0.22, 0.38, 0.54, SET, SET + 0.08, SET + 0.2, SET + 0.28, OUT, OUT + 0.2, OUT + 0.42, OUT + 0.9].forEach((t, i) => setter.show(tl, i, t))
  const touch = setter.point(4, S)
  tl.set(ball, { x: ox - 2, y: 1.4, z: 7, r: R, visible: true, skinA: skinIndex('volei'), skinB: skinIndex('volei'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: -5, y: 1, z: 2 }, 0)
  tl.to(ball, { x: touch.x, z: touch.z, duration: SET, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 3.5, duration: SET * 0.6, ease: 'power1.out' }, { y: touch.y, duration: SET * 0.4, ease: 'power1.in' }] }, 0)
  // só encosta nos dedos e já sobe: presa à mão nos quadros seguintes ela descia junto com ela
  const LIFT = SET + 0.06

  // ───── a atacante: corrida, apoio, salto (um desenho a cada 0,1 s) ─────
  const HIT = 2.2
  for (let k = 0; k < 13; k++) spiker.show(tl, k % 4, k * 0.1)
  spiker.show(tl, 4, 1.3)
  spiker.show(tl, 5, 1.48)
  ;[1.66, 1.78, 1.9, 2.04].forEach((t, k) => spiker.show(tl, 6 + k, t, true))
  const J = { x: ox - 0.6, y: 1.85, z: 1.5 }
  tl.fromTo(spiker.hip, { x: ox - 5, z: 8.5 }, { x: ox - 1.1, z: 2.1, duration: 1.5, ease: 'none', immediateRender: false, onUpdate: spiker.place }, 0)
  tl.to(spiker.hip, { x: J.x, z: J.z, duration: HIT - 1.5, ease: 'power1.out', onUpdate: spiker.place }, 1.5)
  tl.fromTo(spiker.hip, { y: 1.05 }, { y: J.y, duration: HIT - 1.66, ease: 'power2.out', immediateRender: false }, 1.66)

  // ───── a bola sobe e encontra a mão dela lá em cima ─────
  // um arco só, dos dedos da levantadora até a mão da atacante (sobe direto, sem voltar)
  const hand = spiker.point(10, J)
  tl.to(ball, { x: hand.x, z: hand.z, duration: HIT - LIFT, ease: 'none' }, LIFT)
  tl.to(ball, { keyframes: [{ y: hand.y + 1.1, duration: (HIT - LIFT) * 0.6, ease: 'power1.out' }, { y: hand.y, duration: (HIT - LIFT) * 0.4, ease: 'power1.in' }] }, LIFT)
  tl.to(rig, { tx: ox - (narrow ? 0.6 : 0.3), ty: 2.1, tz: 1.5, yaw: -4, pitch: -2, dist: 6.7, duration: 1.35, ease: 'sine.inOut' }, 0.75)

  // ───── contato: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  impact(ctx, tl, HIT, { x: hand.x + 0.5, y: hand.y + 0.1, z: hand.z, text: 'PÁ!', squashDeg: 300, squash: 0.35, shake: 0.12 })
  const SHOT = freeze(tl, stage, spiker, [10, 11, 12, 13, 12, 11], HIT, SPIN, R)
  tl.to(spiker.hip, { y: J.y + 0.08, duration: SPIN, ease: 'none', onUpdate: spiker.place }, HIT)
  tl.to(rig, { yaw: 50, pitch: -9, dist: 5.6, ty: 2.3, roll: 4, duration: SPIN * 0.6, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 20, pitch: -4, roll: 0, duration: SPIN * 0.4, ease: 'sine.in' }, HIT + SPIN * 0.6)

  // ───── crava do outro lado da rede e quica ─────
  const FLY = 0.36
  const spot = { x: ox + 0.9, y: 0.28, z: -5 }
  tl.set(stage.glue, { w: 0 }, SHOT)
  tl.set(ball.spin, { x: -18, y: 0, z: 4 }, SHOT)
  tl.to(ball, { x: spot.x, z: spot.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: spot.y, duration: FLY, ease: 'power1.in' }, SHOT)
  // tamanho real: a perspectiva já a deixa menor do outro lado da rede
  // passou da rede: fica atrás dela
  tl.call(() => void (stage.ballOrder = 3.5), [], SHOT + FLY * 0.26)
  spiker.show(tl, 14, SHOT + 0.04, true)
  tl.to(spiker.hip, { y: 1.1, duration: 0.34, ease: 'power2.in', onUpdate: spiker.place }, SHOT)
  spiker.show(tl, 15, SHOT + 0.34)
  tl.to(rig, { tx: ox + 0.5, ty: 1.4, tz: -2, yaw: 8, pitch: 5, dist: narrow ? 11.5 : 8.6, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { ...spot, text: '', squashDeg: 90, squash: 0.5, shake: 0.14, quiet: true })
  tl.to(ball, { x: ox + 1.6, z: -9, duration: 0.6, ease: 'none' }, SHOT + FLY + 0.02)
  tl.to(ball, { y: 2.6, duration: 0.6, ease: 'power2.out' }, SHOT + FLY + 0.02)

  const end = SHOT + FLY + 0.55
  whipOut(ctx, tl, end - 0.22)
  tl.call(() => void (stage.ballOrder = 10), [], end)
  tl.addLabel('fim', end)
  return tl
}

export interface TenisArt {
  bg: Texture
  net: Texture
  /** saque: 12 quadros (1-2 pronta, 3 lança, 4 arma, 5-6 raquete, 7-10 batida girando, 11 termina, 12 cai) */
  serve: Texture[]
}

/** 04 · Tênis: lança a bola, arma, salta e saca por cima da rede. */
export function buildTenis(ctx: SceneCtx, a: TenisArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.085

  boxArena(stage, a.bg, ox, { horizon: 0.06, focal: 1.4, eye: 6.58, net: 29.4, corner: [7.9, 42.6], edge: [11.8, 33.1], crowdBack: [0.25, 0.33], crowdEdge: [0.17, 0.34] })
  stage.addSprite([a.net], { w: 13.1, x: ox, y: 0, z: 0, anchor: 'bottom', renderOrder: 4 })
  const S = { x: ox + 0.9, z: 12.3 }
  const P = actor(stage, a.serve, SERVE, SERVE_W, S, 6)

  tl.call(() => ctx.fx.caption({ n: '04', sport: 'Tênis', move: 'saque' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: S.x + 0.1, ty: 1.5, tz: S.z, yaw: -10, pitch: 4, dist: 6, roll: 0, fov: 32 })

  // ───── mostra a bola, lança e arma ─────
  const TOSS = 0.44
  const HIT = 1.46
  P.show(tl, 0, 0)
  P.show(tl, 1, 0.2)
  P.show(tl, 2, TOSS - 0.06)
  P.show(tl, 3, 0.74)
  P.show(tl, 4, 1.14, true)
  P.show(tl, 5, 1.32, true)
  const J = { x: ox + 1.0, y: 1.5, z: 11.7 }
  tl.set(P.hip, { x: S.x, z: S.z }, 0)
  tl.fromTo(P.hip, { y: 0.95 }, { x: J.x, y: J.y, z: J.z, duration: HIT - 1.14, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, 1.14)

  tl.set(ball, { r: R, visible: true, skinA: skinIndex('tenis'), skinB: skinIndex('tenis'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 2, y: 4, z: 0 }, 0)
  P.hold(tl, 0, 0, R)
  P.hold(tl, 1, 0.2, R)
  P.hold(tl, 2, TOSS - 0.06, R)
  const palm = P.point(2, S)
  const hit = P.point(6, J)
  tl.set(stage.glue, { w: 0 }, TOSS)
  tl.set(ball, palm, TOSS)
  tl.to(ball, { x: hit.x, z: hit.z, duration: HIT - TOSS, ease: 'none' }, TOSS)
  tl.to(ball, { keyframes: [{ y: hit.y + 1.0, duration: 0.56, ease: 'power1.out' }, { y: hit.y, duration: HIT - TOSS - 0.56, ease: 'power1.in' }] }, TOSS)
  tl.to(rig, { ty: 1.95, yaw: -2, pitch: -3, dist: 6.9, tz: J.z, duration: 0.95, ease: 'sine.inOut' }, 0.4)

  // ───── contato: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  impact(ctx, tl, HIT, { x: hit.x + 0.4, y: hit.y, z: hit.z, text: 'PLÁ!', squashDeg: 270, squash: 0.25, shake: 0.12 })
  const SHOT = freeze(tl, stage, P, [6, 7, 8, 9, 8, 7], HIT, SPIN, R)
  tl.to(P.hip, { y: J.y + 0.06, duration: SPIN, ease: 'none', onUpdate: P.place }, HIT)
  tl.to(rig, { yaw: 52, pitch: -10, dist: 5.4, ty: 2.1, roll: 4, duration: SPIN * 0.6, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 16, pitch: -3, roll: 0, duration: SPIN * 0.4, ease: 'sine.in' }, HIT + SPIN * 0.6)

  // ───── passa por cima da rede e quica na área de saque ─────
  const FLY = 0.5
  const spot = { x: ox - 1.6, y: 0.2, z: -5 }
  tl.set(stage.glue, { w: 0 }, SHOT)
  tl.set(ball.spin, { x: -22, y: 3, z: 0 }, SHOT)
  tl.to(ball, { x: spot.x, z: spot.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: spot.y, duration: FLY, ease: 'power1.in' }, SHOT)
  // tamanho real: vai diminuindo até o outro lado da quadra (só um pouco maior, para não sumir)
  tl.to(ball, { r: R * 1.25, duration: FLY, ease: 'none' }, SHOT)
  tl.call(() => void (stage.ballOrder = 3.5), [], SHOT + FLY * 0.71)
  P.show(tl, 10, SHOT, true)
  tl.to(P.hip, { y: 0.95, z: J.z - 0.5, duration: 0.28, ease: 'power2.in', onUpdate: P.place }, SHOT)
  P.show(tl, 11, SHOT + 0.26)
  tl.to(rig, { tx: ox - 0.6, ty: 1.2, tz: 2, yaw: 6, pitch: 8, dist: 16, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { ...spot, text: '', squashDeg: 90, squash: 0.45, shake: 0.08, quiet: true })
  tl.to(ball, { x: ox - 2.5, z: -11, duration: 0.6, ease: 'none' }, SHOT + FLY + 0.02)
  tl.to(ball, { y: 1.7, duration: 0.6, ease: 'power2.out' }, SHOT + FLY + 0.02)

  const end = SHOT + FLY + 0.55
  whipOut(ctx, tl, end - 0.22, -1, 12)
  tl.call(() => void (stage.ballOrder = 10), [], end)
  tl.addLabel('fim', end)
  return tl
}
