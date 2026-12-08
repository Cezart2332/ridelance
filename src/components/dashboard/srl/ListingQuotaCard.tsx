import type { ListingQuota } from '../../../services/cars.service'

/**
 * Câte anunțuri mai poate publica flota din abonament. Aceeași formă ca `StatCard`, plus o bară
 * cu cât din pachet s-a folosit. Cifra mare e ce a rămas: asta decide dacă mai poate publica.
 */
export function ListingQuotaCard({ quota }: { quota: ListingQuota }) {
  const full = quota.remaining === 0
  const percent = quota.included > 0 ? Math.min(100, (quota.used / quota.included) * 100) : 0

  return (
    <div className="p-d-stat p-d-stat--md">
      <span className="p-d-stat__label">
        <span className="p-d-stat__text">Anunțuri disponibile</span>
      </span>
      <span className="p-d-stat__value" style={{ color: full ? 'var(--warn)' : undefined }}>
        {quota.remaining} <small className="p-quota__of">din {quota.included}</small>
      </span>
      <div
        className="p-bar"
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${quota.used} din ${quota.included} anunțuri folosite`}
        style={{ height: 5, marginTop: 8 }}
      >
        <span style={{ width: `${percent}%`, background: full ? 'var(--warn)' : undefined }} />
      </div>
      <span className="p-d-stat__helper">
        {full ? 'Toate anunțurile incluse sunt folosite' : `${quota.used} ${quota.used === 1 ? 'publicat' : 'publicate'} · incluse în abonament`}
      </span>
    </div>
  )
}
