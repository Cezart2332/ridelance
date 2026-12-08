import { LuCheck, LuHourglass, LuX } from 'react-icons/lu'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

import type { OnboardingChecklistItem } from '../../../services/onboarding.service'
import { AutosaveIndicator } from '../AutosaveIndicator'
import { useAutosaveSnapshot } from '../autosaveStore'
import { useMotionTokens } from '../motion'
import { Skeleton } from '../../dashboard/pfa-ui'
import type { StepView } from '../stepModel'
import { useMicroSteps } from '../useMicroSteps'

/**
 * Rail-ul dreapta: pasul curent, desfăcut în ecranele lui.
 *
 * Sursa e parcursul real al utilizatorului (`useMicroSteps().steps`) — adică exact ramura pe care
 * merge el, după ce `visibleWhen` a tăiat restul. O listă statică de documente n-ar fi putut spune
 * asta: cine lucrează doar pe Uber nu are ce vedea la Bolt.
 *
 * Pentru ecranele de upload, verdictul vine tot de la server (`step.checklist`) — „încărcat" nu e
 * același lucru cu „acceptat", iar motivul respingerii îl știe doar backendul.
 *
 * Un singur card. Fără sub-card pentru inel (un card în card nu separă nimic de nimic) și fără
 * bloc de „datele tale sunt protejate": nu e o informație pe care o caută cineva în mijlocul unui
 * upload, iar repetată pe fiecare ecran devine zgomot. Politica de date își are locul ei.
 */

/** Starea unui rând din listă: parcursul (done/current/todo) sau verdictul serverului. */
type ItemState = 'done' | 'current' | 'todo' | 'verifying' | 'rejected'

interface RailItem {
  key: string
  label: string
  state: ItemState
  note?: string | null
  /** Doar ecranele deja parcurse sunt clicabile — înainte nu se sare. */
  goTo?: () => void
}

const ITEM_STATE: Record<ItemState, { label: string | null; icon: ReactNode | null }> = {
  done: { label: null, icon: <LuCheck aria-hidden /> },
  current: { label: 'Acum', icon: null },
  todo: { label: null, icon: null },
  verifying: { label: 'În verificare', icon: <LuHourglass aria-hidden /> },
  rejected: { label: 'Respins', icon: <LuX aria-hidden /> },
}

/** Verdictul serverului pentru un document, dacă pasul are checklist. */
const SERVER_STATE: Record<OnboardingChecklistItem['state'], ItemState> = {
  missing: 'todo',
  uploaded: 'done',
  verifying: 'verifying',
  rejected: 'rejected',
}

function Card({ children }: { children: ReactNode }) {
  return <div className="o-rcard">{children}</div>
}

export function RightRail({ step, loading }: { step: StepView | null; loading: boolean }) {
  // Panoul curent își publică starea de salvare; rail-ul doar o afișează.
  const autosave = useAutosaveSnapshot()

  return (
    <div className="o-rrail">
      {loading ? (
        // Skeleton, nu spinner centrat: forma finală e cunoscută, deci se poate schița.
        <Card>
          <Skeleton w="45%" />
          <div style={{ margin: '12px 0' }}>
            <Skeleton h={44} w={44} r={22} />
          </div>
          <Skeleton />
          <div style={{ marginTop: 6 }}>
            <Skeleton w="70%" />
          </div>
        </Card>
      ) : (
        <ChecklistCard step={step} />
      )}

      {autosave && (
        <Card>
          <AutosaveIndicator
            status={autosave.status}
            savedAt={autosave.savedAt}
            onRetry={autosave.retry}
          />
        </Card>
      )}
    </div>
  )
}

/**
 * Ecranele pasului curent, în ordinea în care le parcurge chiar acest utilizator. Verdictul de
 * document, când există, bate starea derivată din parcurs: un upload făcut și respins nu e „gata".
 */
function useRailItems(step: StepView | null): RailItem[] {
  const micro = useMicroSteps()
  const checklist = step?.checklist ?? []

  if (micro.steps.length === 0) {
    // Pas nemigrat (sau shell fără config): rămâne lista de documente a serverului.
    return checklist.map((item) => ({
      key: item.key,
      label: item.label,
      state: SERVER_STATE[item.state],
      note: item.note,
    }))
  }

  const currentIndex = micro.current?.index ?? 0

  return micro.steps.map((view) => {
    const category = view.def.document?.category
    const verdict = category ? checklist.find((item) => item.key === category) : undefined

    // Documentul are verdict propriu doar după ce a fost încărcat; „missing" n-ar spune nimic în
    // plus față de poziția în parcurs.
    const state: ItemState =
      verdict && verdict.state !== 'missing'
        ? SERVER_STATE[verdict.state]
        : view.done
          ? 'done'
          : view.current
            ? 'current'
            : 'todo'

    return {
      key: view.def.id,
      label: view.def.railLabel,
      state,
      note: verdict?.note,
      goTo:
        view.index <= currentIndex || view.done ? () => micro.goTo(view.def.id) : undefined,
    }
  })
}

function ChecklistCard({ step }: { step: StepView | null }) {
  const items = useRailItems(step)

  if (step === null || items.length === 0) {
    return null
  }

  const done = items.filter((i) => i.state === 'done').length

  return (
    <Card>
      <h3 className="o-rcard__title">Ce ai de făcut aici</h3>

      <div className="o-rcard__head">
        <Ring done={done} total={items.length} />
        <div style={{ minWidth: 0 }}>
          <span className="o-rcard__count">
            {done} din {items.length}
          </span>
          <span className="o-rcard__step">{step.label}</span>
        </div>
      </div>

      <div className="o-ritems">
        {items.map((item) => (
          <ItemRow key={item.key} item={item} />
        ))}
      </div>
    </Card>
  )
}

function ItemRow({ item }: { item: RailItem }) {
  const tone = ITEM_STATE[item.state]
  const isCurrent = item.state === 'current'

  const body = (
    <span className={`o-ritem o-ritem--${item.state}`}>
      {/* Bulină de stare, nu index: numerotarea aparține pașilor mari din rail-ul stâng. */}
      <span className="o-ritem__dot">{tone.icon}</span>
      <span className="o-ritem__text">
        <span className="o-ritem__label">{item.label}</span>
        {/* „Gata" și „urmează" se citesc din bulină; scriem doar ce nu se vede din ea. */}
        {tone.label && <span className="o-ritem__state">{tone.label}</span>}
        {/* Motivul respingerii stă pe rând, nu într-un tooltip. */}
        {item.note && <span className="o-ritem__note">{item.note}</span>}
      </span>
    </span>
  )

  if (!item.goTo) return body

  return (
    <button type="button" onClick={item.goTo} aria-current={isCurrent ? 'step' : undefined} className="o-ritem__btn">
      {body}
    </button>
  )
}

/** Același inel ca în cardul de progres din stânga, la altă scară — un singur limbaj vizual. */
function Ring({ done, total }: { done: number; total: number }) {
  const size = 44
  const stroke = 3
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  const { step } = useMotionTokens()

  return (
    <div className="o-railprog__ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - percent / 100) }}
          transition={step}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="o-railprog__pct" style={{ fontSize: 11, color: 'var(--ink)' }}>
        {percent}%
      </span>
    </div>
  )
}
