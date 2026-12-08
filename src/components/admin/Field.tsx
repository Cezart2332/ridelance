import type { ReactNode } from 'react'

import { cx } from '../dashboard/pfa-ui'
import { isEmptyValue } from './emptyValue'

export interface FieldSpec {
  label: string
  /** Gol, null sau textele-substitut vechi („Nu se aplică") devin „—". */
  value?: string | null
  /** Identificatori numerici (CUI, CNP, CAEN): cifre de lățime egală, ca să se poată compara. */
  numeric?: boolean
}

/**
 * O pereche etichetă/valoare. Fără bordură și fără fundal: un câmp nu e un obiect de sine
 * stătător, e o linie de text cu un capăt mai discret.
 */
export function Field({ label, value, numeric, action }: FieldSpec & { action?: ReactNode }) {
  const empty = isEmptyValue(value)

  return (
    <div className="p-kv">
      <span className="p-kv__label">{label}</span>
      <div className="p-kv__row">
        <span className={cx('p-kv__value', empty && 'is-empty', numeric && 'p-num')}>{empty ? '—' : value}</span>
        {action}
      </div>
    </div>
  )
}
