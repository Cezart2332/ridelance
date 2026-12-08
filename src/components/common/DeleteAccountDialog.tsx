import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Dialog, Field, Input, Note } from '../dashboard/pfa-ui'
import { api } from '../../lib/axios'
import { ROUTES } from '../../constants/routes'
import { IS_NATIVE_APP } from '../../native/platform'
import { authService } from '../../services/auth.service'
import { getErrorMessage } from '../../utils/errorHandler'

/**
 * Ștergerea contului de către client, confirmată cu parola. Pe server e închiderea pe care o face
 * și adminul: accesul se pierde, abonamentul se oprește, iar documentele rămân, cum cere legea.
 *
 * Se deschide din Profil și, în aplicația mobilă, și din ecranul conturilor fără dashboard —
 * magazinele de aplicații cer ca orice cont să se poată șterge din aplicație.
 */
export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (busy) return
    setPassword('')
    setError(null)
    onClose()
  }

  const deleteAccount = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.post('/users/me/delete', { password })
      await authService.logout()
      navigate(IS_NATIVE_APP ? ROUTES.login : '/', { replace: true })
    } catch (cause) {
      setError(getErrorMessage(cause, 'Contul nu a putut fi șters.'))
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      width={420}
      title="Ștergi contul?"
      onSubmit={() => {
        if (password && !busy) void deleteAccount()
      }}
      footer={
        <>
          <Button onClick={close} disabled={busy}>
            Anulează
          </Button>
          <Button type="submit" variant="danger" loading={busy} disabled={!password}>
            Șterge contul
          </Button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
        Pierzi accesul, iar abonamentul se oprește. Documentele contabile rămân păstrate cât cere legea.
      </p>
      <Field label="Parola" htmlFor="delete-account-password">
        <Input
          id="delete-account-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      {error && <Note tone="neg">{error}</Note>}
    </Dialog>
  )
}
