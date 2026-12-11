export default function Notice({
  title,
  children,
  tone = 'plain',
}: {
  title: string
  children?: React.ReactNode
  tone?: 'plain' | 'warn'
}) {
  return (
    <div className="notice">
      <div className="eyebrow">{tone === 'warn' ? 'Hinweis' : 'toooons'}</div>
      <h1>{title}</h1>
      {children}
    </div>
  )
}
