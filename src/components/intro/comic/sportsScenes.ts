import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { actor, freeze } from './actor'
import { frameAt, impact, ringArena, ringPoint, whipIn, whipOut, type SceneCtx } from './kit'
import { HAND_RUN, HAND_RUN_W, HAND_THROW, HAND_THROW_W, SHOT, SHOT_W } from './poses'

/*
 * Handebol e basquete, no ginásio redondo. Nenhum desenho traz a bola: é sempre a mesma bola 3D,
 * na mão, no ar e no gol.
 */

export interface HandArt {
  bg: Texture
  /** corrida com a bola na mão: 8 quadros */
  run: Texture[]
  /** arremesso: 12 quadros (1-4 impulso e salto, 4-8 armado com a câmera girando, 9 braço vindo, 10 soltou, 11-12 queda) */
  poses: Texture[]
}

/** 03 · Handebol: corre com a bola, salta, o tempo para e arremessa no gol. */
export function buildHandebol(ctx: SceneCtx, a: HandArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const narrow = stage.camera.aspect < 1
  const R = 0.17
  const FLOOR_V = 0.585
  const { bgH } = ringArena(stage, a.bg, ox, FLOOR_V, [[0, 0.27, 0.42], [0.335, 0.34, 0.46], [1, 0.27, 0.34]])
  const goal = ringPoint(ox, bgH, FLOOR_V, 0.86, 0.5, 1.5)
  const X0 = ox - 6.6
  const RN = actor(stage, a.run, HAND_RUN, HAND_RUN_W, { x: X0, z: 0 })
  const P = actor(stage, a.poses, HAND_THROW, HAND_THROW_W, { x: X0, z: 0 })

  tl.call(() => ctx.fx.caption({ n: '03', sport: 'Handebol', move: 'arremesso' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: X0 + 1, ty: 1.4, tz: 0, yaw: 12, pitch: 2, dist: 6.8, roll: -2, fov: 32 })
  tl.set(ball, { visible: true, r: R, skinA: skinIndex('handebol'), skinB: skinIndex('handebol'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 0, y: 0.6, z: 0 }, 0)

  // ───── corrida: bola na mão em todos os quadros ─────
  const RUN = 0.8
  tl.set(RN.sprite.pos, { opacity: 1 }, 0)
  tl.set(P.sprite.pos, { opacity: 0 }, 0)
  for (let k = 0; k < 8; k++) {
    RN.show(tl, k, k * 0.1)
    RN.hold(tl, k, k * 0.1, R)
  }
  tl.fromTo(RN.hip, { x: X0 }, { x: ox - 2.6, duration: RUN, ease: 'none', immediateRender: false, onUpdate: RN.place }, 0)

  // ───── impulso e salto ─────
  const ARM = 1.36
  const J = { x: ox - 1.3, y: 1.95, z: 0 }
  tl.set(RN.sprite.pos, { opacity: 0 }, RUN)
  tl.set(P.sprite.pos, { opacity: 1 }, RUN)
  ;[0, 0.12, 0.24, 0.38].forEach((t, i) => {
    P.show(tl, i, RUN + t, i > 1)
    P.hold(tl, i, RUN + t, R)
  })
  tl.fromTo(P.hip, { x: ox - 2.6 }, { x: J.x, duration: ARM - RUN, ease: 'power1.out', immediateRender: false, onUpdate: P.place }, RUN)
  tl.fromTo(P.hip, { y: 1.25 }, { y: J.y, duration: ARM - RUN - 0.24, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, RUN + 0.24)
  tl.to(rig, { tx: J.x + 0.2, yaw: -6, roll: 0, duration: ARM - 0.2, ease: 'sine.inOut' }, 0.2)
  tl.to(rig, { ty: 2.1, pitch: -3, dist: 6.3, duration: ARM - 0.85, ease: 'sine.inOut' }, 0.85)

  // ───── armado no alto: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  const THROW = freeze(tl, stage, P, [3, 4, 5, 6, 5, 4], ARM, SPIN, R)
  tl.to(P.hip, { y: J.y + 0.1, duration: SPIN, ease: 'none', onUpdate: P.place }, ARM)
  tl.to(rig, { yaw: 54, pitch: -8, dist: 5.6, ty: 2.2, roll: 4, duration: SPIN * 0.58, ease: 'sine.inOut' }, ARM)
  tl.to(rig, { yaw: 4, pitch: -4, roll: 0, duration: SPIN * 0.42, ease: 'sine.in' }, ARM + SPIN * 0.58)

  // ───── o braço vem, solta e a bola vai ao gol ─────
  P.show(tl, 8, THROW, true)
  P.hold(tl, 8, THROW, R)
  const REL = THROW + 0.09
  P.show(tl, 9, REL, true)
  const from = P.point(9, { x: J.x, y: J.y + 0.1, z: 0 })
  tl.set(stage.glue, { w: 0 }, REL)
  tl.set(ball, from, REL)
  tl.set(ball.spin, { x: 0, y: 4, z: -16 }, REL)
  impact(ctx, tl, REL, { ...from, text: '', squashDeg: 0, squash: 0.25, shake: 0.1, quiet: true })
  const FLY = 0.7
  tl.to(ball, { x: goal.x, z: goal.z, duration: FLY, ease: 'sine.in' }, REL)
  tl.to(ball, { y: goal.y, duration: FLY, ease: 'sine.out' }, REL)
  // longe ela sumiria: cresce um pouco no caminho
  tl.to(ball, { r: 0.42, duration: FLY, ease: 'power1.in' }, REL)
  tl.to(P.hip, { y: 1.0, duration: 0.34, ease: 'power2.in', onUpdate: P.place }, REL + 0.04)
  P.show(tl, 10, REL + 0.24, true)
  P.show(tl, 11, REL + 0.4)
  tl.to(rig, { tx: ox + (narrow ? 12.5 : 9.2), ty: 2.6, yaw: -36, pitch: 1, dist: narrow ? 12 : 10.5, fov: 36, duration: FLY, ease: 'sine.inOut' }, REL)
  impact(ctx, tl, REL + FLY, { ...goal, text: 'GOL!', squashDeg: 0, squash: 0.4, shake: 0.2 })
  tl.to(ball, { y: 0.5, duration: 0.4, ease: 'bounce.out' }, REL + FLY + 0.06)

  const end = REL + FLY + 0.65
  whipOut(ctx, tl, end - 0.22, 1)
  tl.addLabel('fim', end)
  return tl
}

export interface BasketArt {
  bg: Texture
  /** arremesso: 12 quadros (1-4 junta e sobe, 5-9 no alto com a câmera girando, 10 soltou, 11-12 queda) */
  poses: Texture[]
  /** drible sem a bola desenhada (8 quadros): a bola 3D quica */
  dribble: Texture[]
  /** a cesta inteira (tabela, aro, rede e coluna) e só a frente do aro com a rede */
  hoop: Texture
  hoopFront: Texture
}

/**
 * 05 · Basquete: recebe o passe, quica, salta, o tempo para e a bola cai dentro da cesta. A frente do
 * aro é outra camada, na frente da bola, para ela passar por dentro.
 */
export function buildBasquete(ctx: SceneCtx, a: BasketArt) {
  const { stage, ox } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  const R = 0.2
  const HOOP_W = 3.41
  const hoopX = ox + 2.0
  const rim = { x: hoopX + (0.173 - 0.5) * HOOP_W, y: 0.704 * HOOP_W * 1.5, z: 0.08 }
  ringArena(stage, a.bg, ox, 0.58, [[0, 0.27, 0.42], [0.335, 0.36, 0.465], [1, 0.3, 0.445]])
  const back = stage.addSprite([a.hoop], { w: HOOP_W, x: hoopX, y: 0, z: -0.4, anchor: 'bottom', renderOrder: 3 })
  // as duas camadas no mesmo plano (não se separam quando a câmera passa por baixo);
  // a da frente ignora a profundidade e fica sobre a bola pela ordem de desenho
  const front = stage.addSprite([a.hoopFront], { w: HOOP_W, x: hoopX, y: 0, z: -0.4, anchor: 'bottom', renderOrder: 6 })
  front.mat.depthTest = false
  const X0 = ox - 4.6
  const XS = ox - 3.9
  const P = actor(stage, a.poses, SHOT, SHOT_W, { x: XS, z: 0 })

  whipIn(ctx, tl, 0, { tx: X0 + 0.2, ty: 1.7, tz: 0, yaw: -14, pitch: 2, dist: 7.2, roll: 0, fov: 32 })
  tl.set([back.pos, front.pos], { y: 0, rot: 0, scale: 1 }, 0)
  // no giro de entrada as duas camadas do aro se separam: a da frente entra depois
  tl.set(front.pos, { opacity: 0 }, 0)
  tl.to(front.pos, { opacity: 1, duration: 0.2 }, 0.6)
  tl.call(() => ctx.fx.caption({ n: '05', sport: 'Basquete', move: 'drible e arremesso' }), [], 0)
  tl.call(() => {
    stage.ballOrder = 5.5
  }, [], 0)
  // drible: a bola 3D quica de verdade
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
  tl.set(P.sprite.pos, { opacity: 0 }, 0)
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
  tl.to(rig, { tx: XS + 0.6, ty: 1.75, yaw: -8, dist: 6.8, duration: 1.4, ease: 'power2.inOut' }, 0.3)
  // a bola nas duas mãos, no primeiro quadro do arremesso
  const gather = () => P.point(0, { x: XS, z: 0 })
  const mix = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })
  const drib = { s: 0 }
  tl.set(ball.spin, { x: -6, y: 0, z: 0 }, D0)
  tl.fromTo(
    drib,
    { s: 0 },
    {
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
        const sq = Math.max(0, 1 - Math.abs(q - 2.5) / 0.12) * 0.25
        ball.x = p.x
        ball.y = p.y
        ball.z = 0.02
        ball.squash = sq
      },
    },
    D0,
  )

  // ───── junta, agacha e salta com a bola nas mãos ─────
  tl.set(P.sprite.pos, { opacity: 1 }, G)
  tl.set(D.pos, { opacity: 0 }, G)
  tl.set(ball, { r: R, squash: 0 }, G)
  const SET = G + 0.56
  ;[0, 0.12, 0.26, 0.38].forEach((t, i) => {
    P.show(tl, i, G + t, i > 2)
    P.hold(tl, i, G + t, R)
  })
  const J = { x: XS + 0.15, y: 2.05, z: 0 }
  tl.fromTo(P.hip, { x: XS }, { x: J.x, duration: SET - G, ease: 'none', immediateRender: false, onUpdate: P.place }, G)
  tl.fromTo(P.hip, { y: 1.4 }, { y: J.y, duration: SET - G - 0.38 + 0.1, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, G + 0.38)
  tl.to(rig, { tx: XS + 0.3, ty: 2.5, yaw: -2, pitch: -3, dist: 6, duration: SET - G, ease: 'power2.in' }, G)

  // ───── bola no alto: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.1
  const OUT = freeze(tl, stage, P, [4, 5, 6, 7, 8, 7, 6, 5], SET, SPIN, R)
  tl.to(P.hip, { y: J.y + 0.1, duration: SPIN - 0.1, ease: 'none', onUpdate: P.place }, SET + 0.1)
  tl.to(rig, { yaw: 62, pitch: -10, dist: 5.6, roll: 4, duration: SPIN * 0.58, ease: 'sine.inOut' }, SET)
  tl.to(rig, { yaw: 4, pitch: -4, roll: 0, duration: SPIN * 0.42, ease: 'sine.in' }, SET + SPIN * 0.58)

  // ───── solta: voa em arco até o aro ─────
  P.show(tl, 9, OUT, true)
  const rel = P.point(9, { x: J.x, y: J.y + 0.1, z: 0 })
  tl.set(stage.glue, { w: 0 }, OUT)
  tl.set(ball, rel, OUT)
  tl.set(ball.spin, { x: 0, y: 0, z: 7 }, OUT)
  const FLY = 1.05
  const top = { x: rim.x, y: rim.y + R * 1.1, z: rim.z }
  const arc = { t: 0, x0: rel.x, y0: rel.y, z0: rel.z }
  tl.fromTo(
    arc,
    { t: 0 },
    {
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
    },
    OUT + 0.02,
  )
  // ele desce e fica olhando
  tl.to(P.hip, { y: 1.3, duration: 0.36, ease: 'power2.in', onUpdate: P.place }, OUT + 0.1)
  P.show(tl, 10, OUT + 0.3, true)
  P.show(tl, 11, OUT + 0.46)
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
  tl.call(() => ctx.fx.pow('CHUÁ!', rim.x - 0.9, rim.y + 0.9, rim.z), [], IN + 0.12)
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
  tl.fromTo(
    fall,
    { t: 0 },
    {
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
    },
    DROP,
  )
  tl.to(rig, { yaw: 0, pitch: 0, roll: 0, dist: 3.2, fov: 34, duration: DUR, ease: 'power2.inOut' }, DROP)
  tl.call(() => ctx.fx.caption(null), [], DROP)
  const end = DROP + DUR
  tl.addLabel('fim', end)
  return tl
}
