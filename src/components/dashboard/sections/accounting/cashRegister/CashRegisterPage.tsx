import { useState, type ReactNode } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogTitle,
  Link,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import PointOfSaleRoundedIcon from '@mui/icons-material/PointOfSaleRounded'

import { CASH_REGISTER_FAQ } from '../../../../../data/cashRegisterFaq'
import type { FaqItem } from '../../../../../data/faq'
import { cashRegisterService, type CashFile, type CashRegister, type ZReport } from '../../../../../services/cashRegister.service'
import { documentService } from '../../../../../services/document.service'
import { useApi } from '../../../../../shared/accounting/ui/useApi'
import { formatLei } from '../../../../../shared/money'
import { getErrorMessage } from '../../../../../utils/errorHandler'
import { DASHBOARD_TOKENS as T } from '../../../dashboardTheme'
import { useQuickActionIntent } from '../../../layout/useQuickActionIntent'
import { PageHeader, Panel, StatCard, StatGrid } from '../../../ui'
import { CloseMonthDialog, ZReportDialog } from './CashDialogs'
import { MonthTab } from './MonthTab'
import { ZReportsTab } from './ZReportsTab'
import { cashOf, dayLabel, MONTH_STATE, monthLabel, monthOf, reportsOf } from './cashRegisterUtils'

const STEPS = [
  'Emiți bonurile pe aparatul fiscal',
  'Scoți raportul Z la finalul zilei',
  'Declari data, numărul Z și suma cash',
]

type Section = 'z' | 'mf' | 'guide'

/**
 * Casă de marcat: PFA-ul declară rapoartele Z (fiecare e o încasare numerar în RJIP) și închide luna cu
 * raportul MF. Fără aparat conectat.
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
          <Alert severity="error" action={<Button onClick={loaded.reload}>Reîncearcă</Button>}>{loaded.error}</Alert>
        ) : (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        )}
      </Shell>
    )
  }

  if (!register.active) {
    return (
      <Shell>
        {error && <Alert severity="error">{error}</Alert>}
        <Panel>
          <Stack sx={{ alignItems: 'center', textAlign: 'center', gap: 2, py: { xs: 2, md: 4 } }}>
            <Box sx={{ width: 60, height: 60, borderRadius: `${T.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: T.accentWash, color: T.accent }}>
              <PointOfSaleRoundedIcon sx={{ fontSize: 30 }} />
            </Box>
            <Typography sx={{ fontWeight: 800, fontSize: '1.2rem', color: T.ink }}>Lucrezi și cu numerar?</Typography>
            <Button variant="contained" disabled={busy} onClick={() => void run(cashRegisterService.activate, 'Casa de marcat nu a putut fi activată.')}>
              {busy ? <CircularProgress size={18} color="inherit" /> : 'Activează casa de marcat'}
            </Button>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, width: '100%', maxWidth: 760, mt: 1 }}>
              {STEPS.map((step, index) => (
                <Typography key={step} sx={{ p: 1.5, textAlign: 'left', fontWeight: 600, fontSize: '0.88rem', color: T.ink, border: `1px solid ${T.border}`, borderRadius: `${T.radius.md}px` }}>
                  {index + 1}. {step}
                </Typography>
              ))}
            </Box>
          </Stack>
        </Panel>
        <Panel title="Înainte să începi">
          <Guide items={CASH_REGISTER_FAQ.slice(0, 3)} />
        </Panel>
      </Shell>
    )
  }

  const reports = reportsOf(register.reports, month)
  const saved = register.months.find((item) => item.period === month)

  return (
    <Shell
      actions={
        <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setAdding(true)}>
          Adaugă raport Z
        </Button>
      }
    >
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}

      <StatGrid columns={3}>
        <StatCard variant="accent" label={`Numerar · ${monthLabel(month)}`} value={formatLei(cashOf(reports))} />
        <StatCard label="Rapoarte Z" value={String(reports.length)} />
        <Box sx={{ gridColumn: { xs: 'span 2', md: 'auto' } }}>
          <StatCard label="Închidere lunară · MF" value={saved ? MONTH_STATE[saved.state].label : 'Neconfirmată'} />
        </Box>
      </StatGrid>

      <Tabs value={section} onChange={(_, value: Section) => setSection(value)} variant="scrollable" allowScrollButtonsMobile>
        <Tab value="z" label="Rapoarte Z" />
        <Tab value="mf" label="Închidere lunară · MF" />
        <Tab value="guide" label="Ghid" />
      </Tabs>

      {section === 'z' && (
        <ZReportsTab
          register={register}
          anchor={anchor}
          onAnchor={setAnchor}
          busy={busy}
          onAdd={() => setAdding(true)}
          onEdit={setEditing}
          onDelete={setDeleting}
          onFile={openFile}
          onMonth={() => setSection('mf')}
        />
      )}
      {section === 'mf' && (
        <MonthTab register={register} month={month} onMonth={(value) => setAnchor(`${value}-01`)} onClose={() => setClosing(true)} onFile={openFile} />
      )}
      {section === 'guide' && (
        <Panel>
          <Guide items={CASH_REGISTER_FAQ} />
          <Typography sx={{ mt: 2, color: T.textMuted, fontSize: '0.82rem' }}>
            OUG 49/2019 art. 21, OUG 28/1999,{' '}
            <Link href="https://static.anaf.ro/static/10/Anaf/legislatie/OMFP_170_2015.pdf" target="_blank" rel="noopener noreferrer">OMFP 170/2015</Link>
          </Typography>
        </Panel>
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

      {deleting && (
        <Dialog open onClose={() => setDeleting(null)} fullWidth maxWidth="xs">
          <DialogTitle sx={{ fontWeight: 800 }}>
            Ștergi raportul Z nr. {deleting.number} din {dayLabel(deleting.date)}?
          </DialogTitle>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button onClick={() => setDeleting(null)}>Renunță</Button>
            <Button
              variant="contained"
              color="error"
              onClick={() => {
                const { id } = deleting
                setDeleting(null)
                void run(() => cashRegisterService.deleteReport(id), 'Raportul Z nu a putut fi șters.')
              }}
            >
              Șterge
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Shell>
  )
}

function Shell({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <Stack spacing={2.5} sx={{ width: '100%', maxWidth: 1280, mx: 'auto' }}>
      <PageHeader title="Casă de marcat" actions={actions} />
      {children}
    </Stack>
  )
}

function Guide({ items }: { items: FaqItem[] }) {
  return (
    <>
      {items.map((item) => (
        <Accordion key={item.q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', borderBottom: `1px solid ${T.border}`, '&:before': { display: 'none' }, '&:last-of-type': { borderBottom: 'none' } }}>
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0 }}>
            <Typography sx={{ fontWeight: 700, color: T.ink }}>{item.q}</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0 }}>
            <Typography sx={{ color: T.textMuted, lineHeight: 1.6 }}>{item.a}</Typography>
          </AccordionDetails>
        </Accordion>
      ))}
    </>
  )
}
