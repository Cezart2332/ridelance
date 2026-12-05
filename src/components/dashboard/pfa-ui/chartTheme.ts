import { IS_DARK_SKIN } from '../dashboardSkin'
import { formatNumber } from './format'

/**
 * Culorile graficelor. SVG-ul din recharts primește culori concrete (nu `var(--…)`), deci le
 * alegem aici, după tema cu care s-a încărcat pagina — aceleași valori ca în `pfa.css`.
 */
export const CHART = IS_DARK_SKIN
  ? {
      accent: '#5CCBF5',
      accentSoft: '#1E5F78',
      bolt: '#34D186',
      uber: '#D4D4D8',
      pos: '#4ADE80',
      neg: '#F87171',
      warn: '#FBBF24',
      grid: '#24242A',
      axis: '#6E6E78',
      ink: '#F4F4F5',
    }
  : {
      accent: '#0E7FA8',
      accentSoft: '#9BD8EE',
      bolt: '#2BBF78',
      uber: '#1F2937',
      pos: '#067647',
      neg: '#B42318',
      warn: '#D08128',
      grid: '#EDF1F5',
      axis: '#8792A4',
      ink: '#0E1726',
    }

export const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: CHART.axis, fontSize: 11.5, fontFamily: 'Geist Variable, sans-serif' },
} as const

export const gridProps = { stroke: CHART.grid, vertical: false } as const

export const axisNumber = (value: number) => formatNumber(value, 0)
