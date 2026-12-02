import { useState } from 'react'
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import { accountingApi } from '../../api/accountingApi'
import { PLATFORMS, type Platform, type SettingHistoryEntry, type SettingKey, type SettingsChange, type VehicleDeductibility } from '../../api/types'
import { formatDate, formatDateTime, formatValidity } from '../../format'
import { CASH_REGISTER_STATUS, PLATFORM_LABEL } from '../../statusLabels'
import { AccountingBadge, ErrorBlock, Fact, LoadingBlock, ReasonDialog } from '../components'
import { useNotify } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { useApi } from '../useApi'
import { CashSection } from './CashSection'
import { AddressSection } from './AddressSection'
import { CategoryDeductibilitySection } from './CategoryDeductibilitySection'

const SETTING_LABEL: Record<SettingKey, string> = {
  art317: 'Cod TVA art. 317',
  art317_vat_code: 'Cod TVA art. 317',
  platforms: 'Platforme',
  vehicle_deductibility: 'Deductibilitate cheltuieli auto',
}

const DEDUCTIBILITY_LABEL: Record<VehicleDeductibility, string> = { '50_PERCENT': '50%', '100_PERCENT': '100%' }

function settingValueLabel(entry: SettingHistoryEntry): string {
  switch (entry.key) {
    case 'art317':
      return entry.value ? 'Da' : 'Nu'
    case 'art317_vat_code':
      return (entry.value as string | null) ?? 'Fără cod'
    case 'platforms':
      return (entry.value as Platform[]).map((platform) => PLATFORM_LABEL[platform]).join(', ')
    case 'vehicle_deductibility':
      return DEDUCTIBILITY_LABEL[entry.value as VehicleDeductibility]
  }
}

const todayIso = () => new Date().toISOString().slice(0, 10)

/** Timeline-ul unei setări: fiecare valoare cu intervalul ei, cea curentă ultima. */
function Timeline({ entries }: { entries: SettingHistoryEntry[] }) {
  return (
    <Stack spacing={1} sx={{ borderLeft: 2, borderColor: 'divider', pl: 2 }}>
      {entries.map((entry) => (
        <Box key={entry.id}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {formatValidity(entry.validFrom, entry.validTo)}: {settingValueLabel(entry)}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            {entry.note}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            {entry.changedBy.name} · {formatDateTime(entry.changedAt)}
          </Typography>
        </Box>
      ))}
    </Stack>
  )
}

/**
 * F5: setările contabile ale PFA-ului. Fiecare modificare adaugă o intrare cu „Valabil de la” și
 * observație; istoricul nu se suprascrie.
 */
export function SettingsTab({ summary, onSummaryChanged }: DossierTabProps) {
  const notify = useNotify()
  const settings = useApi(() => accountingApi.pfas.getSettings(summary.id), [summary.id])
  const [editing, setEditing] = useState<SettingKey | null>(null)
  const [validFrom, setValidFrom] = useState(todayIso())
  const [art317, setArt317] = useState(true)
  const [vatCode, setVatCode] = useState('')
  const [platforms, setPlatforms] = useState<Platform[]>([])
  const [deductibility, setDeductibility] = useState<VehicleDeductibility>('50_PERCENT')

  if (settings.error && !settings.data) return <ErrorBlock message={settings.error} onRetry={settings.reload} />
  if (!settings.data) return <LoadingBlock />
  const data = settings.data
  const readOnly = summary.readOnly
  const historyOf = (key: SettingKey) => data.history.filter((entry) => entry.key === key)
  // Codul și regimul art. 317 sunt o singură setare: istoricul arată codurile, plus intrările vechi
  // „Da/Nu” salvate înainte de cod (cele noi au un cod la aceeași dată).
  const art317History = data.history.filter(
    (entry) =>
      entry.key === 'art317_vat_code' ||
      (entry.key === 'art317' && !data.history.some((code) => code.key === 'art317_vat_code' && code.validFrom === entry.validFrom)),
  )
  const art317Text = data.art317.vatCode
    ? `${data.art317.vatCode}, din ${formatDate(data.art317.activationDate)}`
    : data.art317.enabled
      ? `Activ din ${formatDate(data.art317.activationDate)}, cod necompletat`
      : 'Nu are'

  const open = (key: SettingKey) => {
    // Implicit de la începutul lunii fiscale în lucru: o schimbare făcută acum, la procesarea
    // lunii trecute, trebuie să se aplice și ei.
    setValidFrom(`${summary.currentPeriod}-01`)
    setArt317(data.art317.enabled)
    setVatCode(data.art317.vatCode ?? '')
    setPlatforms(data.platforms)
    setDeductibility(data.vehicleDeductibility)
    setEditing(key)
  }

  const change = (note: string): SettingsChange => {
    switch (editing) {
      case 'art317':
        return { field: 'art317', value: art317, validFrom, note }
      case 'art317_vat_code':
        return { field: 'art317_vat_code', value: vatCode.replace(/\s/g, '').toUpperCase(), validFrom, note }
      case 'platforms':
        return { field: 'platforms', value: platforms, validFrom, note }
      default:
        return { field: 'vehicle_deductibility', value: deductibility, validFrom, note }
    }
  }

  const section = (key: SettingKey, current: string, entries = historyOf(key)) => (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Fact label={SETTING_LABEL[key]}>{current}</Fact>
        {!readOnly && (
          <Button size="small" variant="outlined" onClick={() => open(key)}>
            Modifică
          </Button>
        )}
      </Stack>
      <Timeline entries={entries} />
    </Stack>
  )

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 2.5 }}>
        <Stack spacing={2.5}>
          <Typography variant="h2">Setări contabilitate</Typography>
          <Stack direction="row" sx={{ gap: 4, flexWrap: 'wrap' }}>
            <Fact label="Sistem real">{data.realSystem ? 'Da' : 'Nu'}</Fact>
            <Fact label="TVA normal">{data.vatPayer ? 'Da' : 'Nu'}</Fact>
            <Fact label="Cash">
              <AccountingBadge descriptor={CASH_REGISTER_STATUS[data.cash.status]} />
            </Fact>
          </Stack>
          <Divider />
          <AddressSection
            pfaId={summary.id}
            address={data.address}
            readOnly={readOnly}
            onChanged={() => {
              settings.reload()
              onSummaryChanged()
            }}
          />
          <Divider />
          {/* Codul decide și regimul art. 317; e separat de CUI (ex. CUI 51149610, TVA RO51321900). D390 îl folosește. */}
          {section('art317_vat_code', art317Text, art317History)}
          <Divider />
          {section('platforms', data.platforms.map((platform) => PLATFORM_LABEL[platform]).join(', ') || '—')}
          <Divider />
          {section('vehicle_deductibility', DEDUCTIBILITY_LABEL[data.vehicleDeductibility])}
        </Stack>
      </Paper>

      <CategoryDeductibilitySection
        pfaId={summary.id}
        categories={data.categoryDeductibility ?? []}
        readOnly={readOnly}
        defaultValidFrom={`${summary.currentPeriod}-01`}
        onChanged={() => {
          settings.reload()
          onSummaryChanged()
        }}
      />

      <CashSection
        summary={summary}
        cash={data.cash}
        onChanged={() => {
          settings.reload()
          onSummaryChanged()
        }}
      />

      <ReasonDialog
        open={editing !== null}
        title={editing ? `Modifică: ${SETTING_LABEL[editing]}` : ''}
        description="Valoarea nouă se adaugă în istoric de la data aleasă; cea veche rămâne valabilă până în ziua dinainte."
        reasonLabel="Observație / justificare"
        canSubmit={
          Boolean(validFrom) &&
          (editing !== 'platforms' || platforms.length > 0) &&
          // Gol = fără cod: regimul art. 317 se oprește de la data aleasă.
          (editing !== 'art317_vat_code' || /^(RO\d{2,10})?$/.test(vatCode.replace(/\s/g, '').toUpperCase()))
        }
        onClose={() => setEditing(null)}
        onSubmit={async (note) => {
          await accountingApi.pfas.updateSettings(summary.id, change(note))
          notify('Setarea a fost adăugată în istoric.', 'success')
          settings.reload()
          onSummaryChanged()
        }}
      >
        {editing === 'art317' && (
          <TextField select label="Cod TVA art. 317" value={art317 ? 'da' : 'nu'} onChange={(event) => setArt317(event.target.value === 'da')}>
            <MenuItem value="da">Da</MenuItem>
            <MenuItem value="nu">Nu</MenuItem>
          </TextField>
        )}
        {editing === 'art317_vat_code' && (
          <TextField
            label="Cod TVA art. 317"
            placeholder="RO51321900"
            value={vatCode}
            onChange={(event) => setVatCode(event.target.value)}
            helperText="Gol = PFA-ul nu are cod art. 317."
          />
        )}
        {editing === 'platforms' && (
          <FormGroup row>
            {PLATFORMS.map((platform) => (
              <FormControlLabel
                key={platform}
                label={PLATFORM_LABEL[platform]}
                control={
                  <Checkbox
                    checked={platforms.includes(platform)}
                    onChange={(event) =>
                      setPlatforms((current) => (event.target.checked ? [...current, platform] : current.filter((item) => item !== platform)))
                    }
                  />
                }
              />
            ))}
          </FormGroup>
        )}
        {editing === 'vehicle_deductibility' && (
          <TextField
            select
            label="Deductibilitate cheltuieli auto"
            value={deductibility}
            onChange={(event) => setDeductibility(event.target.value as VehicleDeductibility)}
          >
            <MenuItem value="50_PERCENT">50%</MenuItem>
            <MenuItem value="100_PERCENT">100%</MenuItem>
          </TextField>
        )}
        <TextField
          type="date"
          label="Valabil de la"
          value={validFrom}
          onChange={(event) => setValidFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </ReasonDialog>
    </Stack>
  )
}
