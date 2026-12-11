export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fällt unten auf den alten Weg zurück */
  }

  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function shareLink(token: string, base?: string): string {
  const origin = base || (typeof window === 'undefined' ? '' : window.location.origin)
  return `${origin}/s/${token}`
}

/** Paket-Link: ein Link, mehrere Alben. */
export function packageLink(token: string, base?: string): string {
  const origin = base || (typeof window === 'undefined' ? '' : window.location.origin)
  return `${origin}/p/${token}`
}

/** Kurze Anzeige des Links: /s/Hk8vQ2…9dxE – kopiert wird immer der volle Link. */
export function shareTokenLabel(token: string): string {
  if (token.length <= 12) return token
  return `${token.slice(0, 6)}…${token.slice(-4)}`
}

/** Host ohne Protokoll und Pfad, für die Anzeige im Freigabe-Feld. */
export function shareHost(base: string): string {
  return base.replace(/^https?:\/\//, '').split('/')[0]
}
