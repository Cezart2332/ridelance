import { Box, Button, IconButton, Stack, Typography } from '@mui/material'
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'

import { DASHBOARD_TOKENS as T } from '../../../dashboardTheme'

/** Documentul atașat unui raport: PDF sau fotografie. */
export function CashFilePicker({
  label,
  files,
  existing,
  multiple = false,
  disabled,
  onChange,
}: {
  label: string
  files: File[]
  /** Ce e deja salvat, arătat sub buton. */
  existing: string[]
  multiple?: boolean
  disabled: boolean
  onChange: (files: File[]) => void
}) {
  return (
    <Box sx={{ p: 1.5, borderRadius: `${T.radius.md}px`, border: `1px dashed ${T.borderHover}` }}>
      <Button component="label" size="small" startIcon={<AttachFileRoundedIcon />} disabled={disabled}>
        {label}
        <input
          hidden
          type="file"
          multiple={multiple}
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          data-testid="cash-file"
          onChange={(event) => {
            const picked = [...(event.target.files ?? [])]
            event.target.value = ''
            if (picked.length) onChange(multiple ? [...files, ...picked] : picked)
          }}
        />
      </Button>
      {files.map((file, index) => (
        <Stack key={`${file.name}-${index}`} direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.82rem', color: T.ink }}>{file.name}</Typography>
          <IconButton size="small" aria-label={`Scoate ${file.name}`} disabled={disabled} onClick={() => onChange(files.filter((_, i) => i !== index))}>
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
      ))}
      {existing.length > 0 && (multiple || files.length === 0) && (
        <Typography sx={{ fontSize: '0.82rem', color: T.textMuted, overflowWrap: 'anywhere' }}>{existing.join(', ')}</Typography>
      )}
    </Box>
  )
}
