import {
  CanvasTexture,
  Color,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { fragmentShader, vertexShader } from '../ballShader'

/**
 * Palco "quadrinho em 3D": as ilustrações ficam em planos a profundidades diferentes
 * e uma câmera de perspectiva passa entre eles (zoom, giro, tremida). A bola é 3D de verdade.
 * Unidades em metros: um atleta tem ~1,8 m.
 */

export interface PlaneOpts {
  /** largura em metros (a altura sai da proporção da imagem) */
  w: number
  x?: number
  y?: number
  z?: number
  /** 0 = plano fixo, 1 = sempre de frente para a câmera (só no giro horizontal) */
  billboard?: number
  /** ponto de apoio: 'bottom' apoia a base da imagem em y */
  anchor?: 'center' | 'bottom'
  opacity?: number
  renderOrder?: number
  /** por quadro: o que passa na frente da bola (dedos, pé, raquete) */
  front?: (Texture | undefined)[]
}

export interface Sprite {
  mesh: Mesh
  mat: MeshBasicMaterial
  frames: Texture[]
  frame: number
  billboard: number
  anchor: 'center' | 'bottom'
  w: number
  front?: { mesh: Mesh; mat: MeshBasicMaterial; frames: (Texture | undefined)[] }
  base: Vector3
  /** deslocamento animável */
  pos: { x: number; y: number; z: number; rot: number; scale: number; opacity: number }
}

export interface CameraRig {
  /** alvo para onde a câmera olha */
  tx: number
  ty: number
  tz: number
  /** giro em volta do alvo (graus), inclinação (graus) e distância (m) */
  yaw: number
  pitch: number
  dist: number
  roll: number
  fov: number
  shake: number
}

export interface BallVis {
  x: number
  y: number
  z: number
  r: number
  skinA: number
  skinB: number
  mix: number
  flash: number
  squash: number
  /** lado do toque na tela, em graus (0 = direita, 90 = cima) */
  squashDeg: number
  /** quanto o lado do toque está chapado (0 a 1) */
  dent: number
  visible: boolean
  spin: { x: number; y: number; z: number }
}

const loader = new TextureLoader()

export function loadTexture(url: string): Promise<Texture> {
  return new Promise((resolve, reject) =>
    loader.load(
      url,
      (t) => {
        t.colorSpace = SRGBColorSpace
        t.anisotropy = 4
        resolve(t)
      },
      undefined,
      reject,
    ),
  )
}

/** Recorta uma folha de poses (grade) em texturas separadas. */
export function sliceSheet(sheet: Texture, cols: number, rows: number, count = cols * rows): Texture[] {
  const out: Texture[] = []
  for (let i = 0; i < count; i++) {
    const t = sheet.clone()
    t.needsUpdate = true
    t.repeat.set(1 / cols, 1 / rows)
    t.offset.set((i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows)
    out.push(t)
  }
  return out
}

/** Sombra macia redonda, desenhada uma vez num canvas. */
export function blobTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(0,0,0,0.55)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

export class ComicStage {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(32, 1, 0.1, 400)
  readonly rig: CameraRig = { tx: 0, ty: 1.2, tz: 0, yaw: 0, pitch: 4, dist: 9, roll: 0, fov: 32, shake: 0 }
  readonly ball: BallVis = {
    x: 0,
    y: 1,
    z: 0.3,
    r: 0.13,
    skinA: 0,
    skinB: 0,
    mix: 0,
    flash: 0,
    squash: 0,
    squashDeg: 90,
    dent: 0,
    visible: true,
    spin: { x: 0.3, y: 4, z: 0.2 },
  }
  readonly sprites: Sprite[] = []
  /** anel de impacto (no plano da bola) */
  readonly ring: { mesh: Mesh; mat: MeshBasicMaterial; s: number; o: number }
  timeScale = 1
  /** sombra da bola no chão (y = 0); as cenas de fundo chapado desligam */
  shadowOn = true
  /** quanto a tela em pé abre o ângulo (0 = nada; fundos chapados usam menos para não mostrar a borda) */
  widen = 0.7

  private ballMesh: Mesh
  private ballMat: ShaderMaterial
  private shadow: Mesh
  private q = new Quaternion()
  private axis = new Vector3()
  private w = 1
  private h = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = SRGBColorSpace

    this.ballMat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uSkinA: { value: 0 },
        uSkinB: { value: 0 },
        uMix: { value: 0 },
        uFlash: { value: 0 },
        uSquash: { value: 0 },
        uSqDir: { value: new Vector2(0, 1) },
        uDent: { value: 0 },
        uRim: { value: new Color('#FFD02E') },
        uToon: { value: 1 },
      },
      // transparente para ser ordenada por renderOrder junto com os sprites
      transparent: true,
      depthWrite: true,
    })
    this.ballMesh = new Mesh(new SphereGeometry(1, 64, 48), this.ballMat)
    this.ballMesh.renderOrder = 10
    this.scene.add(this.ballMesh)

    const shadowMat = new MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false })
    this.shadow = new Mesh(new PlaneGeometry(1, 1), shadowMat)
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.renderOrder = 2
    this.scene.add(this.shadow)

    const ringMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
    const ring = new Mesh(new RingGeometry(0.92, 1, 64), ringMat)
    ring.renderOrder = 11
    this.scene.add(ring)
    this.ring = { mesh: ring, mat: ringMat, s: 0.01, o: 0 }
  }

  setSize(w: number, h: number) {
    this.w = Math.max(1, w)
    this.h = Math.max(1, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(this.w, this.h, false)
    this.camera.aspect = this.w / this.h
    this.camera.updateProjectionMatrix()
  }

  /** Ordem de desenho da bola entre os sprites (padrão 10: na frente de tudo). */
  set ballOrder(v: number) {
    this.ballMesh.renderOrder = v
    for (const s of this.sprites) if (s.front) s.front.mesh.renderOrder = v + 0.1
  }

  /** Um plano com imagem (fundo, atleta ou primeiro plano). */
  addSprite(frames: Texture[], o: PlaneOpts): Sprite {
    const tex = frames[0]
    const img = tex.image as { width: number; height: number } | undefined
    const rep = tex.repeat
    const aspect = img ? (img.height * rep.y) / (img.width * rep.x) : 1
    const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: o.opacity ?? 1 })
    for (const f of frames) {
      f.minFilter = LinearFilter
      f.generateMipmaps = false
    }
    const geo = new PlaneGeometry(1, aspect)
    if ((o.anchor ?? 'center') === 'bottom') geo.translate(0, aspect / 2, 0)
    const mesh = new Mesh(geo, mat)
    mesh.renderOrder = o.renderOrder ?? 0
    this.scene.add(mesh)
    const s: Sprite = {
      mesh,
      mat,
      frames,
      frame: 0,
      billboard: o.billboard ?? 0,
      anchor: o.anchor ?? 'center',
      w: o.w,
      base: new Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0),
      pos: { x: 0, y: 0, z: 0, rot: 0, scale: 1, opacity: o.opacity ?? 1 },
    }
    if (o.front) {
      // mesma folha, só com os dedos: desenhada depois da bola e sem teste de profundidade
      const fm = new MeshBasicMaterial({ map: o.front.find(Boolean), transparent: true, depthWrite: false, depthTest: false })
      for (const f of o.front) if (f) (f.minFilter = LinearFilter), (f.generateMipmaps = false)
      const over = new Mesh(geo, fm)
      over.renderOrder = this.ballMesh.renderOrder + 0.1
      over.visible = false
      mesh.add(over)
      s.front = { mesh: over, mat: fm, frames: o.front }
    }
    this.sprites.push(s)
    return s
  }

  setFrame(s: Sprite, i: number) {
    const f = Math.max(0, Math.min(s.frames.length - 1, Math.round(i)))
    if (f === s.frame && !s.front) return
    s.frame = f
    s.mat.map = s.frames[f]
    if (s.front) {
      const t = s.front.frames[f]
      s.front.mesh.visible = !!t
      if (t) s.front.mat.map = t
    }
  }

  /** Posição da câmera a partir do giro em volta do alvo. */
  private placeCamera() {
    const r = this.rig
    const yaw = (r.yaw * Math.PI) / 180
    const pitch = (r.pitch * Math.PI) / 180
    const sx = r.shake ? (Math.random() - 0.5) * r.shake : 0
    const sy = r.shake ? (Math.random() - 0.5) * r.shake : 0
    this.camera.position.set(
      r.tx + Math.sin(yaw) * Math.cos(pitch) * r.dist + sx,
      r.ty + Math.sin(pitch) * r.dist + sy,
      r.tz + Math.cos(yaw) * Math.cos(pitch) * r.dist,
    )
    this.camera.up.set(Math.sin((r.roll * Math.PI) / 180), Math.cos((r.roll * Math.PI) / 180), 0)
    this.camera.lookAt(r.tx + sx * 0.5, r.ty + sy * 0.5, r.tz)
    // tela em pé (celular): abre o ângulo para o atleta caber na largura
    const aspect = this.camera.aspect
    const fov = aspect < 1.5 ? (2 * Math.atan(Math.tan((r.fov * Math.PI) / 360) * Math.pow(1.5 / aspect, this.widen)) * 180) / Math.PI : r.fov
    if (this.camera.fov !== fov) {
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
    }
  }

  /**
   * "Cola" a bola num ponto do desenho (u, v em frações do quadro, 0,0 = canto de baixo à esquerda).
   * Com w = 1 a bola fica encostada ali mesmo quando a câmera gira; com 0 ela segue o próprio caminho.
   */
  readonly glue = { sprite: null as Sprite | null, u: 0.5, v: 0.5, w: 0 }
  private glueP = new Vector3()

  /** Onde um ponto do mundo aparece na tela, em px. */
  project(x: number, y: number, z: number): [number, number] {
    const v = new Vector3(x, y, z).project(this.camera)
    return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h]
  }

  /** Centro e raio da bola na tela, em px (para a bola do login nascer exatamente em cima dela). */
  ballScreen(): { x: number; y: number; r: number } {
    const b = this.ball
    const c = new Vector3(b.x, b.y, b.z).project(this.camera)
    const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(b.r)
    const e = new Vector3(b.x + up.x, b.y + up.y, b.z + up.z).project(this.camera)
    const x = ((c.x + 1) / 2) * this.w
    const y = ((1 - c.y) / 2) * this.h
    const r = Math.hypot(((e.x - c.x) / 2) * this.w, ((e.y - c.y) / 2) * this.h)
    return { x, y, r }
  }

  render(dt: number) {
    this.placeCamera()
    const yaw = (this.rig.yaw * Math.PI) / 180
    for (const s of this.sprites) {
      const m = s.mesh
      m.position.set(s.base.x + s.pos.x, s.base.y + s.pos.y, s.base.z + s.pos.z)
      m.scale.setScalar(s.w * s.pos.scale)
      m.rotation.set(0, yaw * s.billboard, (s.pos.rot * Math.PI) / 180)
      s.mat.opacity = s.pos.opacity
      if (s.front) s.front.mat.opacity = s.pos.opacity
      m.visible = s.pos.opacity > 0.002
    }

    const b = this.ball
    const g = this.glue
    if (g.sprite && g.w > 0) {
      const m = g.sprite.mesh
      m.updateMatrixWorld()
      const geo = m.geometry as PlaneGeometry
      const aspect = geo.parameters.height
      const y0 = g.sprite.anchor === 'bottom' ? 0 : -aspect / 2
      this.glueP.set(g.u - 0.5, y0 + g.v * aspect, 0.02)
      m.localToWorld(this.glueP)
      b.x += (this.glueP.x - b.x) * g.w
      b.y += (this.glueP.y - b.y) * g.w
      b.z += (this.glueP.z - b.z) * g.w
    }
    const k = dt * this.timeScale
    const a = Math.hypot(b.spin.x, b.spin.y, b.spin.z) * k
    if (a > 1e-6) {
      this.axis.set(b.spin.x, b.spin.y, b.spin.z).normalize()
      this.q.setFromAxisAngle(this.axis, a)
      this.ballMesh.quaternion.premultiply(this.q)
    }
    this.ballMesh.visible = b.visible
    this.ballMesh.position.set(b.x, b.y, b.z)
    if (g.sprite && b.squash) {
      // amassa contra a mão: o lado do toque fica parado e o centro é que chega perto
      const t = (b.squashDeg * Math.PI) / 180
      this.axis.set(Math.cos(t), Math.sin(t), 0).applyQuaternion(this.camera.quaternion)
      this.ballMesh.position.addScaledVector(this.axis, b.squash * b.r * g.w)
    }
    this.ballMesh.scale.setScalar(b.r)
    const u = this.ballMat.uniforms
    u.uSkinA.value = b.skinA
    u.uSkinB.value = b.skinB
    u.uMix.value = b.mix
    u.uFlash.value = b.flash
    u.uSquash.value = b.squash
    const sa = (b.squashDeg * Math.PI) / 180
    ;(u.uSqDir.value as Vector2).set(Math.cos(sa), Math.sin(sa))
    u.uDent.value = Math.min(0.8, Math.max(0, b.dent))

    // sombra da bola no chão (y = 0)
    const lift = Math.max(0, b.y - b.r)
    const sk = Math.max(0.25, 1 - lift / 3)
    this.shadow.position.set(b.x, 0.005, b.z)
    this.shadow.scale.set(b.r * 3 * sk, b.r * 3 * sk, 1)
    ;(this.shadow.material as MeshBasicMaterial).opacity = b.visible && this.shadowOn ? sk : 0

    this.ring.mesh.position.set(b.x, b.y, b.z + 0.02)
    this.ring.mesh.quaternion.copy(this.camera.quaternion)
    this.ring.mesh.scale.setScalar(this.ring.s)
    this.ring.mat.opacity = this.ring.o

    this.renderer.render(this.scene, this.camera)
  }

  /** Sobe todas as texturas para a GPU e compila os shaders antes de tocar: sem travadas nos cortes. */
  warm() {
    for (const s of this.sprites) for (const f of [...s.frames, ...(s.front?.frames ?? [])]) if (f) this.renderer.initTexture(f)
    const hidden: { visible: boolean }[] = []
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o)
        o.visible = true
      }
    })
    this.renderer.compile(this.scene, this.camera)
    for (const o of hidden) o.visible = false
  }

  dispose() {
    for (const s of this.sprites) for (const f of [...s.frames, ...(s.front?.frames ?? [])]) f?.dispose()
    this.scene.traverse((o) => {
      const m = o as Mesh
      m.geometry?.dispose()
      const mat = m.material as MeshBasicMaterial | undefined
      mat?.map?.dispose()
      mat?.dispose?.()
    })
    this.renderer.dispose()
  }
}
