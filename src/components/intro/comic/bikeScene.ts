import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { actor, freeze, release, type Pose } from './actor'
import { BIKE16, ORBIT, RUN16, RUN16_W } from './poses16'
import { impact, ringArena, ringPoint, whipIn, whipOut, type SceneCtx } from './kit'

export type { ComicFx } from './kit'

export interface BikeArt {
  bg: Texture
  /** corrida: 16 quadros */
  run: Texture[]
  /** freio, salto e perna subindo (1-12), queda (13-16) */
  mid: Texture[]
  /** o lance: 12 quadros, do freio até sentar no chão */
  kick: Texture[]
  /** o chute congelado, visto com a câmera dando a volta: 16 quadros */
  orbit: Texture[]
  /** o pé na frente da bola em cada quadro do giro */
  orbitFront: Texture[]
}

/** o lance antigo: só os quadros 9 e 10 (a perna descendo) ainda entram */
const KICK: Pose[] = [0.377, 0.326, 0.426, 0.404, 0.4, 0.4, 0.4, 0.4, 0.4, 0.268, 0.165, 0.141].map((hip) => ({ hip }))
const W = 2.55
/** altura do quadril na corrida: fica parado e os pés é que saem do chão */
const RUN_HIP = 0.96
const BALL_R = 0.19
const FLOOR_V = 0.82
/** onde ele salta */
const JUMP_X = -0.6

/**
 * 01 · Futsal: bicicleta. Corre, freia, salta de costas e chuta; no contato o tempo para e a câmera
 * dá a volta nele (o desenho muda de ângulo junto), mostrando o gol; a bola entra e ele cai.
 * O congelamento está na própria linha do tempo (sem slowmo) e billboard 1 porque os desenhos já trazem o ângulo.
 */
export function buildBike(ctx: SceneCtx, a: BikeArt, opts: { whip?: boolean } = {}) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const narrow = stage.camera.aspect < 1

  const { bgH } = ringArena(stage, a.bg, ox, FLOOR_V, [[0.2, 0.57, 0.715], [0.455, 0.6, 0.715], [1, 0.25, 0.51]])
  const goal = ringPoint(ox, bgH, FLOOR_V, 0.065, 0.75, 1.5)
  const RN = actor(stage, a.run, RUN16, RUN16_W, { x: ox, z: 0 })
  const P = actor(stage, [...a.kick, ...a.mid, ...a.orbit], [...KICK, ...BIKE16, ...ORBIT], W, { x: ox, z: 0 }, 5, [...[...a.kick, ...a.mid].map(() => undefined), ...a.orbitFront])

  /** primeiro quadro do giro */
  const TURN = 28
  const RUN = 0.8
  const HIT = 1.52
  const X0 = -6.4

  // ───── corrida: a câmera corre ao lado dele e o ginásio passa atrás ─────
  const cam0 = { tx: ox + X0 + 0.9, ty: 1.45, tz: 0, yaw: 8, pitch: 2, dist: 7.2, roll: -2, fov: 32 }
  if (opts.whip) whipIn(ctx, tl, 0, cam0)
  else tl.set(rig, cam0, 0)
  tl.call(() => ctx.fx.caption({ n: '01', sport: 'Futsal', move: 'bicicleta' }), [], 0.3)
  tl.set(RN.sprite.pos, { opacity: 1 }, 0)
  tl.set(P.sprite.pos, { opacity: 0 }, 0)
  tl.set(RN.hip, { y: RUN_HIP }, 0)
  tl.fromTo(RN.hip, { x: ox + X0 }, { x: ox + JUMP_X - 0.7, duration: RUN, ease: 'none', immediateRender: false, onUpdate: RN.place }, 0)
  for (let k = 0; k < 16; k++) RN.show(tl, k, k * 0.05, true)
  tl.to(rig, { tx: ox + JUMP_X + 0.2, yaw: -12, dist: 6.6, roll: 0, duration: RUN + 0.15, ease: 'sine.inOut' }, 0)

  // ───── freia, agacha, salta: um desenho a cada 0,06 s e o quadril numa curva só ─────
  tl.set(RN.sprite.pos, { opacity: 0 }, RUN)
  tl.set(P.sprite.pos, { opacity: 1 }, RUN)
  tl.fromTo(P.hip, { x: ox + JUMP_X - 0.7 }, { x: ox + JUMP_X, duration: 0.45, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, RUN)
  const M = 12
  for (let k = 0; k < 12; k++) P.show(tl, M + k, RUN + k * 0.06, k > 3)
  tl.fromTo(P.hip, { y: 0.85 }, { y: 2.0, duration: HIT - RUN - 0.24, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, RUN + 0.24)
  tl.to(rig, { ty: 2.3, dist: 6.2, yaw: -4, pitch: -3, duration: HIT - RUN - 0.15, ease: 'power2.inOut' }, RUN + 0.15)

  // ───── a bola vem cruzada, do alto, direto para o pé ─────
  const contact = P.point(TURN, { x: ox + JUMP_X, y: 2.0, z: 0 }, -4)
  tl.set(ball, { x: ox + 5.5, y: 4.4, z: 1.2, r: BALL_R, visible: true, skinA: skinIndex('futsal'), skinB: skinIndex('futsal'), mix: 0, squash: 0, dent: 0 }, 0)
  tl.set(ball.spin, { x: 0.4, y: 5, z: 3 }, 0)
  tl.to(ball, { x: contact.x, z: contact.z, duration: HIT - 0.3, ease: 'none' }, 0.3)
  tl.to(ball, { keyframes: [{ y: 5.3, duration: 0.5, ease: 'power1.out' }, { y: contact.y, duration: HIT - 0.8, ease: 'power1.in' }] }, 0.3)

  // ───── contato: o tempo para, a câmera dá a volta e o desenho gira com ela ─────
  const SPIN = 1.0
  impact(ctx, tl, HIT, { x: contact.x + 0.9, y: contact.y - 0.1, text: 'TUM!', squashDeg: 270, squash: 0.3, shake: 0.12 })
  // o tempo parou no meio do chute: a bola fica amassada no pé até sair
  const SHOT = freeze(tl, stage, P, TURN, HIT, SPIN, 0.62, 0.36)
  tl.to(P.hip, { y: 2.1, duration: SPIN, ease: 'none', onUpdate: P.place }, HIT)
  tl.to(rig, { yaw: 56, pitch: -7, dist: 5.9, ty: 2.4, roll: 4, duration: SPIN * 0.62, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 30, pitch: -8, roll: 0, duration: SPIN * 0.38, ease: 'sine.in' }, HIT + SPIN * 0.62)

  // ───── solta: a bola entra no gol e ele cai ─────
  release(tl, stage, SHOT)
  tl.set(ball.spin, { x: -14, y: 6, z: 8 }, SHOT)
  const FLY = 0.6
  tl.to(ball, { x: goal.x, z: goal.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: goal.y, duration: FLY, ease: 'sine.in' }, SHOT)
  // longe ela sumiria: cresce um pouco no caminho
  tl.to(ball, { r: 0.42, duration: FLY, ease: 'power1.in' }, SHOT)
  ;[8, M + 12, 9, M + 13, M + 14, M + 15].forEach((i, k) => P.show(tl, i, SHOT + [0, 0.1, 0.2, 0.28, 0.38, 0.5][k], k < 2))
  tl.to(P.hip, { y: 1.2, duration: 0.2, ease: 'power2.in', onUpdate: P.place }, SHOT)
  tl.to(rig, { tx: ox - (narrow ? 12 : 9), ty: 2.4, yaw: 38, pitch: 1, dist: 12, fov: 36, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { x: goal.x, y: goal.y, z: goal.z, text: 'GOL!', squashDeg: 180, squash: 0.4, shake: 0.2 })
  tl.to(ball, { y: 0.5, duration: 0.4, ease: 'bounce.out' }, SHOT + FLY + 0.06)

  const end = SHOT + FLY + 0.65
  whipOut(ctx, tl, end - 0.22, -1)
  tl.addLabel('fim', end)
  return tl
}
