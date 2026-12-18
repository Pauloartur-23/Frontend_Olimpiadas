import { gsap } from 'gsap'
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three'
import { skinIndex } from '../ballShader'
import type { ComicStage, Sprite } from './ComicStage'

export interface BikeAssets {
  bg: Texture
  /** 6 poses: correndo, saltando, tesoura, contato, caindo, no chão */
  poses: Texture[]
  splash?: Texture
}

export interface ComicFx {
  /** clarão / quadro de impacto (0 a 1) */
  flash: (strength: number) => void
  /** linhas de velocidade (0 a 1) */
  speed: (amount: number, dur?: number) => void
  caption: (t: { n: string; sport: string; move: string } | null) => void
  pow: (text: string, x: number, y: number) => void
}

/**
 * Onde a bola encosta no pé na pose de contato, em frações do quadro
 * (0,0 = canto de baixo à esquerda). Ajustado quando a arte chega.
 */
export const BIKE_CONTACT = { u: 0.826, v: 0.715 }
/** maior que um atleta real de propósito: a quadra fica em segundo plano */
const ATHLETE_W = 2.8
const BALL_R = 0.17
/** onde o atleta para e quanto ele sobe no salto */
const JUMP_X = -0.6
const LIFT = 0.55

export function buildBike(stage: ComicStage, a: BikeAssets, fx: ComicFx) {
  const tl = gsap.timeline({ paused: true })
  const rig = stage.rig
  const ball = stage.ball

  // fundo bem atrás e grande, para a câmera poder girar sem ver a borda
  // a linha do piso pintado (82% da altura da imagem) fica em y = 0, e o piso 3D cobre o resto
  const BG_W = 56
  const bgH = BG_W * (1024 / 1536)
  const bg = stage.addSprite([a.bg], { w: BG_W, x: 0, y: (0.82 - 0.5) * bgH, z: -14, renderOrder: 0 })
  stage.scene.add(courtFloor(a.bg))
  const splash = a.splash ? stage.addSprite([a.splash], { w: 4.2, x: 0.2, y: 1.9, z: -1.2, billboard: 0.8, opacity: 0, renderOrder: 1 }) : null
  const P: Sprite = stage.addSprite(a.poses, { w: ATHLETE_W, x: -3.5, y: 0, z: 0, billboard: 0.85, anchor: 'bottom', renderOrder: 5 })
  void bg

  // ponto de contato no mundo, com o atleta já no lugar do salto
  const aspect = (() => {
    const t = a.poses[3]
    const img = t.image as { width: number; height: number }
    return (img.height * t.repeat.y) / (img.width * t.repeat.x)
  })()
  const contact = { x: JUMP_X + (BIKE_CONTACT.u - 0.5) * ATHLETE_W, y: BIKE_CONTACT.v * ATHLETE_W * aspect + LIFT, z: 0.05 }

  const frame = (at: number, i: number) => tl.call(() => stage.setFrame(P, i), [], at)
  const slowmo = (at: number, hold: number, scale = 0.2) =>
    tl.call(() => {
      gsap
        .timeline()
        .to(tl, { timeScale: scale, duration: 0.1, ease: 'power2.out', onUpdate: () => void (stage.timeScale = tl.timeScale()) })
        .to(tl, { timeScale: 1, duration: 0.35, ease: 'power2.in', onUpdate: () => void (stage.timeScale = tl.timeScale()) }, `+=${hold}`)
    }, [], at)

  // ───── abertura do lance: câmera baixa, de lado, girando devagar ─────
  tl.set(rig, { tx: -1.2, ty: 1.3, tz: 0, yaw: -28, pitch: 3, dist: 10.5, roll: -2, fov: 30 }, 0)
  tl.set(ball, { x: 4.5, y: 4.2, z: 0.25, r: BALL_R, visible: true, skinA: skinIndex('futsal'), skinB: skinIndex('futsal'), mix: 0 }, 0)
  tl.set(ball.spin, { x: 0.4, y: 5, z: 0.3 }, 0)
  tl.call(() => fx.caption({ n: '01', sport: 'Futsal', move: 'bicicleta' }), [], 0.3)
  frame(0, 0)
  tl.to(P.pos, { x: 3.5 + JUMP_X, duration: 1.1, ease: 'power1.out' }, 0)
  tl.to(rig, { yaw: -8, tx: -0.2, dist: 8.2, roll: 0, duration: 1.6, ease: 'power2.inOut' }, 0)
  // bola vem alta, cruzada da direita
  tl.to(ball, { x: contact.x + 0.6, duration: 1.75, ease: 'none' }, 0)
  tl.to(ball, { keyframes: [{ y: 5.2, duration: 0.6, ease: 'power1.out' }, { y: contact.y + 0.15, duration: 1.15, ease: 'power1.in' }] }, 0)

  // ───── salto de costas ─────
  frame(0.95, 1)
  tl.to(P.pos, { y: 0.15, rot: 4, duration: 0.25, ease: 'power2.out' }, 0.95)
  if (splash) tl.to(splash.pos, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' }, 1.1)
  if (splash) tl.fromTo(splash.pos, { scale: 0.6 }, { scale: 1, duration: 0.6, ease: 'back.out(2)', immediateRender: false }, 1.1)

  // ───── no ar, tesoura: a câmera gira por baixo e aproxima ─────
  frame(1.25, 2)
  tl.to(P.pos, { y: LIFT, rot: 0, duration: 0.45, ease: 'power2.out' }, 1.2)
  tl.to(rig, { yaw: 22, pitch: -6, dist: 5.8, tx: contact.x - 0.2, ty: contact.y - 0.5, roll: 6, fov: 34, duration: 0.6, ease: 'power3.inOut' }, 1.15)

  // ───── contato: quadro de impacto, bola amassa, câmera lenta ─────
  const hit = 1.75
  frame(hit - 0.08, 3)
  // a bola gruda no peito do pé do quadro de contato e só solta no chute
  tl.set(stage.glue, { sprite: P, u: BIKE_CONTACT.u, v: BIKE_CONTACT.v }, 0)
  tl.fromTo(stage.glue, { w: 0 }, { w: 1, duration: 0.1, ease: 'power2.in', immediateRender: false }, hit - 0.1)
  tl.set(stage.glue, { w: 0 }, hit + 0.12)
  slowmo(hit - 0.05, 1.0, 0.12)
  tl.call(() => fx.flash(1), [], hit)
  tl.call(() => fx.pow('TUM!', contact.x, contact.y), [], hit)
  tl.call(() => fx.speed(1, 1.2), [], hit)
  tl.set(ball, { squashDeg: 200 }, hit)
  tl.to(ball, { squash: 0.45, duration: 0.03 }, hit)
  tl.to(ball, { squash: 0, duration: 0.55, ease: 'elastic.out(1, 0.3)' }, hit + 0.04)
  tl.fromTo(stage.ring, { s: 0.15, o: 0.9 }, { s: 1.4, o: 0, duration: 0.45, ease: 'power2.out', immediateRender: false }, hit)
  tl.fromTo(rig, { shake: 0.18 }, { shake: 0, duration: 0.5, ease: 'power3.out', immediateRender: false }, hit)
  tl.to(ball.spin, { x: -6, y: 18, z: 2, duration: 0.05 }, hit)
  // bullet time: a câmera dá a volta enquanto o tempo quase para
  tl.to(rig, { yaw: -18, pitch: 8, roll: -4, dist: 5.2, duration: 0.5, ease: 'sine.inOut' }, hit + 0.02)

  // ───── a bola dispara para o gol, a câmera chicoteia atrás ─────
  const shot = hit + 0.12
  tl.to(ball, { x: -9, y: 2.6, z: -2, duration: 0.55, ease: 'power2.in' }, shot)
  tl.to(rig, { tx: -3, ty: 2, yaw: 14, dist: 8.5, roll: 0, fov: 40, duration: 0.6, ease: 'power3.in' }, shot + 0.05)
  frame(shot + 0.1, 4)
  tl.to(P.pos, { y: 0.1, rot: -6, duration: 0.35, ease: 'power2.in' }, shot + 0.1)
  frame(shot + 0.45, 5)
  tl.to(P.pos, { y: 0, rot: 0, duration: 0.2 }, shot + 0.45)
  if (splash) tl.to(splash.pos, { opacity: 0, duration: 0.4 }, shot + 0.3)
  tl.call(() => fx.speed(0.6, 0.6), [], shot + 0.05)
  tl.addLabel('fim', shot + 0.75)
  return tl
}

/**
 * Piso da quadra: perto do fundo ele repete o chão pintado da imagem do ginásio
 * (espelhado, para a emenda sumir) e, vindo para a frente, vira um azul envernizado liso.
 */
export function courtFloor(bg: Texture, bgW = 56) {
  const img = bg.image as CanvasImageSource & { width: number; height: number }
  const FW = 140
  const FD = 44
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const g = c.getContext('2d')!
  // cor média do chão pintado, para o resto do piso
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const pg = probe.getContext('2d')!
  pg.drawImage(img, 0, img.height * 0.9, img.width, img.height * 0.1, 0, 0, 1, 1)
  const [r, gr, b] = pg.getImageData(0, 0, 1, 1).data
  const base = `rgb(${r},${gr},${b})`
  const dark = `rgb(${Math.round(r * 0.55)},${Math.round(gr * 0.55)},${Math.round(b * 0.6)})`
  g.fillStyle = base
  g.fillRect(0, 0, 2048, 1024)
  const grd = g.createLinearGradient(0, 0, 0, 1024)
  grd.addColorStop(0, '#fff')
  grd.addColorStop(1, dark)
  // faixa do chão pintado, de cabeça para baixo, ocupando o primeiro quarto (o lado do fundo)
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
  // repete a faixa em toda a quadra, espelhando de uma cópia para a outra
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
  // escurece um pouco para a frente, como sombra perto da câmera
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = grd
  g.fillRect(0, 0, 2048, 1024)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  // o lado de cima do canvas fica no fundo (z = -14)
  const floor = new Mesh(new PlaneGeometry(FW, FD), new MeshBasicMaterial({ map: tex, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, -14 + FD / 2)
  floor.renderOrder = 0.5
  return floor
}
