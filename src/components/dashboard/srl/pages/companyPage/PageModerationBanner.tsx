import { LuBan } from 'react-icons/lu'

import type { CompanyPageModeration } from '../../../../../services/company.service'
import { BLOCKABLE_SECTIONS } from '../../../../company/sections'
import { Note } from '../../../pfa-ui'
import { StatusChip } from '../../../ui'

/**
 * Ce se întâmplă cu pagina între „am salvat" și „se vede pe internet". Fără banda asta, editorul
 * ar minți prin omisiune. Distincția care contează: „în verificare, fără nimic publicat" și „în
 * verificare, dar versiunea veche e live" — se scriu ca două mesaje diferite.
 */
interface PageModerationBannerProps {
  moderation: CompanyPageModeration
  /** Sunt modificări nesalvate în editor. Atunci nici măcar ciorna trimisă nu e ce se vede aici. */
  dirty: boolean
}

export function PageModerationBanner({ moderation, dirty }: PageModerationBannerProps) {
  const { status, note, blockedSections, publishedAtUtc } = moderation
  const live = Boolean(publishedAtUtc)
  const state = describe(status, live)

  return (
    <div className="p-stack" style={{ gap: 12 }}>
      <Note tone={state.tone} title={state.title}>
        <div className="p-stack" style={{ gap: 6 }}>
          <span>{state.body}</span>
          {live && publishedAtUtc && <span className="p-small">Versiunea publicată acum a fost aprobată pe {formatDate(publishedAtUtc)}.</span>}
          {note && (
            <span>
              <strong>Mesaj de la RIDElance:</strong> {note}
            </span>
          )}
          {dirty && <span className="p-small">Ai modificări nesalvate. Ele nu ajung la verificare până nu apeși „Salvează pagina”.</span>}
        </div>
      </Note>
      {blockedSections.length > 0 && <BlockedSections ids={blockedSections} />}
    </div>
  )
}

/** Secțiunile oprite de RIDElance. Se spune deschis că nu se pot reactiva din editor. */
function BlockedSections({ ids }: { ids: readonly string[] }) {
  const labels = BLOCKABLE_SECTIONS.filter((section) => ids.includes(section.id))

  return (
    <div className="p-card" style={{ padding: 14 }}>
      <div className="p-row" style={{ gap: 8, marginBottom: 8 }}>
        <LuBan aria-hidden className="p-subtle" />
        <strong>Secțiuni oprite de RIDElance</strong>
      </div>
      <div className="p-row p-row--wrap" style={{ gap: 6 }}>
        {labels.map((section) => (
          <StatusChip key={section.id} label={section.label} tone="warning" size="sm" outlined />
        ))}
      </div>
      <p className="p-muted p-small" style={{ marginTop: 10 }}>
        Nu apar pe pagina publică, oricât ai scrie în ele. Le poți edita mai departe, dar reactivarea o face RIDElance — scrie-ne din Suport dacă vrei să le revedem.
      </p>
    </div>
  )
}

type BannerState = { tone: 'accent' | 'pos' | 'warn' | 'neg'; title: string; body: string }

function describe(status: CompanyPageModeration['status'], live: boolean): BannerState {
  switch (status) {
    case 'Approved':
      return {
        tone: 'pos',
        title: 'Pagina e publicată',
        body: 'Ce se vede pe adresa publică e versiunea aprobată. Orice modificare salvată de aici încolo trece din nou prin verificare.',
      }
    case 'Pending':
      return live
        ? {
            tone: 'accent',
            title: 'Modificările așteaptă verificarea',
            body: 'Pagina rămâne online cu versiunea aprobată anterior. Cea nouă o înlocuiește după ce o verificăm.',
          }
        : {
            tone: 'accent',
            title: 'Pagina așteaptă verificarea',
            body: 'Până la verdict, pe adresa publică apar doar denumirea firmei, mașinile aprobate și datele de contact pe care le-ai marcat publice.',
          }
    case 'Rejected':
      return {
        tone: 'neg',
        title: 'Pagina nu a fost aprobată',
        body: 'Nu e vizibilă public. Corectează ce ți se cere mai jos și salvează din nou — retrimiterea la verificare e automată.',
      }
    default:
      return {
        tone: 'accent',
        title: 'Pagina nu e încă publicată',
        body: 'Scrie descrierea și secțiunile, apoi salvează. Salvarea o trimite la verificare, iar după aprobare apare pe adresa publică.',
      }
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' })
}
