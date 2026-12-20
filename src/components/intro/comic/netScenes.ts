import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { actor, freeze, release } from './actor'
import { boxArena } from './boxArena'
import { impact, whipIn, whipOut, type SceneCtx } from './kit'
import { SPIKER, SPIKER_W } from './poses'
import { SERVE16, SERVE16_W, SERVE_END16, SERVE_TURN, SETTER16, SETTER16_W, SPIKER16, SPIKER_TURN } from './poses16'

/*
 * Vôlei e tênis: quadra de verdade em metros (x para a direita, z na direção da câmera, rede em
 * z = 0), com o ginásio projetado em volta. Os atletas ficam de costas, olhando para a rede.
 */

export interface VoleiArt {
  bg: Texture
  net: Texture
  /** levantadora: 16 quadros (1-5 espera, 6-11 toca e estica, 12-16 solta e volta) */
  setter: Texture[]
  /** atacante: 16 quadros (1-4 corrida, 11-14 batida girando) + 16 (1-4 apoio, 5-12 salto, 13-16 queda) */
  spiker: Texture[]
  /** dedos na frente da bola */
  setterFront: Texture[]
  spikerFront: (Texture | undefined)[]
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
  const setter = actor(stage, a.setter, SETTER16, SETTER16_W, S, 5, a.setterFront)
  const spiker = actor(stage, a.spiker, [...SPIKER, ...SPIKER16, ...SPIKER_TURN], SPIKER_W, { x: ox - 5, z: 8.5 }, 6, a.spikerFront)

  tl.call(() => ctx.fx.caption({ n: '02', sport: 'Vôlei', move: 'levantamento e cortada' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: ox + (narrow ? 2.3 : 1.7), ty: 1.6, tz: 1.1, yaw: -12, pitch: 5, dist: 6.2, roll: 0, fov: 32 })

  // ───── o passe chega e a levantadora manda para o alto ─────
  const SET = 0.7
  // os braços esticam empurrando a bola (na ordem em que as mãos sobem)
  const RISE = [5, 6, 8, 7, 9, 10]
  const STEP = 0.045
  const LIFT = SET + RISE.length * STEP
  ;[0, 0.14, 0.28, 0.42, 0.56].forEach((t, i) => setter.show(tl, i, t))
  RISE.forEach((i, k) => {
    setter.show(tl, i, SET + k * STEP)
    // a bola afunda nos dedos e eles a empurram
    setter.hold(tl, i, SET + k * STEP, [0.3, 0.36, 0.3, 0.22, 0.14, 0.06][k])
  })
  ;[0, 0.12, 0.3, 0.46, 0.64].forEach((t, k) => setter.show(tl, 11 + k, LIFT + t))
  const touch = setter.point(RISE[0], S)
  tl.set(ball, { x: ox - 2, y: 1.4, z: 7, r: R, visible: true, skinA: skinIndex('volei'), skinB: skinIndex('volei'), mix: 0, squash: 0, dent: 0 }, 0)
  tl.set(ball.spin, { x: -5, y: 1, z: 2 }, 0)
  tl.to(ball, { x: touch.x, z: touch.z, duration: SET, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 3.5, duration: SET * 0.6, ease: 'power1.out' }, { y: touch.y, duration: SET * 0.4, ease: 'power1.in' }] }, 0)
  // sai dos dedos com os braços esticados
  release(tl, stage, LIFT)
  tl.set(ball, setter.point(10, S), LIFT)

  // ───── a atacante: corrida, apoio, salto ─────
  const HIT = 2.2
  const UP = 1.62
  const M = 16
  for (let k = 0; k < 12; k++) spiker.show(tl, k % 4, k * 0.1)
  ;[1.2, 1.3, 1.4, 1.52].forEach((t, k) => spiker.show(tl, M + k, t))
  for (let k = 0; k < 8; k++) spiker.show(tl, M + 4 + k, UP + (k * (HIT - UP)) / 8, true)
  const J = { x: ox - 0.6, y: 1.85, z: 1.5 }
  tl.fromTo(spiker.hip, { x: ox - 5, z: 8.5 }, { x: ox - 1.1, z: 2.1, duration: 1.5, ease: 'none', immediateRender: false, onUpdate: spiker.place }, 0)
  tl.to(spiker.hip, { x: J.x, z: J.z, duration: HIT - 1.5, ease: 'power1.out', onUpdate: spiker.place }, 1.5)
  tl.fromTo(spiker.hip, { y: 0.92 }, { y: J.y, duration: HIT - UP, ease: 'power2.out', immediateRender: false }, UP)

  // ───── a bola sobe e encontra a mão dela lá em cima ─────
  // um arco só, dos dedos da levantadora até a mão da atacante (sobe direto, sem voltar)
  const TURN = 32
  const hand = spiker.point(TURN, J)
  tl.to(ball, { x: hand.x, z: hand.z, duration: HIT - LIFT, ease: 'none' }, LIFT)
  tl.to(ball, { keyframes: [{ y: hand.y + 1.1, duration: (HIT - LIFT) * 0.6, ease: 'power1.out' }, { y: hand.y, duration: (HIT - LIFT) * 0.4, ease: 'power1.in' }] }, LIFT)
  tl.to(rig, { tx: ox - (narrow ? 0.6 : 0.3), ty: 2.1, tz: 1.5, yaw: -4, pitch: -2, dist: 6.7, duration: 1.35, ease: 'sine.inOut' }, 0.75)

  // ───── contato: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  impact(ctx, tl, HIT, { x: hand.x + 0.5, y: hand.y + 0.1, z: hand.z, text: 'PÁ!', squashDeg: 242, squash: 0.28, shake: 0.12 })
  const SHOT = freeze(tl, stage, spiker, TURN, HIT, SPIN, 0.6, 0.32)
  tl.to(spiker.hip, { y: J.y + 0.08, duration: SPIN, ease: 'none', onUpdate: spiker.place }, HIT)
  tl.to(rig, { yaw: 50, pitch: -9, dist: 5.6, ty: 2.3, roll: 4, duration: SPIN * 0.6, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 20, pitch: -4, roll: 0, duration: SPIN * 0.4, ease: 'sine.in' }, HIT + SPIN * 0.6)

  // ───── crava do outro lado da rede e quica ─────
  const FLY = 0.36
  const spot = { x: ox + 0.9, y: 0.28, z: -5 }
  release(tl, stage, SHOT)
  // vai para longe da câmera: passa por trás do braço
  tl.call(() => void (stage.ballOrder = 4.5), [], SHOT)
  tl.set(ball.spin, { x: -18, y: 0, z: 4 }, SHOT)
  tl.to(ball, { x: spot.x, z: spot.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: spot.y, duration: FLY, ease: 'power1.in' }, SHOT)
  // tamanho real: a perspectiva já a deixa menor do outro lado da rede
  // passou da rede: fica atrás dela
  tl.call(() => void (stage.ballOrder = 3.5), [], SHOT + FLY * 0.26)
  spiker.show(tl, M + 12, SHOT + 0.04, true)
  spiker.show(tl, M + 13, SHOT + 0.17, true)
  tl.to(spiker.hip, { y: 0.85, duration: 0.3, ease: 'power2.in', onUpdate: spiker.place }, SHOT)
  spiker.show(tl, M + 14, SHOT + 0.3)
  spiker.show(tl, M + 15, SHOT + 0.42)
  tl.to(rig, { tx: ox + 0.5, ty: 1.4, tz: -2, yaw: 8, pitch: 5, dist: narrow ? 11.5 : 8.6, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { ...spot, text: '', squashDeg: 270, squash: 0.5, shake: 0.14, quiet: true })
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
  /** saque: 12 quadros (7-10 batida girando) + 16 (até a batida) + 16 (da batida até voltar) */
  serve: Texture[]
  /** raquete (12) e mão (16) na frente da bola */
  serveFront: Texture[]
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
  const P = actor(stage, a.serve, [...SERVE_TURN, ...SERVE16, ...SERVE_END16], SERVE16_W, S, 6, a.serveFront)

  tl.call(() => ctx.fx.caption({ n: '04', sport: 'Tênis', move: 'saque' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: S.x + 0.1, ty: 1.5, tz: S.z, yaw: -10, pitch: 4, dist: 6, roll: 0, fov: 32 })

  // ───── mostra a bola, lança e arma ─────
  const TOSS = 0.56
  const HIT = 1.46
  const M = 16
  const LAND = M + 16
  const UP = 1.1
  ;[0, 0.1, 0.19, 0.27, 0.34, 0.41, 0.47, 0.52].forEach((t, i) => {
    P.show(tl, M + i, t)
    P.hold(tl, M + i, t, 0.06)
  })
  ;[0.64, 0.8, 0.96].forEach((t, i) => P.show(tl, M + 8 + i, t))
  ;[0, 0.09, 0.17, 0.24, 0.3].forEach((t, i) => P.show(tl, M + 11 + i, UP + t, true))
  const J = { x: ox + 1.0, y: 1.5, z: 11.7 }
  tl.set(P.hip, { x: S.x, z: S.z }, 0)
  tl.fromTo(P.hip, { y: 0.95 }, { x: J.x, y: J.y, z: J.z, duration: HIT - UP, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, UP)

  tl.set(ball, { r: R, visible: true, skinA: skinIndex('tenis'), skinB: skinIndex('tenis'), mix: 0, squash: 0, dent: 0 }, 0)
  tl.set(ball.spin, { x: 2, y: 4, z: 0 }, 0)
  const palm = P.point(M + 7, S)
  const hit = P.point(0, J)
  release(tl, stage, TOSS)
  tl.set(ball, palm, TOSS)
  tl.to(ball, { x: hit.x, z: hit.z, duration: HIT - TOSS, ease: 'none' }, TOSS)
  tl.to(ball, { keyframes: [{ y: hit.y + 1.0, duration: 0.5, ease: 'power1.out' }, { y: hit.y, duration: HIT - TOSS - 0.5, ease: 'power1.in' }] }, TOSS)
  tl.to(rig, { ty: 1.95, yaw: -2, pitch: -3, dist: 6.9, tz: J.z, duration: 0.95, ease: 'sine.inOut' }, 0.4)

  // ───── contato: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  impact(ctx, tl, HIT, { x: hit.x + 0.4, y: hit.y, z: hit.z, text: 'PLÁ!', squashDeg: 248, squash: 0.2, shake: 0.12 })
  const SHOT = freeze(tl, stage, P, 0, HIT, SPIN, 0.6, 0.3)
  tl.to(P.hip, { y: J.y + 0.06, duration: SPIN, ease: 'none', onUpdate: P.place }, HIT)
  tl.to(rig, { yaw: 52, pitch: -10, dist: 5.4, ty: 2.1, roll: 4, duration: SPIN * 0.6, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 16, pitch: -3, roll: 0, duration: SPIN * 0.4, ease: 'sine.in' }, HIT + SPIN * 0.6)

  // ───── passa por cima da rede e quica na área de saque ─────
  const FLY = 0.5
  const spot = { x: ox - 1.6, y: 0.2, z: -5 }
  release(tl, stage, SHOT)
  // vai para longe da câmera: passa por trás do braço
  tl.call(() => void (stage.ballOrder = 4.5), [], SHOT)
  tl.set(ball.spin, { x: -22, y: 3, z: 0 }, SHOT)
  tl.to(ball, { x: spot.x, z: spot.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: spot.y, duration: FLY, ease: 'power1.in' }, SHOT)
  // tamanho real: vai diminuindo até o outro lado da quadra (só um pouco maior, para não sumir)
  tl.to(ball, { r: R * 1.25, duration: FLY, ease: 'none' }, SHOT)
  tl.call(() => void (stage.ballOrder = 3.5), [], SHOT + FLY * 0.71)
  ;[0, 0.06, 0.13].forEach((t, i) => P.show(tl, LAND + i, SHOT + t, true))
  tl.to(P.hip, { y: 0.83, z: J.z - 0.5, duration: 0.22, ease: 'power2.in', onUpdate: P.place }, SHOT)
  for (let k = 3; k < 16; k++) P.show(tl, LAND + k, SHOT + 0.21 + (k - 3) * 0.055)
  tl.to(rig, { tx: ox - 0.6, ty: 1.2, tz: 2, yaw: 6, pitch: 8, dist: 16, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { ...spot, text: '', squashDeg: 270, squash: 0.45, shake: 0.08, quiet: true })
  tl.to(ball, { x: ox - 2.5, z: -11, duration: 0.6, ease: 'none' }, SHOT + FLY + 0.02)
  tl.to(ball, { y: 1.7, duration: 0.6, ease: 'power2.out' }, SHOT + FLY + 0.02)

  const end = SHOT + FLY + 0.55
  whipOut(ctx, tl, end - 0.22, -1, 12)
  tl.call(() => void (stage.ballOrder = 10), [], end)
  tl.addLabel('fim', end)
  return tl
}
