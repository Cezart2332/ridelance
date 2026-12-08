import type { Car } from '../../../services/cars.service'

/**
 * Pe ce categorii poate lucra mașina. Dacă nu e eligibilă nicăieri, secțiunea nu se randează.
 */
export function VehiclePlatformBadges({ car }: { car: Car }) {
  const platforms = [
    { name: 'Uber', tone: 'uber', categories: car.uberCategories },
    { name: 'Bolt', tone: 'bolt', categories: car.boltCategories },
  ].filter((p) => p.categories.length > 0)

  if (platforms.length === 0) {
    return null
  }

  return (
    <div className="s-vdp-plat">
      <div className="s-vdp-plat__rows">
        {platforms.map((platform) => (
          <div key={platform.name} className={`s-vdp-plat__row s-vdp-plat__row--${platform.tone}`}>
            <strong>{platform.name}</strong>
            {platform.categories.map((category) => (
              <span key={category}>{category}</span>
            ))}
          </div>
        ))}
      </div>
      <p className="s-vdp-plat__note">
        Categoriile de mai sus sunt cele pentru care mașina îndeplinește condițiile de vehicul. Înscrierea pe platformă
        rămâne pe contul tău — te ajutăm cu documentele la momentul potrivit.
      </p>
    </div>
  )
}
