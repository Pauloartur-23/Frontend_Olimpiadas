import { gsap } from 'gsap'
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three'
import type { ComicStage, Sprite } from './ComicStage'

/**
 * Peças comuns das cenas em estilo quadrinho: ginásio (fundo + piso), atleta,
 * câmera lenta e o "quadro de impacto". Cada esporte fica numa "estação" do mundo
 * (ox = deslocamento em x), e o filme corta de uma para a outra.
 */

export interface ComicFx {
  /** clarão / quadro de impacto (0 a 1) */
  flash: (strength: number) => void
  /** linhas de velocidade (0 a 1) */
  speed: (amount: number, dur?: number) => void
  caption: (t: { n: string; sport: string; move: string } | null) => void
  pow: (text: string, x: number, y: number, z?: number) => void
  /** tira as onomatopeias da tela (troca de cena) */
  clear: () => void
}

export interface SportArt {
  bg: Texture
  /** 6 poses (folha 3x2 já recortada) */
  poses: Texture[]
  splash?: Texture
}

export interface SceneCtx {
  stage: ComicStage
  fx: ComicFx
  /** linha do tempo do filme inteiro: a câmera lenta age nela */
  root: gsap.core.Timeline
  /** onde fica a estação deste esporte no mundo */
  ox: number
}

/** maior que um atleta real de propósito: a quadra fica em segundo plano */
export const ATHLETE_W = 2.8
const BG_W = 56
const BG_Z = -14

/**
 * Fundo do ginásio e piso 3D. floorV = altura (de cima, 0 a 1) em que o chão encontra a parede
 * na imagem; essa linha fica em y = 0.
 */
export function arena(stage: ComicStage, bg: Texture, ox: number, floorV: number) {
  const img = bg.image as { width: number; height: number }
  const bgH = BG_W * (img.height / img.width)
  const s = stage.addSprite([bg], { w: BG_W, x: ox, y: (floorV - 0.5) * bgH, z: BG_Z, renderOrder: 0 })
  const floor = courtFloor(bg)
  floor.position.x = ox
  stage.scene.add(floor)
  return { sprite: s, bgH, floor }
}

/** Ponto da imagem do fundo (u da esquerda, f de cima) no mundo, um pouco à frente do fundo. */
export function bgPoint(ox: number, bgH: number, floorV: number, u: number, f: number, dz = 0.4) {
  return { x: ox + (u - 0.5) * BG_W, y: (floorV - f) * bgH, z: BG_Z + dz }
}

export function athlete(stage: ComicStage, poses: Texture[], x: number, z = 0) {
  return stage.addSprite(poses, { w: ATHLETE_W, x, y: 0, z, billboard: 0.85, anchor: 'bottom', renderOrder: 5 })
}

export function splashSprite(stage: ComicStage, tex: Texture | undefined, x: number, y = 1.9) {
  return tex ? stage.addSprite([tex], { w: 4.6, x, y, z: -1.2, billboard: 0.8, opacity: 0, renderOrder: 1 }) : null
}

/** Ponto (u, v) de um quadro do atleta, em metros, com o atleta em (x, lift). Sem o giro de frente. */
export function poseWorld(x: number, lift: number, u: number, v: number) {
  return { x: x + (u - 0.5) * ATHLETE_W, y: lift + v * ATHLETE_W }
}

export function frameAt(tl: gsap.core.Timeline, stage: ComicStage, s: Sprite, at: number, i: number) {
  tl.call(() => stage.setFrame(s, i), [], at)
}

/** Corrida em ciclo: alterna dois quadros enquanto o atleta anda. */
export function runCycle(tl: gsap.core.Timeline, stage: ComicStage, s: Sprite, from: number, to: number, a: number, b: number, step = 0.13) {
  let k = 0
  for (let t = from; t < to - 0.01; t += step) frameAt(tl, stage, s, t, k++ % 2 ? b : a)
}

/** Câmera lenta no filme todo (a bola também gira mais devagar). */
export function slowmo(ctx: SceneCtx, tl: gsap.core.Timeline, at: number, hold: number, scale = 0.15) {
  const { root, stage } = ctx
  const sync = () => void (stage.timeScale = root.timeScale())
  tl.call(() => {
    gsap
      .timeline()
      .to(root, { timeScale: scale, duration: 0.08, ease: 'power2.out', onUpdate: sync })
      .to(root, { timeScale: 1, duration: 0.35, ease: 'power2.in', onUpdate: sync }, `+=${hold}`)
  }, [], at)
}

export interface ImpactOpts {
  x: number
  y: number
  z?: number
  text: string
  /** para onde a bola amassa (graus, 0 = direita, 90 = cima) */
  squashDeg?: number
  squash?: number
  strength?: number
  shake?: number
  /** só a bola amassa e o anel: sem clarão, sem linhas e sem palavra (lances secundários) */
  quiet?: boolean
}

/** Quadro de impacto: clarão invertido, onomatopeia, linhas, anel, tremida e bola amassando. */
export function impact(ctx: SceneCtx, tl: gsap.core.Timeline, at: number, o: ImpactOpts) {
  const { stage, fx } = ctx
  const ball = stage.ball
  // um clarão leve e uma palavra por esporte; os lances secundários ficam quietos
  if (!o.quiet) {
    tl.call(() => fx.flash(o.strength ?? 1), [], at)
    tl.call(() => fx.pow(o.text, o.x, o.y, o.z ?? 0.3), [], at)
    tl.call(() => fx.speed((o.strength ?? 1) * 0.6, 0.9), [], at)
  }
  tl.set(ball, { squashDeg: o.squashDeg ?? 90 }, at)
  tl.to(ball, { squash: o.squash ?? 0.45, duration: 0.03 }, at)
  tl.to(ball, { squash: 0, duration: 0.55, ease: 'elastic.out(1, 0.3)' }, at + 0.04)
  tl.fromTo(stage.ring, { s: 0.15, o: 0.9 }, { s: 1.4, o: 0, duration: 0.45, ease: 'power2.out', immediateRender: false }, at)
  tl.fromTo(stage.rig, { shake: (o.shake ?? 0.18) / 3 }, { shake: 0, duration: 0.4, ease: 'power3.out', immediateRender: false }, at)
}

/** Bola presa a um ponto do quadro do atleta, de `from` até `to`. */
export function glueBall(tl: gsap.core.Timeline, stage: ComicStage, s: Sprite, u: number, v: number, from: number, to: number, ramp = 0.1) {
  tl.set(stage.glue, { sprite: s, u, v }, from - ramp - 0.001)
  if (ramp > 0) tl.fromTo(stage.glue, { w: 0 }, { w: 1, duration: ramp, ease: 'power2.in', immediateRender: false }, from - ramp)
  else tl.set(stage.glue, { w: 1 }, from)
  tl.set(stage.glue, { w: 0 }, to)
}

/** Troca o ponto da bola presa, sem soltar (ex.: corrida com a bola na mão). */
export function moveGlue(tl: gsap.core.Timeline, stage: ComicStage, u: number, v: number, at: number) {
  tl.set(stage.glue, { u, v }, at)
}

/** Saída de cena: a câmera chicoteia para o lado com linhas de velocidade e um clarão. */
export function whipOut(ctx: SceneCtx, tl: gsap.core.Timeline, at: number, dir: 1 | -1 = 1, amp = 16) {
  const r = ctx.stage.rig
  tl.to(r, { yaw: `+=${amp * dir}`, roll: `+=${3 * dir}`, duration: 0.22, ease: 'power2.in' }, at)
}

/** Entrada de cena: começa girada e assenta no enquadramento. */
export function whipIn(ctx: SceneCtx, tl: gsap.core.Timeline, at: number, to: Partial<typeof ctx.stage.rig>) {
  const r = ctx.stage.rig
  tl.call(() => ctx.fx.clear(), [], at)
  // gira a partir do lado de dentro do ginásio (do lado de fora aparece a borda do fundo)
  const d = (to.yaw ?? 0) < -5 ? 1 : -1
  tl.set(r, { ...to, yaw: (to.yaw ?? 0) + 16 * d, roll: (to.roll ?? 0) + 3 * d, shake: 0 }, at)
  tl.to(r, { yaw: to.yaw ?? 0, roll: to.roll ?? 0, duration: 0.5, ease: 'power2.out' }, at)
}

/**
 * Piso da quadra: repete a faixa de baixo da própria imagem do ginásio (espelhada,
 * para a emenda sumir) e escurece um pouco perto da câmera.
 */
export function courtFloor(bg: Texture, bgW = BG_W) {
  const img = bg.image as CanvasImageSource & { width: number; height: number }
  const FW = 140
  const FD = 44
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const g = c.getContext('2d')!
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const pg = probe.getContext('2d')!
  pg.drawImage(img, 0, img.height * 0.9, img.width, img.height * 0.1, 0, 0, 1, 1)
  const [r, gr, b] = pg.getImageData(0, 0, 1, 1).data
  g.fillStyle = `rgb(${r},${gr},${b})`
  g.fillRect(0, 0, 2048, 1024)
  const dark = `rgb(${Math.round(r * 0.55)},${Math.round(gr * 0.55)},${Math.round(b * 0.6)})`
  const grd = g.createLinearGradient(0, 0, 0, 1024)
  grd.addColorStop(0, '#fff')
  grd.addColorStop(1, dark)
  const sh = Math.round(img.height * 0.12)
  const tileW = (bgW / FW) * 2048
  const strip = document.createElement('canvas')
  strip.width = Math.round(tileW)
  strip.height = 256
  const sg = strip.getContext('2d')!
  sg.translate(0, 256)
  sg.scale(1, -1)
  sg.drawImage(img, 0, img.height - sh, img.width, sh, 0, 0, strip.width, 256)
  const x0 = (2048 - tileW) / 2
  for (let row = 0; row < 4; row++) {
    for (let k = -2; k <= 2; k++) {
      g.save()
      const x = x0 + k * tileW
      g.translate(k % 2 ? x + tileW : x, row % 2 ? row * 256 + 256 : row * 256)
      g.scale(k % 2 ? -1 : 1, row % 2 ? -1 : 1)
      g.drawImage(strip, 0, 0)
      g.restore()
    }
  }
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = grd
  g.fillRect(0, 0, 2048, 1024)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  const floor = new Mesh(new PlaneGeometry(FW, FD), new MeshBasicMaterial({ map: tex, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, BG_Z + FD / 2)
  floor.renderOrder = 0.5
  return floor
}
