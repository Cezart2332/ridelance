/** Clase și numere: funcții simple, separate de componente ca Fast Refresh să rămână curat. */

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ')

const fmtCache = new Map<number, Intl.NumberFormat>()
const fmt = (decimals: number) => {
  let f = fmtCache.get(decimals)
  if (!f) {
    f = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    fmtCache.set(decimals, f)
  }
  return f
}

export function formatNumber(value: number, decimals = 2): string {
  return fmt(decimals).format(Number(value.toFixed(decimals)))
}

export function formatMoney(value: number, decimals = 2): string {
  return `${formatNumber(value, decimals)} lei`
}
