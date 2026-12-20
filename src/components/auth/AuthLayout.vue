<script setup lang="ts">
import { inject } from 'vue'
import { AUTH_SHELL } from '@/components/auth/authShell'

// conteúdo de uma tela de conta; a bola e a moldura ficam no AuthShell (rota mãe)
interface Props {
  eyebrow: string
  title: string
  lead?: string
}
defineProps<Props>()

const shell = inject(AUTH_SHELL)

/** Logo depois de entrar: a bola gira no centro até a página de destino estar pronta. */
const leave = (to = '/') => shell?.leave(to) ?? Promise.resolve()

defineExpose({ leave })
</script>

<template>
  <div class="panel">
    <p class="eyebrow">{{ eyebrow }}</p>
    <h1 class="title" tabindex="-1">{{ title }}</h1>
    <p v-if="lead" class="lead">{{ lead }}</p>
    <slot />
    <footer class="foot"><slot name="foot" /></footer>
  </div>
</template>

<style scoped>
@layer components {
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

  /* celular: menos espaço para caber sem rolar */
  @media (width < 48rem), (max-aspect-ratio: 21/20) {
    .panel { gap: var(--space-3); }
    .title { font-size: clamp(2.25rem, 1.8rem + 2vw, 2.75rem); }
    .foot { padding-block-start: var(--space-3); }
  }
  /* celular baixinho: o texto de apoio sai para o formulário caber */
  @media (width < 48rem) and (max-height: 42rem) {
    .lead { display: none; }
  }
  @media (width >= 48rem) and (min-aspect-ratio: 21/20) {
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
