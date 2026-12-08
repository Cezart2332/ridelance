import { useState } from 'react'

/** Tonurile insignelor și barelor: aceleași cinci peste tot. */
export type PanelTone = 'green' | 'yellow' | 'red' | 'blue' | 'gray'

export const tone = (name: PanelTone) => ({
  bg: `var(--rl-${name}-bg)`,
  border: `var(--rl-${name}-border)`,
  text: `var(--rl-${name}-text)`,
  dot: `var(--rl-${name}-dot)`,
})

export const PAGE_SIZES = [12, 24, 48]

export function usePaged<T>(rows: T[], initialSize = PAGE_SIZES[0]) {
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(initialSize)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(page, pages - 1)
  return {
    rows: rows.slice(current * size, current * size + size),
    pager: {
      page: current,
      pages,
      size,
      total: rows.length,
      setPage,
      setSize: (next: number) => {
        setSize(next)
        setPage(0)
      },
    },
  }
}

export type Pager = ReturnType<typeof usePaged>['pager']
