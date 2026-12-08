import { useEffect, useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'

import { bankService } from '../services/bank.service'
import { Button, Spinner } from '../components/dashboard/pfa-ui'

/**
 * Unde aterizează utilizatorul după ce autorizează la bancă.
 *
 * Autorizarea se deschide într-o filă nouă, deci pagina asta apare de obicei acolo, nu peste
 * ecranul din care a plecat. Rolul ei e mic și fix: să confirme că s-a întors și să întrebe
 * serverul o dată — întrebarea e chiar cea care finalizează conexiunea, așa că fila care a rămas
 * în urmă găsește treaba făcută la următorul ei ciclu de verificare.
 *
 * Nu redirecționează nicăieri: ecranul din care a pornit conectarea (dashboard sau înrolare) e în
 * cealaltă filă și își continuă singur firul. O navigare de aici ar deschide un al doilea exemplar
 * al aplicației, într-o filă pe care oricum o închide.
 */
export default function BankReturnPage() {
  const [done, setDone] = useState(false)

  useEffect(() => {
    let cancelled = false

    bankService
      .getConnection()
      .then(() => {
        if (!cancelled) setDone(true)
      })
      .catch(() => {
        // Chiar dacă întrebarea eșuează, fila cealaltă reîntreabă din patru în patru secunde.
        if (!cancelled) setDone(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="s-sign s-sign--center">
      <div className="s-sign__done s-sign__done--bank">
        {done ? <LuCircleCheck aria-hidden /> : <Spinner size="lg" />}

        <h1>{done ? 'Gata, am primit confirmarea' : 'Verificăm confirmarea băncii…'}</h1>

        <p>
          {done
            ? 'Poți închide fila asta și continua în RIDElance — fereastra din care ai plecat se actualizează singură.'
            : 'Durează câteva secunde.'}
        </p>

        {done && <Button onClick={() => window.close()}>Închide fila</Button>}
      </div>
    </div>
  )
}
