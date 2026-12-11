/** Beträge, die als Knopf angeboten werden (in Euro, wie dein PayPal-Konto). */
export const TIP_AMOUNTS = [3, 5, 10]

/** Macht aus „paypal.me/toooons" eine brauchbare Adresse. */
export function normalizeTipUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim()
  if (!value) return null
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`
  return withProtocol.replace(/\/+$/, '')
}

/** Der in der App gespeicherte Link hat Vorrang vor TIP_URL. */
export function resolveTip(setting: string | null | undefined): string | null {
  return normalizeTipUrl(setting) ?? normalizeTipUrl(process.env.TIP_URL)
}

export function tipLink(base: string, amount: number): string {
  return `${base}/${amount}`
}
