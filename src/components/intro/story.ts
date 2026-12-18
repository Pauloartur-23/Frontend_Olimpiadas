import { gsap } from 'gsap'
import { Figure, GROUND, P, pose, type Point, type Pose } from './rig'
import { skinIndex, type Skin } from './ballShader'

/** Onde cada esporte acontece no "mundo" (unidades do SVG; um atleta tem ~320 de altura). */
export const STATION = { futsal: 0, volei: 1600, xadrez: 3200, handebol: 4800, tenis: 6400, basquete: 8000 }
export const RIM = { x: 8742, y: 252, half: 44 }
export const BOARD = { x: 3200, top: 612 }
export const BALL_R = 22

export interface BallState {
  x: number
  y: number
  r: number
  skinA: number
  skinB: number
  mix: number
  flash: number
  visible: boolean
  spin: { x: number; y: number; z: number }
  attach: { fig: Figure; point: Point; extend: number; dx: number; dy: number } | null
  lift: number
}

export interface CamState {
  x: number
  y: number
  zoom: number
  follow: number
  lead: number
  shake: number
}

export interface KnightState {
  x: number
  y: number
  s: number
  rot: number
  visible: boolean
}

export interface Caption {
  n: string
  sport: string
  move: string
}

export interface StoryContext {
  ball: BallState
  cam: CamState
  knight: KnightState
  hero: { w: number }
  scenery: { opacity: number }
  rim: { bend: number; net: number }
  figs: {
    kick: Figure
    volley: Figure
    chess: Figure
    hand: Figure
    tennis: Figure
    dunk: Figure
  }
  burst: (x: number, y: number, size?: number) => void
  setCaption: (c: Caption | null) => void
}

const q = (a: number, b: number, c: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c

export function buildStory(ctx: StoryContext): gsap.core.Timeline {
  const { ball, cam, knight, figs, hero, scenery, rim } = ctx
  const tl = gsap.timeline({ paused: true })
  let skinNow = ball.skinA

  /** Bola seguindo uma parábola (curva de Bézier quadrática). */
  const arc = (at: number, to: [number, number], ctrl: [number, number] | ((from: [number, number]) => [number, number]), dur: number, ease = 'none') => {
    const o = { t: 0 }
    let from: [number, number] = [0, 0]
    let c: [number, number] = [0, 0]
    tl.to(
      o,
      {
        t: 1,
        duration: dur,
        ease,
        onStart() {
          ball.attach = null
          from = [ball.x, ball.y]
          c = typeof ctrl === 'function' ? ctrl(from) : ctrl
        },
        onUpdate() {
          ball.x = q(from[0], c[0], to[0], o.t)
          ball.y = q(from[1], c[1], to[1], o.t)
        },
      },
      at,
    )
  }
  /** Quique no chão: a bola sobe e volta formando um arco. */
  const hop = (at: number, toX: number, height: number, dur: number) =>
    arc(at, [toX, GROUND - ball.r], (f) => [(f[0] + toX) / 2, f[1] - height * 2], dur)

  const morph = (at: number, skin: Skin, r = BALL_R) => {
    const target = skinIndex(skin)
    tl.call(() => {
      ball.skinA = skinNow
      ball.skinB = target
      ball.mix = 0
    }, [], at)
    tl.to(ball, { mix: 1, duration: 0.32, ease: 'power2.out' }, at)
    tl.fromTo(ball, { flash: 0.95 }, { flash: 0, duration: 0.55, ease: 'power2.out', immediateRender: false }, at)
    tl.to(ball, { r, duration: 0.4, ease: 'back.out(3)' }, at)
    tl.call(() => {
      skinNow = target
      ball.skinA = target
      ball.mix = 0
    }, [], at + 0.34)
  }
  const spin = (at: number, x: number, y: number, z: number, dur = 0.2) => tl.to(ball.spin, { x, y, z, duration: dur, ease: 'power2.out' }, at)
  const to = (fig: Figure, at: number, p: Partial<Pose>, dur: number, ease = 'power2.inOut') => tl.to(fig.pose, { ...p, duration: dur, ease }, at)
  const move = (fig: Figure, at: number, v: Partial<Pick<Figure, 'x' | 'air' | 'opacity'>>, dur: number, ease = 'power1.inOut') => tl.to(fig, { ...v, duration: dur, ease }, at)
  const runFor = (fig: Figure, at: number, dur: number, steps: number) => {
    tl.to(fig.run, { w: 1, duration: 0.25, ease: 'power1.out' }, at)
    tl.to(fig.run, { phase: `+=${steps}`, duration: dur, ease: 'none' }, at)
    tl.to(fig.run, { w: 0, duration: 0.25, ease: 'power1.in' }, at + dur - 0.2)
  }
  const attach = (at: number, fig: Figure, point: Point, extend: number) =>
    tl.call(() => {
      ball.attach = { fig, point, extend, dx: 0, dy: 0 }
    }, [], at)
  const caption = (at: number, c: Caption | null) => tl.call(() => ctx.setCaption(c), [], at)
  const burst = (at: number, p: () => [number, number], size = 1) => tl.call(() => ctx.burst(...p(), size), [], at)
  /** câmera lenta: a linha do tempo desacelera por alguns instantes (tempo real) */
  const slowmo = (at: number, hold: number, scale = 0.25) =>
    tl.call(() => {
      gsap
        .timeline()
        .to(tl, { timeScale: scale, duration: 0.12, ease: 'power2.out' })
        .to(tl, { timeScale: 1, duration: 0.4, ease: 'power2.in' }, `+=${hold}`)
    }, [], at)
  const shake = (at: number, amount: number) => {
    tl.fromTo(cam, { shake: amount }, { shake: 0, duration: 0.6, ease: 'power3.out', immediateRender: false }, at)
  }

  // ───────── 0. Aquecimento: a bola de futsal gira sozinha ─────────
  tl.set(cam, { x: 0, y: 520, zoom: 2.3, follow: 0, lead: 0 }, 0)
  tl.set(ball, { x: 0, y: 470 }, 0)
  spin(0, 0.2, 2.4, 0.3, 0.01)
  tl.to(ball, { y: 450, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0)
  spin(0.8, 0.6, 7.5, 0.8, 1.6)
  tl.to(cam, { zoom: 1, y: 480, x: -130, duration: 1.8, ease: 'power3.inOut' }, 2.0)
  caption(2.6, { n: '01', sport: 'Futsal', move: 'voleio' })

  // ───────── 1. Futsal: voleio ─────────
  const K = figs.kick
  const kStrike = pose({ lean: -38, torso: -14, head: 10, sL: 118, eL: 20, sR: 64, eR: 30, hL: -18, kL: 96, hR: 104, kR: 6 })
  const kX = -190
  const contact = Figure.world(kStrike, kX, 66, 1, 'footR')
  const kickAt = 5.55
  K.x = -1100
  runFor(K, 2.9, 2.0, 3.2)
  move(K, 2.9, { x: kX - 60 }, 2.0, 'power1.out')
  // a bola desce, quica e sobe para o ponto do chute
  arc(3.0, [-40, GROUND - BALL_R], (f) => [f[0] - 20, f[1] - 40], 0.85, 'power2.in')
  spin(3.0, 0.3, 3, 0.2, 0.5)
  burst(3.85, () => [-40, GROUND], 0.6)
  arc(3.85, [contact[0] + 6, contact[1] - BALL_R + 4], [-80, 300], kickAt - 3.85, 'none')
  to(K, 4.75, { lean: -8, torso: -6, sL: 50, eL: 30, sR: -30, eR: 30, hL: 16, kL: 24, hR: -40, kR: 90 }, 0.35)
  move(K, 4.75, { x: kX }, 0.8)
  to(K, 5.15, kStrike, kickAt - 5.15, 'power3.in')
  move(K, 5.1, { air: 66 }, kickAt - 5.1, 'power2.out')
  slowmo(kickAt - 0.14, 0.9)
  burst(kickAt, () => [ball.x, ball.y], 1.2)
  shake(kickAt, 10)
  spin(kickAt, 1.5, 15, -2, 0.05)
  tl.set(cam, { follow: 1, lead: 220 }, kickAt)
  const vContactPose = pose({ lean: 6, torso: 4, head: -8, sL: 72, eL: 0, sR: 72, eR: 0, hL: 24, kL: 30, hR: 14, kR: 22 })
  const V = figs.volley
  const vX = STATION.volei - 120
  const vContact = Figure.world(vContactPose, vX, 6, 1, 'foreR')
  const vHit = 7.25
  arc(kickAt, [vContact[0] + 4, vContact[1] - BALL_R - 6], [800, 120], vHit - kickAt, 'power1.inOut')
  // depois do voleio o jogador cai e comemora
  to(K, kickAt + 0.05, { lean: -10, torso: 0, sL: 150, sR: 140, eL: 20, eR: 20, hL: 30, kL: 60, hR: 20, kR: 70 }, 0.5)
  move(K, kickAt + 0.05, { air: 0 }, 0.45, 'power2.in')
  to(K, kickAt + 0.6, { lean: 0, torso: 0, sL: 170, sR: 160, eL: 10, eR: 10, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.4, 'back.out(2)')

  // ───────── 2. Vôlei: manchete ─────────
  caption(6.3, { n: '02', sport: 'Vôlei', move: 'manchete' })
  V.x = vX - 60
  V.pose = { ...P.ready, sL: 40, sR: 40, eL: 10, eR: 10, hL: 60, kL: 96, hR: 40, kR: 80, lean: 18, torso: 12 }
  move(V, 6.2, { x: vX }, 0.6, 'power2.out')
  runFor(V, 6.2, 0.6, 0.8)
  to(V, 6.75, { ...P.ready, sL: 60, sR: 60, eL: 0, eR: 0, hL: 64, kL: 98, hR: 46, kR: 84, lean: 20, torso: 12 }, 0.35)
  to(V, vHit - 0.18, vContactPose, 0.22, 'power2.out')
  move(V, vHit - 0.1, { air: 6 }, 0.2)
  slowmo(vHit - 0.08, 0.55, 0.3)
  morph(vHit, 'volei', BALL_R + 4)
  burst(vHit, () => [ball.x, ball.y], 1)
  spin(vHit, -3, 2, 9, 0.05)
  to(V, vHit + 0.2, { lean: 0, torso: 0, sL: 96, sR: 96, eL: 0, eR: 0, hL: 4, kL: 6, hR: 0, kR: 4, head: -18 }, 0.5)
  move(V, vHit + 0.25, { air: 0 }, 0.3)
  const landBoard: [number, number] = [BOARD.x - 8, BOARD.top - BALL_R - 4]
  const boardAt = 9.55
  arc(vHit, landBoard, [2350, -520], boardAt - vHit, 'power1.inOut')
  tl.to(cam, { zoom: 0.82, duration: 1.1, ease: 'power2.inOut' }, vHit)
  tl.to(cam, { zoom: 1.08, duration: 1.1, ease: 'power2.inOut' }, vHit + 1.2)

  // ───────── 3. Xadrez: a bola vira cavalo e pula em L ─────────
  caption(8.9, { n: '03', sport: 'Xadrez', move: 'cavalo em L' })
  const C = figs.chess
  C.x = BOARD.x + 250
  C.facing = -1
  C.pose = pose({ lean: 8, torso: 14, head: 14, sL: 60, eL: 70, sR: 72, eR: 128, hL: 90, kL: 90, hR: 90, kR: 92 })
  burst(boardAt, () => [ball.x, BOARD.top], 0.7)
  hop(boardAt, landBoard[0] - 4, 26, 0.32)
  tl.set(ball, { y: landBoard[1] }, boardAt + 0.32)
  // vira peça: a bola encolhe num flash e o cavalo cresce no lugar
  const kAt = boardAt + 0.45
  tl.set(cam, { follow: 0 }, kAt)
  tl.to(cam, { x: BOARD.x + 70, y: 520, zoom: 1.5, duration: 0.9, ease: 'power3.inOut' }, kAt - 0.2)
  tl.to(ball, { flash: 1, duration: 0.15 }, kAt)
  tl.to(ball, { r: 0.1, duration: 0.22, ease: 'power3.in' }, kAt + 0.05)
  tl.set(ball, { visible: false, flash: 0 }, kAt + 0.27)
  tl.set(knight, { x: BOARD.x - 12, y: BOARD.top - 4, s: 0.01, rot: 0, visible: true }, kAt + 0.2)
  tl.to(knight, { s: 1, duration: 0.6, ease: 'back.out(2.2)' }, kAt + 0.2)
  burst(kAt + 0.22, () => [BOARD.x - 12, BOARD.top - 40], 0.8)
  // o jogador repara na peça
  to(C, kAt + 0.5, { head: 4, torso: 4, sR: 60, eR: 70 }, 0.5)
  // L: dois para frente e um para o lado (aqui: sobe, anda, desce)
  const L1 = kAt + 1.2
  tl.to(knight, { y: BOARD.top - 70, duration: 0.22, ease: 'power2.out' }, L1)
  tl.to(knight, { x: BOARD.x + 66, duration: 0.42, ease: 'power2.inOut' }, L1 + 0.12)
  tl.to(knight, { rot: 12, duration: 0.2, yoyo: true, repeat: 1 }, L1 + 0.12)
  tl.to(knight, { y: BOARD.top - 4, duration: 0.22, ease: 'power2.in' }, L1 + 0.48)
  burst(L1 + 0.7, () => [BOARD.x + 66, BOARD.top - 6], 0.5)
  // susto do jogador
  to(C, L1 + 0.7, { lean: -22, torso: -10, head: -14, sL: 150, eL: 40, sR: 160, eR: 40 }, 0.35, 'back.out(2)')
  // cavalo se encolhe e dispara para cima, voltando a ser bola (de handebol)
  const launch = L1 + 1.35
  tl.to(knight, { s: 0.8, duration: 0.25, ease: 'power2.in' }, launch - 0.25)
  tl.to(knight, { y: BOARD.top - 200, s: 0.2, rot: 260, duration: 0.3, ease: 'power2.out' }, launch)
  tl.set(knight, { visible: false }, launch + 0.28)
  tl.call(() => {
    ball.x = BOARD.x + 66
    ball.y = BOARD.top - 220
    ball.visible = true
    ball.r = 0.1
  }, [], launch + 0.26)
  morph(launch + 0.26, 'handebol', BALL_R + 2)
  spin(launch + 0.26, 4, -6, 3, 0.05)
  burst(launch + 0.28, () => [BOARD.x + 66, BOARD.top - 220], 1)
  to(C, launch + 0.3, { lean: 6, torso: 10, head: -30, sL: 80, eL: 30, sR: 70, eR: 30 }, 0.6)

  // ───────── 4. Handebol: arremesso com salto ─────────
  const H = figs.hand
  const hX = STATION.handebol - 40
  const hCatch = pose({ lean: -8, torso: -4, head: -12, sL: 60, eL: 30, sR: 168, eR: 18, hL: 84, kL: 104, hR: -6, kR: 40 })
  const hCatchAt = launch + 1.7
  const catchPt = Figure.world(hCatch, hX, 170, 1, 'handR', BALL_R)
  caption(launch + 0.5, { n: '04', sport: 'Handebol', move: 'arremesso' })
  tl.set(cam, { follow: 1, lead: 160 }, launch + 0.3)
  tl.to(cam, { zoom: 1, duration: 1, ease: 'power2.inOut' }, launch + 0.3)
  arc(launch + 0.3, [catchPt[0], catchPt[1]], [(BOARD.x + catchPt[0]) / 2, -260], hCatchAt - launch - 0.3, 'power1.inOut')
  H.x = hX - 560
  runFor(H, launch + 0.2, 1.15, 2.2)
  move(H, launch + 0.2, { x: hX - 40 }, 1.15, 'none')
  const takeoff = launch + 1.35
  to(H, takeoff - 0.05, { lean: -4, torso: 0, sL: 50, eL: 40, sR: 150, eR: 30, hL: 76, kL: 100, hR: -14, kR: 26 }, 0.3)
  move(H, takeoff, { x: hX, air: 170 }, hCatchAt - takeoff, 'power2.out')
  to(H, takeoff + 0.2, hCatch, hCatchAt - takeoff - 0.2)
  attach(hCatchAt, H, 'handR', BALL_R)
  spin(hCatchAt, 0.4, 0.6, 0.2, 0.2)
  // arma o braço lá atrás
  const cockAt = hCatchAt + 0.05
  to(H, cockAt, { lean: -22, torso: -16, head: -6, sL: 80, eL: 20, sR: 205, eR: 76, hL: 70, kL: 96, hR: -10, kR: 50 }, 0.45, 'power2.out')
  move(H, cockAt, { air: 186, x: hX + 30 }, 0.45, 'power1.out')
  const releaseAt = cockAt + 0.62
  to(H, releaseAt - 0.14, { lean: 22, torso: 18, head: 6, sL: -24, eL: 30, sR: 64, eR: 8, hL: 30, kL: 40, hR: 4, kR: 80 }, 0.2, 'power3.in')
  move(H, releaseAt - 0.14, { air: 140, x: hX + 70 }, 0.3, 'power1.in')
  slowmo(releaseAt - 0.2, 0.7)
  burst(releaseAt, () => [ball.x, ball.y], 1.2)
  shake(releaseAt, 8)
  spin(releaseAt, 2, 16, 3, 0.05)
  move(H, releaseAt + 0.15, { air: 0 }, 0.4, 'power2.in')
  to(H, releaseAt + 0.3, { lean: 10, torso: 6, sL: 40, eL: 40, sR: 40, eR: 40, hL: 50, kL: 90, hR: 20, kR: 60 }, 0.3)
  to(H, releaseAt + 0.75, { lean: 0, torso: 0, sL: 165, sR: 165, eL: 15, eR: 15, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.4, 'back.out(2)')

  // ───────── 5. Tênis: quica, vira bolinha e leva uma direita ─────────
  const T = figs.tennis
  const tX = STATION.tenis - 30
  const bounceX = STATION.tenis - 180
  const tBounceAt = releaseAt + 0.85
  arc(releaseAt, [bounceX, GROUND - BALL_R], (f) => [(f[0] + bounceX) / 2 - 60, f[1] - 60], tBounceAt - releaseAt, 'power1.in')
  caption(releaseAt + 0.5, { n: '05', sport: 'Tênis', move: 'direita' })
  burst(tBounceAt, () => [bounceX, GROUND], 0.8)
  morph(tBounceAt, 'tenis', BALL_R - 7)
  spin(tBounceAt, -2, 4, 1, 0.1)
  const tHit = pose({ lean: 8, torso: 22, head: -6, sL: 30, eL: 50, sR: 86, eR: 6, hL: 30, kL: 36, hR: -18, kR: 30 })
  const tHitAt = tBounceAt + 0.72
  const racketPt = Figure.world(tHit, tX, 0, 1, 'handR', 84)
  T.x = tX - 90
  T.pose = pose({ lean: 10, torso: 0, sL: 40, eL: 60, sR: 30, eR: 40, hL: 30, kL: 40, hR: 10, kR: 36 })
  runFor(T, releaseAt + 0.2, 0.9, 1.2)
  move(T, releaseAt + 0.2, { x: tX }, 0.9, 'power2.out')
  to(T, tBounceAt - 0.1, { lean: 4, torso: -34, head: 10, sL: 80, eL: 20, sR: -64, eR: 20, hL: 34, kL: 40, hR: -10, kR: 40 }, 0.5)
  arc(tBounceAt, [racketPt[0] + 22, racketPt[1]], (f) => [(f[0] + racketPt[0]) / 2, f[1] - 260], tHitAt - tBounceAt, 'none')
  to(T, tHitAt - 0.16, tHit, 0.16, 'power3.in')
  slowmo(tHitAt - 0.1, 0.6, 0.3)
  burst(tHitAt, () => [ball.x, ball.y], 1.3)
  shake(tHitAt, 9)
  spin(tHitAt, -6, 20, 4, 0.05)
  to(T, tHitAt, { lean: 4, torso: 30, head: -10, sL: -10, eL: 40, sR: 160, eR: 96, hL: 20, kL: 30, hR: -6, kR: 50 }, 0.4, 'power2.out')
  tl.to(cam, { zoom: 0.9, duration: 1, ease: 'power2.inOut' }, tHitAt)

  // ───────── 6. Basquete: enterrada ─────────
  const B = figs.dunk
  const bFloorX = STATION.basquete + 260
  const bFloorAt = tHitAt + 1.15
  arc(tHitAt, [bFloorX, GROUND - BALL_R], [(racketPt[0] + bFloorX) / 2, 160], bFloorAt - tHitAt, 'power1.in')
  caption(tHitAt + 0.6, { n: '06', sport: 'Basquete', move: 'enterrada' })
  burst(bFloorAt, () => [bFloorX, GROUND], 1)
  morph(bFloorAt, 'basquete', BALL_R + 6)
  spin(bFloorAt, 0, 0, -4, 0.2)

  const gather = pose({ lean: 10, torso: 6, head: -4, sL: 64, eL: 96, sR: 70, eR: 92, hL: 20, kL: 30, hR: 4, kR: 40 })
  const bGx = bFloorX + 70
  const gatherAt = bFloorAt + 0.42
  const gatherPt = Figure.world(gather, bGx, 0, 1, 'handR', 10)
  B.x = bGx - 520
  runFor(B, tHitAt + 0.3, gatherAt - tHitAt - 0.3, 2.6)
  move(B, tHitAt + 0.3, { x: bGx }, gatherAt - tHitAt - 0.3, 'power1.out')
  to(B, gatherAt - 0.25, gather, 0.25)
  arc(bFloorAt, [gatherPt[0], gatherPt[1]], (f) => [(f[0] + gatherPt[0]) / 2, f[1] - 320], gatherAt - bFloorAt, 'power1.out')
  attach(gatherAt, B, 'handR', 10)
  tl.set(cam, { follow: 0 }, gatherAt)
  tl.to(cam, { x: RIM.x - 230, y: 440, zoom: 1, duration: 1.2, ease: 'power2.inOut' }, gatherAt - 0.2)
  // dois passos e o salto
  const stepsAt = gatherAt + 0.05
  runFor(B, stepsAt, 0.5, 0.9)
  move(B, stepsAt, { x: bGx + 160 }, 0.5, 'none')
  const peak = pose({ lean: -6, torso: -8, head: -14, sL: 130, eL: 30, sR: 178, eR: 14, hL: 64, kL: 120, hR: 2, kR: 64 })
  const jumpAt = stepsAt + 0.5
  const peakAt = jumpAt + 0.62
  // posição do corpo para a mão ficar acima do aro no ponto alto
  const peakLocal = Figure.local(peak).handR
  const peakX = RIM.x - 16 - peakLocal[0]
  to(B, jumpAt - 0.12, { lean: 12, torso: 6, sL: 110, eL: 40, sR: 140, eR: 40, hL: 86, kL: 110, hR: -20, kR: 20 }, 0.2)
  move(B, jumpAt, { x: peakX, air: 236 }, peakAt - jumpAt, 'power2.out')
  to(B, jumpAt + 0.1, peak, peakAt - jumpAt - 0.1)
  const slamAt = peakAt + 0.12
  to(B, slamAt - 0.1, { lean: 12, torso: 10, head: 10, sR: 120, eR: 30 }, 0.12, 'power3.in')
  // a bola atravessa o aro
  tl.call(() => (ball.attach = null), [], slamAt)
  tl.to(ball, { x: RIM.x, y: RIM.y - 4, duration: 0.08, ease: 'power2.in' }, slamAt - 0.06)
  tl.to(ball, { y: RIM.y + 150, duration: 0.22, ease: 'power2.in' }, slamAt + 0.02)
  slowmo(peakAt - 0.1, 1.1, 0.22)
  burst(slamAt, () => [RIM.x, RIM.y], 1.6)
  shake(slamAt, 16)
  tl.to(rim, { bend: 14, duration: 0.06, ease: 'power2.out' }, slamAt)
  tl.to(rim, { bend: 0, duration: 1.1, ease: 'elastic.out(1.2, 0.25)' }, slamAt + 0.06)
  tl.fromTo(rim, { net: 1 }, { net: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)', immediateRender: false }, slamAt + 0.04)
  // pendurado no aro
  const hang = pose({ lean: -4, torso: -4, head: -6, sL: 150, eL: 20, sR: 172, eR: 6, hL: 20, kL: 50, hR: -4, kR: 30 })
  const hangHand = Figure.local(hang).handR
  const hangHipY = RIM.y - 4 - hangHand[1]
  tl.call(() => {
    B.fixedY = hangHipY
    B.air = 0
  }, [], slamAt + 0.1)
  tl.set(B, { x: RIM.x - 10 - hangHand[0] }, slamAt + 0.1)
  to(B, slamAt + 0.06, hang, 0.14)
  tl.to(B.pose, { lean: 10, duration: 0.35, ease: 'sine.inOut', yoyo: true, repeat: 2 }, slamAt + 0.2)
  const dropAt = slamAt + 1.15
  tl.call(() => {
    B.air = Figure.hipY(B.pose, 0) - hangHipY
    B.fixedY = null
  }, [], dropAt)
  move(B, dropAt + 0.01, { air: 0 }, 0.35, 'power2.in')
  to(B, dropAt, { lean: 12, torso: 6, sL: 60, eL: 40, sR: 60, eR: 40, hL: 60, kL: 100, hR: 40, kR: 90 }, 0.4)
  to(B, dropAt + 0.5, { lean: 0, torso: -6, head: -16, sL: 170, eL: 10, sR: 165, eR: 10, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.45, 'back.out(2)')

  // a bola cai, quica duas vezes e sobe para o lugar dela
  const fallAt = slamAt + 0.24
  arc(fallAt, [RIM.x - 30, GROUND - ball.r], (f) => [f[0], f[1] + 40], 0.32, 'power2.in')
  burst(fallAt + 0.32, () => [RIM.x - 30, GROUND], 0.9)
  hop(fallAt + 0.32, RIM.x - 160, 150, 0.6)
  hop(fallAt + 0.92, RIM.x - 260, 70, 0.4)
  spin(fallAt + 0.32, 0, 0, 5, 0.3)

  // ───────── 7. Final: a bola cresce e vira a marca da página ─────────
  const finale = fallAt + 1.4
  caption(finale - 0.1, null)
  tl.to(ball, { x: RIM.x - 330, y: GROUND - 300, duration: 1.2, ease: 'power2.out' }, finale)
  spin(finale, 0.4, 3.2, 0.5, 1.2)
  tl.to(scenery, { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, finale + 0.1)
  for (const f of Object.values(figs)) tl.to(f, { opacity: 0, duration: 0.8, ease: 'power2.inOut' }, finale + 0.1)
  tl.to(hero, { w: 1, duration: 1.6, ease: 'power3.inOut' }, finale + 0.2)
  tl.to(ball, { lift: 1, duration: 1.2, ease: 'power2.inOut' }, finale + 0.2)
  morph(finale + 1.2, 'futebol', BALL_R + 2)
  tl.addLabel('end', finale + 1.9)
  // aquecimento mais longo: tudo depois do começo anda 1,6 s
  tl.shiftChildren(1.6, true, 0.01)
  tl.to(ball, { y: 430, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 2.8)

  return tl
}
