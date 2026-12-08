import { LuEye, LuEyeOff } from 'react-icons/lu'
import { useEffect, useMemo, useState, useCallback, useRef } from 'react'

import { useAutosave } from '../../../hooks/useAutosave'
import { usePublishAutosave } from '../autosaveStore'
import type { FieldDef, MicroStepContext, MicroStepDef } from '../microStepTypes'
import { Badge, Field, IconButton, Input, Select } from '../../dashboard/pfa-ui'
import { useMicroSteps } from '../useMicroSteps'
import { passwordStrength } from './passwordStrength'

/**
 * Un card cu 1–4 câmpuri înrudite.
 *
 * De ce nu un câmp pe ecran: emailul și parola aceluiași cont sunt o singură decizie, iar
 * separate ar face din completarea credențialelor Uber și Bolt opt ecrane de tastat la rând.
 * Peste patru câmpuri, ecranul face deja două lucruri și trebuie spart.
 *
 * Salvarea e automată — la tastare (debounce) și la ieșirea din câmp. „Continuă" doar forțează
 * flush-ul, deci un tab închis în mijlocul cardului nu pierde nimic.
 */
export function MicroTextStep({ def, context }: { def: MicroStepDef; context: MicroStepContext }) {
  const { answers, answer } = useMicroSteps()

  /** Câmpurile atinse — o eroare nu se afișează pe un câmp în care nu s-a tastat încă nimic. */
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})

  const fields = useMemo(() => def.fields ?? [], [def])

  /**
   * O precompletare încă nesalvată. Cu `persistPrefilledOnContinue`, „Continuă” o trimite la server
   * ca și cum ar fi fost tastată; o editare o face oricum `schedule`, deci steagul cade.
   */
  const prefillPendingRef = useRef(false)

  /**
   * Precompletările: valoarea inițială se scrie o dată în răspunsuri, nu doar în input.
   * Altfel ecranele următoare (care citesc emailul de aici) ar vedea un câmp gol
   * deși pe ecran scria ceva.
   */
  useEffect(() => {
    for (const field of fields) {
      if (!field.initialValue) continue
      if (answers[`${def.id}.${field.key}`] !== undefined) continue

      const initial = field.initialValue(context)
      if (initial !== '') {
        answer(`${def.id}.${field.key}`, initial)
        prefillPendingRef.current = true
      }
    }
    // Rulează la schimbarea ecranului sau când sosesc datele serverului; `answers` e citit
    // înăuntru ca gardă de idempotență, deci nu trebuie să retrigereze efectul.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id, fields, context.state, context.resources])

  // `def` e stabil pe durata unui ecran; `def.fields ?? []` ar fi un array nou la fiecare render.
  const values = useMemo(() => {
    const result: Record<string, string> = {}
    for (const field of fields) {
      const stored = answers[`${def.id}.${field.key}`]
      result[field.key] = typeof stored === 'string' ? stored : ''
    }
    return result
  }, [answers, def, fields])

  const save = useAutosave<Record<string, string>>({
    save: async (payload) => def.persist?.(payload, context),
    storageKey: `onboarding.micro.${def.id}`,
  })

  const valuesRef = useRef(values)
  useEffect(() => {
    valuesRef.current = values
  }, [values])

  const { flush, schedule } = save
  const flushWithPrefill = useCallback(async () => {
    if (def.persistPrefilledOnContinue && def.persist && prefillPendingRef.current) {
      prefillPendingRef.current = false
      schedule(valuesRef.current)
    }
    return flush()
  }, [def, flush, schedule])

  usePublishAutosave({ ...save, flush: flushWithPrefill })

  const set = (field: FieldDef, next: string) => {
    prefillPendingRef.current = false
    answer(`${def.id}.${field.key}`, next)
    if (def.persist) save.schedule({ ...values, [field.key]: next })
  }

  const resolve = (
    value: string | ((c: MicroStepContext) => string | undefined) | undefined,
  ): string | undefined => (typeof value === 'function' ? value(context) : value)

  return (
    <div className="o-stack o-full" style={{ gap: 16 }}>
      {fields.map((field) => {
        const value = values[field.key]
        const error = touched[field.key] ? (field.validate?.(value) ?? null) : null
        const isPassword = field.type === 'password'
        const show = revealed[field.key] === true

        // Câmp venit din fișa clientului: se vede, nu se scrie. Serverul îl re-hidratează la
        // salvare, deci blocarea de aici e comoditate, nu control de acces.
        const lockRule = field.lockedWhenPrefilled
        const lockedByRule = typeof lockRule === 'function' ? lockRule(context) : lockRule === true
        const locked = lockedByRule && value !== ''

        const id = `${def.id}-${field.key}`
        const blur = () => {
          setTouched((prev) => ({ ...prev, [field.key]: true }))
          void save.flush()
        }

        return (
          <div key={field.key}>
            <Field
              label={field.optional ? `${field.label} (opțional)` : field.label}
              htmlFor={id}
              error={error ?? undefined}
              hint={error ? undefined : resolve(field.helper)}
            >
              {field.options ? (
                <div onBlur={blur}>
                  <Select
                    id={id}
                    value={value}
                    disabled={locked}
                    placeholder={resolve(field.placeholder)}
                    aria-invalid={error !== null}
                    onValueChange={(next) => set(field, next)}
                    options={field.options.map((option) => ({
                      value: option.value,
                      disabled: option.disabled,
                      text: option.title,
                      // O variantă indisponibilă rămâne în listă, gri, cu eticheta ei. Motivul e
                      // scris sub ea, nu într-un tooltip: hover-ul nu ajunge la o opțiune dezactivată.
                      label: (
                        <span className={`o-opt${option.disabled ? ' is-off' : ''}`}>
                          <span className="o-opt__row">
                            <span className="o-opt__title">{option.title}</span>
                            {option.badge && <Badge>{option.badge}</Badge>}
                          </span>
                          {option.disabled && option.disabledReason && <span className="o-opt__reason">{option.disabledReason}</span>}
                        </span>
                      ),
                    }))}
                  />
                </div>
              ) : (
                <div className={isPassword && !locked ? 'o-inputwrap' : undefined}>
                  <Input
                    id={id}
                    type={isPassword && show ? 'text' : (field.type ?? 'text')}
                    placeholder={resolve(field.placeholder)}
                    value={value}
                    disabled={locked}
                    readOnly={locked}
                    aria-invalid={error !== null || undefined}
                    onChange={(event) => set(field, event.target.value)}
                    onBlur={blur}
                    autoComplete={isPassword ? 'new-password' : undefined}
                  />
                  {isPassword && !locked && (
                    <span className="o-inputwrap__end">
                      <IconButton
                        size="sm"
                        icon={show ? LuEyeOff : LuEye}
                        label={show ? 'Ascunde parola' : 'Arată parola'}
                        onClick={() => setRevealed((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                      />
                    </span>
                  )}
                </div>
              )}
            </Field>

            {field.strengthMeter && value !== '' && <StrengthMeter value={value} />}
          </div>
        )
      })}
    </div>
  )
}

/** Cât de greu e de ghicit parola. Informativ — regula care blochează e `field.validate`. */
function StrengthMeter({ value }: { value: string }) {
  const { score, label, color } = passwordStrength(value)

  return (
    <div className="o-strength">
      <div className="o-strength__track" role="progressbar" aria-label="Puterea parolei" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
        <div className="o-strength__fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="o-strength__label">{label}</span>
    </div>
  )
}
