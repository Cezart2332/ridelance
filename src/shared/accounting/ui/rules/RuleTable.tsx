import { useState, type ReactNode } from 'react'

import { Button, Check, Dialog, Note } from '../../../../components/dashboard/pfa-ui'
import type { RuleResource } from '../../api/contract'
import type { RuleInput, Validity } from '../../api/types'
import { formatValidity, parseAmount } from '../../format'
import { ConfirmDialog, EmptyText, ErrorBlock, LoadingBlock, SelectField, TextInput } from '../components'
import { useNotify } from '../notify'
import { errorMessage, useApi } from '../useApi'
import { DateField } from '../../../../components/common/DateField'

type FormValue = string | boolean

export interface RuleField<T extends { id: string }> {
  key: keyof RuleInput<T> & string
  label: string
  kind: 'text' | 'number' | 'date' | 'bool' | 'select'
  options?: { value: string; label: string }[]
  /** Câmpul poate rămâne gol (devine `null`). */
  nullable?: boolean
  helperText?: string
  /** Afișat, dar needitabil (de ex. marcajul DE CONFIRMAT). */
  readOnly?: boolean
}

export interface RuleColumn<T extends { id: string }> {
  label: string
  render: (item: T) => ReactNode
  align?: 'right'
}

/** Regula fără `id`, ca intrare pentru `update`. */
function withoutId<T extends { id: string }>(item: T): RuleInput<T> {
  const copy: Record<string, unknown> = { ...item }
  delete copy.id
  return copy as RuleInput<T>
}

function toForm<T extends { id: string }>(fields: RuleField<T>[], item: Partial<RuleInput<T>>): Record<string, FormValue> {
  return Object.fromEntries(
    fields.map((field) => {
      const value = (item as Record<string, unknown>)[field.key]
      if (field.kind === 'bool') return [field.key, Boolean(value)]
      if (value === null || value === undefined) return [field.key, '']
      return [field.key, String(value).replace('.', field.kind === 'number' ? ',' : '.')]
    }),
  )
}

function fromForm<T extends { id: string }>(fields: RuleField<T>[], form: Record<string, FormValue>, base: Partial<RuleInput<T>>): { value: RuleInput<T> | null; error: string | null } {
  const result: Record<string, unknown> = { ...base }
  for (const field of fields) {
    if (field.readOnly) continue
    const raw = form[field.key]
    if (field.kind === 'bool') {
      result[field.key] = Boolean(raw)
      continue
    }
    const text = String(raw ?? '').trim()
    if (!text) {
      if (!field.nullable) return { value: null, error: `„${field.label}” e obligatoriu.` }
      result[field.key] = null
      continue
    }
    if (field.kind === 'number') {
      const number = parseAmount(text)
      if (number === null) return { value: null, error: `„${field.label}” nu e un număr valid.` }
      result[field.key] = number
    } else {
      result[field.key] = text
    }
  }
  return { value: result as RuleInput<T>, error: null }
}

/**
 * Un tabel de reguli fiscale versionate (§4.5): listă, adăugare, modificare și închidere prin
 * „Valabil până la”. Nu există ștergere. Suprapunerile le refuză API-ul, cu mesaj.
 */
export function RuleTable<T extends Validity & { id: string }>({
  title,
  description,
  resource,
  fields,
  columns,
  empty,
  prefill,
  onPrefillUsed,
}: {
  title: string
  description?: string
  resource: RuleResource<T>
  fields: RuleField<T>[]
  columns: RuleColumn<T>[]
  empty: RuleInput<T>
  /** Deschide direct formularul de adăugare, precompletat. */
  prefill?: Partial<RuleInput<T>> | null
  onPrefillUsed?: () => void
}) {
  const notify = useNotify()
  const rules = useApi(() => resource.list(), [title])
  const [editing, setEditing] = useState<{ item: T | null; form: Record<string, FormValue> } | null>(() =>
    prefill ? { item: null, form: toForm(fields, { ...empty, ...prefill }) } : null,
  )
  const [closing, setClosing] = useState<T | null>(null)
  const [deleting, setDeleting] = useState<T | null>(null)
  const [closeDate, setCloseDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const openForm = (item: T | null) => {
    setError(null)
    setEditing({ item, form: toForm(fields, item ?? empty) })
  }

  const closeForm = () => {
    setEditing(null)
    setError(null)
    onPrefillUsed?.()
  }

  const save = async () => {
    if (!editing) return
    const base = editing.item ? withoutId(editing.item) : empty
    const { value, error: formError } = fromForm(fields, editing.form, base as Partial<RuleInput<T>>)
    if (!value) {
      setError(formError)
      return
    }
    setBusy(true)
    try {
      if (editing.item) await resource.update(editing.item.id, value)
      else await resource.create(value)
      notify(editing.item ? 'Regula a fost modificată.' : 'Regula a fost adăugată.', 'success')
      closeForm()
      rules.reload()
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setBusy(false)
    }
  }

  const closeRule = async () => {
    if (!closing) return
    setBusy(true)
    try {
      await resource.update(closing.id, { ...withoutId(closing), validTo: closeDate })
      notify('Regula a fost închisă.', 'success')
      setClosing(null)
      rules.reload()
    } catch (closeError) {
      setError(errorMessage(closeError))
    } finally {
      setBusy(false)
    }
  }

  const set = (key: string, value: FormValue) => setEditing((current) => current && { ...current, form: { ...current.form, [key]: value } })

  return (
    <section className="ac-surface" aria-label={title}>
      <div className="ac-row ac-row--between ac-row--lg" style={{ padding: '20px 20px 12px', alignItems: 'flex-start' }}>
        <div className="ac-stack" style={{ gap: 4 }}>
          <h2 className="ac-title">{title}</h2>
          {description && <p className="ac-text ac-muted">{description}</p>}
        </div>
        <Button variant="primary" onClick={() => openForm(null)}>
          Adaugă
        </Button>
      </div>
      {rules.error && <ErrorBlock message={rules.error} onRetry={rules.reload} />}
      {!rules.data && !rules.error && <LoadingBlock />}
      {rules.data && rules.data.length === 0 && (
        <div style={{ padding: '0 20px' }}>
          <EmptyText>Nicio regulă.</EmptyText>
        </div>
      )}
      {rules.data && rules.data.length > 0 && (
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.label} className={column.align === 'right' ? 'p-r' : undefined}>
                    {column.label}
                  </th>
                ))}
                <th>Valabilitate</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.data.map((item) => (
                <tr key={item.id}>
                  {columns.map((column) => (
                    <td key={column.label} className={column.align === 'right' ? 'p-r' : undefined}>
                      {column.render(item)}
                    </td>
                  ))}
                  <td className="ac-nowrap">{formatValidity(item.validFrom, item.validTo)}</td>
                  <td className="p-r ac-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => openForm(item)}>
                      Modifică
                    </Button>
                    {item.validTo === null && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setError(null)
                          setCloseDate(new Date().toISOString().slice(0, 10))
                          setClosing(item)
                        }}
                      >
                        Închide
                      </Button>
                    )}
                    {resource.remove && (
                      <Button size="sm" variant="ghost" className="ac-neg" onClick={() => setDeleting(item)}>
                        Șterge
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={editing !== null}
        onClose={closeForm}
        title={editing?.item ? `Modifică: ${title}` : `Adaugă: ${title}`}
        width={600}
        footer={
          <>
            <Button onClick={closeForm} disabled={busy}>
              Renunță
            </Button>
            <Button variant="primary" onClick={save} disabled={busy}>
              {busy ? 'Se salvează…' : 'Salvează'}
            </Button>
          </>
        }
      >
        <div className="ac-stack">
          {editing &&
            fields.map((field) => {
              const label = `${field.label}${field.nullable ? ' (opțional)' : ''}`
              const value = editing.form[field.key] as string
              if (field.kind === 'bool')
                return (
                  <Check key={field.key} checked={Boolean(editing.form[field.key])} disabled={field.readOnly} onChange={(checked) => set(field.key, checked)}>
                    {field.label}
                  </Check>
                )
              if (field.kind === 'select')
                return (
                  <SelectField
                    key={field.key}
                    label={label}
                    value={value}
                    disabled={field.readOnly}
                    onChange={(next) => set(field.key, next)}
                    options={field.options ?? []}
                  />
                )
              if (field.kind === 'date')
                return <DateField key={field.key} label={label} value={value} disabled={field.readOnly} helperText={field.helperText} onChange={(next) => set(field.key, next)} fullWidth />
              return <TextInput key={field.key} label={label} value={value} disabled={field.readOnly} hint={field.helperText} onChange={(next) => set(field.key, next)} />
            })}
          {error && <Note tone="neg">{error}</Note>}
        </div>
      </Dialog>

      <Dialog
        open={closing !== null}
        onClose={() => setClosing(null)}
        title="Închide regula"
        width={440}
        footer={
          <>
            <Button onClick={() => setClosing(null)} disabled={busy}>
              Renunță
            </Button>
            <Button variant="primary" onClick={closeRule} disabled={busy || !closeDate}>
              Închide regula
            </Button>
          </>
        }
      >
        <div className="ac-stack">
          <p className="ac-text">Regula rămâne în istoric și se aplică până la data aleasă, inclusiv.</p>
          <DateField label="Valabil până la" value={closeDate} onChange={(value) => setCloseDate(value)} />
          {error && <Note tone="neg">{error}</Note>}
        </div>
      </Dialog>

      {resource.remove && (
        <ConfirmDialog
          open={deleting !== null}
          title="Șterge din registru"
          message="Nu se poate șterge dacă apare deja într-o declarație; atunci închide-l cu „Valabil până la”."
          confirmLabel="Șterge"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            if (!deleting) return
            await resource.remove!(deleting.id)
            notify('Șters din registru.', 'success')
            setDeleting(null)
            rules.reload()
          }}
        />
      )}
    </section>
  )
}
