<script setup lang="ts">
/**
 * O filme da abertura em estilo de quadrinho: cada esporte é uma cena com ilustrações em
 * camadas e câmera 3D. Carrega a arte, avisa `ready`, toca com start() e avisa `done`.
 */
import { gsap } from 'gsap'
import type { Texture } from 'three'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ComicStage, loadTexture, sliceSheet } from '@/components/intro/comic/ComicStage'
import { buildBike, type BikeArt } from '@/components/intro/comic/bikeScene'
import type { ComicFx, SceneCtx } from '@/components/intro/comic/kit'
import { buildTenis, buildVolei, type TenisArt, type VoleiArt } from '@/components/intro/comic/netScenes'
import { buildBasquete, buildHandebol, type BasketArt, type HandArt } from '@/components/intro/comic/sportsScenes'

const root = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const caption = ref<{ n: string; sport: string; move: string } | null>(null)
const pows = ref<{ id: number; text: string; x: number; y: number }[]>([])
type BallSpot = { x: number; y: number; r: number }
const emit = defineEmits<{ ready: []; done: [ball?: BallSpot]; progress: [value: number] }>()

let stage: ComicStage | null = null
let tl: gsap.core.Timeline | null = null
let ro: ResizeObserver | null = null
let powId = 0

const art = (name: string) => loadTexture(`/intro/arte/${name}.webp`)
/** folha nova: 16 desenhos (4 x 4) */
const sheet16 = async (name: string) => sliceSheet(await art(`${name}-16`), 4, 4)
/** o que passa na frente da bola na mesma folha: dedos, pé ou raquete */
const front = async (name: string) => sliceSheet(await art(`${name}-mao`), 4, 4)

async function loadVolei(): Promise<VoleiArt> {
  const [[bg, net, spiker], setter, jump, turn, setterFront, turnFront] = await Promise.all([
    Promise.all(['volei-v4-fundo', 'volei-v4-rede', 'volei-atacante-16'].map(art)),
    sheet16('volei-levantadora-meio'),
    sheet16('volei-atacante-meio'),
    sheet16('volei-extra'),
    front('volei-levantadora-meio-16'),
    front('volei-extra-16'),
  ])
  return { bg, net, setter, setterFront, spiker: [...sliceSheet(spiker, 4, 4), ...jump, ...turn], spikerFront: [...Array(32).fill(undefined), ...turnFront] }
}

async function loadTenis(): Promise<TenisArt> {
  const [[bg, net], turn, start, finish, racket, palm] = await Promise.all([
    Promise.all(['tenis-v4-fundo', 'tenis-v4-rede'].map(art)),
    sheet16('tenis-extra'),
    sheet16('tenis-saque-meio'),
    sheet16('tenis-saque-fim'),
    front('tenis-extra-16'),
    front('tenis-saque-meio-16'),
  ])
  return { bg, net, serveFront: [...racket, ...palm], serve: [...turn, ...start, ...finish] }
}

async function loadAssets() {
  try {
    const [bg, run, mid, kick, orbit, orbitFront] = await Promise.all([
      loadTexture('/intro/arte/futsal-fundo.webp'),
      sheet16('futsal-corrida'),
      sheet16('futsal-bicicleta-meio'),
      loadTexture('/intro/arte/futsal-bicicleta.webp'),
      sheet16('futsal-extra'),
      front('futsal-extra-16'),
    ])
    const futsal: BikeArt = { bg, run, mid, kick: sliceSheet(kick, 4, 3, 12), orbit, orbitFront }
    const [volei, hbTurn, hbBg, tenis, bqTurn, bqBg, hoop, hoopFront, dribble, hbRun, hbThrow, bqShot, hbRunF, hbArmF, hbThrowF, bqArmF, bqShotF, dribbleFront] = await Promise.all([
      loadVolei(),
      sheet16('handebol-extra'),
      loadTexture('/intro/arte/handebol-fundo.webp'),
      loadTenis(),
      sheet16('basquete-extra'),
      loadTexture('/intro/arte/basquete-fundo.webp'),
      loadTexture('/intro/arte/basquete-cesta.webp'),
      loadTexture('/intro/arte/basquete-aro-frente.webp'),
      sheet16('basquete-drible'),
      sheet16('handebol-corrida'),
      sheet16('handebol-arremesso-meio'),
      sheet16('basquete-arremesso-meio'),
      front('handebol-corrida-16'),
      front('handebol-extra-16'),
      front('handebol-arremesso-meio-16'),
      front('basquete-extra-16'),
      front('basquete-arremesso-meio-16'),
      front('basquete-drible-16'),
    ])
    return {
      futsal,
      volei: volei as VoleiArt,
      handebol: { bg: hbBg as Texture, poses: [...hbTurn, ...hbThrow], run: hbRun, runFront: hbRunF, posesFront: [...hbArmF, ...hbThrowF] } satisfies HandArt,
      tenis: tenis as TenisArt,
      basquete: { bg: bqBg as Texture, poses: [...bqTurn, ...bqShot], hoop: hoop as Texture, hoopFront: hoopFront as Texture, dribble, dribbleFront, posesFront: [...bqArmF, ...bqShotF] } satisfies BasketArt,
    }
  } catch {
    return null
  }
}

const fx: ComicFx = {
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
}

let done = false
function finish() {
  if (done) return
  done = true
  tl?.pause()
  // a bola do filme some agora; a do login nasce no mesmo lugar e tamanho, e só a arena esmaece
  let spot: BallSpot | undefined
  if (stage?.ball.visible) spot = stage.ballScreen()
  emit('done', spot)
  // some no quadro seguinte, quando a bola do login já foi desenhada por cima (sem quadro vazio)
  requestAnimationFrame(() => {
    if (!stage) return
    stage.ball.visible = false
    stage.render(0)
  })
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
  ro?.disconnect()
  stage?.dispose()
})
</script>

<template>
  <div ref="root" class="film">
    <canvas ref="canvas" class="gl" />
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
  .film { position: absolute; inset: 0; overflow: hidden; background: oklch(17% 0.025 165); color: var(--chalk-50); }
  .gl { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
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
  .caption { -webkit-text-stroke: 5px oklch(17% 0.025 165); paint-order: stroke fill; text-shadow: 0 3px 0 oklch(17% 0.025 165); }
  .cap-move { -webkit-text-stroke: 3px oklch(17% 0.025 165); }
  /* sombra escura atrás da legenda: legível sobre linhas brancas e piso claro */
  .caption::before {
    content: '';
    position: absolute;
    inset: -3rem -7rem -2.5rem calc(-1 * var(--gutter) - 1rem);
    z-index: -1;
    background: radial-gradient(110% 100% at 0% 100%, oklch(11% 0.025 165 / 0.85), transparent 75%);
  }
  .caption { isolation: isolate; }
  .caption { position: absolute; inset-inline-start: var(--gutter); inset-block-end: var(--space-8); display: grid; grid-template-columns: auto 1fr; column-gap: var(--space-3); align-items: end; }
  .cap-n { grid-row: span 2; font: 900 clamp(2.2rem, 1.6rem + 2.4vw, 3.8rem) / 0.8 var(--font-display); color: oklch(87% 0.17 95); }
  .cap-sport { font: 900 clamp(1.5rem, 1.1rem + 1.8vw, 2.6rem) / 0.85 var(--font-display); text-transform: uppercase; }
  .cap-move { font: 700 0.9rem / 1.2 var(--font-mono); text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.95; }
  .cap-enter-active { transition: opacity 0.35s, translate 0.5s var(--ease-out); }
  .cap-enter-from { opacity: 0; translate: 0 20px; }
}
</style>
