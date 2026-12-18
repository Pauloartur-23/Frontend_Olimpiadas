<script setup lang="ts">
import { gsap } from 'gsap'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { BallRenderer, webglAvailable } from './BallRenderer'
import { SKIN_LABEL, SKIN_TINT, SKINS, skinIndex } from './ballShader'
import { Figure, GROUND } from './rig'
import { BALL_R, BOARD, RIM, STATION, buildStory, type BallState, type Caption, type CamState, type KnightState } from './story'

const props = withDefaults(defineProps<{ mode?: 'intro' | 'idle'; layout?: 'full' | 'panel' }>(), {
  mode: 'idle',
  layout: 'panel',
})
const emit = defineEmits<{ done: [] }>()

const root = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const figLayer = ref<SVGGElement>()
const fxLayer = ref<SVGGElement>()
const worldG = ref<SVGGElement>()
const shadowEl = ref<SVGEllipseElement>()
const trailEl = ref<SVGPolylineElement>()
const knightEl = ref<SVGGElement>()
const fallbackEl = ref<SVGCircleElement>()
const ringEl = ref<SVGGElement>()
const rimEl = ref<SVGGElement>()
const netEl = ref<SVGGElement>()
const sceneryEl = ref<SVGGElement>()

const size = reactive({ w: 1, h: 1 })
const VH = 900
const vw = computed(() => (VH * size.w) / size.h)
const playing = ref(props.mode === 'intro')
const caption = ref<Caption | null>(null)
const clock = ref('00:00')
const progress = ref(0)
const idleSkin = ref<string>(SKIN_LABEL.futebol)
const useGL = ref(true)

const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const ball: BallState = reactive({
  x: 0,
  y: 470,
  r: BALL_R,
  skinA: skinIndex('futsal'),
  skinB: skinIndex('futsal'),
  mix: 0,
  flash: 0,
  visible: true,
  spin: { x: 0.2, y: 1.6, z: 0.2 },
  attach: null,
  lift: 0,
}) as BallState
const cam: CamState = { x: 0, y: 480, zoom: 1, follow: 0, lead: 0, shake: 0 }
const knight: KnightState = { x: 0, y: 0, s: 1, rot: 0, visible: false }
const hero = { w: props.mode === 'intro' ? 0 : 1 }
const scenery = { opacity: 1 }
const rim = { bend: 0, net: 0 }
/** desvio extra da bola no modo vitrine (usado na saída) */
const exitFx = { dx: 0, dy: 0, scale: 1 }
const anchor = { x: 0, y: 0, r: 0, ready: false }

let renderer: BallRenderer | null = null
let tl: gsap.core.Timeline | null = null
let figs: Record<string, Figure> = {}
let ro: ResizeObserver | null = null
let idleLoop: gsap.core.Tween | null = null
const trail: [number, number][] = []
const camLive = { x: 0, y: 480, zoom: 1 }
const rendererRef = shallowRef<BallRenderer | null>(null)

function heroTarget() {
  const { w, h } = size
  if (props.layout === 'panel' && w > h * 1.1) return { x: w * 0.72, y: h * 0.47, r: h * 0.24 }
  if (props.layout === 'panel') return { x: w * 0.5, y: h * 0.42, r: Math.min(w * 0.27, h * 0.22) }
  return { x: w * 0.5, y: h * 0.46, r: Math.min(w, h) * 0.24 }
}

function burst(x: number, y: number, s = 1) {
  const g = fxLayer.value
  if (!g) return
  const ns = 'http://www.w3.org/2000/svg'
  const grp = document.createElementNS(ns, 'g')
  grp.setAttribute('transform', `translate(${x} ${y})`)
  const ring = document.createElementNS(ns, 'circle')
  ring.setAttribute('r', '10')
  ring.setAttribute('class', 'fx-ring')
  grp.appendChild(ring)
  const rays: SVGLineElement[] = []
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.3
    const l = document.createElementNS(ns, 'line')
    l.setAttribute('x1', String(Math.cos(a) * 30 * s))
    l.setAttribute('y1', String(Math.sin(a) * 30 * s))
    l.setAttribute('x2', String(Math.cos(a) * 52 * s))
    l.setAttribute('y2', String(Math.sin(a) * 52 * s))
    l.setAttribute('class', 'fx-ray')
    grp.appendChild(l)
    rays.push(l)
  }
  g.appendChild(grp)
  gsap.fromTo(ring, { attr: { r: 8 * s }, opacity: 0.9 }, { attr: { r: 70 * s }, opacity: 0, duration: 0.55, ease: 'power2.out' })
  gsap.fromTo(rays, { scale: 0.4, opacity: 1, transformOrigin: '0 0', svgOrigin: '0 0' }, { scale: 1.5, opacity: 0, duration: 0.45, ease: 'power2.out', onComplete: () => grp.remove() })
}

function setupFigures() {
  const layer = figLayer.value!
  layer.replaceChildren()
  figs = {
    kick: new Figure(layer, { jersey: 'var(--intro-team-a)', x: -1100 }),
    volley: new Figure(layer, { jersey: 'var(--intro-team-b)', x: STATION.volei - 300 }),
    chess: new Figure(layer, { jersey: 'var(--intro-team-c)', x: BOARD.x + 250, facing: -1 }),
    hand: new Figure(layer, { jersey: 'var(--intro-team-d)', x: STATION.handebol - 600 }),
    tennis: new Figure(layer, { jersey: 'var(--intro-team-b)', x: STATION.tenis - 90, racket: true }),
    dunk: new Figure(layer, { jersey: 'var(--intro-team-a)', x: STATION.basquete - 300 }),
  }
}

function measure() {
  const el = root.value
  if (!el) return
  const r = el.getBoundingClientRect()
  size.w = Math.max(1, r.width)
  size.h = Math.max(1, r.height)
  renderer?.setSize(size.w, size.h)
}

let last = 0
function tick(time: number) {
  const dt = Math.min(0.05, last ? time - last : 0.016)
  last = time

  // bola presa na mão de alguém
  if (ball.attach) {
    const [x, y] = ball.attach.fig.point(ball.attach.point, ball.attach.extend)
    ball.x = x + ball.attach.dx
    ball.y = y + ball.attach.dy
  }

  // câmera que acompanha a bola, com atraso suave
  const k = 1 - Math.exp(-dt * 4.6)
  if (cam.follow > 0) {
    const tx = ball.x + cam.lead
    const ty = 470 + Math.min(0, ball.y - 380) * 0.55
    cam.x += (tx - cam.x) * k * cam.follow
    cam.y += (ty - cam.y) * k * cam.follow
  }
  const pxPerUnit = size.h / VH

  // modo vitrine: a bola fica parada num ponto da tela, grande
  const t = heroTarget()
  if (!anchor.ready) {
    Object.assign(anchor, t, { ready: true })
  } else {
    const a = 1 - Math.exp(-dt * 6)
    anchor.x += (t.x - anchor.x) * a
    anchor.y += (t.y - anchor.y) * a
    anchor.r += (t.r - anchor.r) * a
  }
  const heroZoom = anchor.r / (Math.max(ball.r, 1) * pxPerUnit)
  const heroCamX = ball.x - (anchor.x / pxPerUnit - vw.value / 2) / heroZoom
  const heroCamY = ball.y - (anchor.y / pxPerUnit - VH / 2) / heroZoom
  const hw = hero.w
  // interpolação no espaço do zoom (log) deixa a aproximação natural
  // tela em pé (celular): afasta a câmera para caber o atleta e a bola
  const fit = Math.min(1, Math.max(0.52, vw.value / 1150))
  const zoom = Math.exp(Math.log(cam.zoom * fit) * (1 - hw) + Math.log(heroZoom) * hw)
  const shakeX = cam.shake ? (Math.random() - 0.5) * cam.shake : 0
  const shakeY = cam.shake ? (Math.random() - 0.5) * cam.shake : 0
  camLive.x = cam.x * (1 - hw) + heroCamX * hw + shakeX
  camLive.y = cam.y * (1 - hw) + heroCamY * hw + shakeY
  camLive.zoom = zoom

  worldG.value?.setAttribute(
    'transform',
    `translate(${(vw.value / 2).toFixed(2)} ${VH / 2}) scale(${zoom.toFixed(4)}) translate(${(-camLive.x).toFixed(2)} ${(-camLive.y).toFixed(2)})`,
  )
  sceneryEl.value?.setAttribute('opacity', scenery.opacity.toFixed(3))
  for (const f of Object.values(figs)) f.render()

  // aro e rede
  rimEl.value?.setAttribute('transform', `rotate(${rim.bend.toFixed(2)} ${RIM.x + RIM.half} ${RIM.y})`)
  netEl.value?.setAttribute('transform', `translate(0 ${(rim.net * 18).toFixed(2)}) scale(1 ${(1 + rim.net * 0.3).toFixed(3)})`)

  // cavalo
  if (knightEl.value) {
    knightEl.value.style.display = knight.visible ? '' : 'none'
    knightEl.value.setAttribute('transform', `translate(${knight.x.toFixed(1)} ${knight.y.toFixed(1)}) rotate(${knight.rot.toFixed(1)}) scale(${knight.s.toFixed(3)})`)
  }

  // sombra e rastro
  const groundY = GROUND + 2
  const floatY = ball.y + ball.r * 1.45
  const sy = groundY * (1 - ball.lift) + floatY * ball.lift
  const height = Math.max(0, sy - ball.y - ball.r)
  const sk = ball.lift > 0.5 ? 1 : Math.max(0.2, 1 - height / 500)
  if (shadowEl.value) {
    shadowEl.value.setAttribute('cx', ball.x.toFixed(1))
    shadowEl.value.setAttribute('cy', sy.toFixed(1))
    shadowEl.value.setAttribute('rx', (ball.r * 1.05 * sk).toFixed(2))
    shadowEl.value.setAttribute('ry', (ball.r * 0.22 * sk).toFixed(2))
    shadowEl.value.setAttribute('opacity', (ball.visible ? (0.4 - 0.14 * ball.lift) * sk : 0).toFixed(3))
  }
  trail.push([ball.x, ball.y])
  if (trail.length > 9) trail.shift()
  const [ox, oy] = trail[0]
  const speed = Math.hypot(ball.x - ox, ball.y - oy)
  if (trailEl.value) {
    trailEl.value.setAttribute('points', trail.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '))
    trailEl.value.setAttribute('stroke-width', (ball.r * 1.5).toFixed(1))
    trailEl.value.setAttribute('opacity', ball.visible && hw < 0.5 && speed > 60 ? '0.16' : '0')
  }

  // posição da bola na tela (px), para o canvas 3D
  let sx = ((ball.x - camLive.x) * zoom + vw.value / 2) * pxPerUnit
  let syPx = ((ball.y - camLive.y) * zoom + VH / 2) * pxPerUnit
  let rPx = ball.r * zoom * pxPerUnit
  sx += exitFx.dx * size.w
  syPx += exitFx.dy * size.h
  rPx *= exitFx.scale

  if (ringEl.value) {
    ringEl.value.setAttribute('transform', `translate(${(sx / pxPerUnit).toFixed(1)} ${(syPx / pxPerUnit).toFixed(1)}) scale(${(rPx / pxPerUnit / 100).toFixed(4)})`)
    ringEl.value.setAttribute('opacity', (Math.max(0, hw - 0.4) / 0.6).toFixed(3))
  }

  const spinMul = reduced ? 0 : tl ? tl.timeScale() : 1
  if (renderer) {
    renderer.spin(ball.spin.x * dt * spinMul, ball.spin.y * dt * spinMul, ball.spin.z * dt * spinMul)
    renderer.draw(sx, syPx, rPx, ball.skinA, ball.skinB, ball.mix, ball.flash, ball.visible)
  } else if (fallbackEl.value) {
    fallbackEl.value.setAttribute('cx', (sx / pxPerUnit).toFixed(1))
    fallbackEl.value.setAttribute('cy', (syPx / pxPerUnit).toFixed(1))
    fallbackEl.value.setAttribute('r', ball.visible ? (rPx / pxPerUnit).toFixed(1) : '0')
    const skin = SKINS[Math.round(ball.mix > 0.5 ? ball.skinB : ball.skinA)] ?? 'futebol'
    fallbackEl.value.setAttribute('fill', SKIN_TINT[skin])
  }

  if (tl && playing.value) {
    const s = Math.floor(tl.time())
    clock.value = `00:${String(s).padStart(2, '0')}`
    progress.value = tl.progress()
  }
}

/** Depois do filme: bola grande girando e trocando de esporte. */
function startIdle() {
  idleLoop?.kill()
  playing.value = false
  caption.value = null
  hero.w = 1
  ball.lift = 1
  ball.attach = null
  ball.visible = true
  ball.spin.x = 0.35
  ball.spin.y = reduced ? 0 : 1.1
  ball.spin.z = 0.15
  const order = ['futebol', 'volei', 'basquete', 'handebol', 'tenis', 'futsal'] as const
  let i = Math.max(0, order.indexOf(SKINS[ball.skinA] as (typeof order)[number]))
  idleSkin.value = SKIN_LABEL[order[i]]
  const next = () => {
    i = (i + 1) % order.length
    const target = skinIndex(order[i])
    ball.skinB = target
    ball.mix = 0
    const t = gsap.timeline({ onComplete: () => void (idleLoop = gsap.delayedCall(2.6, next) as unknown as gsap.core.Tween) })
    t.to(ball, { mix: 1, duration: reduced ? 0.6 : 0.4, ease: 'power2.inOut' })
    if (!reduced) {
      t.fromTo(ball, { flash: 0.6 }, { flash: 0, duration: 0.5, ease: 'power2.out' }, 0)
      t.fromTo(ball.spin, { y: 9 }, { y: 1.1, duration: 1.4, ease: 'power3.out' }, 0)
    }
    t.call(() => {
      ball.skinA = target
      ball.mix = 0
      idleSkin.value = SKIN_LABEL[order[i]]
    })
  }
  idleLoop = gsap.delayedCall(2.4, next) as unknown as gsap.core.Tween
}

function finishIntro() {
  if (!playing.value) return
  tl?.kill()
  tl = null
  for (const f of Object.values(figs)) f.opacity = 0
  scenery.opacity = 0
  knight.visible = false
  ball.r = BALL_R + 2
  ball.flash = 0
  if (ball.mix > 0) {
    ball.skinA = ball.skinB
    ball.mix = 0
  }
  startIdle()
  emit('done')
}

function skip() {
  if (!playing.value) return
  const from = hero.w
  gsap.fromTo(hero, { w: from }, { w: 1, duration: 0.6, ease: 'power3.inOut' })
  gsap.to(scenery, { opacity: 0, duration: 0.4 })
  gsap.to(Object.values(figs), { opacity: 0, duration: 0.4 })
  gsap.to(ball, { lift: 1, duration: 0.5 })
  finishIntro()
}

/** Saída depois do login: a bola leva um chute para fora da tela. */
function exit(): Promise<void> {
  return new Promise((resolve) => {
    idleLoop?.kill()
    if (reduced) return resolve()
    const t = gsap.timeline({ onComplete: resolve })
    t.to(ball, { flash: 0.8, duration: 0.12 })
    t.to(exitFx, { scale: 0.86, duration: 0.14, ease: 'power2.in' }, 0)
    t.to(ball.spin, { x: -6, y: 22, z: 4, duration: 0.2 }, 0.12)
    t.to(ball, { flash: 0, duration: 0.3 }, 0.14)
    t.to(exitFx, { dx: 0.9, dy: -1.1, scale: 1.6, duration: 0.65, ease: 'power3.in' }, 0.14)
  })
}

defineExpose({ skip, exit })

onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(root.value!)
  useGL.value = webglAvailable()
  if (useGL.value && canvas.value) {
    try {
      renderer = new BallRenderer(canvas.value)
      rendererRef.value = renderer
      renderer.setSize(size.w, size.h)
    } catch {
      renderer = null
      useGL.value = false
    }
  }
  setupFigures()
  gsap.ticker.add(tick)

  if (props.mode === 'intro' && !reduced) {
    tl = buildStory({
      ball,
      cam,
      knight,
      hero,
      scenery,
      rim,
      figs: figs as never,
      burst,
      setCaption: (c) => (caption.value = c),
    })
    tl.eventCallback('onComplete', finishIntro)
    tl.play(0)
    if (import.meta.env.DEV) (window as unknown as { __intro: unknown }).__intro = { tl }
  } else {
    // sem filme: a bola cai do alto e fica girando
    for (const f of Object.values(figs)) f.opacity = 0
    scenery.opacity = 0
    playing.value = false
    ball.skinA = ball.skinB = skinIndex('futebol')
    ball.lift = 1
    if (!reduced) gsap.from(exitFx, { dy: -0.9, duration: 0.9, ease: 'bounce.out' })
    startIdle()
  }
})

watch(
  () => props.layout,
  () => measure(),
)

onBeforeUnmount(() => {
  gsap.ticker.remove(tick)
  tl?.kill()
  idleLoop?.kill()
  gsap.killTweensOf([ball, ball.spin, hero, scenery, exitFx, cam, knight, rim])
  ro?.disconnect()
  renderer?.dispose()
})

// cena fixa ----------------------------------------------------------
const goal = (x: number, dir: 1 | -1, h = 300, depth = 110) => {
  const top = GROUND - h
  const back = x - dir * depth
  const lines: string[] = []
  for (let i = 1; i < 7; i++) {
    const t = i / 7
    lines.push(`M${x - dir * depth * t} ${top + 20 * t} L${x - dir * depth * t} ${GROUND}`)
  }
  for (let i = 1; i < 6; i++) {
    const y = top + ((GROUND - top) * i) / 6
    lines.push(`M${x} ${y} L${back} ${y + 8}`)
  }
  return { frame: `M${x} ${GROUND} V${top} L${back} ${top + 20} V${GROUND}`, net: lines.join(' ') }
}
const futsalGoal = goal(STATION.futsal + 720, -1)
const handGoal = goal(STATION.handebol - 560, 1, 300, 120)
const boardSquares = (() => {
  const out: { d: string; dark: boolean }[] = []
  const x0 = BOARD.x - 140
  const w = 280
  const depth = 26
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      const y1 = BOARD.top - depth + (depth / 4) * r
      const y2 = y1 + depth / 4
      const skew = (yy: number) => (BOARD.top - yy) * 1.2
      const xa = x0 + (w / 8) * c
      const xb = xa + w / 8
      out.push({
        d: `M${xa + skew(y1)} ${y1} L${xb + skew(y1)} ${y1} L${xb + skew(y2)} ${y2} L${xa + skew(y2)} ${y2} Z`,
        dark: (r + c) % 2 === 1,
      })
    }
  }
  return out
})()
const netMesh = (() => {
  const x = RIM.x
  const parts: string[] = []
  for (let i = 0; i <= 4; i++) {
    const t = i / 4
    const xt = x - RIM.half + RIM.half * 2 * t
    const xb = x - RIM.half * 0.62 + RIM.half * 1.24 * t
    parts.push(`M${xt} ${RIM.y} L${xb + (t - 0.5) * -14} ${RIM.y + 78}`)
  }
  parts.push(`M${x - RIM.half * 0.8} ${RIM.y + 26} H${x + RIM.half * 0.8}`)
  parts.push(`M${x - RIM.half * 0.7} ${RIM.y + 52} H${x + RIM.half * 0.7}`)
  return parts.join(' ')
})()
const words = [
  { x: STATION.futsal + 80, t: 'FUTSAL' },
  { x: STATION.volei + 450, t: 'VÔLEI' },
  { x: STATION.xadrez + 60, t: 'XADREZ' },
  { x: STATION.handebol + 200, t: 'HANDEBOL' },
  { x: STATION.tenis + 300, t: 'TÊNIS' },
  { x: STATION.basquete + 450, t: 'BASQUETE' },
]
</script>

<template>
  <div ref="root" class="stage" :data-playing="playing || undefined" :data-layout="layout">
    <svg class="world" :viewBox="`0 0 ${vw.toFixed(2)} ${VH}`" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="intro-floor" width="140" height="40" patternUnits="userSpaceOnUse">
          <path d="M0 0H140M0 20H140" class="floor-line" />
        </pattern>
      </defs>
      <g ref="worldG">
        <g ref="sceneryEl" class="scenery">
          <text v-for="w in words" :key="w.t" :x="w.x" :y="560" class="bg-word" text-anchor="middle">{{ w.t }}</text>
          <rect x="-3000" :y="GROUND" width="15000" height="900" class="floor" />
          <rect x="-3000" :y="GROUND + 6" width="15000" height="200" fill="url(#intro-floor)" opacity="0.5" />
          <line x1="-3000" :y1="GROUND" x2="12000" :y2="GROUND" class="ground" />

          <!-- futsal: gol -->
          <path :d="futsalGoal.net" class="net" />
          <path :d="futsalGoal.frame" class="post" />

          <!-- vôlei: rede vista de lado -->
          <g class="volley-net">
            <line :x1="STATION.volei + 700" :y1="GROUND" :x2="STATION.volei + 700" y2="330" class="post" />
            <path
              :d="`M${STATION.volei + 700} 352 L${STATION.volei + 760} 330 L${STATION.volei + 760} 430 L${STATION.volei + 700} 452 Z`"
              class="net-fill"
            />
            <line :x1="STATION.volei + 700" y1="352" :x2="STATION.volei + 760" y2="330" class="tape" />
          </g>

          <!-- xadrez: mesa, cadeira, tabuleiro -->
          <g class="chess">
            <rect :x="BOARD.x - 170" :y="BOARD.top + 6" width="360" height="16" rx="4" class="wood" />
            <line :x1="BOARD.x - 140" :y1="BOARD.top + 20" :x2="BOARD.x - 140" :y2="GROUND" class="leg" />
            <line :x1="BOARD.x + 160" :y1="BOARD.top + 20" :x2="BOARD.x + 160" :y2="GROUND" class="leg" />
            <path v-for="(s, i) in boardSquares" :key="i" :d="s.d" :class="s.dark ? 'sq-dark' : 'sq-light'" />
            <rect :x="BOARD.x - 140" :y="BOARD.top" width="312" height="8" class="board-edge" />
            <g class="pawn" :transform="`translate(${BOARD.x - 96} ${BOARD.top - 4})`"><path d="M-10 0h20l-3-8c4-2 6-6 6-10 0-6-5-10-10-10s-10 4-10 10c0 4 2 8 6 10z" /></g>
            <g class="pawn" :transform="`translate(${BOARD.x + 128} ${BOARD.top - 16}) scale(.9)`"><path d="M-10 0h20l-3-8c4-2 6-6 6-10 0-6-5-10-10-10s-10 4-10 10c0 4 2 8 6 10z" /></g>
            <g class="pawn dark" :transform="`translate(${BOARD.x + 30} ${BOARD.top - 12}) scale(.95)`"><path d="M-10 0h20l-3-8c4-2 6-6 6-10 0-6-5-10-10-10s-10 4-10 10c0 4 2 8 6 10z" /></g>
            <!-- cadeira -->
            <path :d="`M${BOARD.x + 210} ${GROUND} V${GROUND - 80} H${BOARD.x + 300} V${GROUND} M${BOARD.x + 300} ${GROUND - 80} V${GROUND - 220}`" class="chair" />
          </g>

          <!-- handebol: gol ao fundo -->
          <path :d="handGoal.net" class="net" />
          <path :d="handGoal.frame" class="post" />

          <!-- tênis: rede baixa -->
          <g>
            <line :x1="STATION.tenis + 560" :y1="GROUND" :x2="STATION.tenis + 560" :y2="GROUND - 70" class="post" />
            <path
              :d="`M${STATION.tenis + 560} ${GROUND - 64} L${STATION.tenis + 620} ${GROUND - 84} L${STATION.tenis + 620} ${GROUND - 20} L${STATION.tenis + 560} ${GROUND} Z`"
              class="net-fill"
            />
          </g>

          <!-- basquete: tabela, aro e rede -->
          <g class="hoop">
            <path :d="`M${RIM.x + 230} ${GROUND} V170 Q${RIM.x + 230} 140 ${RIM.x + 200} 140 H${RIM.x + 70}`" class="pole" />
            <rect :x="RIM.x + 54" y="96" width="14" height="190" rx="3" class="backboard" />
            <rect :x="RIM.x + 56" y="196" width="10" height="70" class="backboard-box" />
            <g ref="rimEl">
              <g ref="netEl" :style="{ transformBox: 'fill-box', transformOrigin: 'top' }">
                <path :d="netMesh" class="hoop-net" />
              </g>
              <line :x1="RIM.x - RIM.half" :y1="RIM.y" :x2="RIM.x + RIM.half + 10" :y2="RIM.y" class="rim" />
            </g>
          </g>
        </g>

        <polyline ref="trailEl" class="trail" points="" />
        <ellipse ref="shadowEl" class="ball-shadow" rx="20" ry="5" />
        <g ref="figLayer" class="figures" />
        <g ref="knightEl" class="knight" style="display: none">
          <path
            d="M-34 0H38V-14H30C30-32 22-46 14-58C30-60 44-72 42-92C40-114 20-130-2-132L-8-146L-16-132C-34-126-46-110-50-92L-54-78C-56-70-48-64-40-68L-24-76C-18-66-22-54-30-42C-38-30-42-18-42-14H-34Z"
          />
          <circle cx="4" cy="-104" r="5" class="knight-eye" />
        </g>
        <g ref="fxLayer" class="fx" />
      </g>

      <!-- camada da tela (não segue a câmera) -->
      <g ref="ringEl" class="ring" opacity="0">
        <circle r="146" class="ring-a" />
        <circle r="170" class="ring-b" />
      </g>
      <circle v-if="!useGL" ref="fallbackEl" class="fallback-ball" r="0" />
    </svg>

    <canvas v-show="useGL" ref="canvas" class="ball-canvas" aria-hidden="true" />

    <div v-if="playing" class="hud">
      <div class="clock num" aria-hidden="true"><span class="dot" />{{ clock }}</div>
      <button type="button" class="skip" @click="skip">
        Pular
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5l8 7-8 7zM15 5v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <Transition name="cap" mode="out-in">
        <div v-if="caption" :key="caption.n" class="caption">
          <span class="cap-n num">{{ caption.n }}</span>
          <span class="cap-sport">{{ caption.sport }}</span>
          <span class="cap-move">{{ caption.move }}</span>
        </div>
      </Transition>
      <div class="bar" aria-hidden="true"><span :style="{ transform: `scaleX(${progress})` }" /></div>
    </div>
    <p v-else class="now-playing" aria-live="off">
      <span class="label">em quadra</span>
      <Transition name="swap" mode="out-in"><span :key="idleSkin" class="now-sport">{{ idleSkin }}</span></Transition>
    </p>
  </div>
</template>

<style scoped>
@layer components {
  .stage {
    --intro-ink: var(--paper-50);
    --intro-team-a: var(--court-500);
    --intro-team-b: oklch(62% 0.15 250);
    --intro-team-c: oklch(72% 0.15 85);
    --intro-team-d: oklch(62% 0.16 150);
    position: absolute;
    inset: 0;
    overflow: hidden;
    color: var(--color-invert-text);
  }
  .world, .ball-canvas { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
  .ball-canvas { pointer-events: none; }

  .bg-word { font: 900 300px/1 var(--font-display); fill: none; stroke: oklch(98% 0.006 85 / 0.07); stroke-width: 2; letter-spacing: 0.02em; }
  .floor { fill: oklch(98% 0.006 85 / 0.035); }
  .floor-line { stroke: oklch(98% 0.006 85 / 0.06); stroke-width: 1; fill: none; }
  .ground { stroke: oklch(98% 0.006 85 / 0.35); stroke-width: 3; }
  .post, .pole { fill: none; stroke: oklch(98% 0.006 85 / 0.75); stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
  .net { fill: none; stroke: oklch(98% 0.006 85 / 0.22); stroke-width: 2; }
  .net-fill { fill: oklch(98% 0.006 85 / 0.08); stroke: oklch(98% 0.006 85 / 0.35); stroke-width: 2; }
  .tape { stroke: var(--paper-50); stroke-width: 6; stroke-linecap: round; }
  .wood { fill: oklch(55% 0.06 60); }
  .leg, .chair { fill: none; stroke: oklch(55% 0.06 60); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; }
  .sq-light { fill: oklch(90% 0.03 85); }
  .sq-dark { fill: oklch(45% 0.05 60); }
  .board-edge { fill: oklch(35% 0.04 60); }
  .pawn path { fill: var(--paper-50); }
  .pawn.dark path { fill: oklch(30% 0.02 262); stroke: var(--paper-50); stroke-width: 1.5; }
  .backboard { fill: oklch(98% 0.006 85 / 0.9); }
  .backboard-box { fill: none; stroke: var(--court-500); stroke-width: 3; }
  .rim { stroke: var(--court-500); stroke-width: 7; stroke-linecap: round; }
  .hoop-net { fill: none; stroke: oklch(98% 0.006 85 / 0.7); stroke-width: 2.5; stroke-linecap: round; }

  .trail { fill: none; stroke: var(--paper-50); stroke-linecap: round; stroke-linejoin: round; transition: opacity 0.15s; }
  .ball-shadow { fill: oklch(10% 0.02 262); }
  .figures :deep(.fig-shadow) { fill: oklch(10% 0.02 262); }
  .knight path { fill: var(--paper-50); }
  .knight-eye { fill: var(--color-invert-bg); }
  .fx :deep(.fx-ring) { fill: none; stroke: var(--court-500); stroke-width: 4; }
  .fx :deep(.fx-ray) { stroke: var(--paper-50); stroke-width: 5; stroke-linecap: round; }
  .ring { pointer-events: none; }
  .ring-a { fill: none; stroke: var(--court-500); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
  .ring-b {
    fill: none;
    stroke: oklch(98% 0.006 85 / 0.3);
    stroke-width: 1.2;
    stroke-dasharray: 2 10;
    vector-effect: non-scaling-stroke;
    transform-origin: 0 0;
    animation: ring-spin 40s linear infinite;
  }
  @keyframes ring-spin { to { rotate: 360deg; } }
  .fallback-ball { stroke: var(--color-invert-bg); stroke-width: 2; }

  .hud { position: absolute; inset: 0; pointer-events: none; }
  .clock {
    position: absolute;
    inset-block-start: max(var(--space-5), env(safe-area-inset-top));
    inset-inline-start: var(--gutter);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0.4rem 0.7rem;
    font: 700 0.85rem / 1 var(--font-mono);
    letter-spacing: 0.08em;
    color: var(--paper-50);
    background: oklch(10% 0.02 262 / 0.6);
    border: 1px solid oklch(98% 0.006 85 / 0.2);
    border-radius: var(--radius-sm);
  }
  .dot { inline-size: 0.5rem; block-size: 0.5rem; border-radius: 50%; background: var(--color-live); animation: blink 1.2s infinite; }
  @keyframes blink { 50% { opacity: 0.25; } }
  .skip {
    position: absolute;
    inset-block-start: max(var(--space-5), env(safe-area-inset-top));
    inset-inline-end: var(--gutter);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch);
    padding-inline: var(--space-4);
    font: 700 var(--text-sm) / 1 var(--font-text);
    color: var(--ink-900);
    background: var(--paper-50);
    border-radius: var(--radius-full);
    box-shadow: 3px 3px 0 var(--court-500);
    pointer-events: auto;
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .skip:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--court-500); }
  .caption {
    position: absolute;
    inset-inline-start: var(--gutter);
    inset-block-end: calc(var(--space-12) + env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: var(--space-3);
    align-items: end;
  }
  .cap-n { grid-row: span 2; font: 900 clamp(3rem, 2rem + 4vw, 6rem) / 0.8 var(--font-display); color: var(--court-500); }
  .cap-sport { font: 900 clamp(2rem, 1.4rem + 3vw, 4rem) / 0.85 var(--font-display); text-transform: uppercase; }
  .cap-move { font: 700 clamp(0.85rem, 0.75rem + 0.4vw, 1.1rem) / 1.2 var(--font-mono); text-transform: uppercase; letter-spacing: 0.14em; color: oklch(98% 0.006 85 / 0.7); }
  .bar { position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 4px; background: oklch(98% 0.006 85 / 0.1); }
  .bar span { display: block; block-size: 100%; background: var(--court-500); transform-origin: left; }

  .cap-enter-active { transition: opacity 0.35s var(--ease-out), translate 0.5s var(--ease-out), clip-path 0.5s var(--ease-out); }
  .cap-leave-active { transition: opacity 0.2s ease, translate 0.25s ease; }
  .cap-enter-from { opacity: 0; translate: 0 24px; clip-path: inset(0 0 100% 0); }
  .cap-leave-to { opacity: 0; translate: 0 -12px; }

  .now-playing {
    position: absolute;
    display: grid;
    justify-items: center;
    gap: 0.2rem;
    inset-inline: 0;
    inset-block-start: max(var(--space-5), env(safe-area-inset-top));
    text-align: center;
    pointer-events: none;
  }
  .now-playing .label { color: oklch(98% 0.006 85 / 0.55); }
  .now-sport { font: 800 var(--text-md) / 1 var(--font-display); text-transform: uppercase; letter-spacing: 0.08em; color: var(--court-500); }
  .stage[data-layout="panel"] .now-playing { inset-inline: var(--gutter) auto; justify-items: start; }
  .swap-enter-active, .swap-leave-active { transition: opacity 0.25s ease, translate 0.3s var(--ease-out); }
  .swap-enter-from { opacity: 0; translate: 0 8px; }
  .swap-leave-to { opacity: 0; translate: 0 -8px; }

  @media (prefers-reduced-motion: reduce) {
    .ring-b, .dot { animation: none; }
  }
}
</style>
