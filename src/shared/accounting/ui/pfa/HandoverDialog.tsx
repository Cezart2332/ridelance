import { Button, Dialog } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { PfaAccountingSummary } from '../../api/types'
import { JobProgress } from '../month/JobProgress'
import { useJobRunner } from '../month/useJobRunner'
import { useAction } from '../notify'
import { downloadBlob } from '../useApi'

/**
 * Structura arhivei de predare, pentru previzualizare: aceeași ca arhiva generată de backend (B8).
 * Structura exactă din documentul clientului, secțiunea 13, e încă de confirmat.
 */
function handoverTree(cui: string, year: number, intermediate: boolean): string {
  return [
    `RIDElance_PFA_${cui}_${year}.zip`,
    '├── 01_Registre/',
    `│   ├── RJIP_${cui}_… .pdf, .xlsx`,
    `│   ├── REF_${cui}_${year}… .pdf, .xlsx${intermediate ? ' (situație intermediară)' : ''}`,
    `│   └── Registru-inventar_${cui}_… .pdf, .xlsx`,
    '├── 02_Ledger/',
    `│   └── Ledger_${cui}_… .xlsx`,
    '├── 03_Documente/',
    '│   ├── Platforme/{lună}/{Bolt|Uber}/ facturi și rapoarte',
    '│   ├── Cheltuieli/ și Rapoarte_Z/',
    '│   └── Casa_de_marcat/ dovada de fiscalizare',
    '├── 04_Declaratii/',
    '│   └── {lună}/{D100|D301|D390}_v{n}/ XML, PDF și recipisa',
    '└── Sumar_predare.pdf',
  ].join('\n')
}

/** F7: dosarul de predare — previzualizarea structurii, jobul și descărcarea arhivei. */
export function HandoverDialog({ summary, onClose }: { summary: PfaAccountingSummary; onClose: () => void }) {
  const { busy, run } = useAction()
  const jobs = useJobRunner(() => undefined)
  const year = Number((summary.engagement.endDate ?? summary.currentPeriod).slice(0, 4))
  const job = jobs.job
  const done = job?.status === 'COMPLETED' && job.file

  const download = () =>
    run('download', async () => {
      if (!job?.file) return
      const blob = await accountingApi.jobs.getFile(job.id)
      // Mock-ul întoarce conținutul arhivei ca text, nu un ZIP real.
      downloadBlob(blob, blob.type.startsWith('text/plain') ? job.file.fileName.replace(/\.zip$/, '.txt') : job.file.fileName)
    })

  return (
    <Dialog
      open
      onClose={jobs.running ? () => undefined : onClose}
      title={`Dosar de predare · ${summary.name}`}
      width={600}
      footer={
        <>
          <Button onClick={onClose} disabled={jobs.running}>
            Închide
          </Button>
          {done ? (
            <Button variant="primary" onClick={download} disabled={busy !== null}>
              Descarcă arhiva
            </Button>
          ) : (
            <Button variant="primary" loading={jobs.running} onClick={() => jobs.start(() => accountingApi.pfas.createHandoverPackage(summary.id))}>
              Generează dosarul
            </Button>
          )}
        </>
      }
    >
      <div className="ac-stack">
        <p className="ac-text">Arhiva conține registrele, ledger-ul, documentele originale și declarațiile cu recipise:</p>
        <pre className="ac-pre">{handoverTree(summary.cui, year, true)}</pre>
        {job && <JobProgress job={job} onClose={() => undefined} />}
      </div>
    </Dialog>
  )
}
