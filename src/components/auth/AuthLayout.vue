<script setup lang="ts">
import CourtArt from './CourtArt.vue'

interface Props {
  eyebrow: string
  title: string
  lead?: string
}
defineProps<Props>()
</script>

<template>
  <div class="auth">
    <header class="hero">
      <CourtArt class="hero-art" />
      <div class="brand">
        <span class="wordmark" aria-label="Jogos">JOGOS</span>
        <span class="tag label">salas · tabelas · placar</span>
      </div>
    </header>
    <main class="sheet">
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
  .auth { display: grid; min-block-size: 100dvh; grid-template-rows: minmax(14rem, 36dvh) 1fr; }
  .hero {
    position: relative;
    overflow: hidden;
    background: var(--color-invert-bg);
    color: var(--color-invert-text);
  }
  .hero-art { position: absolute; inset: -8% -12% 10%; opacity: 0.9; }
  .brand {
    position: absolute;
    inset-inline: var(--gutter);
    inset-block-end: calc(var(--radius-lg) + var(--space-3));
    display: grid;
    gap: var(--space-1);
  }
  .wordmark {
    font: 900 var(--text-display) / 0.78 var(--font-display);
    letter-spacing: -0.01em;
    color: var(--color-invert-text);
  }
  .tag { color: var(--color-accent); }
  .sheet {
    position: relative;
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
    .hero-art { inset: 10% -6% 22%; }
    .brand { inset-block-end: var(--space-12); }
    .sheet { margin: 0; border-radius: 0; justify-content: center; padding-block: var(--space-12); }
    .sheet-inner { flex: none; }
  }
}
</style>
