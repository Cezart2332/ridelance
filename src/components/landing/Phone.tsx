import type { CSSProperties } from 'react'
import { LuBatteryFull, LuWifi } from 'react-icons/lu'

import { PHONE_SCREENS, type PhoneScreenKey } from './appScreens'

const BARS = [...new Set(PHONE_SCREENS.map((screen) => screen.bar))]

/**
 * Telefonul cu aplicația. Antetul și bara de jos stau pe loc, ca în aplicație; conținutul alunecă
 * după `--pan` (0–1), scris pe fiecare ecran de cine îl folosește.
 */
export function Phone({ screen, clock, label }: { screen: PhoneScreenKey; clock: string; label: string }) {
  const bar = PHONE_SCREENS.find((item) => item.key === screen)!.bar
  return (
    <div className="l-phone" role="img" aria-label={label}>
      <div className="l-phone__screen">
        <div className="l-phone__status">
          <span>{clock}</span>
          <span>
            <LuWifi />
            <LuBatteryFull />
          </span>
        </div>
        <div className="l-phone__view">
          {PHONE_SCREENS.map((item) => (
            <div key={item.key} data-screen={item.key} className="l-phone__layer" data-on={item.key === screen || undefined} style={{ '--travel': item.travel } as CSSProperties}>
              <img src={item.src} alt="" width={780} height={item.height * 2} loading="lazy" decoding="async" />
              {/* Antetul: aceeași imagine, tăiată la bara de sus. */}
              <span>
                <img src={item.src} alt="" width={780} height={item.height * 2} loading="lazy" decoding="async" />
              </span>
            </div>
          ))}
        </div>
        <div className="l-phone__bar">
          {BARS.map((src) => (
            <img key={src} src={src} alt="" width={780} height={132} loading="lazy" decoding="async" data-on={src === bar || undefined} />
          ))}
        </div>
      </div>
      <i className="l-phone__island" />
    </div>
  )
}
