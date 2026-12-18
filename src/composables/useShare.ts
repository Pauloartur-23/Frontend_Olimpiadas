import { useToast } from './useToast'

export function useShare() {
  const toast = useToast()
  async function shareRoom(name: string, code: string) {
    const url = `${window.location.origin}/c/${code}`
    const text = `Entra na sala "${name}" no Jogos. Código: ${code}`
    if (navigator.share) {
      try {
        await navigator.share({ title: name, text, url })
        return
      } catch (e) {
        if ((e as DOMException).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      toast.success('Convite copiado. É só colar no grupo.')
    } catch {
      toast.info(`Código: ${code}`)
    }
  }
  return { shareRoom }
}
