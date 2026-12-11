import { TIP_AMOUNTS, tipLink } from '@/lib/tip'

/** Trinkgeld-Block unter einer Galerie – führt zu PayPal, nichts läuft über den Server. */
export default function TipBox({
  base,
  creator,
}: {
  base: string
  creator: string
}) {
  return (
    <section className="tip">
      <div style={{ minWidth: 0 }}>
        <div className="tip-title">Trinkgeld</div>
        <p className="hint">
          Wenn dir das gefällt – direkt per PayPal an {creator}.
        </p>
      </div>
      <div className="row" style={{ gap: 8 }}>
        {TIP_AMOUNTS.map((amount) => (
          <a
            key={amount}
            className="btn btn-sm"
            href={tipLink(base, amount)}
            target="_blank"
            rel="noreferrer"
          >
            {amount} €
          </a>
        ))}
        <a
          className="btn btn-sm btn-primary"
          href={base}
          target="_blank"
          rel="noreferrer"
        >
          Anderer Betrag
        </a>
      </div>
    </section>
  )
}
