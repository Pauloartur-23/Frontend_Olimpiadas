import { gsap } from 'gsap'
import { skinIndex } from '../ballShader'
import { arena, athlete, frameAt, glueBall, impact, slowmo, splashSprite, whipIn, whipOut, type SceneCtx, type SportArt } from './kit'

import type { Texture } from 'three'

export type { ComicFx } from './kit'

export interface BikeArt extends SportArt {
  /** corrida de 8 quadros até o salto (sem ela, a pose 0 desliza) */
  run?: Texture[]
}

/**
 * Onde a bola encosta no pé na pose de contato, em frações do quadro
 * (0,0 = canto de baixo à esquerda).
 */
export const BIKE_CONTACT = { u: 0.826, v: 0.715 }
const BALL_R = 0.17
/** onde o atleta para e quanto ele sobe no salto */
const JUMP_X = -0.6
const LIFT = 0.55

/** 01 · Futsal: bicicleta. Poses: correndo, saltando, tesoura, contato, caindo, no chão. */
export function buildBike(ctx: SceneCtx, a: BikeArt, opts: { whip?: boolean } = {}) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball

  arena(stage, a.bg, ox, 0.82)
  const splash = splashSprite(stage, a.splash, ox + 0.2)
  const P = athlete(stage, a.poses, ox - 3.5)
  const contact = { x: ox + JUMP_X + (BIKE_CONTACT.u - 0.5) * 2.8, y: BIKE_CONTACT.v * 2.8 + LIFT }

  // ───── abertura do lance: câmera baixa, de lado, girando devagar ─────
  const cam0 = { tx: ox - 1.2, ty: 1.3, tz: 0, yaw: -28, pitch: 3, dist: 10.5, roll: -2, fov: 30 }
  if (opts.whip) whipIn(ctx, tl, 0, cam0)
  else tl.set(rig, cam0, 0)
  tl.set(ball, { x: ox + 4.5, y: 4.2, z: 0.25, r: BALL_R, visible: true, skinA: skinIndex('futsal'), skinB: skinIndex('futsal'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 0.4, y: 5, z: 0.3 }, 0)
  tl.set(P.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.call(() => ctx.fx.caption({ n: '01', sport: 'Futsal', move: 'bicicleta' }), [], 0.3)
  frameAt(tl, stage, P, 0, 0)
  tl.to(P.pos, { x: 3.5 + JUMP_X, duration: 1.1, ease: 'power1.out' }, 0)
  // corrida de verdade: um quadro a cada 0,1 s (a célula é mais alta que larga; os pés batem com os da pose do salto)
  if (a.run) {
    const RN = stage.addSprite(a.run, { w: 2.25, x: ox - 3.5, y: -0.06, z: 0, billboard: 0.85, anchor: 'bottom', renderOrder: 5 })
    const RUN1 = 0.95
    tl.set(RN.pos, { x: 0, y: 0, rot: 0, scale: 1, opacity: 1 }, 0)
    tl.set(P.pos, { opacity: 0 }, 0)
    for (let k = 0, t = 0; t < RUN1 - 0.01; k++, t += 0.1) frameAt(tl, stage, RN, t, k % 8)
    tl.to(RN.pos, { x: 3.5 + JUMP_X, duration: 1.1, ease: 'power1.out' }, 0)
    tl.set(RN.pos, { opacity: 0 }, RUN1)
    tl.set(P.pos, { opacity: 1 }, RUN1)
  }
  tl.to(rig, { yaw: -8, tx: ox - 0.2, dist: 8.2, roll: 0, duration: 1.6, ease: 'power2.inOut' }, 0.05)
  // bola vem alta, cruzada da direita
  tl.to(ball, { x: contact.x + 0.6, duration: 1.75, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 5.2, duration: 0.6, ease: 'power1.out' }, { y: contact.y + 0.15, duration: 1.15, ease: 'power1.in' }] }, 0)

  // ───── salto de costas ─────
  frameAt(tl, stage, P, 0.95, 1)
  tl.to(P.pos, { y: 0.15, rot: 4, duration: 0.25, ease: 'power2.out' }, 0.95)
  if (splash) tl.fromTo(splash.pos, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, 1.1)

  // ───── no ar, tesoura: a câmera gira por baixo e aproxima ─────
  frameAt(tl, stage, P, 1.25, 2)
  tl.to(P.pos, { y: LIFT, rot: 0, duration: 0.45, ease: 'power2.out' }, 1.2)
  tl.to(rig, { yaw: 22, pitch: -6, dist: 5.8, tx: contact.x - 0.2, ty: contact.y - 0.5, roll: 6, fov: 34, duration: 0.6, ease: 'power3.inOut' }, 1.15)

  // ───── contato: a bola gruda no peito do pé, quadro de impacto, câmera lenta ─────
  const hit = 1.75
  frameAt(tl, stage, P, hit - 0.08, 3)
  glueBall(tl, stage, P, BIKE_CONTACT.u, BIKE_CONTACT.v, hit, hit + 0.12)
  slowmo(ctx, tl, hit - 0.05, 1.0, 0.12)
  impact(ctx, tl, hit, { x: contact.x, y: contact.y, text: 'TUM!', squashDeg: 200 })
  tl.to(ball.spin, { x: -6, y: 18, z: 2, duration: 0.05 }, hit)
  // bullet time: a câmera dá a volta enquanto o tempo quase para
  tl.to(rig, { yaw: -18, pitch: 8, roll: -4, dist: 5.2, duration: 0.5, ease: 'sine.inOut' }, hit + 0.02)

  // ───── a bola dispara para o gol, a câmera chicoteia atrás ─────
  const shot = hit + 0.12
  tl.to(ball, { x: ox - 9, y: 2.6, z: -2, duration: 0.55, ease: 'power2.in' }, shot)
  tl.to(rig, { tx: ox - 3, ty: 2, yaw: 14, dist: 8.5, roll: 0, fov: 40, duration: 0.6, ease: 'power3.in' }, shot + 0.05)
  frameAt(tl, stage, P, shot + 0.1, 4)
  tl.to(P.pos, { y: 0.1, rot: -6, duration: 0.35, ease: 'power2.in' }, shot + 0.1)
  frameAt(tl, stage, P, shot + 0.45, 5)
  tl.to(P.pos, { y: 0, rot: 0, duration: 0.2 }, shot + 0.45)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, shot + 0.3)
  const end = shot + 1.0
  // gira para o lado de dentro do ginásio
  whipOut(ctx, tl, end - 0.22, -1)
  tl.addLabel('fim', end)
  return tl
}
