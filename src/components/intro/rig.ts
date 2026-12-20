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

export type Hair = 'short' | 'curly' | 'bun' | 'pony' | 'buzz'

export interface FigureOptions {
  /** camisa */
  jersey: string
  /** calção */
  shorts?: string
  /** meião */
  socks?: string
  /** detalhe da camisa (gola e faixa lateral) */
  trim?: string
  skin?: string
  hair?: Hair
  hairColor?: string
  facing?: 1 | -1
  racket?: boolean
  x?: number
}

/** Cor mais escura para o lado de trás do corpo (dá profundidade sem transparência). */
const back = (c: string) => `color-mix(in oklch, ${c} 68%, #070a14)`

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
    const skin = opts.skin ?? 'oklch(72% 0.08 55)'
    const shorts = opts.shorts ?? 'oklch(24% 0.03 262)'
    const socks = opts.socks ?? opts.jersey
    const trim = opts.trim ?? 'oklch(97% 0.01 85)'
    const hairColor = opts.hairColor ?? 'oklch(22% 0.02 50)'
    this.shadow = el('ellipse', { class: 'fig-shadow', rx: 60, ry: 9, cy: GROUND + 2 }, parent)
    this.root = el('g', { class: 'fig' }, parent)
    this.body = el('g', {}, this.root)

    const line = (g: SVGGElement, y1: number, y2: number, w: number, color: string) => {
      const l = el('line', { x1: 0, y1, x2: 0, y2, 'stroke-width': w, 'stroke-linecap': 'round' }, g)
      l.style.stroke = color
      return l
    }
    const fill = (node: SVGElement, color: string) => {
      node.style.fill = color
      return node
    }

    const legs = (side: 'L' | 'R', isBack: boolean) => {
      const c = (col: string) => (isBack ? back(col) : col)
      const hip = el('g', {}, this.body)
      line(hip, 0, BONES.thigh, 24, c(skin))
      // calção: cobre a metade de cima da coxa
      line(hip, -2, BONES.thigh * 0.5, 31, c(shorts))
      const knee = el('g', {}, hip)
      line(knee, 0, BONES.shin, 21, c(skin))
      line(knee, BONES.shin * 0.42, BONES.shin - 4, 23, c(socks))
      // chuteira: bico para a frente
      const sh = BONES.shin
      fill(el('path', { d: `M-11 ${sh - 8} Q-13 ${sh + 10} -2 ${sh + 10} L25 ${sh + 10} Q31 ${sh + 9} 28 ${sh + 1} Q24 ${sh - 4} 10 ${sh - 7} Z` }, knee), c('oklch(96% 0.01 85)'))
      fill(el('path', { d: `M-12 ${sh + 6} L29 ${sh + 6} L28 ${sh + 10} L-3 ${sh + 11} Q-12 ${sh + 10} -12 ${sh + 6} Z` }, knee), c(opts.jersey))
      this.g[`hip${side}`] = hip
      this.g[`knee${side}`] = knee
    }
    const arms = (side: 'L' | 'R', isBack: boolean, torso: SVGGElement) => {
      const c = (col: string) => (isBack ? back(col) : col)
      const sh = el('g', {}, torso)
      line(sh, 0, BONES.upper, 19, c(skin))
      // manga curta
      line(sh, -4, BONES.upper * 0.42, 26, c(opts.jersey))
      const elb = el('g', {}, sh)
      line(elb, 0, BONES.fore, 17, c(skin))
      fill(el('circle', { cx: 0, cy: BONES.fore + 3, r: 10.5 }, elb), c(skin))
      this.g[`sh${side}`] = sh
      this.g[`elb${side}`] = elb
      if (side === 'R' && opts.racket) {
        const r = el('g', { class: 'racket' }, elb)
        const frame = 'oklch(30% 0.03 262)'
        line(r, BONES.fore, BONES.fore + 44, 7, frame)
        const head = el('ellipse', { cx: 0, cy: BONES.fore + 82, rx: 25, ry: 37, fill: 'none', 'stroke-width': 6 }, r)
        head.style.stroke = frame
        fill(el('ellipse', { cx: 0, cy: BONES.fore + 82, rx: 21, ry: 33, opacity: 0.22 }, r), 'oklch(97% 0.01 85)')
      }
    }

    legs('L', true)
    const torso = el('g', {}, this.body)
    this.g.torso = torso
    arms('L', true, torso)
    // tronco: cintura um pouco mais fina que o peito
    const T = BONES.torso
    fill(el('path', { d: `M-19 6 L19 6 L25 ${-T + 30} Q26 ${-T + 2} 4 ${-T - 2} L-6 ${-T - 2} Q-27 ${-T + 2} -25 ${-T + 30} Z` }, torso), opts.jersey)
    // faixa lateral e gola
    const stripe = el('path', { d: `M14 2 L20 ${-T + 28}`, 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' }, torso)
    stripe.style.stroke = trim
    const collar = el('path', { d: `M-8 ${-T + 2} Q2 ${-T + 10} 10 ${-T + 1}`, 'stroke-width': 4, 'stroke-linecap': 'round', fill: 'none' }, torso)
    collar.style.stroke = trim
    // barra do calção por cima da cintura
    fill(el('rect', { x: -21, y: -6, width: 42, height: 16, rx: 7 }, torso), shorts)

    const head = el('g', {}, torso)
    line(head, -2, -BONES.neck + 10, 15, skin)
    const cy = -BONES.neck
    const R = BONES.head
    fill(el('circle', { cx: 0, cy, r: R }, head), skin)
    // orelha
    fill(el('circle', { cx: -4, cy: cy + 3, r: 5.5 }, head), back(skin))
    this.hair(head, opts.hair ?? 'short', hairColor, cy, R)
    this.g.head = head
    legs('R', false)
    // braço da frente por cima do tronco
    arms('R', false, torso)
    // as pernas precisam ficar presas ao quadril (fora do tronco)
    this.body.appendChild(this.g.hipR)
  }

  private hair(g: SVGGElement, style: Hair, color: string, cy: number, R: number) {
    const P = (deg: number, r: number): string => {
      const a = (deg * Math.PI) / 180
      return `${(Math.cos(a) * r).toFixed(2)} ${(cy - Math.sin(a) * r).toFixed(2)}`
    }
    const paint = (node: SVGElement) => {
      node.style.fill = color
      return node
    }
    const r = R + 2.5
    const cap = (from: number, to: number, hairline: [number, number]) =>
      paint(el('path', { d: `M${P(from, r)} A${r} ${r} 0 0 1 ${P(to, r)} Q${hairline[0]} ${hairline[1]} ${P(from, r)} Z` }, g))

    if (style === 'curly') {
      for (let deg = 25; deg <= 215; deg += 19) {
        const a = (deg * Math.PI) / 180
        paint(el('circle', { cx: Math.cos(a) * (R - 1), cy: cy - Math.sin(a) * (R - 1), r: 9.5 }, g))
      }
      cap(205, 30, [-2, cy - 4])
      return
    }
    if (style === 'buzz') {
      cap(195, 40, [2, cy - 10]).setAttribute('opacity', '0.85')
      return
    }
    cap(205, 32, [4, cy - 8])
    if (style === 'bun') paint(el('circle', { cx: -R * 0.62, cy: cy - R * 0.9, r: 10 }, g))
    if (style === 'pony') {
      const tail = el('path', { d: `M${P(170, R)} Q${-R - 22} ${cy + 4} ${-R - 12} ${cy + 30}`, fill: 'none', 'stroke-width': 11, 'stroke-linecap': 'round' }, g)
      tail.style.stroke = color
    }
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
