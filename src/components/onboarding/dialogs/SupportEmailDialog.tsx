import { useState } from 'react'
import { LuCopy, LuMail } from 'react-icons/lu'

import { Button, Dialog } from '../../dashboard/pfa-ui'

export const SUPPORT_EMAIL = 'contact@ridelance.ro'

interface SupportEmailDialogProps {
  open: boolean
  onClose: () => void
  /** Pasul de la care s-a cerut ajutor — ajunge în subiect, ca să nu mai fie întrebat. */
  stepLabel?: string
  applicationId?: string | null
}

/**
 * Trimiterea unui email către suport.
 *
 * Backendul nu are ticketing (suportul e pe chat, indisponibil în onboarding), așa că nu inventăm
 * un contract: deschidem clientul de email al utilizatorului cu subiectul deja compus. Ce adaugă
 * dialogul față de un `mailto:` gol e contextul — pasul și numărul dosarului, ca răspunsul să nu
 * înceapă cu „la ce pas ești?".
 */
export function SupportEmailDialog({
  open,
  onClose,
  stepLabel,
  applicationId,
}: SupportEmailDialogProps) {
  const [copied, setCopied] = useState(false)

  const subject = `Onboarding RIDElance${stepLabel ? ` — ${stepLabel}` : ''}`
  const body = [
    'Scrie aici întrebarea ta.',
    '',
    '---',
    stepLabel ? `Pas: ${stepLabel}` : null,
    applicationId ? `Dosar: ${applicationId}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n')

  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  const copy = async () => {
    await navigator.clipboard.writeText(SUPPORT_EMAIL)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={open} onClose={onClose} title="Trimite un email" subtitle="Răspundem în maximum 24 de ore." width={440}>
      <div className="o-stack" style={{ gap: 16 }}>
        <div className="o-copyrow">
          <span className="o-copyrow__value">{SUPPORT_EMAIL}</span>
          <Button variant="ghost" size="sm" icon={LuCopy} onClick={() => void copy()}>
            {copied ? 'Copiat' : 'Copiază'}
          </Button>
        </div>

        <a href={mailto} onClick={onClose} className="p-btn p-btn--primary p-btn--block">
          <LuMail aria-hidden />
          Deschide clientul de email
        </a>
      </div>
    </Dialog>
  )
}
