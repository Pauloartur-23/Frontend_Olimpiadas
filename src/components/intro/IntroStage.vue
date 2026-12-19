<script setup lang="ts">
import { gsap } from 'gsap'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { BallRenderer, webglAvailable } from './BallRenderer'
import ComicFilm from './comic/ComicFilm.vue'
import { SKIN_TINT, SKINS, skinIndex } from './ballShader'
import { Figure, GROUND } from './rig'
import { BALL_R, GOAL_FUTSAL, GOAL_HAND, NET_V, RIM, SEAMS, STATION, type BallState, type Caption, type CamState, type HeroMode } from './story'

const props = withDefaults(defineProps<{ mode?: 'intro' | 'idle' }>(), { mode: 'idle' })
const emit = defineEmits<{ done: [] }>()

const root = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const figLayer = ref<SVGGElement>()
const worldG = ref<SVGGElement>()
const shadowEl = ref<SVGEllipseElement>()
const trailEl = ref<SVGPolylineElement>()
const fallbackEl = ref<SVGCircleElement>()
const ringEl = ref<SVGGElement>()
const loaderEl = ref<SVGGElement>()
/** carregando depois do login: some os anéis e aparece o texto */
const exiting = ref(false)
const loaderText = ref('Carregando')
const rimEl = ref<SVGGElement>()
const netEl = ref<SVGGElement>()
const sceneryEl = ref<SVGGElement>()

const size = reactive({ w: 1, h: 1 })
const VH = 900
const vw = computed(() => (VH * size.w) / size.h)
const playing = ref(props.mode === 'intro')
const caption = ref<Caption | null>(null)
const progress = ref(0)
const useGL = ref(true)
const heroMode = ref<HeroMode>(props.mode === 'intro' ? 'center' : 'side')

const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const ball: BallState = reactive({
  x: 0,
  y: 300,
  r: BALL_R,
  skinA: skinIndex('futsal'),
  skinB: skinIndex('futsal'),
  mix: 0,
  flash: 0,
  visible: true,
  spin: { x: 0.2, y: 1.6, z: 0.2 },
  attach: null,
  lift: props.mode === 'intro' ? 0 : 1,
  squash: 0,
  squashDeg: 90,
}) as BallState
const cam: CamState = { x: 0, y: 470, zoom: 1, follow: 0, lead: 0, shake: 0 }
const hero = { w: 1 }
const scenery = { opacity: 0 }
const rim = { bend: 0, net: 0 }
const fx = { loader: 0 }
/** desvio da bola na tela: queda do alto, saída e zoom final */
const exitFx = { dx: 0, dy: 0, scale: 1 }
/** onde a bola do login está na tela antes dos efeitos (px) */
const heroPx = { x: 0, y: 0, r: 1 }
const anchor = { x: 0, y: 0, r: 0, ready: false }

let renderer: BallRenderer | null = null
/** o filme em quadrinho fica por cima do palco entre o carregando e o final */
const film = ref<InstanceType<typeof ComicFilm>>()
const filmOn = ref(false)
const ballOver = ref(false)
let filmReady = false
let loaderDone = false
let loaderTl: gsap.core.Timeline | null = null
let tl: gsap.core.Timeline | null = null
let figs: Record<string, Figure> = {}
let ro: ResizeObserver | null = null
let idleLoop: gsap.core.Tween | null = null
const trail: [number, number][] = []
const camLive = { x: 0, y: 470, zoom: 1 }

function heroTarget() {
  const { w, h } = size
  if (heroMode.value === 'center') return { x: w * 0.5, y: h * 0.47, r: Math.min(w, h) * 0.2 }
  // metade da bola para fora da tela: na lateral (tela larga) ou no topo (celular)
  if (w >= 768 && w > h * 1.05) return { x: 0, y: h * 0.5, r: h * 0.44 }
  return { x: w * 0.5, y: 0, r: Math.min(w * 0.5, h * 0.3) }
}


const NAVY = 'oklch(26% 0.05 262)'
const WHITE = 'oklch(96% 0.01 85)'
function setupFigures() {
  const layer = figLayer.value!
  layer.replaceChildren()
  figs = {
    kick: new Figure(layer, { jersey: 'oklch(66% 0.2 38)', shorts: NAVY, socks: 'oklch(66% 0.2 38)', skin: 'oklch(70% 0.09 55)', hair: 'short', x: -1150 }),
    pass: new Figure(layer, { jersey: 'oklch(84% 0.15 90)', shorts: 'oklch(32% 0.09 255)', socks: WHITE, trim: 'oklch(32% 0.09 255)', skin: 'oklch(56% 0.08 45)', hair: 'pony', x: STATION.volei - 300 }),
    spike: new Figure(layer, { jersey: 'oklch(58% 0.16 255)', shorts: WHITE, socks: 'oklch(58% 0.16 255)', skin: 'oklch(80% 0.06 65)', hair: 'bun', hairColor: 'oklch(38% 0.07 50)', x: STATION.volei + 170 }),
    hand: new Figure(layer, { jersey: 'oklch(62% 0.16 150)', shorts: NAVY, socks: 'oklch(62% 0.16 150)', skin: 'oklch(45% 0.07 45)', hair: 'curly', hairColor: 'oklch(16% 0.01 50)', x: STATION.handebol - 640 }),
    tennis: new Figure(layer, { jersey: WHITE, shorts: NAVY, socks: WHITE, trim: 'oklch(66% 0.2 38)', skin: 'oklch(75% 0.07 60)', hair: 'short', hairColor: 'oklch(80% 0.11 85)', racket: true, x: STATION.tenis - 120 }),
    dunk: new Figure(layer, { jersey: 'oklch(56% 0.2 28)', shorts: 'oklch(56% 0.2 28)', socks: WHITE, skin: 'oklch(40% 0.06 45)', hair: 'buzz', hairColor: 'oklch(14% 0.01 50)', x: STATION.basquete - 300 }),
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
    const a = 1 - Math.exp(-dt * 5)
    anchor.x += (t.x - anchor.x) * a
    anchor.y += (t.y - anchor.y) * a
    anchor.r += (t.r - anchor.r) * a
  }
  const heroZoom = anchor.r / (Math.max(ball.r, 1) * pxPerUnit)
  const heroCamX = ball.x - (anchor.x / pxPerUnit - vw.value / 2) / heroZoom
  const heroCamY = ball.y - (anchor.y / pxPerUnit - VH / 2) / heroZoom
  const hw = hero.w
  // tela em pé (celular): afasta a câmera para caber o atleta e a bola
  const fit = Math.min(1, Math.max(0.52, vw.value / 1150))
  // no celular o zoom de impacto é mais contido, para o atleta não sair da tela
  const camZoom = cam.zoom > 1 ? 1 + (cam.zoom - 1) * fit : cam.zoom
  const zoom = Math.exp(Math.log(camZoom * fit) * (1 - hw) + Math.log(heroZoom) * hw)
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
    shadowEl.value.setAttribute('opacity', (ball.visible ? 0.4 * (1 - ball.lift) * sk * scenery.opacity : 0).toFixed(3))
  }
  trail.push([ball.x, ball.y])
  if (trail.length > 9) trail.shift()
  const [ox, oy] = trail[0]
  const speed = Math.hypot(ball.x - ox, ball.y - oy)
  if (trailEl.value) {
    trailEl.value.setAttribute('points', trail.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '))
    trailEl.value.setAttribute('stroke-width', (ball.r * 1.4).toFixed(1))
    trailEl.value.setAttribute('opacity', ball.visible && hw < 0.5 && speed > 60 ? '0.14' : '0')
  }

  // posição da bola na tela (px), para o canvas 3D
  const baseX = ((ball.x - camLive.x) * zoom + vw.value / 2) * pxPerUnit
  const baseY = ((ball.y - camLive.y) * zoom + VH / 2) * pxPerUnit
  const baseR = ball.r * zoom * pxPerUnit
  const sx = baseX + exitFx.dx * size.w
  const syPx = baseY + exitFx.dy * size.h
  const rPx = baseR * exitFx.scale
  heroPx.x = baseX; heroPx.y = baseY; heroPx.r = baseR

  // anéis ficam no lugar da bola (não caem junto com ela)
  if (ringEl.value) {
    ringEl.value.setAttribute('transform', `translate(${(baseX / pxPerUnit).toFixed(1)} ${(baseY / pxPerUnit).toFixed(1)}) scale(${(baseR / pxPerUnit / 100).toFixed(4)})`)
    const ringO = Math.max(0, hw - 0.4) / 0.6
    ringEl.value.setAttribute('opacity', (ringO / Math.max(1, exitFx.scale * 0.6)).toFixed(3))
  }
  if (loaderEl.value) {
    loaderEl.value.setAttribute('opacity', fx.loader.toFixed(3))
    loaderEl.value.setAttribute('transform', `rotate(${((time * 320) % 360).toFixed(1)})`)
  }

  const spinMul = reduced ? 0 : tl ? tl.timeScale() : 1
  if (renderer) {
    renderer.spin(ball.spin.x * dt * spinMul, ball.spin.y * dt * spinMul, ball.spin.z * dt * spinMul)
    renderer.draw(sx, syPx, rPx, ball.skinA, ball.skinB, ball.mix, ball.flash, ball.visible, ball.squash, ball.squashDeg)
  } else if (fallbackEl.value) {
    fallbackEl.value.setAttribute('cx', (sx / pxPerUnit).toFixed(1))
    fallbackEl.value.setAttribute('cy', (syPx / pxPerUnit).toFixed(1))
    fallbackEl.value.setAttribute('r', ball.visible ? (rPx / pxPerUnit).toFixed(1) : '0')
    const skin = SKINS[Math.round(ball.mix > 0.5 ? ball.skinB : ball.skinA)] ?? 'futsal'
    fallbackEl.value.setAttribute('fill', SKIN_TINT[skin])
  }

  if (tl && playing.value) progress.value = tl.progress()
}

/** Depois do filme: metade da bola na lateral, girando e trocando de esporte. */
function startIdle() {
  idleLoop?.kill()
  playing.value = false
  caption.value = null
  heroMode.value = 'side'
  hero.w = 1
  ball.lift = 1
  ball.attach = null
  ball.visible = true
  ball.squash = 0
  ball.spin.x = 0.25
  ball.spin.y = reduced ? 0 : 1.1
  ball.spin.z = 0.1
  const order = ['futsal', 'volei', 'basquete', 'handebol', 'tenis'] as const
  let i = Math.max(0, order.indexOf(SKINS[ball.skinA] as (typeof order)[number]))
  const next = () => {
    i = (i + 1) % order.length
    const target = skinIndex(order[i])
    ball.skinB = target
    ball.mix = 0
    const t = gsap.timeline({ onComplete: () => void (idleLoop = gsap.delayedCall(2.8, next) as unknown as gsap.core.Tween) })
    if (reduced) t.to(ball, { mix: 1, duration: 0.6, ease: 'power2.inOut' })
    else {
      // troca rápida no meio de um giro forte, com a bola encolhendo um pouco:
      // sem clarão e sem passar muito tempo na mistura das duas cores
      t.fromTo(ball.spin, { y: 9 }, { y: 1.1, duration: 1.4, ease: 'power3.out' }, 0)
      t.to(exitFx, { scale: 0.93, duration: 0.18, ease: 'power2.in', yoyo: true, repeat: 1 }, 0)
      t.to(ball, { mix: 1, duration: 0.16, ease: 'none' }, 0.1)
    }
    t.call(() => {
      ball.skinA = target
      ball.mix = 0
    })
  }
  idleLoop = gsap.delayedCall(2.6, next) as unknown as gsap.core.Tween
}

function finishIntro() {
  if (!playing.value) return
  tl?.kill()
  tl = null
  for (const f of Object.values(figs)) f.opacity = 0
  scenery.opacity = 0
  fx.loader = 0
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
  loaderTl?.kill()
  filmOn.value = false
  ball.visible = true
  exitFx.scale = 1
  heroMode.value = 'side'
  gsap.killTweensOf([exitFx, fx])
  gsap.fromTo(hero, { w: hero.w }, { w: 1, duration: 0.7, ease: 'power3.inOut' })
  gsap.to(exitFx, { dx: 0, dy: 0, duration: 0.5, ease: 'power2.out' })
  gsap.to(scenery, { opacity: 0, duration: 0.4 })
  gsap.to(Object.values(figs), { opacity: 0, duration: 0.4 })
  gsap.to(ball, { lift: 1, squash: 0, duration: 0.5 })
  finishIntro()
  // depois de encerrar: o fim do filme não pode puxar a bola de volta para o centro
  film.value?.skip()
}

/**
 * Depois do login: a bola sai da lateral girando e para no centro como carregando
 * até a próxima página estar pronta (no mínimo ~1,2 s girando); depois enche a tela.
 * Se a página não carregar, a bola volta para a lateral e a promessa falha.
 */
function exit(ready: Promise<unknown> = Promise.resolve()): Promise<void> {
  return new Promise((resolve, reject) => {
    idleLoop?.kill()
    if (reduced) return void ready.then(() => resolve(), reject)
    // celular: espera a folha do login sumir antes de a bola passar por cima dela
    const d = window.matchMedia('(width >= 48rem) and (min-aspect-ratio: 21/20)').matches ? 0 : 0.25
    loaderText.value = 'Carregando'
    const t = gsap.timeline()
    t.call(() => { heroMode.value = 'center' }, [], d)
    t.to(ball.spin, { x: 0.5, y: 12, z: 0.6, duration: 0.7, ease: 'power2.in' }, d)
    t.call(() => { exiting.value = true }, [], d + 0.4)
    t.to(fx, { loader: 1, duration: 0.35 }, d + 0.45)
    const minSpin = new Promise<void>((r) => void t.call(r, [], d + 1.7))
    // demorando: só muda o texto, a bola continua girando
    const slow = setTimeout(() => { loaderText.value = 'Ainda carregando' }, 6000)
    Promise.all([minSpin, ready]).then(
      () => {
        clearTimeout(slow)
        const o = gsap.timeline({ onComplete: () => { exiting.value = false; resolve() } })
        o.to(fx, { loader: 0, duration: 0.2 }, 0)
        o.call(() => { loaderText.value = '' }, [], 0)
        // a bola cresce inteira (sem clarear) e some num fade curto, revelando a página
        o.to(exitFx, { scale: 10, duration: 0.6, ease: 'power3.in' }, 0.05)
        if (canvas.value) o.to(canvas.value, { autoAlpha: 0, duration: 0.3 }, 0.45)
      },
      (err) => {
        clearTimeout(slow)
        t.kill()
        exiting.value = false
        gsap.to(fx, { loader: 0, duration: 0.25 })
        gsap.to(ball.spin, { x: 0, y: 1.1, z: 0, duration: 0.8, ease: 'power2.out' })
        heroMode.value = 'side'
        reject(err)
      },
    )
  })
}

/** Carregando: a bola cai do alto e gira no centro até a arte do filme chegar. */
function startLoader() {
  heroMode.value = 'center'
  hero.w = 1
  scenery.opacity = 0
  for (const f of Object.values(figs)) f.opacity = 0
  ball.lift = 1
  const t = gsap.timeline()
  t.fromTo(exitFx, { dy: -1.2 }, { dy: 0, duration: 0.62, ease: 'power2.in', immediateRender: true }, 0.15)
  t.to(ball, { squash: 0.3, squashDeg: 90, duration: 0.05 }, 0.77)
  t.to(ball, { squash: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' }, 0.82)
  t.to(exitFx, { dy: -0.06, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.78)
  t.fromTo(fx, { loader: 0 }, { loader: 1, duration: 0.5, ease: 'power2.out', immediateRender: true }, 0.55)
  t.to(ball.spin, { x: 0.6, y: 12, z: 0.5, duration: 0.6, ease: 'power2.in' }, 0.8)
  t.call(() => {
    loaderDone = true
    // sem WebGL não há filme: a bola vai direto para a lateral
    if (!useGL.value) onFilmDone()
    else maybeStartFilm()
  }, [], 2.1)
  loaderTl = t
}

function onFilmReady() {
  filmReady = true
  maybeStartFilm()
}

/** A bola enche a tela e o filme começa por trás do clarão. */
function maybeStartFilm() {
  if (!filmReady || !loaderDone || !playing.value) return
  const t = gsap.timeline()
  t.to(fx, { loader: 0, duration: 0.3 }, 0)
  t.to(ball.spin, { y: 20, duration: 0.4, ease: 'power2.in' }, 0)
  t.to(exitFx, { scale: 9, duration: 0.5, ease: 'power3.in' }, 0.05)
  t.call(() => {
    filmOn.value = true
    film.value?.start()
  }, [], 0.45)
  t.set(ball, { visible: false, flash: 0 }, 0.6)
  t.set(exitFx, { scale: 1 }, 0.6)
  loaderTl = t
}

/** Fim do filme: a bola volta do centro e vai para a lateral. */
function onFilmDone(spot?: { x: number; y: number; r: number }) {
  if (!playing.value) return
  filmOn.value = false
  ballOver.value = true
  ball.visible = true
  // a bola de basquete que caiu da cesta continua no meio da tela, girando,
  // e vira a bola de futsal do login no caminho para a lateral
  ball.skinA = skinIndex('basquete')
  ball.skinB = skinIndex('futsal')
  heroMode.value = 'center'
  gsap.fromTo(ball, { mix: 0 }, { mix: 1, duration: 0.3, ease: 'power1.inOut', delay: 0.35 })
  // nasce em cima da bola do filme (mesmo centro e tamanho) e encolhe até o tamanho normal
  if (spot && heroPx.r > 0) {
    gsap.fromTo(
      exitFx,
      { scale: spot.r / heroPx.r, dx: (spot.x - heroPx.x) / size.w, dy: (spot.y - heroPx.y) / size.h },
      { scale: 1, dx: 0, dy: 0, duration: 0.5, ease: 'power2.out', immediateRender: true },
    )
  } else gsap.fromTo(exitFx, { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'power2.out' })
  gsap.fromTo(ball.spin, { y: 18 }, { y: 1.1, duration: 1.4, ease: 'power3.out' })
  gsap.delayedCall(0.55, () => {
    if (!playing.value) return
    heroMode.value = 'side'
    finishIntro()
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
      renderer.setSize(size.w, size.h)
    } catch {
      renderer = null
      useGL.value = false
    }
  }
  setupFigures()
  gsap.ticker.add(tick)

  if (props.mode === 'intro' && !reduced) {
    startLoader()
    if (import.meta.env.DEV) (window as unknown as { __intro: unknown }).__intro = { cam, ball, camLive }
  } else {
    // sem filme: a bola cai do alto e para na lateral
    for (const f of Object.values(figs)) f.opacity = 0
    playing.value = false
    if (!reduced) gsap.from(exitFx, { dy: -1.2, duration: 1.1, ease: 'bounce.out' })
    startIdle()
  }
})

onBeforeUnmount(() => {
  gsap.ticker.remove(tick)
  tl?.kill()
  loaderTl?.kill()
  idleLoop?.kill()
  gsap.killTweensOf([ball, ball.spin, hero, scenery, exitFx, cam, rim, fx])
  ro?.disconnect()
  renderer?.dispose()
})

// cena fixa ----------------------------------------------------------
/** linha do fundo da quadra (onde o chão encontra a parede) */
const FAR = GROUND - 70
const SIDE_FAR = FAR + 16
const SIDE_NEAR = GROUND + 150
const MID = (SIDE_FAR + SIDE_NEAR) / 2
/** linha de quadra perpendicular, em perspectiva leve */
const slant = (x: number) => `M${x - 16} ${SIDE_FAR} L${x + 30} ${SIDE_NEAR}`
const halfEllipse = (cx: number, rx: number, ry: number, dir: 1 | -1) =>
  `M${cx} ${MID - ry} A${rx} ${ry} 0 0 ${dir === -1 ? 0 : 1} ${cx} ${MID + ry}`

interface Venue {
  id: string
  from: number
  to: number
  wallTop: string
  wallLow: string
  floor: string
  edge: string
  board: string
  label: string
  lines: string
  paint?: string
}

const VENUES: Venue[] = [
  {
    id: 'futsal',
    from: -3200,
    to: SEAMS[0],
    wallTop: 'oklch(14% 0.03 262)',
    wallLow: 'oklch(30% 0.07 255)',
    floor: 'oklch(47% 0.13 252)',
    edge: 'oklch(62% 0.18 40)',
    board: 'oklch(66% 0.2 38)',
    label: 'FUTSAL',
    lines: [slant(-560), `M-710 ${MID} a150 44 0 1 0 300 0 a150 44 0 1 0 -300 0`, slant(GOAL_FUTSAL), halfEllipse(GOAL_FUTSAL, 280, 62, -1)].join(' '),
  },
  {
    id: 'volei',
    from: SEAMS[0],
    to: SEAMS[1],
    wallTop: 'oklch(14% 0.03 225)',
    wallLow: 'oklch(31% 0.07 215)',
    floor: 'oklch(64% 0.15 50)',
    edge: 'oklch(44% 0.11 250)',
    board: 'oklch(80% 0.15 88)',
    label: 'VÔLEI',
    lines: [slant(NET_V), slant(NET_V - 300), slant(NET_V + 300), slant(NET_V - 900)].join(' '),
  },
  {
    id: 'handebol',
    from: SEAMS[1],
    to: SEAMS[2],
    wallTop: 'oklch(14% 0.03 300)',
    wallLow: 'oklch(30% 0.08 295)',
    floor: 'oklch(52% 0.11 165)',
    edge: 'oklch(42% 0.11 255)',
    board: 'oklch(68% 0.16 150)',
    label: 'HANDEBOL',
    lines: [slant(STATION.handebol - 700), slant(GOAL_HAND), halfEllipse(GOAL_HAND, 330, 60, -1)].join(' '),
    paint: halfEllipse(GOAL_HAND, 330, 60, -1) + ' Z',
  },
  {
    id: 'tenis',
    from: SEAMS[2],
    to: SEAMS[3],
    wallTop: 'oklch(14% 0.03 160)',
    wallLow: 'oklch(30% 0.07 155)',
    floor: 'oklch(50% 0.12 245)',
    edge: 'oklch(52% 0.11 150)',
    board: 'oklch(87% 0.17 115)',
    label: 'TÊNIS',
    lines: [slant(STATION.tenis + 560), slant(STATION.tenis + 230), slant(STATION.tenis + 890), `M${STATION.tenis + 230} ${MID} H${STATION.tenis + 890}`, slant(STATION.tenis - 420)].join(' '),
  },
  {
    id: 'basquete',
    from: SEAMS[3],
    to: 11000,
    wallTop: 'oklch(13% 0.02 40)',
    wallLow: 'oklch(29% 0.06 45)',
    floor: 'oklch(69% 0.1 68)',
    edge: 'oklch(42% 0.12 30)',
    board: 'oklch(66% 0.2 38)',
    label: 'BASQUETE',
    lines: [slant(RIM.x + 150), `M${RIM.x + 150} ${MID - 40} L${RIM.x - 330} ${MID - 40} L${RIM.x - 300} ${MID + 40} L${RIM.x + 180} ${MID + 40}`, halfEllipse(RIM.x + 120, 640, 68, -1), slant(STATION.basquete - 200)].join(' '),
    paint: `M${RIM.x + 150} ${MID - 40} L${RIM.x - 330} ${MID - 40} L${RIM.x - 300} ${MID + 40} L${RIM.x + 180} ${MID + 40} Z`,
  },
]
const boardTexts = (v: Venue) => {
  const out: { x: number; t: string }[] = []
  for (let x = v.from + 160, i = 0; x < Math.min(v.to, 9000) - 120; x += 460, i++) out.push({ x, t: i % 2 ? 'JOGOS' : v.label })
  return out
}
const lights = (v: Venue) => {
  const out: number[] = []
  for (let x = v.from + 240; x < Math.min(v.to, 9000); x += 520) out.push(x)
  return out
}

const goal = (x: number, dir: 1 | -1, h = 300, depth = 110) => {
  const top = GROUND - h
  const back = x - dir * depth
  const lines: string[] = []
  for (let i = 1; i < 7; i++) {
    const t = i / 7
    lines.push(`M${x - dir * depth * t} ${top + 20 * t} L${x - dir * depth * t} ${GROUND - 4 * t}`)
  }
  for (let i = 1; i < 6; i++) {
    const y = top + ((GROUND - top) * i) / 6
    lines.push(`M${x} ${y} L${back} ${y + 8}`)
  }
  return { frame: `M${x} ${GROUND} V${top} L${back} ${top + 20} V${GROUND - 4}`, net: lines.join(' ') }
}
const futsalGoal = goal(GOAL_FUTSAL, -1)
const handGoal = goal(GOAL_HAND, -1, 300, 120)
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
</script>

<template>
  <div ref="root" class="stage" :data-playing="playing || undefined">
    <svg class="world" :viewBox="`0 0 ${vw.toFixed(2)} ${VH}`" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient v-for="v in VENUES" :id="`wall-${v.id}`" :key="v.id" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" :stop-color="v.wallTop" />
          <stop offset="1" :stop-color="v.wallLow" />
        </linearGradient>
        <radialGradient id="intro-glow">
          <stop offset="0" stop-color="#fff" stop-opacity="0.32" />
          <stop offset="0.35" stop-color="#fff" stop-opacity="0.08" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="intro-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.09" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="intro-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.16" />
          <stop offset="0.5" stop-color="#fff" stop-opacity="0.02" />
          <stop offset="1" stop-color="#000" stop-opacity="0.25" />
        </linearGradient>
        <linearGradient id="intro-pillar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="oklch(10% 0.02 262)" stop-opacity="0" />
          <stop offset="0.3" stop-color="oklch(10% 0.02 262)" />
          <stop offset="0.7" stop-color="oklch(10% 0.02 262)" />
          <stop offset="1" stop-color="oklch(10% 0.02 262)" stop-opacity="0" />
        </linearGradient>
        <pattern id="intro-crowd" width="46" height="34" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="9" r="6.5" fill="oklch(88% 0.03 60)" opacity="0.2" />
          <rect x="2" y="15" width="16" height="17" rx="6" fill="oklch(70% 0.14 30)" opacity="0.2" />
          <circle cx="33" cy="14" r="6.5" fill="oklch(78% 0.05 50)" opacity="0.18" />
          <rect x="25" y="20" width="16" height="14" rx="6" fill="oklch(72% 0.1 250)" opacity="0.22" />
        </pattern>
        <pattern id="intro-parquet" width="60" height="400" patternUnits="userSpaceOnUse" patternTransform="skewX(14)">
          <path d="M0 0V400" stroke="oklch(40% 0.06 60)" stroke-opacity="0.22" stroke-width="2" />
        </pattern>
        <pattern id="intro-mesh" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 0H12M0 0V12" stroke="#fff" stroke-opacity="0.35" stroke-width="1.2" />
        </pattern>
      </defs>
      <g ref="worldG">
        <g ref="sceneryEl" class="scenery">
          <g v-for="v in VENUES" :key="v.id">
            <!-- parede com arquibancada e luzes -->
            <rect :x="v.from" y="-900" :width="v.to - v.from" :height="FAR + 900" :fill="`url(#wall-${v.id})`" />
            <rect :x="v.from" y="150" :width="v.to - v.from" :height="FAR - 240" fill="url(#intro-crowd)" opacity="0.7" />
            <line :x1="v.from" :y1="FAR - 90" :x2="v.to" :y2="FAR - 90" class="rail" />
            <template v-for="x in lights(v)" :key="x">
              <path :d="`M${x - 30} -60 L${x + 30} -60 L${x + 230} ${FAR} L${x - 230} ${FAR} Z`" fill="url(#intro-beam)" />
              <ellipse :cx="x" cy="-40" rx="280" ry="170" fill="url(#intro-glow)" />
            </template>
            <!-- placas de LED -->
            <rect :x="v.from" :y="FAR - 70" :width="v.to - v.from" height="62" :fill="v.board" opacity="0.92" />
            <rect :x="v.from" :y="FAR - 70" :width="v.to - v.from" height="4" fill="#fff" opacity="0.35" />
            <text v-for="b in boardTexts(v)" :key="b.x" :x="b.x" :y="FAR - 26" class="board-text">{{ b.t }}</text>
            <!-- piso: borda, quadra, linhas e brilho -->
            <rect :x="v.from" :y="FAR - 8" :width="v.to - v.from" height="900" :fill="v.edge" />
            <rect :x="v.from" :y="SIDE_FAR - 8" :width="v.to - v.from" :height="SIDE_NEAR - SIDE_FAR + 16" :fill="v.floor" />
            <rect v-if="v.id === 'basquete'" :x="v.from" :y="SIDE_FAR - 8" :width="v.to - v.from" :height="SIDE_NEAR - SIDE_FAR + 16" fill="url(#intro-parquet)" />
            <path v-if="v.paint" :d="v.paint" :fill="v.edge" opacity="0.55" />
            <path :d="`M${v.from} ${SIDE_FAR} H${v.to} M${v.from} ${SIDE_NEAR} H${v.to} ${v.lines}`" class="court-line" />
            <rect :x="v.from" :y="FAR - 8" :width="v.to - v.from" height="420" fill="url(#intro-sheen)" />
          </g>

          <!-- pilastras entre os ginásios -->
          <g v-for="x in SEAMS" :key="x">
            <rect :x="x - 120" y="-900" width="240" height="2400" fill="url(#intro-pillar)" />
            <line :x1="x" y1="-900" :x2="x" y2="1500" class="seam-line" />
          </g>

          <!-- futsal: gol -->
          <path :d="futsalGoal.net" class="net" />
          <path :d="futsalGoal.frame" class="post" />

          <!-- vôlei: rede -->
          <g>
            <line :x1="NET_V" :y1="GROUND + 6" :x2="NET_V" y2="300" class="post" />
            <path :d="`M${NET_V} 330 L${NET_V + 64} 312 L${NET_V + 64} 420 L${NET_V} 438 Z`" fill="url(#intro-mesh)" />
            <line :x1="NET_V" y1="330" :x2="NET_V + 64" y2="312" class="tape" />
            <line :x1="NET_V + 64" :y1="GROUND - 20" :x2="NET_V + 64" y2="290" class="post thin" />
          </g>

          <!-- handebol: gol -->
          <path :d="handGoal.net" class="net" />
          <path :d="handGoal.frame" class="post striped" />

          <!-- tênis: rede baixa -->
          <g>
            <line :x1="STATION.tenis + 560" :y1="GROUND + 4" :x2="STATION.tenis + 560" :y2="GROUND - 74" class="post" />
            <path :d="`M${STATION.tenis + 560} ${GROUND - 66} L${STATION.tenis + 624} ${GROUND - 86} L${STATION.tenis + 624} ${GROUND - 22} L${STATION.tenis + 560} ${GROUND} Z`" fill="url(#intro-mesh)" />
            <line :x1="STATION.tenis + 560" :y1="GROUND - 66" :x2="STATION.tenis + 624" :y2="GROUND - 86" class="tape" />
          </g>

          <!-- basquete: tabela, aro e rede -->
          <g class="hoop">
            <path :d="`M${RIM.x + 230} ${GROUND + 6} V170 Q${RIM.x + 230} 140 ${RIM.x + 200} 140 H${RIM.x + 70}`" class="pole" />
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
        <g class="fx" />
      </g>

      <!-- camada da tela (não segue a câmera) -->
      <g ref="ringEl" class="ring" :class="{ loading: exiting, rest: heroMode === 'side' }" opacity="0">
        <circle r="146" class="ring-a" />
        <circle r="172" class="ring-b" />
        <g ref="loaderEl" opacity="0">
          <circle r="124" class="loader-track" />
          <circle r="124" class="loader-arc" pathLength="100" />
        </g>
        <text v-if="exiting" y="178" class="loader-text">{{ loaderText }}</text>
      </g>
      <circle v-if="!useGL" ref="fallbackEl" class="fallback-ball" r="0" />
    </svg>

    <canvas v-show="useGL" ref="canvas" class="ball-canvas" :class="{ over: ballOver }" aria-hidden="true" />

    <ComicFilm
      v-if="props.mode === 'intro' && !reduced && useGL"
      ref="film"
      class="film-layer"
      :class="{ on: filmOn }"
      aria-hidden="true"
      @ready="onFilmReady"
      @done="onFilmDone"
      @progress="(p) => (progress = p)"
    />

    <div v-if="playing" class="hud">
      <button type="button" class="skip" @click="skip">
        Pular
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5l8 7-8 7zM15 5v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <Transition name="cap" mode="out-in">
        <div v-if="caption" :key="caption.n + caption.move" class="caption">
          <span class="cap-n num">{{ caption.n }}</span>
          <span class="cap-sport">{{ caption.sport }}</span>
          <span class="cap-move">{{ caption.move }}</span>
        </div>
      </Transition>
      <div class="bar" aria-hidden="true"><span :style="{ transform: `scaleX(${progress})` }" /></div>
    </div>
  </div>
</template>

<style scoped>
@layer components {
  .stage {
    position: absolute;
    inset: 0;
    overflow: hidden;
    color: var(--chalk-50);
  }
  .world, .ball-canvas { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
  .ball-canvas { pointer-events: none; }
  /* depois do filme a bola do login fica por cima da arena que esmaece */
  .ball-canvas.over { z-index: 1; }
  .film-layer { opacity: 0; visibility: hidden; transition: opacity 0.45s, visibility 0s 0.45s; }
  .film-layer.on { opacity: 1; visibility: visible; transition: opacity 0.2s; }

  .rail { stroke: #fff; stroke-opacity: 0.14; stroke-width: 3; }
  .board-text { font: 900 34px/1 var(--font-display); letter-spacing: 0.06em; fill: oklch(15% 0.02 262); fill-opacity: 0.55; text-anchor: middle; }
  .court-line { fill: none; stroke: #fff; stroke-opacity: 0.8; stroke-width: 4; stroke-linejoin: round; }
  .seam-line { stroke: var(--field-500); stroke-opacity: 0.5; stroke-width: 3; }
  .post, .pole { fill: none; stroke: oklch(97% 0.008 85); stroke-width: 8; stroke-linecap: round; stroke-linejoin: round; }
  .post.thin { stroke-width: 5; stroke-opacity: 0.6; }
  .post.striped { stroke: oklch(60% 0.2 28); stroke-dasharray: 24 24; }
  .net { fill: none; stroke: #fff; stroke-opacity: 0.3; stroke-width: 2; }
  .tape { stroke: oklch(97% 0.008 85); stroke-width: 7; stroke-linecap: round; }
  .backboard { fill: oklch(98% 0.006 85 / 0.92); }
  .backboard-box { fill: none; stroke: var(--field-500); stroke-width: 3; }
  .rim { stroke: var(--field-500); stroke-width: 7; stroke-linecap: round; }
  .hoop-net { fill: none; stroke: oklch(98% 0.006 85 / 0.75); stroke-width: 2.5; stroke-linecap: round; }

  .trail { fill: none; stroke: var(--chalk-50); stroke-linecap: round; stroke-linejoin: round; transition: opacity 0.15s; }
  .ball-shadow { fill: oklch(8% 0.02 262); }
  .figures :deep(.fig-shadow) { fill: oklch(8% 0.02 262); }
  .fx :deep(.fx-ring) { fill: none; stroke: #fff; stroke-opacity: 0.9; stroke-width: 3; }
  .fx :deep(.fx-ray) { stroke: var(--field-500); stroke-width: 4; stroke-linecap: round; }
  .ring { pointer-events: none; }
  .ring.loading .ring-a, .ring.loading .ring-b, .ring.rest .ring-a, .ring.rest .ring-b { opacity: 0; transition: opacity 0.25s ease; }
  .ring.loading .loader-arc { stroke-width: 6; }
  .ring.loading .loader-track { stroke-width: 6; }
  .loader-text {
    font: 600 17px/1 var(--font-mono, monospace);
    letter-spacing: 0.18em;
    text-transform: uppercase;
    text-anchor: middle;
    fill: var(--color-text-muted);
  }
  .ring-a { fill: none; stroke: var(--color-accent); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
  .ring-b {
    fill: none;
    stroke: var(--color-line);
    stroke-width: 1.2;
    stroke-dasharray: 2 10;
    vector-effect: non-scaling-stroke;
    transform-origin: 0 0;
    animation: ring-spin 40s linear infinite;
  }
  @keyframes ring-spin { to { rotate: 360deg; } }
  .loader-track { fill: none; stroke: var(--color-line); stroke-width: 3; vector-effect: non-scaling-stroke; }
  .loader-arc { fill: none; stroke: var(--color-accent); stroke-width: 3.5; stroke-linecap: round; stroke-dasharray: 22 78; vector-effect: non-scaling-stroke; }
  .fallback-ball { stroke: var(--pine-900); stroke-width: 2; }

  .hud { position: absolute; inset: 0; pointer-events: none; }
  .skip {
    position: absolute;
    z-index: 2;
    inset-block-start: max(var(--space-5), env(safe-area-inset-top));
    inset-inline-end: var(--gutter);
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch);
    padding-inline: var(--space-4);
    font: 700 var(--text-sm) / 1 var(--font-text);
    /* pílula escura própria: legível sobre o fundo claro e sobre o filme */
    color: oklch(98% 0.006 150);
    background: oklch(17% 0.025 165 / 0.6);
    border: 1px solid oklch(98% 0.006 150 / 0.3);
    border-radius: var(--radius-full);
    backdrop-filter: blur(6px);
    pointer-events: auto;
    cursor: pointer;
    transition: background var(--dur-fast) var(--ease-ui), transform var(--dur-fast) var(--ease-out);
  }
  .skip:hover { background: oklch(17% 0.025 165 / 0.8); }
  .skip:active { transform: scale(0.97); }
  .caption {
    position: absolute;
    inset-inline-start: var(--gutter);
    inset-block-end: calc(var(--space-8) + env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: var(--space-3);
    align-items: end;
  }
  .cap-n { grid-row: span 2; font: 900 clamp(2.2rem, 1.6rem + 2.4vw, 3.8rem) / 0.8 var(--font-display); color: oklch(87% 0.17 95); }
  .cap-sport { font: 900 clamp(1.5rem, 1.1rem + 1.8vw, 2.6rem) / 0.85 var(--font-display); text-transform: uppercase; }
  .cap-move { font: 700 clamp(0.75rem, 0.7rem + 0.3vw, 0.95rem) / 1.2 var(--font-mono); text-transform: uppercase; letter-spacing: 0.14em; color: oklch(98% 0.006 85 / 0.7); }
  .bar { position: absolute; inset-inline: 0; inset-block-end: 0; block-size: 3px; background: oklch(98% 0.006 85 / 0.08); }
  .bar span { display: block; block-size: 100%; background: var(--field-500); transform-origin: left; }

  .cap-enter-active { transition: opacity 0.35s var(--ease-out), translate 0.5s var(--ease-out), clip-path 0.5s var(--ease-out); }
  .cap-leave-active { transition: opacity 0.2s ease, translate 0.25s ease; }
  .cap-enter-from { opacity: 0; translate: 0 24px; clip-path: inset(0 0 100% 0); }
  .cap-leave-to { opacity: 0; translate: 0 -12px; }

  @media (prefers-reduced-motion: reduce) {
    .ring-b { animation: none; }
  }
}
</style>
