import type { InjectionKey } from 'vue'

/** O que a moldura das telas de conta oferece às telas filhas. */
export interface AuthShellApi {
  leave(to?: string): Promise<void>
}

export const AUTH_SHELL: InjectionKey<AuthShellApi> = Symbol('auth-shell')
