import type { CashMonth, ZReport } from '../../../../../services/cashRegister.service'
import type { Tone } from '../../../pfa-ui'

export const MONTH_STATE: Record<CashMonth['state'], { label: string; tone: Tone }> = {
  CONFIRMED: { label: 'Confirmată', tone: 'pos' },
  TO_VERIFY: { label: 'De verificat', tone: 'warn' },
}

export type ZPeriod = 'day' | 'week' | 'month' | 'all'

export const at = (iso: string) => new Date(`${iso}T12:00:00`)

export const isoOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const monthOf = (iso: string) => iso.slice(0, 7)

export const dayLabel = (iso: string) => at(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })

export const monthLabel = (period: string) => {
  const label = at(`${period}-01`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Adunat în bani, ca zecimalele să nu se piardă. */
export const cashOf = (reports: readonly ZReport[]) => reports.reduce((sum, report) => sum + Math.round(report.cash * 100), 0) / 100

export const reportsOf = (reports: readonly ZReport[], period: string) => reports.filter((report) => report.date.startsWith(period))

/** „1.234,56”, „1234,56” sau „1234.56”; maximum două zecimale. */
export function parseCash(text: string): number | null {
  const value = text.replace(/\s/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) return Number(value.replace(/\./g, '').replace(',', '.'))
  return /^\d+([.,]\d{1,2})?$/.test(value) ? Number(value.replace(',', '.')) : null
}

export function boundsOf(period: ZPeriod, anchor: string): [string, string] {
  const date = at(anchor)
  if (period === 'all') return ['0000', '9999']
  if (period === 'day') return [anchor, anchor]
  if (period === 'week') {
    const start = at(anchor)
    start.setDate(date.getDate() - ((date.getDay() + 6) % 7))
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    return [isoOf(start), isoOf(end)]
  }
  return [
    isoOf(new Date(date.getFullYear(), date.getMonth(), 1, 12)),
    isoOf(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12)),
  ]
}

export function shiftAnchor(anchor: string, period: Exclude<ZPeriod, 'all'>, step: number): string {
  const date = at(anchor)
  if (period === 'month') {
    date.setDate(1)
    date.setMonth(date.getMonth() + step)
  } else {
    date.setDate(date.getDate() + step * (period === 'week' ? 7 : 1))
  }
  return isoOf(date)
}

export function reportsCsv(reports: readonly ZReport[]): Blob {
  const rows = reports.map(
    (report) =>
      `${report.date};"Raport Z nr. ${report.number.replace(/"/g, '""')}";Încasări transport alternativ;${report.cash.toFixed(2).replace('.', ',')}`,
  )
  return new Blob(['﻿', ['Data;Document;Explicații;Încasări numerar (lei)', ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })
}
