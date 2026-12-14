import type { NocturneApi } from '../../shared/types'

declare global {
  interface Window {
    nocturne?: NocturneApi
  }

  interface HTMLVideoElement {
    webkitEnterFullscreen?: () => void
    webkitDisplayingFullscreen?: boolean
  }
}

export {}
