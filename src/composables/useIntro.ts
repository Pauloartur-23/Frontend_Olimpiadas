/**
 * A abertura animada toca uma vez por sessão do navegador: ao abrir o app
 * e de novo depois de sair da conta. Entre login, cadastro e senha ela não repete.
 */
const KEY = 'jogos:intro-vista'

export function shouldPlayIntro(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== '1'
  } catch {
    return true
  }
}

export function markIntroSeen() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* modo privado sem storage: só toca de novo */
  }
}

export function resetIntro() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* idem */
  }
}
