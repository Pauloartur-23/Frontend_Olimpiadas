<script setup lang="ts">
import { gsap } from 'gsap'
import { defineAsyncComponent, ref } from 'vue'
import { useRouter } from 'vue-router'
import type IntroStageType from '@/components/intro/IntroStage.vue'
import { markIntroSeen, shouldPlayIntro } from '@/composables/useIntro'

// three.js e a cena só carregam aqui, sem atrasar o resto do app
const IntroStage = defineAsyncComponent(() => import('@/components/intro/IntroStage.vue'))

interface Props {
  eyebrow: string
  title: string
  lead?: string
}
defineProps<Props>()

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const intro = !reduced && shouldPlayIntro()
const phase = ref<'intro' | 'settled'>(intro ? 'intro' : 'settled')
const sheet = ref<HTMLElement>()
const stage = ref<InstanceType<typeof IntroStageType>>()
const router = useRouter()

/** Fim da abertura: a bola já está na lateral e o login entra do outro lado. */
function settle() {
  markIntroSeen()
  phase.value = 'settled'
  if (reduced || !sheet.value) return
  const wide = window.matchMedia('(width >= 48rem) and (min-aspect-ratio: 21/20)').matches
  gsap.from(sheet.value, wide ? { x: 70, autoAlpha: 0, duration: 0.9, ease: 'power3.out' } : { y: 50, autoAlpha: 0, duration: 0.9, ease: 'power3.out' })
  gsap.from(sheet.value.querySelectorAll('.sheet-inner > *'), { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.25, ease: 'power3.out' })
}

/** Baixa as telas da rota de destino enquanto a bola gira no centro. */
function preload(to: string): Promise<unknown> {
  const loaders = router
    .resolve(to)
    .matched.flatMap((m) => Object.values(m.components ?? {}))
    .map((c) => (typeof c === 'function' ? (c as () => Promise<unknown>)() : null))
  return Promise.all(loaders)
}

/**
 * Chamado logo depois de entrar: a folha some e a bola gira no centro até a página estar pronta.
 * Se a página não carregar, a folha volta e o erro sobe para a tela mostrar.
 */
async function leave(to = '/') {
  markIntroSeen()
  const ready = preload(to)
  if (reduced) return void (await ready)
  // só some (sem descer): descer deixava a página mais alta e piscava a barra de rolagem
  gsap.to(sheet.value!, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' })
  try {
    await stage.value?.exit(ready)
  } catch (e) {
    gsap.to(sheet.value!, { autoAlpha: 1, duration: 0.4, ease: 'power2.out', delay: 0.3 })
    throw e
  }
}

defineExpose({ leave })
</script>

<template>
  <div class="auth theme-night" :data-phase="phase">
    <div class="stage-wrap">
      <IntroStage ref="stage" :mode="intro ? 'intro' : 'idle'" @done="settle" />
    </div>
    <main ref="sheet" class="sheet" :inert="phase === 'intro' || undefined">
      <div class="sheet-inner">
        <p class="label eyebrow">{{ eyebrow }}</p>
        <h1 class="title">{{ title }}</h1>
        <p v-if="lead" class="lead">{{ lead }}</p>
        <slot />
      </div>
      <footer class="foot"><slot name="foot" /></footer>
    </main>
  </div>
</template>

<style scoped>
@layer components {
  .auth {
    position: relative;
    min-block-size: 100dvh;
    color: var(--color-text);
    background:
      radial-gradient(90% 70% at 20% 50%, oklch(26% 0.04 262) 0%, transparent 70%),
      var(--ink-900);
  }
  .stage-wrap { position: fixed; inset: 0; z-index: 0; }
  .auth[data-phase="intro"] .stage-wrap { z-index: 30; }
  .auth[data-phase="intro"] .sheet { visibility: hidden; }

  /* celular: a bola fica cortada no topo e o login vem embaixo dela */
  .sheet {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    min-block-size: 100dvh;
    padding: calc(min(50vw, 30dvh) + var(--space-6)) var(--gutter) max(var(--space-6), env(safe-area-inset-bottom));
  }
  .sheet-inner { display: flex; flex-direction: column; gap: var(--space-4); inline-size: min(100%, 26rem); margin-inline: auto; }
  .eyebrow { color: var(--color-accent-text); }
  .title { font-size: var(--text-2xl); margin-block-start: calc(-1 * var(--space-2)); }
  .lead { color: var(--color-text-muted); }
  .foot { inline-size: min(100%, 26rem); margin: var(--space-6) auto 0; text-align: center; font-size: var(--text-sm); }

  /* tela larga: meia bola na lateral esquerda, login à direita */
  @media (width >= 48rem) and (min-aspect-ratio: 21/20) {
    .sheet {
      justify-content: center;
      inline-size: 56%;
      margin-inline-start: auto;
      padding: var(--space-12) var(--gutter);
    }
    .sheet-inner, .foot { inline-size: min(100%, 26rem); }
  }
}
</style>
