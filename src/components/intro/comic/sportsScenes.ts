import { gsap } from 'gsap'
import type { Texture } from 'three'
import { skinIndex } from '../ballShader'
import { actor, freeze, release } from './actor'
import { impact, ringArena, ringPoint, whipIn, whipOut, type SceneCtx } from './kit'
import { DRIBBLE16, DRIBBLE16_W, HAND_RUN16, HAND_RUN16_W, HAND_THROW16, HAND_THROW16_W, HAND_TURN, SHOT16, SHOT16_W, SHOT_TURN } from './poses16'

/*
 * Handebol e basquete, no ginásio redondo. Nenhum desenho traz a bola: é sempre a mesma bola 3D,
 * na mão, no ar e no gol.
 */

export interface HandArt {
  bg: Texture
  /** corrida com a bola na mão: 16 quadros */
  run: Texture[]
  /** arremesso: 16 ângulos da pose armada + 16 (1-8 impulso e salto, 9-11 braço vindo, 12 soltou, 13-16 queda) */
  poses: Texture[]
  /** dedos na frente da bola */
  runFront: Texture[]
  posesFront: Texture[]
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
  const RN = actor(stage, a.run, HAND_RUN16, HAND_RUN16_W, { x: X0, z: 0 }, 5, a.runFront)
  const P = actor(stage, a.poses, [...HAND_TURN, ...HAND_THROW16], HAND_THROW16_W, { x: X0, z: 0 }, 5, a.posesFront)

  tl.call(() => ctx.fx.caption({ n: '03', sport: 'Handebol', move: 'arremesso' }), [], 0)
  tl.call(() => void (stage.ballOrder = 10), [], 0)
  whipIn(ctx, tl, 0, { tx: X0 + 1, ty: 1.4, tz: 0, yaw: 12, pitch: 2, dist: 6.8, roll: -2, fov: 32 })
  tl.set(ball, { visible: true, r: R, skinA: skinIndex('handebol'), skinB: skinIndex('handebol'), mix: 0, squash: 0, dent: 0 }, 0)
  tl.set(ball.spin, { x: 0, y: 0.6, z: 0 }, 0)

  // ───── corrida: bola na mão em todos os quadros ─────
  const RUN = 0.8
  tl.set(RN.sprite.pos, { opacity: 1 }, 0)
  tl.set(P.sprite.pos, { opacity: 0 }, 0)
  // o quadril corre na mesma altura e os pés é que saem do chão
  tl.set(RN.hip, { y: 0.87 }, 0)
  for (let k = 0; k < 16; k++) {
    RN.show(tl, k, k * 0.05, true)
    RN.hold(tl, k, k * 0.05)
  }
  tl.fromTo(RN.hip, { x: X0 }, { x: ox - 2.6, duration: RUN, ease: 'none', immediateRender: false, onUpdate: RN.place }, 0)

  // ───── impulso e salto ─────
  const ARM = 1.36
  const J = { x: ox - 1.3, y: 1.95, z: 0 }
  tl.set(RN.sprite.pos, { opacity: 0 }, RUN)
  tl.set(P.sprite.pos, { opacity: 1 }, RUN)
  const M = 16
  const STEP = (ARM - RUN) / 8
  for (let k = 0; k < 8; k++) {
    P.show(tl, M + k, RUN + k * STEP, k > 2)
    P.hold(tl, M + k, RUN + k * STEP)
  }
  tl.fromTo(P.hip, { x: ox - 2.6 }, { x: J.x, duration: ARM - RUN, ease: 'power1.out', immediateRender: false, onUpdate: P.place }, RUN)
  tl.fromTo(P.hip, { y: 1.02 }, { y: J.y, duration: 5 * STEP, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, RUN + 3 * STEP)
  tl.to(rig, { tx: J.x + 0.2, yaw: -6, roll: 0, duration: ARM - 0.2, ease: 'sine.inOut' }, 0.2)
  tl.to(rig, { ty: 2.1, pitch: -3, dist: 6.3, duration: ARM - 0.85, ease: 'sine.inOut' }, 0.85)

  // ───── armado no alto: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.0
  const THROW = freeze(tl, stage, P, 0, ARM, SPIN, 0.58)
  tl.to(P.hip, { y: J.y + 0.1, duration: SPIN, ease: 'none', onUpdate: P.place }, ARM)
  tl.to(rig, { yaw: 54, pitch: -8, dist: 5.6, ty: 2.2, roll: 4, duration: SPIN * 0.58, ease: 'sine.inOut' }, ARM)
  tl.to(rig, { yaw: 4, pitch: -4, roll: 0, duration: SPIN * 0.42, ease: 'sine.in' }, ARM + SPIN * 0.58)

  // ───── o braço vem, solta e a bola vai ao gol ─────
  for (let k = 0; k < 3; k++) {
    P.show(tl, M + 8 + k, THROW + k * 0.05, true)
    // a mão empurra cada vez mais
    P.hold(tl, M + 8 + k, THROW + k * 0.05, 0.2 + k * 0.08)
  }
  const REL = THROW + 0.15
  P.show(tl, M + 11, REL, true)
  const from = P.point(M + 11, { x: J.x, y: J.y + 0.1, z: 0 })
  release(tl, stage, REL)
  tl.set(ball, from, REL)
  tl.set(ball.spin, { x: 0, y: 4, z: -16 }, REL)
  impact(ctx, tl, REL, { ...from, text: '', squashDeg: 188, squash: 0.25, shake: 0.1, quiet: true })
  const FLY = 0.7
  tl.to(ball, { x: goal.x, z: goal.z, duration: FLY, ease: 'sine.in' }, REL)
  tl.to(ball, { y: goal.y, duration: FLY, ease: 'sine.out' }, REL)
  // a mesma bola da mão: a perspectiva já a diminui (cresce um pouco, para não sumir na rede)
  tl.to(ball, { r: R * 2, duration: FLY, ease: 'power1.in' }, REL)
  tl.to(P.hip, { y: 0.97, duration: 0.32, ease: 'power2.in', onUpdate: P.place }, REL + 0.02)
  P.show(tl, M + 12, REL + 0.08, true)
  P.show(tl, M + 13, REL + 0.2, true)
  P.show(tl, M + 14, REL + 0.34)
  P.show(tl, M + 15, REL + 0.46)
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
  /** arremesso: 12 quadros (5-9 no alto com a câmera girando) + 16 (1-9 junta e sobe, 10 soltou, 11-16 queda) */
  poses: Texture[]
  /** drible sem a bola desenhada (16 quadros): a bola 3D quica */
  dribble: Texture[]
  /** dedos na frente da bola */
  posesFront: Texture[]
  dribbleFront: Texture[]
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
  const P = actor(stage, a.poses, [...SHOT_TURN, ...SHOT16], SHOT16_W, { x: XS, z: 0 }, 5, a.posesFront)

  whipIn(ctx, tl, 0, { tx: X0 + 0.2, ty: 1.7, tz: 0, yaw: -14, pitch: 2, dist: 7.2, roll: 0, fov: 32 })
  tl.set([back.pos, front.pos], { y: 0, rot: 0, scale: 1 }, 0)
  // no giro de entrada as duas camadas do aro se separam: a da frente entra depois
  tl.set(front.pos, { opacity: 0 }, 0)
  tl.to(front.pos, { opacity: 1, duration: 0.2 }, 0.6)
  tl.call(() => ctx.fx.caption({ n: '05', sport: 'Basquete', move: 'drible e arremesso' }), [], 0)
  tl.call(() => {
    stage.ballOrder = 5.5
  }, [], 0)
  // drible: 16 desenhos por quique, com o quadril sempre na mesma altura
  const HIPD = 1.08
  const D = actor(stage, a.dribble, DRIBBLE16, DRIBBLE16_W, { x: X0, z: 0 }, 5, a.dribbleFront)
  D.hip.y = HIPD
  tl.set(D.hip, { x: X0, y: HIPD }, 0)
  tl.set(D.sprite.pos, { opacity: 1 }, 0)
  tl.set(P.sprite.pos, { opacity: 0 }, 0)
  const RB = 0.21
  const hand = (i: number) => D.point(i, { x: D.hip.x, y: HIPD, z: 0 }, rig.yaw)

  // o passe vem da frente dele (da direita, do lado da cesta) e a mão sobe para receber
  const CATCH = 0.55
  ;[12, 13, 14, 15].forEach((i, k) => D.show(tl, i, k * 0.14, true))
  tl.set(ball, { x: X0 + 5.5, y: 2.4, z: 0.6, r: RB, visible: true, skinA: skinIndex('basquete'), skinB: skinIndex('basquete'), mix: 0, squash: 0, squashDeg: 90, dent: 0 }, 0)
  tl.set(ball.spin, { x: 0, y: 0, z: -9 }, 0)
  const h0 = D.point(0, { x: X0, y: HIPD, z: 0 }, -13)
  tl.to(ball, { x: h0.x, z: h0.z, duration: CATCH, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 2.9, duration: CATCH * 0.45, ease: 'power1.out' }, { y: h0.y, duration: CATCH * 0.55, ease: 'power1.in' }] }, 0)

  // dois quiques andando até o lugar do arremesso. A bola fica colada na mão do desenho que está
  // na tela, só solta embaixo, bate no chão e volta para a mão (o 11º desenho abaixa a mão na subida e fica de fora)
  const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15]
  const CYCLE = 0.64
  const SLOT = CYCLE / ORDER.length
  const LET = 6
  const FLOOR = 7.1
  const BACK = 10
  const D0 = CATCH
  const G = D0 + 2 * CYCLE
  for (let c = 0; c < 2; c++) ORDER.forEach((i, k) => D.show(tl, i, D0 + c * CYCLE + k * SLOT, true))
  tl.to(D.hip, { x: XS, duration: 2 * CYCLE, ease: 'none', onUpdate: D.place }, D0)
  tl.to(rig, { tx: XS + 0.6, ty: 1.75, yaw: -8, dist: 6.8, duration: 1.6, ease: 'power2.inOut' }, 0.3)
  const drib = { k: 0 }
  tl.set(ball.spin, { x: -6, y: 0, z: 0 }, D0)
  tl.fromTo(
    drib,
    { k: 0 },
    {
      k: 2 * ORDER.length - 0.001,
      duration: 2 * CYCLE,
      ease: 'none',
      immediateRender: false,
      onUpdate: () => {
        const q = drib.k % ORDER.length
        let p = hand(ORDER[Math.floor(q)])
        if (q >= LET && q < BACK) {
          const low = hand(ORDER[LET - 1])
          const up = hand(ORDER[BACK])
          const x = low.x + ((up.x - low.x) * (q - LET)) / (BACK - LET)
          const d = (q - LET) / (FLOOR - LET)
          const e = 1 - (q - FLOOR) / (BACK - FLOOR)
          p = { x, y: q < FLOOR ? low.y + (RB - low.y) * d * d : RB + (up.y - RB) * (1 - e * e), z: low.z }
        }
        ball.x = p.x
        ball.y = p.y
        ball.z = p.z
        // achata na palma quando a mão empurra e recebe, e no chão quando bate
        const floor = Math.max(0, 1 - Math.abs(q - FLOOR) / 0.6)
        const palm = q < LET ? 0.12 + 0.22 * Math.sin((Math.PI * q) / LET) : q < BACK ? 0 : 0.34 - 0.05 * (q - BACK)
        ball.squashDeg = floor ? 270 : (DRIBBLE16[ORDER[Math.floor(q)]].d ?? 90)
        ball.dent = floor ? floor * 0.42 : palm
      },
    },
    D0,
  )

  // ───── junta, agacha e salta com a bola nas mãos ─────
  tl.set(P.sprite.pos, { opacity: 1 }, G)
  tl.set(D.sprite.pos, { opacity: 0 }, G)
  tl.set(ball, { r: R, squash: 0, dent: 0 }, G)
  const SET = G + 0.56
  const M = 16
  for (let k = 0; k < 8; k++) {
    P.show(tl, M + k, G + k * 0.07, k > 4)
    P.hold(tl, M + k, G + k * 0.07)
  }
  const J = { x: XS + 0.15, y: 2.05, z: 0 }
  tl.fromTo(P.hip, { x: XS }, { x: J.x, duration: SET - G, ease: 'none', immediateRender: false, onUpdate: P.place }, G)
  tl.fromTo(P.hip, { y: 1.05 }, { y: J.y, duration: 0.31, ease: 'power2.out', immediateRender: false, onUpdate: P.place }, G + 0.35)
  tl.to(rig, { tx: XS + 0.3, ty: 2.5, yaw: -2, pitch: -3, dist: 6, duration: SET - G, ease: 'power2.in' }, G)

  // ───── bola no alto: o tempo para e a câmera dá a volta ─────
  const SPIN = 1.1
  const OUT = freeze(tl, stage, P, 0, SET, SPIN, 0.58)
  P.show(tl, M + 8, OUT - 0.05, true)
  P.hold(tl, M + 8, OUT - 0.05)
  tl.to(P.hip, { y: J.y + 0.1, duration: SPIN - 0.1, ease: 'none', onUpdate: P.place }, SET + 0.1)
  tl.to(rig, { yaw: 62, pitch: -10, dist: 5.6, roll: 4, duration: SPIN * 0.58, ease: 'sine.inOut' }, SET)
  tl.to(rig, { yaw: 4, pitch: -4, roll: 0, duration: SPIN * 0.42, ease: 'sine.in' }, SET + SPIN * 0.58)

  // ───── solta: voa em arco até o aro ─────
  P.show(tl, M + 9, OUT, true)
  const rel = P.point(M + 9, { x: J.x, y: J.y + 0.1, z: 0 })
  release(tl, stage, OUT)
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
  tl.to(P.hip, { y: 1.02, duration: 0.36, ease: 'power2.in', onUpdate: P.place }, OUT + 0.06)
  ;[0.08, 0.17, 0.28].forEach((t, i) => P.show(tl, M + 10 + i, OUT + t, true))
  ;[0.42, 0.52, 0.64].forEach((t, i) => P.show(tl, M + 13 + i, OUT + t))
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
