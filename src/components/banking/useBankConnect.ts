import { useCallback, useEffect, useMemo, useState } from 'react'

import { bankService, type BankConnectionDto, type BankInstitutionDto } from '../../services/bank.service'
import { IS_NATIVE_APP } from '../../native/platform'

/** Cât de des reîntrebăm serverul cât timp așteptăm confirmarea de la bancă. */
const POLL_INTERVAL_MS = 4000

export interface ExtraFields {
  psuId: string
  psuIdType: string
  psuCorporateId: string
  iban: string
}

export const EMPTY_EXTRA: ExtraFields = { psuId: '', psuIdType: '', psuCorporateId: '', iban: '' }

/** Termenii serviciului de open banking, pe care furnizorul cere să-i accepte utilizatorul. */
export const BANK_TERMS_URL = 'https://www.smartfintech.eu/terms-and-conditions-smartaccounts'

/**
 * Starea conectării unei bănci prin open banking: lista băncilor, banca aleasă, datele cerute
 * dinainte, acordul cu termenii, fila băncii și reîntrebarea serverului cât se așteaptă. Aceeași
 * logică pentru panoul MUI (înrolare, SRL) și pentru dashboardul PFA.
 */
export function useBankConnect({
  connection,
  onRefresh,
  onNotify,
}: {
  connection: BankConnectionDto | null
  onRefresh: () => Promise<BankConnectionDto | null> | Promise<void> | void
  onNotify?: (message: string) => void
}) {
  const [institutions, setInstitutions] = useState<BankInstitutionDto[] | null>(null)
  const [institutionsError, setInstitutionsError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<BankInstitutionDto | null>(null)
  const [extra, setExtra] = useState<ExtraFields>(EMPTY_EXTRA)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Setat doar când fila nu s-a putut deschide — atunci adresa se oferă ca buton. */
  const [pendingLink, setPendingLink] = useState<string | null>(null)
  /** „Începe din nou": readuce selectorul peste o conectare în așteptare. */
  const [restarted, setRestarted] = useState(false)

  const waiting = connection?.status === 'Created' || connection?.status === 'Pending'
  const linkExpired =
    connection?.linkExpiresAtUtc != null && new Date(connection.linkExpiresAtUtc) <= new Date()
  const showPicker = restarted || !waiting || linkExpired

  useEffect(() => {
    if (!showPicker || institutions !== null) return

    let cancelled = false

    bankService
      .getInstitutions()
      .then((list) => {
        if (cancelled) return
        setInstitutions(list)
        setInstitutionsError(null)
      })
      .catch((err: { response?: { data?: { detail?: string } } }) => {
        if (cancelled) return
        setInstitutionsError(
          err.response?.data?.detail ??
            'Conectarea băncii nu este disponibilă momentan. Poți încărca extrasul de cont manual, din Documente.',
        )
      })

    return () => {
      cancelled = true
    }
  }, [showPicker, institutions])

  // Cât timp așteptăm autorizarea, reîntrebăm periodic: furnizorul nu ne sună înapoi, iar
  // întrebarea e chiar cea care finalizează conexiunea pe server.
  useEffect(() => {
    if (!waiting || linkExpired || restarted) return undefined

    const timer = window.setInterval(() => {
      void onRefresh()
    }, POLL_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [waiting, linkExpired, restarted, onRefresh])

  const filtered = useMemo(
    () =>
      (institutions ?? []).filter((i) =>
        i.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [institutions, search],
  )

  const needsExtra = (bank: BankInstitutionDto) =>
    bank.requiresPsuId || bank.requiresPsuIdType || bank.requiresIban

  const missingField = selected
    ? (selected.requiresPsuId && !extra.psuId.trim()) ||
      (selected.requiresPsuIdType && !extra.psuIdType) ||
      (selected.requiresIban && !extra.iban.trim())
    : false

  const connect = useCallback(
    async (bank: BankInstitutionDto, fields: ExtraFields) => {
      setConnecting(true)
      setError(null)

      // Fila se deschide *sincron*, în gestul de click, și abia apoi primește adresa. Dacă am
      // aștepta întâi răspunsul serverului, browserul ar considera `window.open` un popup
      // nesolicitat și l-ar bloca — utilizatorul ar rămâne cu „termină conectarea în fila care
      // s-a deschis" fără să se fi deschis vreo filă.
      //
      // Fără `noopener`: cu el, `window.open` întoarce prin specificație `null`, deci n-am mai
      // putea seta adresa filei. Legătura spre noi se rupe imediat după, prin `opener = null`.
      // În aplicația mobilă nu există file: autorizarea se deschide în browserul telefonului (vezi
      // mai jos), iar la întoarcere reîntrebarea periodică găsește conexiunea gata.
      const tab = IS_NATIVE_APP ? null : window.open('', '_blank')

      try {
        const { link } = await bankService.initiateConnection({
          bankCode: bank.id,
          psuId: fields.psuId.trim() || null,
          psuIdType: fields.psuIdType || null,
          psuCorporateId: fields.psuCorporateId.trim() || null,
          iban: fields.iban.trim() || null,
          tcAccepted: true,
        })

        if (IS_NATIVE_APP) {
          // O adresă din afara aplicației: Capacitor o dă browserului și aplicația rămâne pe ecran.
          window.location.href = link
          setPendingLink(null)
        } else if (tab && !tab.closed) {
          tab.opener = null
          tab.location.href = link
          setPendingLink(null)
        } else {
          // Popup blocat sau filă închisă între timp: nu pretindem că s-a deschis ceva, ci
          // oferim adresa ca acțiune explicită.
          setPendingLink(link)
        }

        setRestarted(false)
        setSelected(null)
        await onRefresh()
      } catch (err) {
        tab?.close()
        const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
        const message = detail ?? 'Conectarea nu a putut fi inițiată. Încearcă din nou.'
        setError(message)
        onNotify?.(message)
      } finally {
        setConnecting(false)
      }
    },
    [onRefresh, onNotify],
  )

  const pick = (bank: BankInstitutionDto) => {
    if (needsExtra(bank)) {
      setSelected(bank)
      setExtra(EMPTY_EXTRA)
      return
    }

    if (!termsAccepted) {
      setError('Bifează acordul cu termenii serviciului înainte de conectare.')
      return
    }

    void connect(bank, EMPTY_EXTRA)
  }


  return {
    institutions,
    institutionsError,
    search,
    setSearch,
    selected,
    setSelected,
    extra,
    setExtra,
    termsAccepted,
    setTermsAccepted,
    connecting,
    error,
    pendingLink,
    setPendingLink,
    restarted,
    setRestarted,
    waiting,
    linkExpired,
    showPicker,
    filtered,
    missingField,
    connect,
    pick,
  }
}
