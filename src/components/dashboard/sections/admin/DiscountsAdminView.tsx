import { usePageTabs } from '../../../admin'
import { useCallback, useEffect, useState } from 'react'
import { LuRefreshCw } from 'react-icons/lu'

import { Badge, Button, Card, Dialog, Empty, Field, Input, Loading, Note, Segmented, Select } from '../../pfa-ui'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { discountsService, type DiscountCode } from '../../../../services/discounts.service'
import { DateField } from '../../../common/DateField'
import { FleetBcrRequests } from './FleetBcrRequests'

type DiscountKind = 'percent' | 'amount'

function formatReduction(code: DiscountCode): string {
  if (code.percentOff !== null) {
    return `-${code.percentOff}%`
  }
  if (code.amountOffBani !== null) {
    return `-${(code.amountOffBani / 100).toLocaleString('ro-RO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} lei`
  }
  return '—'
}

function formatDate(iso: string | null): string {
  if (!iso) {
    return '—'
  }
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function statusChip(code: DiscountCode) {
  const expired = code.expiresAtUtc !== null && new Date(code.expiresAtUtc) <= new Date()

  if (!code.active) return <Badge>Dezactivat</Badge>
  if (expired) return <Badge tone="warn">Expirat</Badge>
  return <Badge tone="pos">Activ</Badge>
}

export function DiscountsAdminView() {
  const [view, tabs] = usePageTabs({ paramName: 'view', tabs: [
    { value: 'coduri', label: 'Coduri existente' }, { value: 'nou', label: 'Creează un cod' }, { value: 'bcr', label: 'Solicitări BCR' },
  ] })
  const [codes, setCodes] = useState<DiscountCode[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [code, setCode] = useState('')
  const [kind, setKind] = useState<DiscountKind>('percent')
  const [value, setValue] = useState('')
  const [maxRedemptions, setMaxRedemptions] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [appliesToAllPayments, setAppliesToAllPayments] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [removing, setRemoving] = useState<DiscountCode | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)
  const [formResult, setFormResult] = useState<{ ok: boolean; message: string } | null>(null)

  // Cererea nu atinge starea sincron, ca să poată porni din efectul de la montare; reîncărcările
  // din butoane aprind întâi spinnerul.
  const fetchCodes = useCallback(
    () =>
      discountsService
        .list()
        .then(setCodes)
        .catch((err) => setListError(getErrorMessage(err, 'Nu am putut încărca codurile de reducere.')))
        .finally(() => setLoading(false)),
    [],
  )

  const load = () => {
    setLoading(true)
    setListError(null)
    void fetchCodes()
  }

  useEffect(() => {
    void fetchCodes()
  }, [fetchCodes])

  const handleCreate = async () => {
    const trimmedCode = code.trim().toUpperCase()
    if (!trimmedCode) {
      setFormResult({ ok: false, message: 'Introdu un cod.' })
      return
    }

    const numericValue = Number(value.replace(',', '.'))
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setFormResult({ ok: false, message: 'Introdu o valoare validă pentru reducere.' })
      return
    }
    if (kind === 'percent' && numericValue > 100) {
      setFormResult({ ok: false, message: 'Procentul nu poate depăși 100.' })
      return
    }

    let redemptions: number | null = null
    if (maxRedemptions.trim()) {
      redemptions = Number(maxRedemptions)
      if (!Number.isInteger(redemptions) || redemptions < 1) {
        setFormResult({ ok: false, message: 'Numărul maxim de utilizări trebuie să fie un întreg pozitiv.' })
        return
      }
    }

    setSubmitting(true)
    setFormResult(null)
    try {
      const created = await discountsService.create({
        code: trimmedCode,
        percentOff: kind === 'percent' ? numericValue : null,
        amountOffBani: kind === 'amount' ? Math.round(numericValue * 100) : null,
        maxRedemptions: redemptions,
        appliesToAllPayments,
        expiresAtUtc: expiresAt ? new Date(`${expiresAt}T23:59:59Z`).toISOString() : null,
      })
      setFormResult({ ok: true, message: `Codul ${created.code} a fost creat.` })
      setCode('')
      setValue('')
      setMaxRedemptions('')
      setExpiresAt('')
      load()
    } catch (err) {
      setFormResult({ ok: false, message: getErrorMessage(err, 'Crearea codului a eșuat.') })
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (target: DiscountCode) => {
    try {
      const updated = await discountsService.setActive(target.id, !target.active)
      setCodes((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
    } catch (err) {
      setListError(getErrorMessage(err, 'Nu am putut actualiza codul.'))
    }
  }

  const handleRemove = async () => {
    if (!removing) return
    setRemoveBusy(true)
    setListError(null)
    try {
      await discountsService.remove(removing.id)
      setCodes((prev) => prev.filter((c) => c.id !== removing.id))
    } catch (err) {
      setListError(getErrorMessage(err, 'Nu am putut șterge codul.'))
    } finally {
      setRemoveBusy(false)
      setRemoving(null)
    }
  }

  return (
    <div>
      <header className="p-head">
        <h1>Coduri de reducere</h1>
      </header>

      <div style={{ marginBottom: 24 }}>{tabs}</div>
      {view === 'bcr' && <FleetBcrRequests />}

      {/* ── Cod nou ── */}
      {view === 'nou' && (
        <Card title="Cod nou">
          <div className="p-stack" style={{ gap: 16, maxWidth: 560 }}>
            <Field label="Cod">
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="RIDE20" />
            </Field>

            <Segmented
              value={kind}
              onChange={setKind}
              label="Tipul reducerii"
              options={[
                { value: 'percent', label: 'Procent' },
                { value: 'amount', label: 'Sumă fixă' },
              ]}
            />

            <Field label={kind === 'percent' ? 'Reducere (%)' : 'Reducere (lei)'}>
              <Input value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>

            <Field label="Număr maxim de utilizări" hint="Gol = nelimitat">
              <Input value={maxRedemptions} onChange={(e) => setMaxRedemptions(e.target.value)} />
            </Field>

            <DateField label="Expiră la" value={expiresAt} onChange={setExpiresAt} />

            <Field label="La abonamente se aplică">
              <Select
                value={appliesToAllPayments ? 'all' : 'first'}
                onValueChange={(next) => setAppliesToAllPayments(next === 'all')}
                options={[
                  { value: 'first', label: 'Doar prima plată' },
                  { value: 'all', label: 'Toate plățile' },
                ]}
                aria-label="La abonamente se aplică"
              />
            </Field>

            {formResult && <Note tone={formResult.ok ? 'pos' : 'neg'}>{formResult.message}</Note>}

            <Button variant="primary" loading={submitting} disabled={submitting} onClick={handleCreate}>
              Creează codul
            </Button>
          </div>
        </Card>
      )}

      {/* ── Coduri existente ── */}
      {view === 'coduri' && (
        <Card
          title="Coduri existente"
          aside={
            <Button size="sm" variant="ghost" icon={LuRefreshCw} onClick={load} disabled={loading}>
              Reîncarcă
            </Button>
          }
        >
          {listError && (
            <div style={{ marginBottom: 16 }}>
              <Note tone="neg">{listError}</Note>
            </div>
          )}

          {loading ? (
            <Loading />
          ) : codes.length === 0 ? (
            <Empty title="Nu există coduri de reducere." />
          ) : (
            <div className="p-table-wrap">
              <table className="p-table">
                <thead>
                  <tr>
                    <th>Cod</th>
                    <th>Reducere</th>
                    <th>Utilizări</th>
                    <th>Abonamente</th>
                    <th>Expiră</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {codes.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 650, letterSpacing: 0.4 }}>{c.code}</td>
                      <td style={{ fontWeight: 700 }}>{formatReduction(c)}</td>
                      <td>
                        {c.timesRedeemed} / {c.maxRedemptions ?? '∞'}
                      </td>
                      <td className="p-small p-muted">{c.appliesToAllPayments ? 'Toate plățile' : 'Prima plată'}</td>
                      <td className="p-small p-muted">{formatDate(c.expiresAtUtc)}</td>
                      <td>{statusChip(c)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="p-row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <Button size="sm" variant="ghost" onClick={() => handleToggleActive(c)}>
                            {c.active ? 'Dezactivează' : 'Activează'}
                          </Button>
                          <Button size="sm" variant="danger" aria-label={`Șterge ${c.code}`} onClick={() => setRemoving(c)}>
                            Șterge
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {removing && (
        <Dialog
          open
          onClose={() => setRemoving(null)}
          width={420}
          title={`Ștergi codul ${removing.code}?`}
          footer={
            <>
              <Button onClick={() => setRemoving(null)}>Renunță</Button>
              <Button variant="danger" loading={removeBusy} onClick={() => void handleRemove()}>
                Șterge definitiv
              </Button>
            </>
          }
        >
          <p className="p-muted" style={{ margin: 0 }}>
            Nu se mai poate recupera. Clienții care au deja reducerea o păstrează.
          </p>
        </Dialog>
      )}
    </div>
  )
}
