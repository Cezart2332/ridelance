import { useState, type ReactNode } from 'react'
import { LuPlus, LuStore } from 'react-icons/lu'

import { CASH_REGISTER_FAQ } from '../../../../../data/cashRegisterFaq'
import type { FaqItem } from '../../../../../data/faq'
import { cashRegisterService, type CashFile, type CashRegister, type ZReport } from '../../../../../services/cashRegister.service'
import { documentService } from '../../../../../services/document.service'
import { useApi } from '../../../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { useQuickActionIntent } from '../../../layout/useQuickActionIntent'
import { Button, Card, Dialog, Loading, Money, Note, Page, PageHeader, Stat, Stats, Tabs } from '../../../pfa-ui'
import { CloseMonthDialog, ZReportDialog } from './CashDialogs'
import { MonthTab } from './MonthTab'
import { ZReportsTab } from './ZReportsTab'
import { cashOf, dayLabel, MONTH_STATE, monthLabel, monthOf, reportsOf } from './cashRegisterUtils'

const STEPS = ['Emiți bonurile pe aparatul fiscal', 'Scoți raportul Z la finalul zilei', 'Declari data, numărul Z și suma cash']

type Section = 'z' | 'mf' | 'guide'

/**
 * Casă de marcat: PFA-ul declară rapoartele Z (fiecare e o încasare numerar în RJIP) și închide luna
 * cu raportul MF. Fără aparat conectat.
 */
export function CashRegisterPage() {
  const loaded = useApi(cashRegisterService.get, [])
  // Răspunsul ultimei acțiuni e starea întreagă; are întâietate față de ce s-a încărcat la deschidere.
  const [changed, setChanged] = useState<CashRegister | null>(null)
  const [section, setSection] = useState<Section>('z')
  const [anchorChoice, setAnchor] = useState<string | null>(null)
  const [editing, setEditing] = useState<ZReport | null>(null)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<ZReport | null>(null)
  const [closing, setClosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { intent, clearIntent } = useQuickActionIntent()

  const register = changed ?? loaded.data
  const anchor = anchorChoice ?? register?.today ?? ''
  const month = monthOf(anchor)

  const run = async (work: () => Promise<CashRegister>, fallback: string) => {
    setBusy(true)
    setError('')
    try {
      setChanged(await work())
    } catch (cause) {
      setError(getErrorMessage(cause, fallback))
    } finally {
      setBusy(false)
    }
  }

  const openFile = (file: CashFile) => {
    setError('')
    documentService.openInNewTab(file.id, file.name).catch((cause: unknown) => setError(getErrorMessage(cause, 'Documentul nu poate fi deschis.')))
  }

  const closeReport = () => {
    setAdding(false)
    setEditing(null)
    if (intent === 'raport-z') clearIntent()
  }

  if (!register) {
    return (
      <Shell>
        {loaded.error ? (
          <Note tone="neg" actions={<Button size="sm" onClick={loaded.reload}>Reîncearcă</Button>}>
            {loaded.error}
          </Note>
        ) : (
          <Loading />
        )}
      </Shell>
    )
  }

  if (!register.active) {
    return (
      <Shell>
        {error && <Note tone="neg">{error}</Note>}
        <Card>
          <div className="p-hero">
            <span className="p-hero__icon">
              <LuStore aria-hidden />
            </span>
            <h2 className="p-figure p-figure--md">Lucrezi și cu numerar?</h2>
            <ol className="p-steps">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <Button variant="primary" size="lg" loading={busy} onClick={() => void run(cashRegisterService.activate, 'Casa de marcat nu a putut fi activată.')}>
              Activează casa de marcat
            </Button>
          </div>
        </Card>
        <Card title="Înainte să începi">
          <Guide items={CASH_REGISTER_FAQ.slice(0, 3)} />
        </Card>
      </Shell>
    )
  }

  const reports = reportsOf(register.reports, month)
  const saved = register.months.find((item) => item.period === month)

  return (
    <Shell
      actions={
        <Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)}>
          Adaugă raport Z
        </Button>
      }
    >
      {error && <Note tone="neg">{error}</Note>}

      <Stats cols={3}>
        <Stat label={`Numerar · ${monthLabel(month)}`} value={<Money value={cashOf(reports)} />} />
        <Stat label="Rapoarte Z" value={reports.length} />
        <Stat label="Închidere lunară" value={saved ? MONTH_STATE[saved.state].label : 'Neconfirmată'} />
      </Stats>

      <Tabs
        label="Casă de marcat"
        value={section}
        onChange={setSection}
        items={[
          { value: 'z', label: 'Rapoarte Z' },
          { value: 'mf', label: 'Închidere lunară' },
          { value: 'guide', label: 'Ghid' },
        ]}
      />

      {section === 'z' && (
        <ZReportsTab register={register} anchor={anchor} onAnchor={setAnchor} busy={busy} onAdd={() => setAdding(true)} onEdit={setEditing} onDelete={setDeleting} onFile={openFile} />
      )}
      {section === 'mf' && <MonthTab register={register} month={month} onMonth={(value) => setAnchor(`${value}-01`)} onClose={() => setClosing(true)} onFile={openFile} />}
      {section === 'guide' && (
        <Card
          footer={
            <span className="p-xs p-subtle">
              OUG 49/2019 art. 21, OUG 28/1999,{' '}
              <a href="https://static.anaf.ro/static/10/Anaf/legislatie/OMFP_170_2015.pdf" target="_blank" rel="noopener noreferrer">
                OMFP 170/2015
              </a>
            </span>
          }
        >
          <Guide items={CASH_REGISTER_FAQ} />
        </Card>
      )}

      {(adding || editing || intent === 'raport-z') && (
        <ZReportDialog
          key={editing?.id ?? 'new'}
          report={editing}
          today={register.today}
          onClose={closeReport}
          onSaved={(next, date) => {
            setChanged(next)
            setAnchor(date)
            setSection('z')
            closeReport()
          }}
        />
      )}

      {closing && (
        <CloseMonthDialog
          register={register}
          initialMonth={month}
          onClose={() => setClosing(false)}
          onSaved={(next, closedMonth) => {
            setChanged(next)
            setAnchor(`${closedMonth}-01`)
            setClosing(false)
          }}
        />
      )}

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        width={400}
        title={deleting ? `Ștergi raportul Z nr. ${deleting.number} din ${dayLabel(deleting.date)}?` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              Renunță
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!deleting) return
                const { id } = deleting
                setDeleting(null)
                void run(() => cashRegisterService.deleteReport(id), 'Raportul Z nu a putut fi șters.')
              }}
            >
              Șterge
            </Button>
          </>
        }
      />
    </Shell>
  )
}

function Shell({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <Page>
      <PageHeader title="Casă de marcat" actions={actions} />
      {children}
    </Page>
  )
}

function Guide({ items }: { items: FaqItem[] }) {
  return (
    <div className="p-faq">
      {items.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <div>{item.a}</div>
        </details>
      ))}
    </div>
  )
}
