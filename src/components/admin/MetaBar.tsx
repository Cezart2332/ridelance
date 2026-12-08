export interface MetaItem {
  label: string
  value: string
}

/**
 * Metadate pe o linie, sub antet. Înlocuiește rândul de „KPI cards": plan, status, tip
 * înregistrare nu sunt metrici, sunt etichete — nu merită tratament de card.
 */
export function MetaBar({ items }: { items: MetaItem[] }) {
  return (
    <div className="p-metabar">
      {items.map((item) => (
        <div key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value || '—'}</strong>
        </div>
      ))}
    </div>
  )
}
