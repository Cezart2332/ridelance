import { useNavigate, useSearchParams } from 'react-router-dom'
import { LuCircleCheck } from 'react-icons/lu'

import { Button, Dialog } from '../dashboard/pfa-ui'

export function ServicePaymentSuccessDialog() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  // Dialogul stă deschis cât timp parametrul e în URL; închiderea îl scoate.
  const open = searchParams.get('service_paid') === '1'

  const handleClose = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('service_paid')
    const qs = next.toString()
    navigate({ pathname: '/', search: qs ? `?${qs}` : '' }, { replace: true })
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      width={520}
      title={
        <span className="p-row">
          <LuCircleCheck aria-hidden style={{ color: 'var(--pos)', width: 24, height: 24 }} />
          Plată reușită
        </span>
      }
      footer={
        <Button variant="primary" onClick={handleClose}>
          Am înțeles
        </Button>
      }
    >
      <p className="p-muted" style={{ lineHeight: 1.7 }}>
        Mulțumim! Plata ta a fost înregistrată. Echipa RIDElance te va contacta în curând pentru următorii pași. Ți-am trimis și un email
        de confirmare la adresa furnizată.
      </p>
    </Dialog>
  )
}
