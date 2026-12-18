<script setup lang="ts">
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { defineAsyncComponent, nextTick, ref } from 'vue'
import type IntroStageType from '@/components/intro/IntroStage.vue'
import { markIntroSeen, shouldPlayIntro } from '@/composables/useIntro'

gsap.registerPlugin(Flip)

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
const hero = ref<HTMLElement>()
const sheet = ref<HTMLElement>()
const brand = ref<HTMLElement>()
const stage = ref<InstanceType<typeof IntroStageType>>()

async function settle() {
  markIntroSeen()
  if (!hero.value) return
  const state = Flip.getState(hero.value)
  phase.value = 'settled'
  await nextTick()
  const wide = window.matchMedia('(width >= 64rem)').matches
  Flip.from(state, { duration: 1.15, ease: 'power3.inOut', absolute: true })
  gsap.from(sheet.value!, wide ? { x: 90, autoAlpha: 0, duration: 0.9, delay: 0.45, ease: 'power3.out' } : { yPercent: 100, duration: 0.9, delay: 0.4, ease: 'power3.out' })
  gsap.from(sheet.value!.querySelectorAll('.sheet-inner > *'), { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.75, ease: 'power3.out' })
  gsap.from(brand.value!.children, { yPercent: 110, autoAlpha: 0, duration: 0.8, stagger: 0.08, delay: 0.7, ease: 'power3.out' })
}

/** Chamado logo depois de entrar: a bola sai da tela e a folha some. */
async function leave() {
  markIntroSeen()
  if (reduced) return
  gsap.to(sheet.value!, { autoAlpha: 0, y: 24, duration: 0.45, ease: 'power2.in' })
  await stage.value?.exit()
}

defineExpose({ leave })
</script>

<template>
  <div class="auth" :data-phase="phase">
    <header ref="hero" class="hero">
      <IntroStage ref="stage" :mode="intro ? 'intro' : 'idle'" :layout="phase === 'intro' ? 'full' : 'panel'" @done="settle" />
      <div ref="brand" class="brand">
        <span class="wordmark" aria-label="Jogos">JOGOS</span>
        <span class="tag label">salas · tabelas · placar</span>
      </div>
    </header>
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
  .auth { display: grid; min-block-size: 100dvh; grid-template-rows: minmax(15rem, 38dvh) 1fr; }
  .hero {
    position: relative;
    overflow: hidden;
    background:
      radial-gradient(120% 80% at 50% 40%, oklch(27% 0.035 262) 0%, transparent 70%),
      var(--color-invert-bg);
    color: var(--color-invert-text);
  }
  .auth[data-phase="intro"] .hero { position: fixed; inset: 0; z-index: 30; }
  .auth[data-phase="intro"] .sheet { visibility: hidden; }
  .auth[data-phase="intro"] .brand { opacity: 0; }
  .brand {
    position: absolute;
    inset-inline-start: var(--gutter);
    inset-block-end: calc(var(--radius-lg) + var(--space-3));
    display: grid;
    gap: var(--space-1);
    pointer-events: none;
  }
  .wordmark {
    font: 900 clamp(3.5rem, 2.4rem + 6vw, 9rem) / 0.78 var(--font-display);
    letter-spacing: -0.01em;
    color: var(--color-invert-text);
  }
  .tag { color: var(--color-accent); }
  .sheet {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    margin-block-start: calc(-1 * var(--radius-lg));
    padding: var(--space-6) var(--gutter) max(var(--space-6), env(safe-area-inset-bottom));
    background: var(--color-bg);
    border-start-start-radius: var(--radius-lg);
    border-start-end-radius: var(--radius-lg);
  }
  .sheet-inner { display: flex; flex-direction: column; gap: var(--space-4); inline-size: min(100%, 26rem); margin-inline: auto; flex: 1; }
  .eyebrow { color: var(--color-accent-text); }
  .title { font-size: var(--text-2xl); margin-block-start: calc(-1 * var(--space-2)); }
  .lead { color: var(--color-text-muted); }
  .foot { inline-size: min(100%, 26rem); margin: var(--space-6) auto 0; text-align: center; font-size: var(--text-sm); }

  @media (width >= 64rem) {
    .auth { grid-template-columns: 1.1fr 1fr; grid-template-rows: none; }
    .hero { position: sticky; inset-block-start: 0; block-size: 100dvh; }
    .brand { inset-block-end: var(--space-12); }
    .sheet { margin: 0; border-radius: 0; justify-content: center; padding-block: var(--space-12); }
    .sheet-inner { flex: none; }
  }
}
</style>
