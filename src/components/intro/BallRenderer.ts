import {
  Mesh,
  OrthographicCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  Color,
} from 'three'
import { fragmentShader, vertexShader } from './ballShader'

/**
 * Desenha só a bola, num canvas transparente por cima do palco SVG.
 * A câmera ortográfica usa pixels da tela, então a bola vai exatamente
 * para onde o SVG diz que ela está.
 */
export class BallRenderer {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new OrthographicCamera(0, 1, 0, -1, -2000, 2000)
  private mesh: Mesh
  private material: ShaderMaterial
  private q = new Quaternion()
  private axis = new Vector3()
  private w = 1
  private h = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.setClearColor(0x000000, 0)
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uSkinA: { value: 0 },
        uSkinB: { value: 0 },
        uMix: { value: 0 },
        uFlash: { value: 0 },
        uSquash: { value: 0 },
        uSqDir: { value: new Vector2(0, 1) },
        uRim: { value: new Color('#F0642C') },
        // mesmo traço de desenho da bola do filme
        uToon: { value: 1 },
      },
    })
    this.mesh = new Mesh(new SphereGeometry(1, 72, 54), this.material)
    this.scene.add(this.mesh)
    this.mesh.rotation.set(0.4, -0.3, 0.2)
  }

  setSize(w: number, h: number) {
    if (w === this.w && h === this.h) return
    this.w = Math.max(1, w)
    this.h = Math.max(1, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(this.w, this.h, false)
    this.camera.left = 0
    this.camera.right = this.w
    this.camera.top = 0
    this.camera.bottom = -this.h
    this.camera.updateProjectionMatrix()
  }

  /** Gira a bola em torno dos eixos da tela (rad). */
  spin(rx: number, ry: number, rz: number) {
    const a = Math.hypot(rx, ry, rz)
    if (a < 1e-6) return
    this.axis.set(rx / a, ry / a, rz / a)
    this.q.setFromAxisAngle(this.axis, a)
    this.mesh.quaternion.premultiply(this.q)
  }

  draw(x: number, y: number, r: number, skinA: number, skinB: number, mix: number, flash: number, visible: boolean, squash = 0, squashDeg = 90) {
    this.mesh.visible = visible && r > 0.2
    this.mesh.position.set(x, -y, 0)
    this.mesh.scale.setScalar(Math.max(r, 0.001))
    const u = this.material.uniforms
    u.uSkinA.value = skinA
    u.uSkinB.value = skinB
    u.uMix.value = mix
    u.uFlash.value = flash
    u.uSquash.value = squash
    // ângulo na tela (y para baixo) convertido para o espaço da câmera (y para cima)
    const a = (squashDeg * Math.PI) / 180
    ;(u.uSqDir.value as Vector2).set(Math.cos(a), -Math.sin(a))
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.renderer.dispose()
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
