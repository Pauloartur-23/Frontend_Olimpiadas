<script setup lang="ts">
import { gsap } from 'gsap'
import { defineAsyncComponent, ref } from 'vue'
import { useRouter } from 'vue-router'
import type IntroStageType from '@/components/intro/IntroStage.vue'
import ThemeToggle from '@/components/ui/ThemeToggle.vue'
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
  gsap.from(sheet.value.querySelectorAll('.panel > *, .bar'), { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.25, ease: 'power3.out' })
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
  <div class="auth" :data-phase="phase">
    <div class="stage-wrap">
      <IntroStage ref="stage" :mode="intro ? 'intro' : 'idle'" @done="settle" />
    </div>
    <main ref="sheet" class="sheet" :inert="phase === 'intro' || undefined">
      <header class="bar">
        <span class="brand"><span class="brand-dot" aria-hidden="true" />Jogos</span>
        <ThemeToggle />
      </header>
      <div class="panel">
        <p class="eyebrow">{{ eyebrow }}</p>
        <h1 class="title">{{ title }}</h1>
        <p v-if="lead" class="lead">{{ lead }}</p>
        <slot />
        <footer class="foot"><slot name="foot" /></footer>
      </div>
    </main>
  </div>
</template>

<style scoped>
@layer components {
  .auth {
    position: relative;
    min-block-size: 100dvh;
    overflow-x: clip;
    color: var(--color-text);
    background:
      radial-gradient(90% 70% at 20% 50%, var(--auth-glow) 0%, transparent 70%),
      var(--color-bg);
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
    gap: var(--space-6);
    min-block-size: 100dvh;
    padding: calc(min(50vw, 30dvh) + var(--space-6)) var(--gutter) max(var(--space-6), env(safe-area-inset-bottom));
  }
  .bar {
    position: fixed;
    inset: max(var(--space-3), env(safe-area-inset-top)) var(--gutter) auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
  }
  .bar > * { pointer-events: auto; }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
    font: 800 var(--text-lg) / 1 var(--font-display);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-full);
  }
  .brand-dot {
    inline-size: 0.7rem;
    block-size: 0.7rem;
    background: var(--color-accent);
    border-radius: var(--radius-full);
    box-shadow: 0 0 0 3px var(--color-accent-soft);
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    inline-size: min(100%, 26rem);
    margin-inline: auto;
  }
  .eyebrow {
    align-self: flex-start;
    padding: var(--space-1) var(--space-3);
    font: 700 var(--text-xs) / 1.4 var(--font-mono);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--color-accent-text);
    background: var(--color-accent-soft);
    border-radius: var(--radius-full);
  }
  .title { font-size: var(--text-2xl); margin-block-start: calc(-1 * var(--space-1)); }
  .lead { color: var(--color-text-muted); margin-block-start: calc(-1 * var(--space-2)); }
  .foot {
    padding-block-start: var(--space-4);
    font-size: var(--text-sm);
    text-align: center;
    border-block-start: var(--line);
  }

  /* celular: só o botão de tema por cima da bola; a marca fica para a tela larga */
  @media (width < 48rem), (max-aspect-ratio: 21/20) {
    .brand { display: none; }
    .bar { justify-content: flex-end; }
  }

  /* tela larga: meia bola na lateral esquerda, login num cartão à direita */
  @media (width >= 48rem) and (min-aspect-ratio: 21/20) {
    .sheet {
      justify-content: center;
      inline-size: 56%;
      margin-inline-start: auto;
      gap: var(--space-4);
      padding: var(--space-6) var(--gutter);
    }
    .bar { position: static; inline-size: min(100%, 28rem); margin-inline: auto; }
    .panel {
      inline-size: min(100%, 28rem);
      padding: var(--space-6) var(--space-8);
      background: var(--color-surface);
      border: var(--line);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-pop);
    }
  }
}
</style>
