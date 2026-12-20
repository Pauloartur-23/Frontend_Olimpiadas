import { Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three'
import { blobTexture, type ComicStage, type Sprite } from './ComicStage'

/** Um quadro: altura do quadril e, se houver, o centro da bola (frações da célula, v de baixo). */
export interface Pose {
  hip: number
  u?: number
  v?: number
}

/** folga embaixo do desenho dentro da célula (4 de 448 px) */
const BASE = 4 / 448

export interface Actor {
  sprite: Sprite
  /** onde está o quadril (animável); y só vale nos quadros no ar */
  hip: { x: number; y: number; z: number }
  /** mostra o quadro i a partir de `at`; air = fora do chão (o quadril manda na altura) */
  show: (tl: gsap.core.Timeline, i: number, at: number, air?: boolean) => void
  /** chamar no onUpdate de quem anima o quadril */
  place: () => void
  /** centro da bola no quadro i com a câmera girada yaw graus; sem y, o quadro está com os pés no chão */
  point: (i: number, hip: { x: number; y?: number; z: number }, yaw?: number) => { x: number; y: number; z: number }
  /** prende a bola (raio r) no ponto do quadro i */
  hold: (tl: gsap.core.Timeline, i: number, at: number, r: number) => void
}

/**
 * Atleta desenhado quadro a quadro: células quadradas com o quadril no meio. O quadril anda numa
 * curva só e os desenhos trocam em volta dele, então nada pula; a sombra no chão acompanha.
 * billboard 1: os desenhos já trazem o ângulo da câmera.
 */
export function actor(stage: ComicStage, frames: Texture[], poses: Pose[], w: number, at: { x: number; z: number }, order = 5): Actor {
  const sprite = stage.addSprite(frames, { w, billboard: 1, anchor: 'bottom', renderOrder: order })
  const hip = { x: at.x, y: 1, z: at.z }
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = 2
  stage.scene.add(shadow)
  let cur = 0
  let air = false
  const place = () => {
    const y = air ? hip.y - poses[cur].hip * w : -BASE * w
    sprite.pos.x = hip.x
    sprite.pos.y = y
    sprite.pos.z = hip.z
    const k = Math.max(0.45, 1 - Math.max(0, y) / 3)
    shadow.position.set(hip.x, 0.004, hip.z)
    shadow.scale.set(w * 0.62 * k, w * 0.3 * k, 1)
  }
  shadow.onBeforeRender = () => void ((shadow.material as MeshBasicMaterial).opacity = sprite.pos.opacity * Math.max(0.35, 1 - Math.max(0, sprite.pos.y) / 2.5))
  place()
  return {
    sprite,
    hip,
    place,
    show: (tl, i, t, inAir = false) =>
      void tl.call(
        () => {
          cur = i
          air = inAir
          stage.setFrame(sprite, i)
          place()
        },
        [],
        t,
      ),
    point: (i, h, yaw = 0) => {
      const p = poses[i]
      const bottom = h.y === undefined ? -BASE * w : h.y - p.hip * w
      const d = (p.u! - 0.5) * w
      const a = (yaw * Math.PI) / 180
      return { x: h.x + d * Math.cos(a), y: bottom + p.v! * w, z: h.z - d * Math.sin(a) + 0.02 }
    },
    // a cola do palco apoia a bola por cima do ponto (0,9 raio): desconta para o centro cair nele
    hold: (tl, i, t, r) => void tl.set(stage.glue, { sprite, u: poses[i].u!, v: poses[i].v! - (r * 0.9) / w, w: 1 }, t),
  }
}

/**
 * O tempo para e a câmera dá a volta: os quadros do giro (order) passam enquanto quem chama gira a
 * câmera. A bola fica presa no ponto de cada quadro e quase não roda. Devolve o instante em que solta.
 */
export function freeze(tl: gsap.core.Timeline, stage: ComicStage, a: Actor, order: number[], at: number, dur: number, r: number) {
  order.forEach((i, k) => {
    const t = at + (k * dur) / order.length
    a.show(tl, i, t, true)
    a.hold(tl, i, t, r)
  })
  tl.call(() => void (stage.timeScale = 0.15), [], at)
  tl.call(() => void (stage.timeScale = 1), [], at + dur)
  return at + dur
}
