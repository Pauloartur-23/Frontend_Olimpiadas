/**
 * Atleta em estilo pictograma olímpico: traços grossos e redondos, cabeça redonda.
 * O boneco é um esqueleto simples (quadril → tronco → braços/cabeça, quadril → pernas)
 * e cada pose é só um conjunto de ângulos em graus.
 *
 * Convenção (atleta olhando para a direita):
 *  lean / torso / head: positivo inclina para frente
 *  sL, sR (ombro): 0 = braço caído, 90 = à frente, 180 = para cima
 *  eL, eR (cotovelo): positivo dobra o antebraço para frente
 *  hL, hR (quadril): 0 = perna reta, 90 = coxa à frente
 *  kL, kR (joelho): positivo dobra a canela para trás
 */

export interface Pose {
  lean: number
  torso: number
  head: number
  sL: number
  eL: number
  sR: number
  eR: number
  hL: number
  kL: number
  hR: number
  kR: number
}

export const JOINTS: (keyof Pose)[] = ['lean', 'torso', 'head', 'sL', 'eL', 'sR', 'eR', 'hL', 'kL', 'hR', 'kR']

export const BONES = { torso: 112, neck: 32, upper: 62, fore: 58, thigh: 80, shin: 82, head: 23 }
const SHOULDER = BONES.torso - 8
export const GROUND = 760

const SVG = 'http://www.w3.org/2000/svg'

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const node = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  parent?.appendChild(node)
  return node
}

export function pose(p: Partial<Pose> = {}): Pose {
  return { lean: 0, torso: 0, head: 0, sL: 10, eL: 12, sR: -6, eR: 12, hL: 4, kL: 4, hR: -4, kR: 6, ...p }
}

export const P = {
  stand: pose(),
  ready: pose({ lean: 8, torso: 6, sL: 30, eL: 70, sR: 20, eR: 70, hL: 30, kL: 40, hR: 14, kR: 34 }),
}

/** Ciclo de corrida, fase em voltas (1 = duas passadas). */
export function runPose(phase: number, speed = 1): Pose {
  const a = phase * Math.PI * 2
  const s = Math.sin(a)
  const c = Math.cos(a)
  const knee = (x: number) => 20 + 62 * Math.max(0, Math.sin(x - 0.9)) ** 1.2
  return {
    lean: 10 * speed,
    torso: 6 * speed,
    head: -6 * speed,
    sL: 44 * s * speed + 6,
    eL: 78,
    sR: -44 * s * speed + 6,
    eR: 78,
    hL: -40 * s * speed + 14,
    kL: knee(a + Math.PI) * speed + 8,
    hR: 40 * s * speed + 14,
    kR: knee(a) * speed + 8 + 0 * c,
  }
}

const rad = (d: number) => (d * Math.PI) / 180
function rot(x: number, y: number, deg: number): [number, number] {
  const r = rad(deg)
  const c = Math.cos(r)
  const s = Math.sin(r)
  return [x * c - y * s, x * s + y * c]
}

export type Point = 'hip' | 'neck' | 'head' | 'handL' | 'handR' | 'footL' | 'footR' | 'kneeR' | 'elbowR' | 'foreR' | 'foreL'

export interface FigureOptions {
  jersey: string
  limb?: string
  facing?: 1 | -1
  racket?: boolean
  x?: number
}

export class Figure {
  readonly root: SVGGElement
  x: number
  air = 0
  facing: 1 | -1
  opacity = 1
  visible = true
  pose: Pose = { ...P.stand }
  run = { phase: 0, w: 0 }
  /** quando definido, o quadril fica nessa altura em vez de apoiar o pé no chão */
  fixedY: number | null = null

  private body: SVGGElement
  private g: Record<string, SVGGElement> = {}
  private shadow: SVGEllipseElement
  private current: Pose = { ...P.stand }

  constructor(parent: SVGGElement, opts: FigureOptions) {
    this.x = opts.x ?? 0
    this.facing = opts.facing ?? 1
    const limb = opts.limb ?? 'var(--intro-ink, #F6F2EA)'
    this.shadow = el('ellipse', { class: 'fig-shadow', rx: 60, ry: 9, cy: GROUND + 2 }, parent)
    this.root = el('g', { class: 'fig' }, parent)
    this.body = el('g', {}, this.root)

    const line = (g: SVGGElement, len: number, w: number, color: string, extra: Record<string, string | number> = {}) =>
      el('line', { x1: 0, y1: 0, x2: 0, y2: len, stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', ...extra }, g)

    const legs = (side: 'L' | 'R', back: boolean) => {
      const hip = el('g', { opacity: back ? 0.55 : 1 }, this.body)
      line(hip, BONES.thigh, 25, limb)
      const knee = el('g', {}, hip)
      line(knee, BONES.shin, 23, limb)
      this.g[`hip${side}`] = hip
      this.g[`knee${side}`] = knee
    }
    const arms = (side: 'L' | 'R', back: boolean, torso: SVGGElement) => {
      const sh = el('g', { opacity: back ? 0.55 : 1 }, torso)
      line(sh, BONES.upper, 21, limb)
      const elb = el('g', {}, sh)
      line(elb, BONES.fore, 19, limb)
      this.g[`sh${side}`] = sh
      this.g[`elb${side}`] = elb
      if (side === 'R' && opts.racket) {
        const r = el('g', { class: 'racket' }, elb)
        el('line', { x1: 0, y1: BONES.fore, x2: 0, y2: BONES.fore + 46, stroke: limb, 'stroke-width': 7, 'stroke-linecap': 'round' }, r)
        el('ellipse', { cx: 0, cy: BONES.fore + 84, rx: 25, ry: 37, fill: 'none', stroke: limb, 'stroke-width': 7 }, r)
        for (let i = -2; i <= 2; i++) {
          el('line', { x1: i * 9, y1: BONES.fore + 52, x2: i * 9, y2: BONES.fore + 116, stroke: limb, 'stroke-width': 1.5, opacity: 0.5 }, r)
        }
      }
    }

    legs('L', true)
    const torso = el('g', {}, this.body)
    this.g.torso = torso
    arms('L', true, torso)
    line(torso, -BONES.torso + 6, 34, opts.jersey, { y1: -4 })
    // número da camisa: uma faixa clara no peito dá leitura de uniforme
    el('line', { x1: 0, y1: -70, x2: 0, y2: -46, stroke: 'rgba(255,255,255,.28)', 'stroke-width': 10, 'stroke-linecap': 'round' }, torso)
    const head = el('g', {}, torso)
    el('circle', { cx: 0, cy: -BONES.neck, r: BONES.head, fill: limb }, head)
    this.g.head = head
    legs('R', false)
    // braço da frente por cima do tronco
    arms('R', false, torso)
    // as pernas precisam ficar presas ao quadril (fora do tronco)
    this.body.appendChild(this.g.hipR)
  }

  /** Pose final do quadro, misturando a pose com o ciclo de corrida. */
  private blended(): Pose {
    const w = this.run.w
    if (w <= 0.001) return this.pose
    const r = runPose(this.run.phase)
    const out = {} as Pose
    for (const j of JOINTS) out[j] = this.pose[j] * (1 - w) + r[j] * w
    return out
  }

  /** Posições no espaço local do quadril (olhando para a direita, sem translação). */
  static local(p: Pose): Record<Point, [number, number]> {
    const at = p.lean + p.torso
    const neck = rot(0, -BONES.torso, at)
    const sh = rot(0, -SHOULDER, at)
    const head = ((): [number, number] => {
      const h = rot(0, -BONES.neck, at + p.head)
      return [neck[0] + h[0], neck[1] + h[1]]
    })()
    const arm = (s: number, e: number) => {
      const a1 = at - s
      const u = rot(0, BONES.upper, a1)
      const elbow: [number, number] = [sh[0] + u[0], sh[1] + u[1]]
      const f = rot(0, BONES.fore, a1 - e)
      const hand: [number, number] = [elbow[0] + f[0], elbow[1] + f[1]]
      const mid: [number, number] = [elbow[0] + f[0] / 2, elbow[1] + f[1] / 2]
      return { elbow, hand, mid }
    }
    const leg = (h: number, k: number) => {
      const a1 = p.lean - h
      const t = rot(0, BONES.thigh, a1)
      const knee: [number, number] = [t[0], t[1]]
      const s = rot(0, BONES.shin, a1 + k)
      return { knee, foot: [knee[0] + s[0], knee[1] + s[1]] as [number, number] }
    }
    const aL = arm(p.sL, p.eL)
    const aR = arm(p.sR, p.eR)
    const lL = leg(p.hL, p.kL)
    const lR = leg(p.hR, p.kR)
    return {
      hip: [0, 0],
      neck,
      head,
      handL: aL.hand,
      handR: aR.hand,
      elbowR: aR.elbow,
      foreR: aR.mid,
      foreL: aL.mid,
      footL: lL.foot,
      footR: lR.foot,
      kneeR: lR.knee,
    }
  }

  /** Altura do quadril para uma pose apoiada no chão (pé mais baixo encostando). */
  static hipY(p: Pose, air: number): number {
    const l = Figure.local(p)
    const lowest = Math.max(l.footL[1], l.footR[1], l.handL[1] - 40, l.handR[1] - 40, l.hip[1])
    return GROUND - Math.max(lowest + 11, 30) - air
  }

  /** Onde fica um ponto do corpo no mundo, para uma pose e posição dadas. */
  static world(p: Pose, x: number, air: number, facing: 1 | -1, point: Point, extend = 0, fixedY: number | null = null): [number, number] {
    const l = Figure.local(p)
    let [px, py] = l[point]
    if (extend && (point === 'handR' || point === 'handL')) {
      const [ex, ey] = point === 'handR' ? l.elbowR : l.handL
      const dx = px - ex
      const dy = py - ey
      const len = Math.hypot(dx, dy) || 1
      px += (dx / len) * extend
      py += (dy / len) * extend
    }
    const y = fixedY ?? Figure.hipY(p, air)
    return [x + facing * px, y + py]
  }

  point(name: Point, extend = 0): [number, number] {
    return Figure.world(this.current, this.x, this.air, this.facing, name, extend, this.fixedY)
  }

  render() {
    this.root.style.display = this.visible ? '' : 'none'
    this.shadow.style.display = this.visible ? '' : 'none'
    if (!this.visible) return
    const p = this.blended()
    this.current = p
    const y = this.fixedY ?? Figure.hipY(p, this.air)
    this.root.setAttribute('transform', `translate(${this.x.toFixed(2)} ${y.toFixed(2)}) scale(${this.facing} 1) rotate(${p.lean.toFixed(2)})`)
    this.root.setAttribute('opacity', String(this.opacity))
    const set = (k: string, t: string) => this.g[k].setAttribute('transform', t)
    set('torso', `rotate(${p.torso.toFixed(2)})`)
    set('head', `translate(0 ${-BONES.torso}) rotate(${p.head.toFixed(2)})`)
    set('shL', `translate(0 ${-SHOULDER}) rotate(${(-p.sL).toFixed(2)})`)
    set('shR', `translate(0 ${-SHOULDER}) rotate(${(-p.sR).toFixed(2)})`)
    set('elbL', `translate(0 ${BONES.upper}) rotate(${(-p.eL).toFixed(2)})`)
    set('elbR', `translate(0 ${BONES.upper}) rotate(${(-p.eR).toFixed(2)})`)
    // as pernas giram em relação ao quadril, que já está inclinado pelo lean do root
    set('hipL', `rotate(${(-p.hL).toFixed(2)})`)
    set('hipR', `rotate(${(-p.hR).toFixed(2)})`)
    set('kneeL', `translate(0 ${BONES.thigh}) rotate(${p.kL.toFixed(2)})`)
    set('kneeR', `translate(0 ${BONES.thigh}) rotate(${p.kR.toFixed(2)})`)

    const height = Math.max(0, GROUND - y - 150)
    const k = Math.max(0.25, 1 - height / 420)
    this.shadow.setAttribute('cx', this.x.toFixed(1))
    this.shadow.setAttribute('rx', (58 * k).toFixed(1))
    this.shadow.setAttribute('opacity', (0.32 * k * this.opacity).toFixed(3))
  }
}
