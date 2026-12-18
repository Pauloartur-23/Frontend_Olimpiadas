<script setup lang="ts">
/** Quadra desenhada traço a traço: a assinatura da tela de entrada. */
</script>

<template>
  <svg class="art" viewBox="0 0 400 240" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <g class="lines">
      <rect x="20" y="20" width="360" height="200" rx="4" pathLength="1" />
      <line x1="200" y1="20" x2="200" y2="220" pathLength="1" />
      <circle cx="200" cy="120" r="34" pathLength="1" />
      <path d="M20 70h46v100H20" pathLength="1" />
      <path d="M380 70h-46v100h46" pathLength="1" />
      <path d="M66 92a28 28 0 0 1 0 56" pathLength="1" />
      <path d="M334 92a28 28 0 0 0 0 56" pathLength="1" />
    </g>
    <circle class="ball" cx="200" cy="120" r="5" />
  </svg>
</template>

<style scoped>
@layer components {
  .art { inline-size: 100%; block-size: 100%; }
  .lines { fill: none; stroke: var(--color-accent); stroke-width: 2.2; stroke-linecap: round; }
  .lines > * {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: draw 1.4s var(--ease-out) forwards;
  }
  .lines > :nth-child(2) { animation-delay: 0.25s; }
  .lines > :nth-child(3) { animation-delay: 0.45s; }
  .lines > :nth-child(n + 4) { animation-delay: 0.65s; }
  .ball { fill: var(--color-invert-text); animation: bounce 2.6s var(--ease-out) 1.2s infinite; transform-origin: center; transform-box: fill-box; opacity: 0; }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes bounce {
    0% { opacity: 1; translate: -120px 40px; }
    35% { translate: 0 -10px; }
    70% { translate: 110px 30px; }
    100% { opacity: 1; translate: -120px 40px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .lines > * { stroke-dashoffset: 0; animation: none; }
    .ball { animation: none; opacity: 1; }
  }
}
</style>
