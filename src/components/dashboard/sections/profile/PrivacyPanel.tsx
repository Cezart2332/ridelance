import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { LuGavel } from 'react-icons/lu'

import { Button, Card } from '../../pfa-ui'
import { DeleteAccountDialog } from '../../../common/DeleteAccountDialog'

const LINKS = [
  { label: 'Termeni și condiții', to: '/termeni-si-conditii' },
  { label: 'Politica de confidențialitate', to: '/privacy-policy' },
  { label: 'Politica de cookies', to: '/politica-cookies' },
  { label: 'Politica de plăți și abonamente', to: '/politica-plati-abonamente' },
]

/** Confidențialitate și cont, în subsolul Profilului. Exportul datelor se cere prin Suport. */
export function PrivacyPanel() {
  const [deleting, setDeleting] = useState(false)

  return (
    <Card title="Confidențialitate și cont" icon={LuGavel}>
      <ul className="p-linklist">
        {LINKS.map((link) => (
          <li key={link.to}>
            <RouterLink to={link.to} target="_blank">
              {link.label}
            </RouterLink>
          </li>
        ))}
      </ul>
      <p className="p-muted" style={{ marginTop: 18 }}>
        Pentru exportul datelor tale, scrie-ne în <RouterLink to="/app/dashboard/suport">Suport</RouterLink>.
      </p>
      <div style={{ marginTop: 18 }}>
        <Button variant="danger" onClick={() => setDeleting(true)}>
          Șterge contul
        </Button>
      </div>
      <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />
    </Card>
  )
}
