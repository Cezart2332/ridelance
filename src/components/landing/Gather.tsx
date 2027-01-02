import { useRef, useState, type CSSProperties } from 'react'
import type { IconType } from 'react-icons'
import {
  LuBuilding2,
  LuCalculator,
  LuCarFront,
  LuCheck,
  LuFileBadge,
  LuFolderOpen,
  LuGlobe,
  LuKeyRound,
  LuLockOpen,
  LuReceiptText,
  LuSettings2,
} from 'react-icons/lu'

import { Title } from '../site/Title'
import { clamp01, useScrollValue } from '../site/scroll'

/** Unde stă fiecare hârtie înainte să se așeze: deplasare (în lățimi de coloană) și înclinare. */
interface Paper {
  label: string
  icon: IconType
  x: number
  y: number
  tilt: number
}

const PAPERS: Paper[] = [
  { label: 'Deschidere PFA', icon: LuBuilding2, x: 0.5, y: 190, tilt: -11 },
  { label: 'Autorizații ARR', icon: LuFileBadge, x: 1.35, y: 40, tilt: 8 },
  { label: 'TVA intracomunitar', icon: LuGlobe, x: -1.2, y: 250, tilt: -5 },
  { label: 'Conturi Fleet Uber și Bolt', icon: LuCarFront, x: 0.45, y: 120, tilt: 13 },
  { label: 'Gestionare conturi Fleet', icon: LuSettings2, x: -0.9, y: 30, tilt: -8 },
  { label: 'Cont SPV', icon: LuLockOpen, x: 0.9, y: -60, tilt: 7 },
  { label: 'Facturile curselor, direct în SPV', icon: LuReceiptText, x: -0.75, y: 150, tilt: -14 },
  { label: 'Contabilitate pentru PFA', icon: LuCalculator, x: 0.7, y: 60, tilt: 10 },
  { label: 'Cheltuieli și documente', icon: LuFolderOpen, x: -1.3, y: -40, tilt: 5 },
  { label: 'Mașini de închiriat', icon: LuKeyRound, x: -0.35, y: 130, tilt: -9 },
]

/** Tot procesul, într-un singur loc: hârtiile răvășite se așază singure pe măsură ce derulezi. */
export function Gather() {
  const board = useRef<HTMLUListElement>(null)
  const [done, setDone] = useState(true)

  useScrollValue(
    board,
    // Pornește când tabla intră în ecran, se termină când ajunge în treimea de sus.
    (rect, viewport) => clamp01((viewport * 1.02 - rect.top) / (viewport * 0.72)),
    (value) => {
      board.current?.style.setProperty('--p', value.toFixed(4))
      setDone(value > 0.97)
    },
  )

  return (
    <section className="s-section l-gather" data-tone="light" aria-labelledby="gather-title">
      <div className="s-container">
        <Title id="gather-title" thin="Tot procesul," bold="într-un singur loc." />
        <ul ref={board} className="l-board" data-done={done || undefined}>
          {PAPERS.map(({ label, icon: IconCmp, x, y, tilt }, index) => (
            <li key={label} style={{ '--x': x, '--y': `${y}px`, '--tilt': `${tilt}deg`, '--i': index } as CSSProperties}>
              <IconCmp className="l-board__icon" aria-hidden />
              <span>{label}</span>
              <LuCheck className="l-board__check" aria-hidden />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
