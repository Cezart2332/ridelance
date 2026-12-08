import { Badge, cx } from '../dashboard/pfa-ui'
import { ELDRIVE_CAPABILITIES, ELDRIVE_INTEGRATION, ELDRIVE_NETWORK, ELDRIVE_TARIFFS } from '../../data/eldrive'
import { EldriveStations } from './eldrive/EldriveStations'

/**
 * Oferta Eldrive, aceeași componentă în pagina publică de Parteneri și în Beneficii.
 *
 * Urmează structura materialului primit de la partener — trei tarife, blocul de integrare, cele
 * trei lucruri pe care le vezi despre o stație — dar desenată cu kitul nostru, nu cu al lui.
 *
 * Accentul de culoare stă doar pe tarifele mici. Cele trei sume nu sunt trei opțiuni între care
 * alegi: sunt același preț la ore diferite, iar culoarea spune când merită încărcat.
 */
export function EldriveOffer({ title }: { title: string }) {
  return (
    <div className="p-offer">
      <div>
        <h3 className="p-offer__title">{title}</h3>
        <div className="p-offer__grid p-offer__grid--3">
          {ELDRIVE_TARIFFS.map((tariff) => (
            <div key={tariff.key} className={cx('p-tariff', tariff.highlighted && 'is-on')}>
              <strong>{tariff.title}</strong>
              <span>{tariff.scope}</span>
              <b>{tariff.price}</b>
              <small>{tariff.unit}</small>
            </div>
          ))}
        </div>
      </div>

      {/* Ce e integrat la noi, nu la partener */}
      <div className="p-offer__panel">
        <Badge tone="accent">{ELDRIVE_INTEGRATION.badge}</Badge>
        <h4>{ELDRIVE_INTEGRATION.title}</h4>
        <p className="p-offer__count">
          <b>{ELDRIVE_INTEGRATION.stationCount}</b>
          <span>
            {ELDRIVE_INTEGRATION.text}, în {ELDRIVE_NETWORK.area}.
          </span>
        </p>
      </div>

      {/* Ce vezi despre fiecare stație */}
      <div className="p-offer__grid p-offer__grid--3">
        {ELDRIVE_CAPABILITIES.map((capability, index) => (
          <div key={capability.title} className="p-offer__step">
            <span>{String(index + 1).padStart(2, '0')}</span>
            <strong>{capability.title}</strong>
            <p>{capability.text}</p>
          </div>
        ))}
      </div>

      {/* Harta stațiilor, sub ofertă: aceeași în Parteneri și în Beneficii. */}
      <EldriveStations />
    </div>
  )
}
