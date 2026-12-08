import { Tip, cx } from '../dashboard/pfa-ui'

export function TaxRow({
  label,
  value,
  bold,
  highlight,
  info,
}: {
  label: string
  value: string
  bold?: boolean
  highlight?: boolean
  info?: string
}) {
  return (
    <div className={cx('p-taxrow', bold && 'p-taxrow--bold', highlight && 'p-taxrow--hl')}>
      <span className="p-taxrow__label">
        {label}
        {info && <Tip label={`Detalii ${label}`}>{info}</Tip>}
      </span>
      <span className="p-taxrow__value">{value}</span>
    </div>
  )
}
