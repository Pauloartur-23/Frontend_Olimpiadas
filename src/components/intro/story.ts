import { gsap } from 'gsap'
import { Figure, GROUND, P, pose, type Point, type Pose } from './rig'
import { skinIndex, type Skin } from './ballShader'

/** Onde cada esporte acontece no "mundo" (unidades do SVG; um atleta tem ~320 de altura). */
export const STATION = { futsal: 0, volei: 1700, handebol: 3700, tenis: 5400, basquete: 7100 }
/** Divisas entre os ginásios: a câmera passa por uma pilastra e o lugar muda. */
export const SEAMS = [850, 2900, 4600, 6300]
export const RIM = { x: STATION.basquete + 742, y: 252, half: 44 }
export const NET_V = STATION.volei + 640
export const GOAL_FUTSAL = STATION.futsal + 760
export const GOAL_HAND = STATION.handebol + 640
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
  /** amassado (0 a ~0.4) e direção dele na tela, em graus */
  squash: number
  squashDeg: number
}

export interface CamState {
  x: number
  y: number
  zoom: number
  follow: number
  lead: number
  shake: number
}

export interface Caption {
  n: string
  sport: string
  move: string
}

export type HeroMode = 'center' | 'side'

export interface StoryContext {
  ball: BallState
  cam: CamState
  hero: { w: number }
  /** deslocamento da bola na tela, em frações da tela (a queda do alto usa dy) */
  drop: { dx: number; dy: number; scale: number }
  fx: { loader: number }
  scenery: { opacity: number }
  rim: { bend: number; net: number }
  figs: {
    kick: Figure
    pass: Figure
    spike: Figure
    hand: Figure
    tennis: Figure
    dunk: Figure
  }
  burst: (x: number, y: number, size?: number) => void
  setCaption: (c: Caption | null) => void
  setHeroMode: (m: HeroMode) => void
}

const q = (a: number, b: number, c: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c

export function buildStory(ctx: StoryContext): gsap.core.Timeline {
  const { ball, cam, figs, hero, scenery, rim, drop, fx } = ctx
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
  const hop = (at: number, toX: number, height: number, dur: number) =>
    arc(at, [toX, GROUND - ball.r], (f) => [(f[0] + toX) / 2, f[1] - height * 2], dur)

  const morph = (at: number, skin: Skin, r = BALL_R) => {
    const target = skinIndex(skin)
    tl.call(() => {
      ball.skinA = skinNow
      ball.skinB = target
      ball.mix = 0
    }, [], at)
    tl.to(ball, { mix: 1, duration: 0.3, ease: 'power2.out' }, at)
    tl.fromTo(ball, { flash: 0.85 }, { flash: 0, duration: 0.5, ease: 'power2.out', immediateRender: false }, at)
    tl.to(ball, { r, duration: 0.4, ease: 'back.out(3)' }, at)
    tl.call(() => {
      skinNow = target
      ball.skinA = target
      ball.mix = 0
    }, [], at + 0.32)
  }
  /** a bola amassa no contato e volta a ser redonda com um tremido elástico */
  const squash = (at: number, amount: number, deg: number, dur = 0.5) => {
    tl.set(ball, { squashDeg: deg }, at)
    tl.to(ball, { squash: amount, duration: 0.04, ease: 'power2.out' }, at)
    tl.to(ball, { squash: 0, duration: dur, ease: 'elastic.out(1, 0.32)' }, at + 0.05)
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
  /** zoom de impacto: aproxima antes do lance e solta depois */
  const punch = (at: number, zoom: number, back: number, inDur = 0.45, hold = 0.15, leadAfter = 200, leadIn = 0) => {
    // centraliza o lance e aproxima
    tl.to(cam, { zoom, lead: leadIn, duration: inDur, ease: 'power2.inOut' }, at - inDur)
    tl.to(cam, { zoom: back, lead: leadAfter, duration: 0.9, ease: 'power2.inOut' }, at + hold)
  }
  const deg = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI

  for (const f of Object.values(figs)) f.opacity = 0

  // ───────── 0. Carregando: a bola preta cai do alto e gira no centro ─────────
  ctx.setHeroMode('center')
  tl.set(cam, { x: -90, y: 470, zoom: 1.15, follow: 0, lead: 0 }, 0)
  tl.set(ball, { x: 0, y: 300, r: BALL_R }, 0)
  tl.set(hero, { w: 1 }, 0)
  tl.set(scenery, { opacity: 0 }, 0)
  tl.fromTo(drop, { dy: -1.2 }, { dy: 0, duration: 0.62, ease: 'power2.in', immediateRender: true }, 0.15)
  squash(0.77, 0.3, 90, 0.6)
  tl.to(drop, { dy: -0.06, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.78)
  tl.fromTo(fx, { loader: 0 }, { loader: 1, duration: 0.5, ease: 'power2.out', immediateRender: true }, 0.55)
  spin(0, 0.3, 2, 0.2, 0.01)
  spin(0.8, 0.5, 12, 0.6, 0.5)
  tl.to(fx, { loader: 0, duration: 0.45, ease: 'power2.in' }, 2.5)
  spin(2.5, 0.4, 3.5, 0.3, 0.9)

  // a câmera se afasta: a bola encolhe e aparece a quadra
  tl.to(hero, { w: 0, duration: 1.5, ease: 'power3.inOut' }, 2.6)
  tl.to(scenery, { opacity: 1, duration: 1.3, ease: 'power2.out' }, 2.9)
  for (const f of Object.values(figs)) tl.set(f, { opacity: 1 }, 2.7)

  // ───────── 1. Futsal: a bola quica e leva um voleio ─────────
  caption(3.4, { n: '01', sport: 'Futsal', move: 'voleio' })
  const K = figs.kick
  const kStrike = pose({ lean: -38, torso: -14, head: 10, sL: 118, eL: 20, sR: 64, eR: 30, hL: -18, kL: 96, hR: 104, kR: 6 })
  const kX = -190
  const contact = Figure.world(kStrike, kX, 66, 1, 'footR')
  const fallAt0 = 3.65
  const bounce0 = fallAt0 + 0.55
  const kickAt = 5.5
  K.x = -1150
  runFor(K, 3.0, 1.85, 3.4)
  move(K, 3.0, { x: kX - 60 }, 1.85, 'power1.out')
  arc(fallAt0, [-30, GROUND - BALL_R], [-12, 340], bounce0 - fallAt0, 'power2.in')
  squash(bounce0, 0.26, 90, 0.45)
  burst(bounce0, () => [-30, GROUND], 0.5)
  spin(bounce0, 0.3, 3, 0.2, 0.4)
  arc(bounce0, [contact[0] + 6, contact[1] - BALL_R + 4], [-70, 330], kickAt - bounce0, 'none')
  // arma a perna lá atrás e chicoteia
  to(K, 4.75, { lean: -6, torso: -8, sL: 70, eL: 30, sR: -40, eR: 30, hL: 18, kL: 24, hR: -52, kR: 112 }, 0.4)
  move(K, 4.75, { x: kX }, 0.75)
  to(K, 5.18, kStrike, kickAt - 5.18, 'power3.in')
  move(K, 5.12, { air: 66 }, kickAt - 5.12, 'power2.out')
  tl.set(cam, { follow: 1, lead: 0 }, 4.3)
  punch(kickAt, 2.5, 0.95, 0.6, 0.12, 240, -110)
  slowmo(kickAt - 0.1, 1.05, 0.16)
  squash(kickAt, 0.42, deg(1, -0.55), 0.7)
  burst(kickAt, () => [ball.x, ball.y], 1.1)
  shake(kickAt, 10)
  spin(kickAt, 1.5, 16, -2, 0.05)

  const V = figs.pass
  const vContactPose = pose({ lean: 6, torso: 4, head: -8, sL: 72, eL: 0, sR: 72, eR: 0, hL: 24, kL: 30, hR: 14, kR: 22 })
  const vX = STATION.volei - 120
  const vContact = Figure.world(vContactPose, vX, 6, 1, 'foreR')
  const vHit = kickAt + 2.0
  // por cima do gol e para o ginásio de vôlei
  arc(kickAt, [vContact[0] + 4, vContact[1] - BALL_R - 6], [GOAL_FUTSAL + 120, 20], vHit - kickAt, 'power1.inOut')
  to(K, kickAt + 0.05, { lean: -10, torso: 0, sL: 150, sR: 140, eL: 20, eR: 20, hL: 30, kL: 60, hR: 20, kR: 70 }, 0.5)
  move(K, kickAt + 0.05, { air: 0 }, 0.45, 'power2.in')
  to(K, kickAt + 0.6, { lean: 0, torso: 0, sL: 170, sR: 160, eL: 10, eR: 10, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.4, 'back.out(2)')

  // ───────── 2. Vôlei: manchete e cortada ─────────
  caption(vHit - 0.9, { n: '02', sport: 'Vôlei', move: 'manchete' })
  V.x = vX - 60
  V.pose = { ...P.ready, sL: 40, sR: 40, eL: 10, eR: 10, hL: 60, kL: 96, hR: 40, kR: 80, lean: 18, torso: 12 }
  move(V, vHit - 1.05, { x: vX }, 0.6, 'power2.out')
  runFor(V, vHit - 1.05, 0.6, 0.8)
  to(V, vHit - 0.5, { ...P.ready, sL: 60, sR: 60, eL: 0, eR: 0, hL: 64, kL: 98, hR: 46, kR: 84, lean: 20, torso: 12 }, 0.35)
  to(V, vHit - 0.18, vContactPose, 0.22, 'power2.out')
  move(V, vHit - 0.1, { air: 6 }, 0.2)
  punch(vHit, 1.65, 1.0, 0.45, 0.1)
  slowmo(vHit - 0.06, 0.5, 0.3)
  morph(vHit, 'volei', BALL_R + 4)
  squash(vHit, 0.32, 90, 0.5)
  burst(vHit, () => [ball.x, ball.y], 0.9)
  spin(vHit, -3, 2, 9, 0.05)
  to(V, vHit + 0.2, { lean: 0, torso: 0, sL: 96, sR: 96, eL: 0, eR: 0, hL: 4, kL: 6, hR: 0, kR: 4, head: -18 }, 0.5)
  move(V, vHit + 0.25, { air: 0 }, 0.3)

  const S = figs.spike
  const sX = STATION.volei + 470
  const spikeAt = vHit + 1.4
  const sAir = 205
  const sHit = pose({ lean: 8, torso: 12, head: 4, sL: 60, eL: 40, sR: 150, eR: 4, hL: 40, kL: 70, hR: 6, kR: 50 })
  const sContact = Figure.world(sHit, sX, sAir, 1, 'handR', BALL_R * 0.7)
  S.x = sX - 300
  S.pose = { ...P.ready }
  caption(spikeAt - 0.55, { n: '02', sport: 'Vôlei', move: 'cortada' })
  arc(vHit, [sContact[0] + 6, sContact[1] - BALL_R], [(vContact[0] + sContact[0]) / 2, -60], spikeAt - vHit, 'power1.inOut')
  runFor(S, vHit + 0.15, 0.7, 1.3)
  move(S, vHit + 0.15, { x: sX - 40 }, 0.7, 'power1.in')
  const takeoffS = spikeAt - 0.55
  to(S, takeoffS - 0.12, { lean: 14, torso: 8, sL: -30, eL: 20, sR: -40, eR: 20, hL: 70, kL: 100, hR: 50, kR: 90 }, 0.18)
  move(S, takeoffS, { x: sX, air: sAir }, 0.5, 'power2.out')
  to(S, takeoffS + 0.05, { lean: -12, torso: -18, head: -10, sL: 140, eL: 30, sR: 205, eR: 70, hL: 50, kL: 90, hR: 10, kR: 70 }, 0.36)
  to(S, spikeAt - 0.1, sHit, 0.1, 'power3.in')
  punch(spikeAt, 1.75, 0.95, 0.4, 0.1, 300)
  slowmo(spikeAt - 0.08, 0.7, 0.2)
  squash(spikeAt, 0.4, deg(1, 1.1), 0.55)
  burst(spikeAt, () => [ball.x, ball.y], 1.2)
  shake(spikeAt, 12)
  spin(spikeAt, 6, -4, 14, 0.05)
  to(S, spikeAt, { lean: 18, torso: 20, head: 8, sL: 40, eL: 40, sR: 40, eR: 20, hL: 30, kL: 60, hR: 10, kR: 40 }, 0.3, 'power2.out')
  move(S, spikeAt + 0.1, { air: 0 }, 0.42, 'power2.in')
  to(S, spikeAt + 0.6, { lean: 0, torso: 0, sL: 170, sR: 165, eL: 10, eR: 10, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.4, 'back.out(2)')

  // a bola explode no chão do outro lado da rede e sobe alto
  const landV: [number, number] = [STATION.volei + 1030, GROUND - BALL_R - 4]
  const landAt = spikeAt + 0.3
  arc(spikeAt, landV, [(sContact[0] + landV[0]) / 2 - 20, (sContact[1] + landV[1]) / 2 - 30], landAt - spikeAt, 'power1.in')
  squash(landAt, 0.36, 90, 0.5)
  burst(landAt, () => [landV[0], GROUND], 1.1)
  shake(landAt, 8)

  // ───────── 3. Handebol: pega no ar e arremessa ─────────
  const H = figs.hand
  const hX = STATION.handebol - 40
  const hCatch = pose({ lean: -8, torso: -4, head: -12, sL: 60, eL: 30, sR: 168, eR: 18, hL: 84, kL: 104, hR: -6, kR: 40 })
  const hCatchAt = landAt + 1.35
  const catchPt = Figure.world(hCatch, hX, 170, 1, 'handR', BALL_R)
  caption(landAt + 0.4, { n: '03', sport: 'Handebol', move: 'arremesso' })
  arc(landAt, [catchPt[0], catchPt[1]], [(landV[0] + catchPt[0]) / 2, -300], hCatchAt - landAt, 'power1.out')
  spin(landAt, 2, 6, -3, 0.2)
  H.x = hX - 600
  runFor(H, landAt - 0.1, 1.2, 2.3)
  move(H, landAt - 0.1, { x: hX - 40 }, 1.2, 'none')
  const takeoff = hCatchAt - 0.35
  to(H, takeoff - 0.05, { lean: -4, torso: 0, sL: 50, eL: 40, sR: 150, eR: 30, hL: 76, kL: 100, hR: -14, kR: 26 }, 0.3)
  move(H, takeoff, { x: hX, air: 170 }, hCatchAt - takeoff, 'power2.out')
  to(H, takeoff + 0.15, hCatch, hCatchAt - takeoff - 0.15)
  attach(hCatchAt, H, 'handR', BALL_R)
  morph(hCatchAt, 'handebol', BALL_R + 2)
  burst(hCatchAt, () => [ball.x, ball.y], 0.7)
  spin(hCatchAt, 0.4, 0.6, 0.2, 0.2)
  const cockAt = hCatchAt + 0.05
  to(H, cockAt, { lean: -22, torso: -16, head: -6, sL: 80, eL: 20, sR: 205, eR: 76, hL: 70, kL: 96, hR: -10, kR: 50 }, 0.45, 'power2.out')
  move(H, cockAt, { air: 186, x: hX + 30 }, 0.45, 'power1.out')
  const releaseAt = cockAt + 0.62
  to(H, releaseAt - 0.14, { lean: 22, torso: 18, head: 6, sL: -24, eL: 30, sR: 64, eR: 8, hL: 30, kL: 40, hR: 4, kR: 80 }, 0.2, 'power3.in')
  move(H, releaseAt - 0.14, { air: 140, x: hX + 70 }, 0.3, 'power1.in')
  punch(releaseAt, 1.6, 0.95, 0.45, 0.1, 160)
  slowmo(releaseAt - 0.2, 0.7, 0.22)
  squash(releaseAt, 0.3, 0, 0.5)
  burst(releaseAt, () => [ball.x, ball.y], 1.1)
  shake(releaseAt, 8)
  spin(releaseAt, 2, 16, 3, 0.05)
  move(H, releaseAt + 0.15, { air: 0 }, 0.4, 'power2.in')
  to(H, releaseAt + 0.3, { lean: 10, torso: 6, sL: 40, eL: 40, sR: 40, eR: 40, hL: 50, kL: 90, hR: 20, kR: 60 }, 0.3)
  to(H, releaseAt + 0.75, { lean: 0, torso: 0, sL: 165, sR: 165, eL: 15, eR: 15, hL: 0, kL: 4, hR: 0, kR: 4 }, 0.4, 'back.out(2)')

  // ───────── 4. Tênis: quica, vira bolinha e leva uma direita ─────────
  const T = figs.tennis
  const tX = STATION.tenis - 30
  const bounceX = STATION.tenis - 180
  const tBounceAt = releaseAt + 0.95
  arc(releaseAt, [bounceX, GROUND - BALL_R], (f) => [(f[0] + bounceX) / 2 - 40, f[1] - 140], tBounceAt - releaseAt, 'power1.in')
  caption(releaseAt + 0.55, { n: '04', sport: 'Tênis', move: 'direita' })
  burst(tBounceAt, () => [bounceX, GROUND], 0.7)
  morph(tBounceAt, 'tenis', BALL_R - 7)
  squash(tBounceAt, 0.3, 90, 0.4)
  spin(tBounceAt, -2, 4, 1, 0.1)
  const tHit = pose({ lean: 8, torso: 22, head: -6, sL: 30, eL: 50, sR: 86, eR: 6, hL: 30, kL: 36, hR: -18, kR: 30 })
  const tHitAt = tBounceAt + 0.72
  const racketPt = Figure.world(tHit, tX, 0, 1, 'handR', 84)
  T.x = tX - 90
  T.pose = pose({ lean: 10, torso: 0, sL: 40, eL: 60, sR: 30, eR: 40, hL: 30, kL: 40, hR: 10, kR: 36 })
  runFor(T, releaseAt + 0.3, 0.9, 1.2)
  move(T, releaseAt + 0.3, { x: tX }, 0.9, 'power2.out')
  to(T, tBounceAt - 0.1, { lean: 4, torso: -34, head: 10, sL: 80, eL: 20, sR: -64, eR: 20, hL: 34, kL: 40, hR: -10, kR: 40 }, 0.5)
  arc(tBounceAt, [racketPt[0] + 22, racketPt[1]], (f) => [(f[0] + racketPt[0]) / 2, f[1] - 260], tHitAt - tBounceAt, 'none')
  to(T, tHitAt - 0.16, tHit, 0.16, 'power3.in')
  punch(tHitAt, 1.6, 0.9, 0.4, 0.1)
  slowmo(tHitAt - 0.1, 0.6, 0.25)
  squash(tHitAt, 0.38, 0, 0.45)
  burst(tHitAt, () => [ball.x, ball.y], 1.2)
  shake(tHitAt, 9)
  spin(tHitAt, -6, 20, 4, 0.05)
  to(T, tHitAt, { lean: 4, torso: 30, head: -10, sL: -10, eL: 40, sR: 160, eR: 96, hL: 20, kL: 30, hR: -6, kR: 50 }, 0.4, 'power2.out')

  // ───────── 5. Basquete: enterrada ─────────
  const B = figs.dunk
  const bFloorX = STATION.basquete + 260
  const bFloorAt = tHitAt + 1.15
  arc(tHitAt, [bFloorX, GROUND - BALL_R], [(racketPt[0] + bFloorX) / 2, 160], bFloorAt - tHitAt, 'power1.in')
  caption(tHitAt + 0.6, { n: '05', sport: 'Basquete', move: 'enterrada' })
  burst(bFloorAt, () => [bFloorX, GROUND], 1)
  morph(bFloorAt, 'basquete', BALL_R + 6)
  squash(bFloorAt, 0.3, 90, 0.4)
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
  const stepsAt = gatherAt + 0.05
  runFor(B, stepsAt, 0.5, 0.9)
  move(B, stepsAt, { x: bGx + 160 }, 0.5, 'none')
  const peak = pose({ lean: -6, torso: -8, head: -14, sL: 130, eL: 30, sR: 178, eR: 14, hL: 64, kL: 120, hR: 2, kR: 64 })
  const jumpAt = stepsAt + 0.5
  const peakAt = jumpAt + 0.62
  const peakLocal = Figure.local(peak).handR
  const peakX = RIM.x - 16 - peakLocal[0]
  to(B, jumpAt - 0.12, { lean: 12, torso: 6, sL: 110, eL: 40, sR: 140, eR: 40, hL: 86, kL: 110, hR: -20, kR: 20 }, 0.2)
  move(B, jumpAt, { x: peakX, air: 236 }, peakAt - jumpAt, 'power2.out')
  to(B, jumpAt + 0.1, peak, peakAt - jumpAt - 0.1)
  const slamAt = peakAt + 0.12
  to(B, slamAt - 0.1, { lean: 12, torso: 10, head: 10, sR: 120, eR: 30 }, 0.12, 'power3.in')
  tl.call(() => (ball.attach = null), [], slamAt)
  tl.to(ball, { x: RIM.x, y: RIM.y - 4, duration: 0.08, ease: 'power2.in' }, slamAt - 0.06)
  tl.to(ball, { y: RIM.y + 150, duration: 0.22, ease: 'power2.in' }, slamAt + 0.02)
  // aproxima no aro durante a enterrada
  tl.to(cam, { x: RIM.x - 60, y: 330, zoom: 1.7, duration: 0.5, ease: 'power2.inOut' }, peakAt - 0.45)
  tl.to(cam, { x: RIM.x - 230, y: 440, zoom: 1, duration: 1.1, ease: 'power2.inOut' }, slamAt + 0.35)
  slowmo(peakAt - 0.1, 1.1, 0.2)
  squash(slamAt, 0.3, 90, 0.4)
  burst(slamAt, () => [RIM.x, RIM.y], 1.6)
  shake(slamAt, 16)
  tl.to(rim, { bend: 14, duration: 0.06, ease: 'power2.out' }, slamAt)
  tl.to(rim, { bend: 0, duration: 1.1, ease: 'elastic.out(1.2, 0.25)' }, slamAt + 0.06)
  tl.fromTo(rim, { net: 1 }, { net: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)', immediateRender: false }, slamAt + 0.04)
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

  const fallAt = slamAt + 0.24
  arc(fallAt, [RIM.x - 30, GROUND - ball.r], (f) => [f[0], f[1] + 40], 0.32, 'power2.in')
  squash(fallAt + 0.32, 0.28, 90, 0.4)
  burst(fallAt + 0.32, () => [RIM.x - 30, GROUND], 0.9)
  hop(fallAt + 0.32, RIM.x - 160, 150, 0.6)
  hop(fallAt + 0.92, RIM.x - 260, 70, 0.4)
  spin(fallAt + 0.32, 0, 0, 5, 0.3)

  // ───────── 6. Final: a bola volta a ser a preta e vai para a lateral ─────────
  const finale = fallAt + 1.4
  caption(finale - 0.1, null)
  tl.call(() => ctx.setHeroMode('side'), [], finale)
  tl.to(ball, { x: RIM.x - 330, y: GROUND - 300, duration: 1.2, ease: 'power2.out' }, finale)
  spin(finale, 0.4, 4, 0.5, 1.2)
  tl.to(scenery, { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, finale + 0.2)
  for (const f of Object.values(figs)) tl.to(f, { opacity: 0, duration: 0.8, ease: 'power2.inOut' }, finale + 0.1)
  tl.to(hero, { w: 1, duration: 1.8, ease: 'power3.inOut' }, finale + 0.15)
  tl.to(ball, { lift: 1, duration: 1.2, ease: 'power2.inOut' }, finale + 0.2)
  morph(finale + 1.1, 'futsal', BALL_R + 2)
  tl.addLabel('end', finale + 1.95)

  return tl
}
