import { LuCircleCheck } from 'react-icons/lu'

import { partnerLogoFor, partnerNameFor, type PlanFeature } from '../../data/plans'

/**
 * O linie din lista unui plan.
 *
 * Când linia e despre un partener, logoul ține locul numelui scris — „BCR: 50 lei/lună reducere" devine
 * logoul urmat de restul frazei. Numele rămâne în `alt`, ca linia să se citească întreagă cu un
 * cititor de ecran.
 *
 * Cu `showPartnerLogo` stins, numele se scrie cu litere. Nu se șterge pur și simplu: logoul e
 * subiectul frazei, iar fără el ar rămâne „50 lei/lună reducere la abonament" — o reducere fără
 * bancă.
 */
export function PlanFeatureItem({ feature, showPartnerLogo = true }: { feature: PlanFeature; showPartnerLogo?: boolean }) {
  const logo = feature.partner && showPartnerLogo ? partnerLogoFor(feature.partner) : null
  const partnerName = feature.partner && !showPartnerLogo ? partnerNameFor(feature.partner) : null

  return (
    <li className="s-feature">
      <LuCircleCheck aria-hidden className="s-feature__icon" />
      <span>
        {logo && <img src={logo} alt={feature.partner} className="s-feature__logo" />}
        {partnerName && <strong>{partnerName}: </strong>}
        {feature.prefix ? `${feature.prefix} ` : null}
        {feature.strong && <strong>{feature.strong}</strong>}
        {/* Fără spațiu când urmează semn de punctuație: „GRATUITĂ , în oricare" arăta ca o greșeală. */}
        {feature.strong && feature.text && !/^[,.;:]/.test(feature.text) ? ' ' : null}
        {feature.text}
      </span>
    </li>
  )
}
