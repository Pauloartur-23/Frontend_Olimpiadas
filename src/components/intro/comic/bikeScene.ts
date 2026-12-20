import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { BIKE16, RUN16, RUN16_W } from './poses16'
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
  /** o chute congelado, visto com a câmera dando a volta: 8 quadros */
  orbit: Texture[]
}

/** altura do quadril e ponta do pé de cada quadro, em frações da célula (0,0 = canto de baixo à esquerda) */
interface PoseInfo {
  hip: number
  foot?: { u: number; v: number }
  /** pés (ou mãos) no chão: a base do quadro fica em y = 0 */
  ground?: boolean
}
const KICK: PoseInfo[] = [
  { hip: 0.377, foot: { u: 0.619, v: 0.835 }, ground: true },
  { hip: 0.326, foot: { u: 0.624, v: 0.775 }, ground: true },
  { hip: 0.426, foot: { u: 0.403, v: 0.842 }, ground: true },
  { hip: 0.404, foot: { u: 0.238, v: 0.781 } },
  { hip: 0.4, foot: { u: 0.224, v: 0.766 } },
  { hip: 0.4, foot: { u: 0.212, v: 0.734 } },
  { hip: 0.4, foot: { u: 0.764, v: 0.777 } },
  { hip: 0.4, foot: { u: 0.631, v: 0.915 } },
  { hip: 0.4, foot: { u: 0.443, v: 0.875 } },
  { hip: 0.268, foot: { u: 0.27, v: 0.607 }, ground: true },
  { hip: 0.165, foot: { u: 0.29, v: 0.565 }, ground: true },
  { hip: 0.141, foot: { u: 0.375, v: 0.589 }, ground: true },
]
const ORBIT: Required<Pick<PoseInfo, 'hip' | 'foot'>>[] = [
  { hip: 0.4, foot: { u: 0.646, v: 0.913 } },
  { hip: 0.4, foot: { u: 0.644, v: 0.906 } },
  { hip: 0.4, foot: { u: 0.666, v: 0.917 } },
  { hip: 0.4, foot: { u: 0.695, v: 0.917 } },
  { hip: 0.4, foot: { u: 0.664, v: 0.904 } },
  { hip: 0.4, foot: { u: 0.638, v: 0.935 } },
  { hip: 0.4, foot: { u: 0.705, v: 0.908 } },
  { hip: 0.4, foot: { u: 0.74, v: 0.884 } },
]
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
  const RN = stage.addSprite(a.run, { w: RUN16_W, x: ox, y: 0, z: 0, billboard: 1, anchor: 'bottom', renderOrder: 5 })
  const P = stage.addSprite([...a.kick, ...a.orbit, ...a.mid], { w: W, x: ox, y: 0, z: 0, billboard: 1, anchor: 'bottom', renderOrder: 5 })

  const RUN = 0.8
  const HIT = 1.52
  const X0 = -6.4

  // ───── corrida: a câmera corre ao lado dele e o ginásio passa atrás ─────
  const cam0 = { tx: ox + X0 + 0.9, ty: 1.45, tz: 0, yaw: 8, pitch: 2, dist: 7.2, roll: -2, fov: 32 }
  if (opts.whip) whipIn(ctx, tl, 0, cam0)
  else tl.set(rig, cam0, 0)
  tl.call(() => ctx.fx.caption({ n: '01', sport: 'Futsal', move: 'bicicleta' }), [], 0.3)
  tl.set(RN.pos, { x: X0, opacity: 1 }, 0)
  tl.set(P.pos, { opacity: 0 }, 0)
  tl.to(RN.pos, { x: JUMP_X - 0.7, duration: RUN, ease: 'none' }, 0)
  for (let k = 0; k < 16; k++) {
    const step = () => {
      stage.setFrame(RN, k)
      RN.pos.y = RUN_HIP - RUN16[k].hip * RUN16_W
    }
    tl.call(step, [], k * 0.05)
  }
  tl.to(rig, { tx: ox + JUMP_X + 0.2, yaw: -12, dist: 6.6, roll: 0, duration: RUN + 0.15, ease: 'sine.inOut' }, 0)

  // ───── freia, agacha, salta: um desenho a cada 0,06 s e o quadril numa curva só ─────
  tl.set(RN.pos, { opacity: 0 }, RUN)
  tl.set(P.pos, { x: JUMP_X - 0.6, opacity: 1 }, RUN)
  tl.to(P.pos, { x: JUMP_X, duration: 0.45, ease: 'power2.out' }, RUN)
  const M = 20
  // pés ou mãos no chão nos 4 primeiros e nos 3 últimos
  const poses: PoseInfo[] = [...KICK, ...ORBIT, ...BIKE16.map((p, i) => ({ hip: p.hip, ground: i < 4 || i > 12 }))]
  const hip = { y: 1.35 }
  let pose = KICK[0]
  const place = () => void (P.pos.y = pose.ground ? 0 : hip.y - pose.hip * W)
  const show = (i: number, at: number) =>
    tl.call(
      () => {
        pose = poses[i]
        stage.setFrame(P, i)
        place()
      },
      [],
      at,
    )
  for (let k = 0; k < 12; k++) show(M + k, RUN + k * 0.06)
  tl.fromTo(hip, { y: 0.85 }, { y: 2.0, duration: HIT - RUN - 0.24, ease: 'power2.out', immediateRender: false, onUpdate: place }, RUN + 0.24)
  tl.to(rig, { ty: 2.3, dist: 6.2, yaw: -4, pitch: -3, duration: HIT - RUN - 0.15, ease: 'power2.inOut' }, RUN + 0.15)

  // ───── a bola vem cruzada, do alto, direto para o pé ─────
  const f0 = ORBIT[0].foot
  const contact = { x: ox + JUMP_X + (f0.u - 0.5) * W, y: 2.0 + (f0.v - ORBIT[0].hip) * W + BALL_R * 0.9 }
  tl.set(ball, { x: ox + 5.5, y: 4.4, z: 1.2, r: BALL_R, visible: true, skinA: skinIndex('futsal'), skinB: skinIndex('futsal'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 0.4, y: 5, z: 3 }, 0)
  tl.to(ball, { x: contact.x, z: 0.05, duration: HIT - 0.3, ease: 'none' }, 0.3)
  tl.to(ball, { keyframes: [{ y: 5.3, duration: 0.5, ease: 'power1.out' }, { y: contact.y, duration: HIT - 0.8, ease: 'power1.in' }] }, 0.3)

  // ───── contato: o tempo para, a câmera dá a volta e o desenho gira com ela ─────
  const SPIN = 1.0
  const STEP = SPIN / 8
  for (let i = 0; i < 8; i++) show(12 + i, HIT + i * STEP)
  tl.set(stage.glue, { sprite: P, ...f0, w: 1 }, HIT)
  for (let i = 1; i < 8; i++) tl.set(stage.glue, { ...ORBIT[i].foot }, HIT + i * STEP)
  impact(ctx, tl, HIT, { x: contact.x + 0.9, y: contact.y - 0.1, text: 'TUM!', squashDeg: 200, shake: 0.12 })
  tl.call(() => void (stage.timeScale = 0.15), [], HIT)
  tl.to(hip, { y: 2.1, duration: SPIN, ease: 'none', onUpdate: place }, HIT)
  tl.to(rig, { yaw: 56, pitch: -7, dist: 5.9, ty: 2.4, roll: 4, duration: SPIN * 0.62, ease: 'sine.inOut' }, HIT)
  tl.to(rig, { yaw: 30, pitch: -8, roll: 0, duration: SPIN * 0.38, ease: 'sine.in' }, HIT + SPIN * 0.62)

  // ───── solta: a bola entra no gol e ele cai ─────
  const SHOT = HIT + SPIN
  tl.set(stage.glue, { w: 0 }, SHOT)
  tl.call(() => void (stage.timeScale = 1), [], SHOT)
  tl.set(ball.spin, { x: -14, y: 6, z: 8 }, SHOT)
  const FLY = 0.6
  tl.to(ball, { x: goal.x, z: goal.z, duration: FLY, ease: 'none' }, SHOT)
  tl.to(ball, { y: goal.y, duration: FLY, ease: 'sine.in' }, SHOT)
  // longe ela sumiria: cresce um pouco no caminho
  tl.to(ball, { r: 0.42, duration: FLY, ease: 'power1.in' }, SHOT)
  ;[8, M + 12, 9, M + 13, M + 14, M + 15].forEach((i, k) => show(i, SHOT + [0, 0.1, 0.2, 0.28, 0.38, 0.5][k]))
  tl.to(hip, { y: 1.2, duration: 0.2, ease: 'power2.in', onUpdate: place }, SHOT)
  tl.to(rig, { tx: ox - (narrow ? 12 : 9), ty: 2.4, yaw: 38, pitch: 1, dist: 12, fov: 36, duration: FLY + 0.1, ease: 'power2.inOut' }, SHOT)
  impact(ctx, tl, SHOT + FLY, { x: goal.x, y: goal.y, z: goal.z, text: 'GOL!', squashDeg: 180, squash: 0.4, shake: 0.2 })
  tl.to(ball, { y: 0.5, duration: 0.4, ease: 'bounce.out' }, SHOT + FLY + 0.06)

  const end = SHOT + FLY + 0.65
  whipOut(ctx, tl, end - 0.22, -1)
  tl.addLabel('fim', end)
  return tl
}
