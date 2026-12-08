import { LuGlobe, LuLock, LuShieldCheck } from 'react-icons/lu'

const ITEMS = [
  { Icon: LuLock, label: 'Conexiune securizată' },
  { Icon: LuGlobe, label: 'Date criptate' },
  { Icon: LuShieldCheck, label: 'Acces protejat' },
]

/** Rândul de sub buton, cu linia de separare deasupra. */
export function TrustRow() {
  return (
    <div className="a-trust">
      {ITEMS.map(({ Icon, label }) => (
        <span key={label}>
          <Icon aria-hidden />
          {label}
        </span>
      ))}
    </div>
  )
}
