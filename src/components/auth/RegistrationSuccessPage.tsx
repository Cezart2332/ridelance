import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LuCircleCheck } from 'react-icons/lu'

import logo from '../../assets/logo.svg'
import './shell/auth.css'

export default function RegistrationSuccessPage() {
  const navigate = useNavigate()

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/app')
    }, 5000)

    return () => clearTimeout(timer)
  }, [navigate])

  return (
    <div className="a-done">
      <div className="a-done__inner">
        <img src={logo} alt="Ridelance" className="a-done__logo" onClick={() => navigate('/app')} />

        <section className="a-done__card">
          <span className="a-done__icon">
            <LuCircleCheck aria-hidden />
          </span>
          <h1 className="a-done__title">Procedura finalizată cu succes! Vei fi redirecționat către dashboard.</h1>
          <p className="a-done__text">
            Veti fi contactat pe adresa de email/whatsapp de catre <strong>echipa RIDElance</strong>, pentru semnare
            electronica si olograf a documentatiei si verificare.
          </p>
        </section>

        <button type="button" className="a-btn a-done__cta" onClick={() => navigate('/app')}>
          Continua spre aplicatie
        </button>
      </div>
    </div>
  )
}
