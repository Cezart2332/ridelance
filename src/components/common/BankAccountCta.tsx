import { LuChevronDown, LuExternalLink, LuQrCode } from 'react-icons/lu'

import { BCR_ACCOUNT } from '../../data/partners'

/**
 * Deschiderea contului bancar: butonul ȘI codul QR, în aceeași componentă.
 *
 * De ce împreună: cele două erau în două locuri diferite, iar pe ramura „am nevoie de cont"
 * ajunsese să se randeze doar butonul. Pe desktop QR-ul e singura cale rezonabilă de a continua
 * pe telefon, unde onboardingul BCR chiar se face.
 *
 * Pe mobil QR-ul nu dispare — se strânge într-un acordeon: acolo butonul e suficient, dar
 * scanarea de pe alt dispozitiv rămâne un caz real (telefonul altcuiva, tableta).
 *
 * Sursa e una singură (`BCR_ACCOUNT`), deci linkul din buton și cel din QR nu pot diverge.
 */
export function BankAccountCta() {
  const button = (
    <a className="p-btn p-btn--primary p-btn--lg p-bankcta__btn" href={BCR_ACCOUNT.url} target="_blank" rel="noopener noreferrer">
      {BCR_ACCOUNT.ctaLabel}
      <LuExternalLink aria-hidden />
    </a>
  )

  const qr = (
    <div className="p-bankcta__qr">
      <img src={BCR_ACCOUNT.qrImage} alt={BCR_ACCOUNT.qrLabel} />
      <span>
        <LuQrCode aria-hidden />
        {BCR_ACCOUNT.qrLabel}
      </span>
    </div>
  )

  // Pe mobil QR-ul se strânge într-un acordeon; pe ecran lat stă lângă buton. Decide CSS-ul.
  return (
    <div className="p-bankcta">
      {button}
      <div className="p-bankcta__wide">{qr}</div>
      <details className="p-bankcta__more">
        <summary>
          Continuă pe alt dispozitiv
          <LuChevronDown aria-hidden />
        </summary>
        {qr}
      </details>
    </div>
  )
}
