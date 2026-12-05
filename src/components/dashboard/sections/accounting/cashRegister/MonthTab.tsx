import { LuCalendarCheck, LuPaperclip } from 'react-icons/lu'

import type { CashFile, CashRegister } from '../../../../../services/cashRegister.service'
import { Button, Card, Empty, Input, Money, Note, Status } from '../../../pfa-ui'
import { cashOf, MONTH_STATE, monthLabel, monthOf, reportsOf } from './cashRegisterUtils'

/** Închiderea lunii: numerarul din raportul MF față de rapoartele Z, și istoricul lunilor. */
export function MonthTab({
  register,
  month,
  onMonth,
  onClose,
  onFile,
}: {
  register: CashRegister
  month: string
  onMonth: (month: string) => void
  onClose: () => void
  onFile: (file: CashFile) => void
}) {
  const reports = reportsOf(register.reports, month)
  const z = cashOf(reports)
  const saved = register.months.find((item) => item.period === month)
  const difference = saved ? Math.round((saved.cash - z) * 100) / 100 : null
  const state = saved ? MONTH_STATE[saved.state] : { label: 'În așteptare', tone: 'neutral' as const }

  return (
    <div className="p-grid p-grid--2">
      <Card
        title={`Închidere ${monthLabel(month).toLowerCase()}`}
        aside={
          <Input
            type="month"
            aria-label="Luna închiderii"
            value={month}
            max={monthOf(register.today)}
            onChange={(event) => onMonth(event.target.value || monthOf(register.today))}
            style={{ height: 30, width: 'auto' }}
          />
        }
        footer={
          <>
            <Status tone={state.tone}>{state.label}</Status>
            <span className="p-spacer" />
            <Button variant="primary" size="sm" disabled={month > monthOf(register.today)} onClick={onClose}>
              {saved ? 'Actualizează' : 'Închide luna'}
            </Button>
          </>
        }
      >
        <div className="p-lines">
          <div>
            <span className="p-muted">Rapoarte Z</span>
            <span className="p-num">{reports.length}</span>
          </div>
          <div>
            <span className="p-muted">Numerar din Z</span>
            <Money value={z} />
          </div>
          <div>
            <span className="p-muted">Numerar din MF</span>
            {saved ? <Money value={saved.cash} /> : <span className="p-subtle">—</span>}
          </div>
          <div className="p-lines__total">
            <span>Diferență</span>
            {difference === null ? <span className="p-subtle">—</span> : <Money value={difference} className={difference ? 'p-warn' : undefined} />}
          </div>
        </div>
        {Boolean(difference) && (
          <div style={{ marginTop: 12 }}>
            <Note tone="warn">Raportul MF nu adaugă o a doua încasare. Dacă nu separă numerarul, cere ajutor înainte de confirmare.</Note>
          </div>
        )}
      </Card>

      <Card flush bare title="Luni închise">
        {register.months.length === 0 ? (
          <Empty icon={LuCalendarCheck} title="Nicio lună închisă" />
        ) : (
          <ul className="p-list p-list--hover" data-testid="mf-months">
            {register.months.map((item) => (
              <li key={item.period} onClick={() => onMonth(item.period)} style={{ cursor: 'pointer' }}>
                <div className="p-item__main">
                  <div className="p-item__title">{monthLabel(item.period)}</div>
                  {item.files.length > 0 && (
                    <div className="p-item__sub p-row" style={{ gap: 6 }}>
                      {item.files.map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          className="p-btn p-btn--link p-btn--sm"
                          style={{ maxWidth: 200 }}
                          onClick={(event) => {
                            event.stopPropagation()
                            onFile(file)
                          }}
                        >
                          <LuPaperclip aria-hidden />
                          <span className="p-ellipsis">{file.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="p-item__end">
                  <Money value={item.cash} />
                  <Status tone={MONTH_STATE[item.state].tone}>{MONTH_STATE[item.state].label}</Status>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
