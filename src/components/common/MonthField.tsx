import { useState, type ReactNode } from 'react'
import { Box, IconButton, InputAdornment, Popover, Stack, TextField } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'

import { PANEL_COMPAT_TOKENS as TOKENS, fade as alpha } from '../panel/tokens'

/**
 * Câmpul de lună al formularelor MUI. Înlocuiește `<TextField type="month">`, al cărui control
 * nativ arată diferit în fiecare browser (și lipsește cu totul în unele). Valoarea rămâne cea a
 * inputului nativ: `aaaa-ll`.
 */

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const SHORT = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.']
const pad = (value: number) => String(value).padStart(2, '0')

function formatMonthRo(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})/.exec(value ?? '')
  if (!match) return ''
  const name = MONTHS[Number(match[2]) - 1] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${match[1]}`
}

export interface MonthFieldProps {
  value: string
  onChange: (value: string) => void
  label?: string
  helperText?: ReactNode
  disabled?: boolean
  fullWidth?: boolean
  size?: 'small' | 'medium'
  sx?: SxProps<Theme>
  min?: string
  max?: string
  ariaLabel?: string
}

export function MonthField({ value, onChange, label, helperText, disabled, fullWidth, size = 'small', sx, min, max, ariaLabel }: MonthFieldProps) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const now = new Date()
  const match = /^(\d{4})-(\d{2})/.exec(value ?? '')
  const [year, setYear] = useState(match ? Number(match[1]) : now.getFullYear())
  const key = (y: number, m: number) => `${y}-${pad(m + 1)}`
  const blocked = (y: number, m: number) => (!!min && key(y, m) < min.slice(0, 7)) || (!!max && key(y, m) > max.slice(0, 7))

  const show = () => {
    if (disabled) return
    setYear(match ? Number(match[1]) : now.getFullYear())
    setOpen(true)
  }

  return (
    <>
      <TextField
        ref={setAnchor}
        label={label}
        value={formatMonthRo(value)}
        placeholder="Alege luna"
        helperText={helperText}
        disabled={disabled}
        fullWidth={fullWidth}
        size={size}
        sx={sx}
        onClick={show}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
            event.preventDefault()
            show()
          }
        }}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { readOnly: true, 'aria-label': ariaLabel ?? label, 'data-value': value, style: { cursor: disabled ? 'default' : 'pointer' } },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton edge="end" size="small" disabled={disabled} onClick={show} aria-label="Alege luna" sx={{ color: open ? TOKENS.primaryStrong : TOKENS.textMuted }}>
                  <CalendarMonthRoundedIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 0.75, p: 1.25, width: 264, borderRadius: '12px' } } }}
      >
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <IconButton size="small" aria-label="Anul anterior" disabled={!!min && year <= Number(min.slice(0, 4))} onClick={() => setYear((y) => y - 1)}>
            <ChevronLeftRoundedIcon fontSize="small" />
          </IconButton>
          <Box sx={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{year}</Box>
          <IconButton size="small" aria-label="Anul următor" disabled={!!max && year >= Number(max.slice(0, 4))} onClick={() => setYear((y) => y + 1)}>
            <ChevronRightRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.5 }}>
          {SHORT.map((short, index) => {
            const selected = value?.slice(0, 7) === key(year, index)
            const isNow = key(year, index) === key(now.getFullYear(), now.getMonth())
            const off = blocked(year, index)
            return (
              <Box
                key={short}
                component="button"
                type="button"
                disabled={off}
                aria-pressed={selected}
                aria-label={`${MONTHS[index]} ${year}`}
                onClick={() => {
                  onChange(key(year, index))
                  setOpen(false)
                }}
                sx={{
                  height: 38,
                  border: 0,
                  borderRadius: '8px',
                  cursor: off ? 'not-allowed' : 'pointer',
                  fontSize: 13,
                  fontWeight: selected ? 700 : 500,
                  opacity: off ? 0.35 : 1,
                  color: selected ? 'var(--rl-primary-fg, #062634)' : TOKENS.ink,
                  backgroundColor: selected ? 'var(--rl-brand, #5ccbf5)' : 'transparent',
                  boxShadow: isNow && !selected ? `inset 0 0 0 1px ${TOKENS.accent}` : 'none',
                  '&:hover': { backgroundColor: selected ? 'var(--rl-brand, #5ccbf5)' : off ? 'transparent' : alpha(TOKENS.primary, 0.12) },
                }}
              >
                {short}
              </Box>
            )
          })}
        </Box>
      </Popover>
    </>
  )
}
