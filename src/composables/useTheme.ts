import { ref, watch } from 'vue'

/** Preferência salva no aparelho: segue o sistema, sempre claro ou sempre escuro. */
export type ThemePref = 'sistema' | 'claro' | 'escuro'

const KEY = 'tema'
const media = window.matchMedia('(prefers-color-scheme: dark)')

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'claro' || v === 'escuro' ? v : 'sistema'
  } catch {
    return 'sistema'
  }
}

const pref = ref<ThemePref>(read())
const isDark = ref(false)

function apply() {
  isDark.value = pref.value === 'escuro' || (pref.value === 'sistema' && media.matches)
  const root = document.documentElement
  root.dataset.theme = isDark.value ? 'dark' : 'light'
  // barra do navegador no celular com a cor do fundo
  const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim()
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
  }
  if (bg) meta.content = bg
}

apply()
media.addEventListener('change', () => pref.value === 'sistema' && apply())
watch(pref, (v) => {
  try {
    if (v === 'sistema') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, v)
  } catch {
    /* modo privado: vale só nesta visita */
  }
  apply()
})

export function useTheme() {
  /** alterna claro/escuro a partir do que está na tela */
  const toggle = () => (pref.value = isDark.value ? 'claro' : 'escuro')
  return { pref, isDark, toggle }
}
