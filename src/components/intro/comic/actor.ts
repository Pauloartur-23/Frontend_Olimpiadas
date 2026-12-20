import { Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three'
import { blobTexture, type ComicStage, type Sprite } from './ComicStage'

/** Um quadro: altura do quadril e, se houver, o centro da bola (frações da célula, v de baixo). */
export interface Pose {
  hip: number
  u?: number
  v?: number
  /** de que lado da bola fica a mão (graus na tela, 90 = em cima) */
  d?: number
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
  /** prende a bola no ponto do quadro i; dent = quanto ela cede do lado da mão */
  hold: (tl: gsap.core.Timeline, i: number, at: number, dent?: number) => void
}

/**
 * Atleta desenhado quadro a quadro: células quadradas com o quadril no meio. O quadril anda numa
 * curva só e os desenhos trocam em volta dele, então nada pula; a sombra no chão acompanha.
 * billboard 1: os desenhos já trazem o ângulo da câmera.
 */
export function actor(stage: ComicStage, frames: Texture[], poses: Pose[], w: number, at: { x: number; z: number }, order = 5, front?: (Texture | undefined)[]): Actor {
  const sprite = stage.addSprite(frames, { w, billboard: 1, anchor: 'bottom', renderOrder: order, front })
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
    hold: (tl, i, t, dent = 0.14) => {
      const { u, v, d } = poses[i]
      tl.set(stage.glue, { sprite, u, v, w: 1 }, t)
      tl.set(stage.ball, { squashDeg: d, dent }, t)
    },
  }
}

/** quantos ângulos tem cada folha de giro */
const TURN = 16

/**
 * O tempo para e a câmera dá a volta: os 16 ângulos da pose (a partir do quadro `first`) vão e voltam
 * junto com a câmera. `up` é a parte do tempo na ida; quem chama gira a câmera com sine.inOut na ida
 * e sine.in na volta, e cada desenho entra na hora em que ela passa por aquele ângulo. A bola fica
 * presa no ponto de cada quadro, amassada (dent), e quase não roda. Devolve o instante em que solta.
 */
export function freeze(tl: gsap.core.Timeline, stage: ComicStage, a: Actor, first: number, at: number, dur: number, up: number, dent?: number) {
  const put = (k: number, t: number) => {
    a.show(tl, first + k, t, true)
    a.hold(tl, first + k, t, dent)
  }
  const last = TURN - 1
  put(0, at)
  for (let k = 1; k <= last; k++) put(k, at + (up * dur * Math.acos(1 - (2 * (k - 0.5)) / last)) / Math.PI)
  for (let k = 1; k < last; k++) put(last - k, at + up * dur + ((1 - up) * dur * Math.acos(1 - (k - 0.5) / last)) / (Math.PI / 2))
  tl.call(() => void (stage.timeScale = 0.15), [], at)
  tl.call(() => void (stage.timeScale = 1), [], at + dur)
  return at + dur
}

/** A bola sai da mão (ou do pé): solta a cola e volta a ficar redonda, com um tremido. */
export function release(tl: gsap.core.Timeline, stage: ComicStage, at: number) {
  tl.set(stage.glue, { w: 0 }, at)
  tl.to(stage.ball, { dent: 0, duration: 0.35, ease: 'elastic.out(1, 0.35)' }, at)
}
