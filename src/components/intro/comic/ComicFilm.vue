<script setup lang="ts">
/**
 * O filme da abertura em estilo de quadrinho: cada esporte é uma cena com ilustrações em
 * camadas e câmera 3D. Carrega a arte, avisa `ready`, toca com start() e avisa `done`.
 */
import { gsap } from 'gsap'
import type { Texture } from 'three'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ComicStage, loadTexture, sliceSheet } from '@/components/intro/comic/ComicStage'
import { buildBike } from '@/components/intro/comic/bikeScene'
import type { ComicFx, SceneCtx, SportArt } from '@/components/intro/comic/kit'
import { buildTenis, buildVolei, type TenisArt, type VoleiArt } from '@/components/intro/comic/flatScenes'
import { buildBasquete, buildHandebol, type BasketArt, type HandArt } from '@/components/intro/comic/sportsScenes'

const root = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const lines = ref<HTMLCanvasElement>()
const flashEl = ref<HTMLDivElement>()
const caption = ref<{ n: string; sport: string; move: string } | null>(null)
const pows = ref<{ id: number; text: string; x: number; y: number }[]>([])
const emit = defineEmits<{ ready: []; done: []; progress: [value: number] }>()

let stage: ComicStage | null = null
let tl: gsap.core.Timeline | null = null
let ro: ResizeObserver | null = null
const speed = { a: 0 }
let powId = 0

async function loadVolei(): Promise<VoleiArt> {
  const [bg, net, setter, spiker] = await Promise.all(
    ['fundo', 'rede', 'levantadora', 'atacante'].map((n) => loadTexture(`/intro/arte/volei-v4-${n}.webp`)),
  )
  return { bg, net, setter: sliceSheet(setter, 4, 2, 8), spiker: sliceSheet(spiker, 5, 2, 9) }
}

async function loadTenis(): Promise<TenisArt> {
  const [bg, net, serve] = await Promise.all(['fundo', 'rede', 'saque'].map((n) => loadTexture(`/intro/arte/tenis-v4-${n}.webp`)))
  return { bg, net, serve: sliceSheet(serve, 4, 2, 8) }
}

async function loadAssets() {
  try {
    const [sheet, chute, bg] = await Promise.all([
      loadTexture('/intro/arte/bicicleta-poses.webp'),
      loadTexture('/intro/arte/bicicleta-chute.webp'),
      loadTexture('/intro/arte/futsal-fundo.webp'),
    ])
    const poses = sliceSheet(sheet, 3, 2, 6)
    poses[3] = chute
    // sem a mancha de tinta atrás do atleta: deixava a cena carregada
    const splash = undefined
    const futsal: SportArt = { bg, poses, splash }
    const [volei, hbSheet, hbBg, tenis, bqSheet, bqBg, hoop, hoopFront, bqDrib, hbRun] = await Promise.all([
      loadVolei(),
      loadTexture('/intro/arte/handebol-v4-arremesso.webp'),
      loadTexture('/intro/arte/handebol-fundo.webp'),
      loadTenis(),
      loadTexture('/intro/arte/basquete-v4-arremesso.webp'),
      loadTexture('/intro/arte/basquete-fundo.webp'),
      loadTexture('/intro/arte/basquete-cesta.webp'),
      loadTexture('/intro/arte/basquete-aro-frente.webp'),
      loadTexture('/intro/arte/basquete-v4-drible.webp'),
      loadTexture('/intro/arte/handebol-v4-corrida.webp'),
    ])
    return {
      futsal,
      volei: volei as VoleiArt,
      handebol: { bg: hbBg as Texture, poses: sliceSheet(hbSheet as Texture, 4, 2, 8), run: sliceSheet(hbRun as Texture, 4, 2, 8), splash } satisfies HandArt,
      tenis: tenis as TenisArt,
      basquete: { bg: bqBg as Texture, poses: sliceSheet(bqSheet as Texture, 4, 2, 8), hoop: hoop as Texture, hoopFront: hoopFront as Texture, dribble: sliceSheet(bqDrib as Texture, 4, 2, 8) } satisfies BasketArt,
    }
  } catch {
    return null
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
    if (!el) return
    // clarão leve, sem inverter a imagem (mais limpo e mais confortável para a vista)
    gsap.timeline()
      .to(el, { opacity: 0.32 * s, duration: 0.05 })
      .to(el, { opacity: 0, duration: 0.4, ease: 'power2.out' })
  },
  speed(a, dur = 0.8) {
    gsap.fromTo(speed, { a }, { a: 0, duration: dur, ease: 'power2.in' })
  },
  caption(t) {
    caption.value = t
  },
  clear() {
    pows.value = []
  },
  pow(text, x, y, z = 0.3) {
    if (!stage) return
    const [px, py] = stage.project(x, y, z)
    // a palavra não pode sair da tela (no celular ela é larga para a largura)
    const r = root.value!.getBoundingClientRect()
    const sx = Math.min(Math.max(px, r.width * 0.06), r.width * 0.62)
    const sy = Math.min(Math.max(py, r.height * 0.22), r.height * 0.85)
    const id = ++powId
    // uma palavra por vez: a nova tira a anterior
    pows.value = [{ id, text, x: sx, y: sy }]
    setTimeout(() => (pows.value = pows.value.filter((p) => p.id !== id)), 1000)
  },
}

let last = 0
function tick(time: number) {
  const dt = Math.min(0.05, last ? time - last : 0.016)
  last = time
  stage?.render(dt)
  drawLines(time)
}

let done = false
function finish() {
  if (done) return
  done = true
  tl?.pause()
  emit('done')
}

async function prepare() {
  if (!stage) return
  const art = await loadAssets()
  // sem a arte (rede caiu), o filme é pulado
  if (!art || !stage) return finish()
  // o filme: cada esporte numa estação do mundo, um depois do outro
  const root = gsap.timeline({ paused: true, onUpdate: () => emit('progress', root.progress()) })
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
  add(buildBasquete(ctx(800), art.basquete))
  root.call(finish, [], t)
  tl = root
  // texturas e shaders prontos antes de tocar (no celular fraco, a primeira vez de cada cena travava)
  stage.warm()
  // primeiro quadro já desenhado, para não piscar na entrada
  tl.seek(0.001, false)
  emit('ready')
  if (import.meta.env.DEV) (window as unknown as { __bike: unknown }).__bike = { tl, stage }
}

function start() {
  tl?.play(0)
}

/** Pula o resto do filme. */
function skip() {
  tl?.kill()
  finish()
}

defineExpose({ start, skip })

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
  void prepare()
})

onBeforeUnmount(() => {
  gsap.ticker.remove(tick)
  tl?.kill()
  gsap.killTweensOf(speed)
  ro?.disconnect()
  stage?.dispose()
})
</script>

<template>
  <div ref="root" class="film">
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
  </div>
</template>

<style scoped>
@layer components {
  .film { position: absolute; inset: 0; overflow: hidden; background: oklch(18% 0.03 262); color: var(--paper-50); }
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
    animation: pow 0.95s cubic-bezier(0.18, 1, 0.32, 1) both;
  }
  @keyframes pow {
    0% { scale: 0.2; opacity: 0; }
    12% { scale: 1.15; opacity: 1; }
    25% { scale: 1; }
    80% { opacity: 1; }
    100% { opacity: 0; scale: 1.05; }
  }
  /* contorno escuro: a legenda precisa ser lida em cima do piso laranja */
  .caption { -webkit-text-stroke: 5px oklch(18% 0.03 262); paint-order: stroke fill; text-shadow: 0 3px 0 oklch(18% 0.03 262); }
  .cap-move { -webkit-text-stroke: 3px oklch(18% 0.03 262); }
  /* sombra escura atrás da legenda: legível sobre linhas brancas e piso claro */
  .caption::before {
    content: '';
    position: absolute;
    inset: -3rem -7rem -2.5rem calc(-1 * var(--gutter) - 1rem);
    z-index: -1;
    background: radial-gradient(110% 100% at 0% 100%, oklch(12% 0.03 262 / 0.85), transparent 75%);
  }
  .caption { isolation: isolate; }
  .caption { position: absolute; inset-inline-start: var(--gutter); inset-block-end: var(--space-8); display: grid; grid-template-columns: auto 1fr; column-gap: var(--space-3); align-items: end; }
  .cap-n { grid-row: span 2; font: 900 clamp(2.2rem, 1.6rem + 2.4vw, 3.8rem) / 0.8 var(--font-display); color: var(--court-500); }
  .cap-sport { font: 900 clamp(1.5rem, 1.1rem + 1.8vw, 2.6rem) / 0.85 var(--font-display); text-transform: uppercase; }
  .cap-move { font: 700 0.9rem / 1.2 var(--font-mono); text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.95; }
  .cap-enter-active { transition: opacity 0.35s, translate 0.5s var(--ease-out); }
  .cap-enter-from { opacity: 0; translate: 0 20px; }
}
</style>
