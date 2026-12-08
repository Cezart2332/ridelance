import { useEffect, useId, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import { LuCheck, LuX } from 'react-icons/lu'

import type { Tone } from '../../../components/dashboard/pfa-ui'
import { Button, Dialog, Field, Input, Note, Select, Spinner, Textarea } from '../../../components/dashboard/pfa-ui'
import { StatusBadge } from '../../../components/admin'
import { accountingApi } from '../api/accountingApi'
import { EMPTY, formatPeriod } from '../format'
import type { StatusDescriptor } from '../statusLabels'
import { errorMessage, useApi } from './useApi'
import './accounting.css'

/** Badge-ul unui status din `statusLabels`, cu explicația din spec în tooltip. */
export function AccountingBadge({ descriptor, suffix }: { descriptor: StatusDescriptor | null | undefined; suffix?: string }) {
  if (!descriptor) return <span className="ac-muted">{EMPTY}</span>
  const badge = <StatusBadge label={suffix ? `${descriptor.label} ${suffix}` : descriptor.label} tone={descriptor.tone} />
  return descriptor.hint ? (
    <span title={descriptor.hint} style={{ display: 'inline-flex' }}>
      {badge}
    </span>
  ) : (
    badge
  )
}

export function LoadingBlock() {
  return (
    <div className="ac-loading">
      <Spinner />
    </div>
  )
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Note
      tone="neg"
      actions={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            Reîncearcă
          </Button>
        )
      }
    >
      {message}
    </Note>
  )
}

export function EmptyText({ children }: { children: ReactNode }) {
  return <p className="ac-empty">{children}</p>
}

/**
 * Dialog cu motiv obligatoriu (spec §0 pct. 7: orice modificare manuală are motiv). `children`
 * pune câmpuri în plus deasupra motivului; butonul rămâne inactiv până e completat motivul și
 * până `canSubmit` e adevărat.
 */
export function ReasonDialog({
  open,
  title,
  description,
  reasonLabel = 'Motiv',
  confirmLabel = 'Salvează',
  requireReason = true,
  showReason = true,
  canSubmit = true,
  destructive = false,
  children,
  onClose,
  onSubmit,
}: {
  open: boolean
  title: string
  description?: ReactNode
  reasonLabel?: string
  confirmLabel?: string
  requireReason?: boolean
  /** Fără câmpul de motiv (confirmările simple). */
  showReason?: boolean
  canSubmit?: boolean
  destructive?: boolean
  children?: ReactNode
  onClose: () => void
  /** Aruncă la eroare; mesajul apare în dialog. */
  onSubmit: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (busy) return
    setReason('')
    setError(null)
    onClose()
  }

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await onSubmit(reason.trim())
      setReason('')
      onClose()
    } catch (submitError) {
      setError(errorMessage(submitError))
    } finally {
      setBusy(false)
    }
  }

  const ready = canSubmit && (!requireReason || !showReason || reason.trim().length > 0)

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      width={560}
      footer={
        <>
          <Button onClick={close} disabled={busy}>
            Renunță
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={() => void submit()} disabled={!ready} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="ac-stack ac-full">
        {description && (typeof description === 'string' ? <p className="ac-text">{description}</p> : description)}
        {children}
        {showReason && (
          <Field label={requireReason ? `${reasonLabel} (obligatoriu)` : reasonLabel} htmlFor="ac-reason">
            <Textarea id="ac-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={2} />
          </Field>
        )}
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}

/** Confirmare simplă, fără motiv. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmă',
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  return (
    <ReasonDialog
      open={open}
      title={title}
      description={message}
      confirmLabel={confirmLabel}
      requireReason={false}
      showReason={false}
      onClose={onClose}
      onSubmit={() => onConfirm()}
    />
  )
}

/**
 * Data în formatul românesc `zz.ll.aaaa` (QA 18), independent de limba browserului; valoarea rămâne
 * ISO (`aaaa-ll-zz`). Un text incomplet nu schimbă valoarea.
 */
export function DateField({
  label,
  value,
  onChange,
  fullWidth,
}: {
  label: string
  value: string
  onChange: (iso: string) => void
  fullWidth?: boolean
}) {
  const shown = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value.slice(8, 10)}.${value.slice(5, 7)}.${value.slice(0, 4)}` : value
  const [text, setText] = useState(shown)
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setText(shown)
  }
  const valid = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text)
  const invalid = text.length > 0 && !valid
  return (
    <div style={fullWidth ? { width: '100%' } : undefined}>
      <Field label={label} error={invalid ? 'Format zz.ll.aaaa' : undefined}>
        <Input
          value={text}
          placeholder="zz.ll.aaaa"
          inputMode="numeric"
          aria-label={label}
          aria-invalid={invalid || undefined}
          style={fullWidth ? { width: '100%' } : undefined}
          onChange={(event) => {
            const next = event.target.value
            setText(next)
            const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(next)
            if (match) {
              const iso = `${match[3]}-${match[2]}-${match[1]}`
              setLastValue(iso)
              onChange(iso)
            } else if (next === '') {
              setLastValue('')
              onChange('')
            }
          }}
        />
      </Field>
    </div>
  )
}

/** O pereche etichetă / valoare, pentru antete și carduri. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ac-fact">
      <span className="ac-fact__label">{label}</span>
      <div className="ac-fact__value">{children}</div>
    </div>
  )
}

/** Selectorul de lună al unui dosar: lunile colaborării, din `periods.list`. */
export function PeriodSelect({ pfaId, value, onChange }: { pfaId: string; value: string; onChange: (period: string) => void }) {
  const periods = useApi(() => accountingApi.periods.list(pfaId), [pfaId])
  const options = (periods.data ?? []).map((item) => item.period)
  if (!options.includes(value)) options.unshift(value)
  return (
    <Field label="Luna">
      <Select
        aria-label="Luna"
        value={value}
        onValueChange={onChange}
        style={{ width: 'auto', minWidth: 220 }}
        options={options.map((option) => ({ value: option, label: formatPeriod(option) }))}
      />
    </Field>
  )
}

/** Insignă de stare, apăsabilă când duce undeva. `outline` = doar contur, pentru stările „în regulă”. */
export function Chip({ label, tone = 'neutral', outline = false, onClick }: { label: ReactNode; tone?: Tone; outline?: boolean; onClick?: () => void }) {
  const className = ['p-badge', tone !== 'neutral' && `p-badge--${tone}`, outline && 'ac-chip--outline', onClick && 'ac-chip'].filter(Boolean).join(' ')
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {label}
    </button>
  ) : (
    <span className={className}>{label}</span>
  )
}

/** Câmp de text cu eticheta deasupra, pentru formularele din dialoguri. */
export function TextInput({
  label,
  value,
  onChange,
  hint,
  error,
  ...rest
}: { label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; error?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error) || undefined} style={{ width: '100%' }} {...rest} />
    </Field>
  )
}

/** Listă de opțiuni cu eticheta deasupra. */
export function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
  style,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: ReadonlyArray<{ value: T; label: ReactNode; disabled?: boolean }>
  disabled?: boolean
  style?: CSSProperties
}) {
  return (
    <Field label={label}>
      <Select aria-label={label} value={value} onValueChange={(next) => onChange(next as T)} options={options} disabled={disabled} style={{ width: '100%', ...style }} />
    </Field>
  )
}

/** Buton care deschide alegerea unui fișier; arată numele fișierului ales. */
export function FilePick({ label, file, accept, onPick }: { label: string; file: File | null; accept: string; onPick: (file: File | null) => void }) {
  return (
    <label className="p-btn p-btn--secondary ac-filebtn">
      {file ? file.name : label}
      <input type="file" accept={accept} onChange={(event) => onPick(event.target.files?.[0] ?? null)} />
    </label>
  )
}

export interface StepItem {
  key: string
  label: ReactNode
  done?: boolean
  active?: boolean
  failed?: boolean
}

/** Pașii unui flux pe un rând (înlocuiește `Stepper`-ul MUI). */
export function Steps({ steps, scroll = false }: { steps: StepItem[]; scroll?: boolean }) {
  return (
    <ol className={`ac-steps${scroll ? ' ac-steps--scroll' : ''}`}>
      {steps.map((step, index) => (
        <li key={step.key} className={step.failed ? 'is-failed' : step.done ? 'is-done' : step.active ? 'is-active' : undefined}>
          <span className="ac-steps__dot">{step.failed ? <LuX aria-hidden /> : step.done ? <LuCheck aria-hidden /> : index + 1}</span>
          {step.label}
        </li>
      ))}
    </ol>
  )
}

/** Căsuță de bifat fără etichetă vizibilă, pentru tabele; suportă starea „parțial”. */
export function BoxCheck({ checked, indeterminate = false, disabled, onChange, label }: { checked: boolean; indeterminate?: boolean; disabled?: boolean; onChange: (checked: boolean) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return <input ref={ref} type="checkbox" className="ac-boxcheck" checked={checked} disabled={disabled} aria-label={label} onChange={(event) => onChange(event.target.checked)} />
}
