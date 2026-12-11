/**
 * Wortmarke: ein Punkt und „toooons“ – die vier o bilden eine kleine Kette.
 * Farbe kommt aus dem Text, standardmäßig Schwarz.
 */
export default function Wordmark({ size = 17 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} aria-label="toooons">
      <span className="wordmark-mark" aria-hidden="true" />
      t<span className="wordmark-rings">oooo</span>ns
    </span>
  )
}
