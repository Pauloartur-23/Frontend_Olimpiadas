import { gsap } from 'gsap'
import { CanvasTexture, type Texture } from 'three'
import { skinIndex } from '../ballShader'
import type { Sprite } from './ComicStage'
import { frameAt, glueBall, impact, moveGlue, slowmo, whipIn, whipOut, type SceneCtx } from './kit'

/*
 * Cenas de "fundo chapado": o ginásio é uma ilustração em perspectiva e os atletas são
 * sequências de quadros coladas por cima, no tamanho certo para a distância (u da
 * esquerda e f de cima, em frações da imagem do fundo). A câmera fica de frente e faz
 * zoom e panorâmica; a bola 3D anda nas mesmas coordenadas.
 */

export interface Board {
  ox: number
  W: number
  H: number
  /** x do mundo para u (0 a 1, da esquerda) */
  x: (u: number) => number
  /** y do mundo do chão na linha f (0 a 1, de cima) */
  y: (f: number) => number
  /** unidades do mundo por metro na linha f */
  k: (f: number) => number
}

/**
 * horizon = linha do horizonte (f); refF = uma linha do chão de largura conhecida;
 * refMeters = quantos metros cabem na largura toda da imagem nessa linha.
 */
export function flatBoard(ctx: SceneCtx, bg: Texture, W: number, horizon: number, refF: number, refMeters: number): Board {
  const { stage, ox } = ctx
  const img = bg.image as { width: number; height: number }
  const H = W * (img.height / img.width)
  stage.addSprite([bg], { w: W, x: ox, y: 0, z: 0, renderOrder: 0 })
  const kRef = W / refMeters
  return {
    ox,
    W,
    H,
    x: (u) => ox + (u - 0.5) * W,
    y: (f) => (0.5 - f) * H,
    k: (f) => (kRef * (f - horizon)) / (refF - horizon),
  }
}

export interface Seq {
  sprite: Sprite
  /** linha do chão em que a largura do sprite foi medida */
  fRef: number
}

/**
 * Sequência de quadros de um atleta. standPx = altura do corpo em pé, em px do quadro;
 * frameW = largura do quadro em px; meters = altura real.
 */
export function seq(ctx: SceneCtx, b: Board, frames: Texture[], frameW: number, standPx: number, fRef: number, order: number, meters = 1.75): Seq {
  const w = (frameW / standPx) * meters * b.k(fRef)
  const sprite = ctx.stage.addSprite(frames, { w, x: 0, y: 0, z: 0.02 + order * 0.001, anchor: 'bottom', renderOrder: order })
  // já nasce na estação do esporte: em x = 0 ele apareceria na cena do futsal
  sprite.pos.x = b.x(0.5)
  sprite.pos.y = b.y(fRef)
  return { sprite, fRef }
}

/** Põe (ou leva, com dur) o atleta no ponto (u, f) do chão, tirado `liftM` metros do chão. */
export function put(tl: gsap.core.Timeline, b: Board, s: Seq, at: number, u: number, f: number, liftM = 0, dur = 0, ease = 'none') {
  const v = { x: b.x(u), y: b.y(f) + liftM * b.k(f), scale: b.k(f) / b.k(s.fRef) }
  if (dur > 0) tl.to(s.sprite.pos, { ...v, duration: dur, ease }, at)
  else tl.set(s.sprite.pos, v, at)
}

/** Bola nas coordenadas do fundo: (u, f) é o ponto do chão embaixo dela e h a altura em metros. */
export function flatBall(ctx: SceneCtx, b: Board, radiusM: number, boost = 1.5) {
  const ball = ctx.stage.ball
  // s = aumento extra (bola longe que precisa continuar legível)
  const p = { u: 0.5, f: 0.6, h: 1, s: 1 }
  const sync = () => {
    const k = b.k(p.f)
    ball.r = radiusM * k * boost * p.s
    ball.x = b.x(p.u)
    ball.y = b.y(p.f) + p.h * k + ball.r
    ball.z = 0.2
  }
  /** voo de onde a bola está até (u, f, h), com um arco de `apex` metros acima da reta */
  const fly = (tl: gsap.core.Timeline, at: number, dur: number, u: number, f: number, h: number, apex = 0, ease = 'none') => {
    tl.to(p, { u, f, duration: dur, ease, onUpdate: sync }, at)
    if (apex > 0) {
      const mid = { h: 0 }
      tl.to(p, {
        duration: dur,
        ease: 'none',
        onStart() {
          mid.h = p.h
        },
        onUpdate() {
          const t = this.progress()
          p.h = mid.h + (h - mid.h) * t + 4 * apex * t * (1 - t)
          sync()
        },
      }, at)
    } else tl.to(p, { h, duration: dur, ease, onUpdate: sync }, at)
  }
  /** a bola continua de onde a cola deixou (lê a posição atual do mundo) */
  const fromWorld = (f: number) => {
    const k = b.k(f)
    p.f = f
    p.u = (ball.x - b.ox) / b.W + 0.5
    p.h = (ball.y - ball.r - b.y(f)) / k
  }
  return { p, sync, fly, fromWorld }
}

export interface VoleiArt {
  bg: Texture
  net: Texture
  /** levantadora: 8 quadros */
  setter: Texture[]
  /** atacante: 8 quadros + a passada (9º) */
  spiker: Texture[]
}

/** 02 · Vôlei: a levantadora levanta, a atacante vem de trás, salta e bate por cima da rede. */
export function buildVolei(ctx: SceneCtx, a: VoleiArt) {
  const { stage } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  // câmera atrás da linha de fundo: a linha de fundo de perto ocupa a largura toda (9 m)
  const b = flatBoard(ctx, a.bg, 16, 0.33, 0.83, 9)
  const NET_F = 0.58
  const net = stage.addSprite([a.net], { w: 10, x: b.x(0.5), y: b.y(NET_F), z: 0.01, anchor: 'bottom', renderOrder: 4 })
  const setter = seq(ctx, b, a.setter, 245, 409, 0.63, 5)
  const spiker = seq(ctx, b, a.spiker, 239, 339, 0.72, 6)
  const fb = flatBall(ctx, b, 0.105)

  // mãos da levantadora (quadros 3 a 6) e a mão da atacante na batida (quadro 6)
  const SET = [
    { u: 0.51, v: 0.87 },
    { u: 0.46, v: 0.86 },
    { u: 0.61, v: 0.9 },
    { u: 0.56, v: 0.96 },
  ]
  const HAND = { u: 0.8, v: 0.95 }

  tl.call(() => {
    stage.shadowOn = false
    stage.widen = 0.35
    stage.ballOrder = 10
    ctx.fx.caption({ n: '02', sport: 'Vôlei', move: 'levantamento e cortada' })
  }, [], 0)
  tl.set(net.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.set(ball, { visible: true, skinA: skinIndex('volei'), skinB: skinIndex('volei'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: -6, y: 1, z: 0 }, 0)
  tl.set(fb.p, { u: 0.9, f: 0.72, h: 4.2, s: 1 }, 0)
  tl.call(fb.sync, [], 0)
  // tela em pé: começa na atacante, que vem do canto, e acompanha a corrida dela
  const narrow = stage.camera.aspect < 1
  whipIn(ctx, tl, 0, { tx: b.x(narrow ? 0.3 : 0.45), ty: b.y(0.64) + 1.2, tz: 0, yaw: 2, pitch: 0, dist: 11, roll: 0, fov: 32 })
  // no celular a câmera se afasta para caber as duas no levantamento
  tl.to(rig, { tx: b.x(narrow ? 0.52 : 0.5), ty: b.y(0.66) + (narrow ? 1.7 : 2.1), dist: narrow ? 12.5 : 9.5, yaw: -3, duration: 1.0, ease: 'sine.inOut' }, 0.45)

  // levantadora parada perto da rede
  put(tl, b, setter, 0, 0.66, 0.63)
  ;[0, 0.55, 0.8, 1.0, 1.15, 1.3, 1.55, 1.85].forEach((t, i) => frameAt(tl, stage, setter.sprite, t, i))

  // a bola vem do passe e cai nas mãos dela
  fb.fly(tl, 0.05, 0.75, 0.68, 0.63, 2.4, 0.6, 'power1.in')
  glueBall(tl, stage, setter.sprite, SET[0].u, SET[0].v, 0.92, 1.32, 0.12)
  moveGlue(tl, stage, SET[1].u, SET[1].v, 1.0)
  moveGlue(tl, stage, SET[2].u, SET[2].v, 1.15)
  moveGlue(tl, stage, SET[3].u, SET[3].v, 1.3)
  tl.set(ball.spin, { x: -2, y: 0.5, z: 0 }, 0.92)

  // atacante: corrida de trás, passadas, braços para trás, salto, batida
  const HIT = 2.05
  put(tl, b, spiker, 0, 0.25, 0.93)
  // passadas a cada 0,11 s (antes 0,17: parecia travado)
  const runSteps: number[][] = []
  const CYCLE = [0, 8, 1, 8]
  for (let k = 0, t = 0; t < 1.2; k++, t += 0.11) runSteps.push([t, CYCLE[k % 4]])
  ;[
    ...runSteps,
    [1.22, 2],
    [1.55, 3],
    [1.72, 4],
    [HIT, 5],
    [HIT + 0.14, 6],
    [HIT + 0.42, 7],
  ].forEach(([t, i]) => frameAt(tl, stage, spiker.sprite, t, i))
  put(tl, b, spiker, 0, 0.4, 0.73, 0, 1.22, 'power1.in')
  put(tl, b, spiker, 1.55, 0.42, 0.725, 1.0, HIT - 1.55, 'power2.out')
  put(tl, b, spiker, HIT + 0.12, 0.43, 0.72, 0, 0.3, 'power2.in')

  // o levantamento: sobe e cai na mão dela
  tl.call(() => fb.fromWorld(0.66), [], 1.33)
  // a mão dela na batida, em coordenadas da bola (ela está em u 0,42, f 0,725, 1 m no ar)
  const kS = b.k(0.725)
  const hand = { u: 0.42 + ((HAND.u - 0.5) * (239 / 339) * 1.75 * kS) / b.W, h: HAND.v * (416 / 339) * 1.75 + 1.0 }
  fb.fly(tl, 1.34, HIT - 1.34, hand.u, 0.722, hand.h, 0.8)
  tl.to(rig, { tx: b.x(0.45), ty: b.y(0.72) + 3.2, dist: 5.4, yaw: 5, roll: -3, duration: HIT - 1.5, ease: 'power2.in' }, 1.5)

  // a batida: a bola passa por cima da rede e cai na quadra do outro lado
  slowmo(ctx, tl, HIT - 0.05, 0.45, 0.15)
  tl.set(ball.spin, { x: -16, y: 0, z: 0 }, HIT)
  impact(ctx, tl, HIT, { x: b.x(0.46), y: b.y(0.72) + 3.4, z: 0.3, text: 'PÁ!', squashDeg: 300, squash: 0.4 })
  // passa por cima da faixa da rede e só então fica atrás dela; cai no fundo da quadra
  // do outro lado, longe da levantadora
  const OVER = HIT + 0.16
  tl.to(fb.p, { u: 0.47, f: NET_F - 0.003, h: 3.3, duration: OVER - HIT - 0.01, ease: 'none', onUpdate: fb.sync }, HIT + 0.01)
  tl.call(() => { stage.ballOrder = 3.5 }, [], OVER)
  const LAND = OVER + 0.16
  tl.to(fb.p, { u: 0.49, f: 0.52, h: 0, duration: LAND - OVER, ease: 'power1.in', onUpdate: fb.sync }, OVER)
  tl.to(rig, { tx: b.x(0.5), ty: b.y(0.56) + 0.6, dist: narrow ? 10 : 8, yaw: 0, roll: 0, duration: 0.45, ease: 'power2.inOut' }, HIT + 0.06)
  impact(ctx, tl, LAND, { x: b.x(0.49), y: b.y(0.52), z: 0.3, text: 'TUM!', squashDeg: 90, squash: 0.45, strength: 0.6, shake: 0.12, quiet: true })
  fb.fly(tl, LAND + 0.02, 0.55, 0.5, 0.45, 0.3, 1.1, 'none')
  tl.set(ball, { visible: false }, LAND + 0.6)

  const end = LAND + 0.55
  whipOut(ctx, tl, end - 0.22)
  tl.call(() => {
    stage.shadowOn = true
    stage.widen = 0.7
    stage.ballOrder = 10
  }, [], end)
  tl.addLabel('fim', end)
  return tl
}

export interface TenisArt {
  bg: Texture
  net: Texture
  /** saque: 8 quadros, sem bola desenhada */
  serve: Texture[]
}

/**
 * 04 · Tênis: saque visto de trás. Ela joga a bola para cima, arma, salta e bate;
 * a bola passa por cima da rede e quica na área de saque do outro lado.
 * Quadros: 1 lançou, 2 braço em cima, 3 armada, 4 raquete atrás, 5 batida,
 * 6 terminando, 7 caindo, 8 pronta.
 */
export function buildTenis(ctx: SceneCtx, a: TenisArt) {
  const { stage } = ctx
  const tl = gsap.timeline()
  const rig = stage.rig
  const ball = stage.ball
  // linha de fundo de perto (f 0,85): a quadra de duplas (10,97 m) ocupa 0,876 da imagem
  const b = flatBoard(ctx, a.bg, 16, 0.06, 0.85, 12.5)
  // celular alto: a arte termina antes da borda de baixo; o laranja da quadra continua por baixo
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 4
  const g = c.getContext('2d')!
  g.fillStyle = 'rgb(252,104,11)'
  g.fillRect(0, 0, 16, 4)
  const floor = new CanvasTexture(c)
  floor.colorSpace = a.bg.colorSpace
  ctx.stage.addSprite([floor], { w: 16, x: b.x(0.5), y: -b.H / 2 - 1.98, z: 0, renderOrder: 0 })
  const NET_F = 0.53
  // a rede passa um pouco das linhas de duplas (12,8 m)
  const net = stage.addSprite([a.net], { w: 12.8 * b.k(NET_F), x: b.x(0.5), y: b.y(NET_F), z: 0.01, anchor: 'bottom', renderOrder: 4 })
  const FW = 276
  const FH = 460
  const STAND = 330
  const P = seq(ctx, b, a.serve, FW, STAND, 0.87, 6)
  const fb = flatBall(ctx, b, 0.04, 1.8)
  const PU = 0.57
  const PF = 0.875
  // ponto (u, v de baixo) do quadro, com ela em (PU, PF), em coordenadas da bola
  const pt = (u: number, v: number, liftM = 0) => {
    const w = (FW / STAND) * 1.75 * b.k(PF)
    return { u: PU + ((u - 0.5) * w) / b.W, f: PF, h: v * (FH / STAND) * 1.75 + liftM }
  }
  const MAO = pt(0.768, 0.739)
  const LIFT = 0.22
  // centro da cabeça da raquete no quadro 5 (a bola encosta por baixo do centro)
  const RAQ = pt(0.71, 0.925, LIFT)

  tl.call(() => {
    stage.shadowOn = false
    stage.widen = 0.35
    stage.ballOrder = 10
    ctx.fx.caption({ n: '04', sport: 'Tênis', move: 'saque' })
  }, [], 0)
  tl.set(net.pos, { x: 0, y: 0, rot: 0 }, 0)
  tl.set(ball, { visible: false, skinA: skinIndex('tenis'), skinB: skinIndex('tenis'), mix: 0, squash: 0 }, 0)
  tl.set(ball.spin, { x: 2, y: 4, z: 0 }, 0)
  whipIn(ctx, tl, 0, { tx: b.x(0.55), ty: b.y(PF) + 2.2, tz: 0, yaw: 3, pitch: 0, dist: 8.2, roll: 0, fov: 32 })

  put(tl, b, P, 0, PU, PF)
  const TOSS = 0.35
  const HIT = 1.45
  ;[
    [0, 7],
    [TOSS, 0],
    [0.68, 1],
    [0.95, 2],
    [1.22, 3],
    [HIT, 4],
    [HIT + 0.12, 5],
    [HIT + 0.42, 6],
    [HIT + 0.75, 7],
  ].forEach(([t, i]) => frameAt(tl, stage, P.sprite, t, i))
  // salta na batida (os quadros 4 a 6 já vêm no ar)
  put(tl, b, P, 1.22, PU, PF, LIFT, 0.2, 'power2.out')
  put(tl, b, P, HIT + 0.3, PU, PF, 0, 0.2, 'power2.in')

  // o lançamento: a bola sai da mão, sobe bem alto e desce até a raquete
  tl.set(fb.p, { u: MAO.u, f: PF - 0.002, h: MAO.h, s: 1 }, TOSS)
  tl.call(fb.sync, [], TOSS)
  tl.set(ball, { visible: true }, TOSS)
  const APEX = RAQ.h + 0.9
  tl.to(fb.p, { u: RAQ.u, duration: HIT - TOSS, ease: 'none', onUpdate: fb.sync }, TOSS)
  // subida e descida de bola jogada (parábola): sem ficar parada no alto
  tl.to(fb.p, { keyframes: [{ h: APEX, duration: 0.58, ease: 'power1.out' }, { h: RAQ.h, duration: HIT - TOSS - 0.58, ease: 'power1.in' }], onUpdate: fb.sync }, TOSS)
  tl.to(rig, { ty: b.y(PF) + 2.5, dist: 8.8, yaw: -3, duration: 0.6, ease: 'sine.inOut' }, TOSS)
  tl.to(rig, { tx: b.x(RAQ.u) - 0.2, ty: b.y(PF) + RAQ.h * b.k(PF) - 0.4, dist: 4.6, yaw: 6, roll: -3, duration: 0.45, ease: 'power2.in' }, HIT - 0.45)

  // a batida: passa raspando por cima da rede e quica do outro lado
  slowmo(ctx, tl, HIT - 0.04, 0.4, 0.15)
  tl.set(ball.spin, { x: -22, y: 3, z: 0 }, HIT)
  impact(ctx, tl, HIT, { x: b.x(RAQ.u), y: b.y(PF) + RAQ.h * b.k(PF), z: 0.3, text: 'PLÁ!', squashDeg: 270, squash: 0.15 })
  const OVER = HIT + 0.26
  // longe ela fica do tamanho de um ponto: cresce no voo para o quique ser visto
  tl.to(fb.p, { s: 2.6, duration: 0.3, ease: 'power1.out' }, HIT + 0.02)
  tl.to(fb.p, { u: 0.47, f: NET_F - 0.004, h: 1.25, duration: OVER - HIT, ease: 'none', onUpdate: fb.sync }, HIT + 0.01)
  tl.call(() => { stage.ballOrder = 3.5 }, [], OVER)
  const BOUNCE = OVER + 0.13
  tl.to(fb.p, { u: 0.44, f: 0.475, h: 0, duration: BOUNCE - OVER, ease: 'power1.in', onUpdate: fb.sync }, OVER)
  tl.to(rig, { tx: b.x(0.5), ty: b.y(0.64) + (stage.camera.aspect < 1 ? 0.9 : 0.4), dist: stage.camera.aspect < 1 ? 8.5 : 10.5, yaw: 0, roll: 0, duration: 0.45, ease: 'power2.inOut' }, HIT + 0.05)
  impact(ctx, tl, BOUNCE, { x: b.x(0.44), y: b.y(0.475), z: 0.3, text: 'TOC!', squashDeg: 90, squash: 0.5, strength: 0.4, shake: 0.1, quiet: true })
  fb.fly(tl, BOUNCE + 0.01, 0.45, 0.41, 0.39, 0.6, 0.5)
  tl.set(ball, { visible: false }, BOUNCE + 0.5)

  const end = BOUNCE + 0.55
  // gira para o lado de dentro do fundo
  whipOut(ctx, tl, end - 0.22, -1, 12)
  tl.call(() => {
    stage.shadowOn = true
    stage.widen = 0.7
    stage.ballOrder = 10
  }, [], end)
  tl.addLabel('fim', end)
  return tl
}
