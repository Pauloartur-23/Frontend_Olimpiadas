<script setup lang="ts">
/**
 * Página de teste da abertura em estilo de quadrinho (só a bicicleta do futsal).
 * Fica em /abertura-teste até a arte ser aprovada.
 */
import { gsap } from 'gsap'
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ComicStage, loadTexture, sliceSheet } from '@/components/intro/comic/ComicStage'
import { buildBike } from '@/components/intro/comic/bikeScene'
import type { ComicFx, SceneCtx, SportArt } from '@/components/intro/comic/kit'
import { buildHandebol, buildTenis, buildVolei } from '@/components/intro/comic/sportsScenes'

const root = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const lines = ref<HTMLCanvasElement>()
const flashEl = ref<HTMLDivElement>()
const caption = ref<{ n: string; sport: string; move: string } | null>(null)
const pows = ref<{ id: number; text: string; x: number; y: number }[]>([])
const usingPlaceholder = ref(false)

let stage: ComicStage | null = null
let tl: gsap.core.Timeline | null = null
let ro: ResizeObserver | null = null
const speed = { a: 0 }
let powId = 0

/** Desenho provisório enquanto a arte não chega. */
function placeholder(label: string, w = 512, h = 512, bg = 'transparent'): Texture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(240,100,44,.9)'
  g.strokeStyle = '#111'
  g.lineWidth = 8
  g.beginPath()
  g.ellipse(w / 2, h * 0.55, w * 0.18, h * 0.38, 0, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.fillStyle = '#fff'
  g.font = `bold ${Math.round(h / 10)}px sans-serif`
  g.textAlign = 'center'
  g.fillText(label, w / 2, h * 0.58)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

type Sport = 'volei' | 'handebol' | 'tenis'

async function loadSport(name: Sport, splash?: Texture): Promise<SportArt> {
  const [sheet, hero, bg] = await Promise.all([
    loadTexture(`/intro/arte/${name}-poses.webp`),
    loadTexture(`/intro/arte/${name}-hero.webp`),
    loadTexture(`/intro/arte/${name}-fundo.webp`),
  ])
  const poses = sliceSheet(sheet, 3, 2, 6)
  // o golpe vem em tamanho cheio, porque é nele que a câmera chega mais perto
  poses[4] = hero
  return { bg, poses, splash }
}

async function loadAssets() {
  try {
    const [sheet, chute, bg, splash] = await Promise.all([
      loadTexture('/intro/arte/bicicleta-poses.webp'),
      loadTexture('/intro/arte/bicicleta-chute.webp'),
      loadTexture('/intro/arte/futsal-fundo.webp'),
      loadTexture('/intro/arte/mancha.webp').catch(() => undefined),
    ])
    const poses = sliceSheet(sheet, 3, 2, 6)
    poses[3] = chute
    const futsal: SportArt = { bg, poses, splash }
    const [volei, handebol, tenis] = await Promise.all((['volei', 'handebol', 'tenis'] as const).map((n) => loadSport(n, splash)))
    return { futsal, volei, handebol, tenis }
  } catch {
    usingPlaceholder.value = true
    const ph: SportArt = {
      bg: placeholder('GINÁSIO', 1536, 1024, '#1b2a4a'),
      poses: ['1', '2', '3', '4', '5', '6'].map((l) => placeholder(l)),
    }
    return { futsal: ph, volei: ph, handebol: ph, tenis: ph }
  }
}

function drawLines(time: number) {
  const c = lines.value
  if (!c) return
  const g = c.getContext('2d')!
  const w = (c.width = c.clientWidth)
  const h = (c.height = c.clientHeight)
  g.clearRect(0, 0, w, h)
  if (speed.a < 0.01) return
  const cx = w / 2
  const cy = h / 2
  const R = Math.hypot(w, h) / 2
  g.strokeStyle = `rgba(255,255,255,${0.75 * speed.a})`
  const n = 90
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 12.9898 + Math.floor(time * 24)) * 0.05
    const r0 = R * (0.42 + 0.3 * Math.abs(Math.sin(i * 78.233 + Math.floor(time * 24))))
    g.lineWidth = 1 + (i % 3)
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R)
    g.stroke()
  }
}

const fx: ComicFx = {
  flash(s) {
    const el = flashEl.value
    const cv = canvas.value
    if (!el || !cv) return
    // quadro de impacto: dois quadros invertidos e um clarão branco
    gsap.timeline()
      .set(cv, { filter: 'invert(1) contrast(1.6) saturate(0)' })
      .set(el, { opacity: 0.85 * s })
      .set(cv, { filter: 'none' }, 0.07)
      .to(el, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 0.07)
  },
  speed(a, dur = 0.8) {
    gsap.fromTo(speed, { a }, { a: 0, duration: dur, ease: 'power2.in' })
  },
  caption(t) {
    caption.value = t
  },
  pow(text, x, y, z = 0.3) {
    if (!stage) return
    const [sx, sy] = stage.project(x, y, z)
    const id = ++powId
    pows.value.push({ id, text, x: sx, y: sy })
    setTimeout(() => (pows.value = pows.value.filter((p) => p.id !== id)), 1400)
  },
}

let last = 0
function tick(time: number) {
  const dt = Math.min(0.05, last ? time - last : 0.016)
  last = time
  stage?.render(dt)
  drawLines(time)
}

async function play() {
  if (!stage) return
  tl?.kill()
  const art = await loadAssets()
  // o filme: cada esporte numa estação do mundo, um depois do outro
  const root = gsap.timeline({ paused: true })
  const ctx = (ox: number): SceneCtx => ({ stage: stage!, fx, root, ox })
  let t = 0
  const add = (scene: gsap.core.Timeline) => {
    root.add(scene, t)
    t += scene.labels.fim ?? scene.duration()
  }
  add(buildBike(ctx(0), art.futsal))
  add(buildVolei(ctx(200), art.volei))
  add(buildHandebol(ctx(400), art.handebol))
  add(buildTenis(ctx(600), art.tenis))
  tl = root
  tl.play(0)
  if (import.meta.env.DEV) (window as unknown as { __bike: unknown }).__bike = { tl, stage }
}

function replay() {
  if (!stage || !tl) return
  // recria a cena do zero (planos novos)
  const cv = canvas.value!
  stage.dispose()
  stage = new ComicStage(cv)
  measure()
  void play()
}

function measure() {
  const r = root.value!.getBoundingClientRect()
  stage?.setSize(r.width, r.height)
}

onMounted(() => {
  stage = new ComicStage(canvas.value!)
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(root.value!)
  gsap.ticker.add(tick)
  void play()
})

onBeforeUnmount(() => {
  gsap.ticker.remove(tick)
  tl?.kill()
  ro?.disconnect()
  stage?.dispose()
})
</script>

<template>
  <div ref="root" class="teste">
    <canvas ref="canvas" class="gl" />
    <canvas ref="lines" class="lines" />
    <div ref="flashEl" class="flash" />
    <span v-for="p in pows" :key="p.id" class="pow" :style="{ left: `${p.x}px`, top: `${p.y}px` }">{{ p.text }}</span>
    <Transition name="cap">
      <div v-if="caption" class="caption">
        <span class="cap-n">{{ caption.n }}</span>
        <span class="cap-sport">{{ caption.sport }}</span>
        <span class="cap-move">{{ caption.move }}</span>
      </div>
    </Transition>
    <button type="button" class="again" @click="replay">Ver de novo</button>
    <p v-if="usingPlaceholder" class="note">Arte provisória: as ilustrações ainda não chegaram.</p>
  </div>
</template>

<style scoped>
@layer components {
  .teste { position: fixed; inset: 0; overflow: hidden; background: oklch(18% 0.03 262); color: var(--paper-50); }
  .gl, .lines { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
  .lines { pointer-events: none; mix-blend-mode: screen; }
  .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
  .pow {
    position: absolute;
    translate: -10% -130%;
    rotate: -8deg;
    font: 900 clamp(3rem, 2rem + 5vw, 7rem) / 1 var(--font-display);
    color: oklch(88% 0.17 95);
    -webkit-text-stroke: 4px #111;
    paint-order: stroke;
    text-shadow: 6px 6px 0 #111;
    pointer-events: none;
    animation: pow 1.3s cubic-bezier(0.18, 1, 0.32, 1) both;
  }
  @keyframes pow {
    0% { scale: 0.2; opacity: 0; }
    12% { scale: 1.15; opacity: 1; }
    25% { scale: 1; }
    80% { opacity: 1; }
    100% { opacity: 0; scale: 1.05; }
  }
  .caption { position: absolute; inset-inline-start: var(--gutter); inset-block-end: var(--space-8); display: grid; grid-template-columns: auto 1fr; column-gap: var(--space-3); align-items: end; }
  .cap-n { grid-row: span 2; font: 900 clamp(2.2rem, 1.6rem + 2.4vw, 3.8rem) / 0.8 var(--font-display); color: var(--court-500); }
  .cap-sport { font: 900 clamp(1.5rem, 1.1rem + 1.8vw, 2.6rem) / 0.85 var(--font-display); text-transform: uppercase; }
  .cap-move { font: 700 0.9rem / 1.2 var(--font-mono); text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.75; }
  .cap-enter-active { transition: opacity 0.35s, translate 0.5s var(--ease-out); }
  .cap-enter-from { opacity: 0; translate: 0 20px; }
  .again { position: absolute; inset-block-start: var(--space-5); inset-inline-end: var(--gutter); padding: 0.6rem 1rem; border-radius: 999px; background: oklch(98% 0.006 85 / 0.12); border: 1px solid oklch(98% 0.006 85 / 0.3); color: inherit; font-weight: 700; cursor: pointer; }
  .note { position: absolute; inset-block-start: var(--space-5); inset-inline-start: var(--gutter); opacity: 0.7; font-size: var(--text-sm); }
}
</style>
