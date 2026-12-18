<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'

interface Props {
  title: string
  eyebrow?: string
  back?: string | boolean
}
const props = defineProps<Props>()
const router = useRouter()

function goBack() {
  if (typeof props.back === 'string') router.push(props.back)
  else if (window.history.length > 1) router.back()
  else router.push('/')
}
</script>

<template>
  <header class="head">
    <div class="row">
      <button v-if="back" type="button" class="back" aria-label="Voltar" @click="goBack">
        <AppIcon name="arrow-left" :size="22" />
      </button>
      <div class="text">
        <p v-if="eyebrow" class="label">{{ eyebrow }}</p>
        <h1 class="title">{{ title }}</h1>
      </div>
      <div class="actions"><slot name="actions" /></div>
    </div>
    <slot />
  </header>
</template>

<style scoped>
@layer components {
  .head { display: grid; gap: var(--space-4); padding-block: max(var(--space-6), env(safe-area-inset-top)) var(--space-4); }
  .row { display: flex; align-items: flex-end; gap: var(--space-3); }
  .back {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: var(--touch);
    block-size: var(--touch);
    margin-block-end: 0.1rem;
    border: var(--line-strong);
    border-radius: 50%;
    background: var(--color-surface);
  }
  .text { flex: 1; min-inline-size: 0; display: grid; gap: var(--space-1); }
  .title { font-size: var(--text-2xl); overflow-wrap: anywhere; }
  .actions { display: flex; gap: var(--space-2); }
}
</style>
