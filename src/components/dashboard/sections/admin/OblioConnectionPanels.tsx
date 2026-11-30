import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded'
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded'
import { PANEL_COMPAT_TOKENS as TOKENS } from '../../../panel/tokens'
import { fade } from '../../../panel/tokens'
import { getErrorMessage } from '../../../../utils/errorHandler'
import {
  oblioService,
  type OblioStatus,
} from '../../../../services/oblio.service'

const inputSx = {
  '& .MuiOutlinedInput-root': {
    backgroundColor: fade(TOKENS.paper, 0.92),
    borderRadius: `${TOKENS.radius.md}px`,
    '& .MuiOutlinedInput-notchedOutline': { borderColor: fade(TOKENS.ink, 0.08) },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: fade(TOKENS.ink, 0.16) },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: fade(TOKENS.primary, 0.6), borderWidth: 2 },
  },
}

/** Conexiunea Oblio și factura de test, cât timp facturile mai pleacă prin Oblio. */
export function OblioConnectionPanels() {
  const [status, setStatus] = useState<OblioStatus | null>(null)
  const [statusLoading, setStatusLoading] = useState(true)

  const [clientName, setClientName] = useState('Client Test RIDElance')
  const [amountLei, setAmountLei] = useState('1.00')
  const [description, setDescription] = useState('Factură de test RIDElance')
  const [submitting, setSubmitting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; link?: string } | null>(null)

  // Cererile propriu-zise nu ating starea sincron, ca să poată porni din efectul de la montare;
  // butoanele de reîncărcare aprind întâi spinnerul.
  const fetchStatus = useCallback(() =>
    oblioService
      .getStatus()
      .then(setStatus)
      .catch((err) => {
        setStatus({
          configured: false,
          cif: null,
          seriesName: null,
          connectionOk: false,
          companyName: null,
          availableSeries: [],
          error: getErrorMessage(err, 'Nu am putut verifica statusul Oblio.'),
        })
      })
      .finally(() => setStatusLoading(false)), [])

  const loadStatus = () => {
    setStatusLoading(true)
    void fetchStatus()
  }

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  const handleTestInvoice = async () => {
    const amount = Number(amountLei.replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0) {
      setTestResult({ ok: false, message: 'Introdu o sumă validă (în lei).' })
      return
    }
    setSubmitting(true)
    setTestResult(null)
    try {
      const result = await oblioService.createTestInvoice({
        clientName: clientName.trim() || undefined,
        amountLei: amount,
        description: description.trim() || undefined,
      })
      setTestResult({
        ok: true,
        message: `Factura ${result.seriesName} ${result.number} a fost emisă cu succes în Oblio.`,
        link: result.link,
      })
    } catch (err) {
      setTestResult({ ok: false, message: getErrorMessage(err, 'Emiterea facturii de test a eșuat.') })
    } finally {
      setSubmitting(false)
    }
  }

  return (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          gap: 3,
          alignItems: 'stretch',
          mb: 4,
        }}
      >
        {/* ── Status conexiune ── */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: `${TOKENS.radius.xl}px`,
            border: `1px solid ${TOKENS.border}`,
            boxShadow: TOKENS.shadow.sm,
          }}
        >
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Typography sx={{ fontWeight: 650, color: TOKENS.ink }}>Status conexiune</Typography>
            <Button
              size="small"
              startIcon={<RefreshRoundedIcon />}
              onClick={loadStatus}
              disabled={statusLoading}
              sx={{ fontWeight: 700, textTransform: 'none', color: TOKENS.primaryStrong }}
            >
              Reverifică
            </Button>
          </Stack>

          {statusLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress size={26} sx={{ color: TOKENS.primary }} />
            </Stack>
          ) : status && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                {status.connectionOk ? (
                  <CheckCircleRoundedIcon sx={{ color: 'var(--rl-green-text)', fontSize: 22 }} />
                ) : (
                  <ErrorRoundedIcon sx={{ color: 'var(--rl-red-text)', fontSize: 22 }} />
                )}
                <Typography sx={{ fontWeight: 600, color: TOKENS.ink }}>
                  {status.connectionOk
                    ? `Conectat la Oblio${status.companyName ? ` — ${status.companyName}` : ''}`
                    : status.configured
                      ? 'Conexiunea la Oblio a eșuat'
                      : 'Oblio nu este configurat'}
                </Typography>
              </Stack>

              <Stack spacing={0.5}>
                <Typography sx={{ fontSize: '0.88rem', color: TOKENS.textMuted }}>
                  CIF firmă: <strong>{status.cif || 'nesetat'}</strong>
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', color: TOKENS.textMuted }}>
                  Serie facturi: <strong>{status.seriesName || 'nesetată'}</strong>
                </Typography>
                {status.availableSeries.length > 0 && (
                  <Typography sx={{ fontSize: '0.88rem', color: TOKENS.textMuted }}>
                    Serii disponibile în Oblio: <strong>{status.availableSeries.join(', ')}</strong>
                  </Typography>
                )}
              </Stack>

              {status.error && (
                <Alert severity={status.connectionOk ? 'warning' : 'error'} sx={{ borderRadius: 1 }}>
                  {status.error}
                </Alert>
              )}
            </Stack>
          )}
        </Paper>

        {/* ── Factură de test ── */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: `${TOKENS.radius.xl}px`,
            border: `1px solid ${TOKENS.border}`,
            boxShadow: TOKENS.shadow.sm,
          }}
        >
          <Typography sx={{ fontWeight: 650, color: TOKENS.ink, mb: 2 }}>
            Emite o factură de test
          </Typography>

          <Stack spacing={2}>
            <TextField
              label="Nume client"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              size="small"
              fullWidth
              sx={inputSx}
            />
            <TextField
              label="Sumă (lei, TVA inclus)"
              value={amountLei}
              onChange={(e) => setAmountLei(e.target.value)}
              size="small"
              fullWidth
              sx={inputSx}
            />
            <TextField
              label="Descriere serviciu"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              size="small"
              fullWidth
              sx={inputSx}
            />
            <Button
              variant="contained"
              onClick={handleTestInvoice}
              disabled={submitting || statusLoading || !status?.configured}
              sx={{
                fontWeight: 650,
                py: 1.1,
                bgcolor: TOKENS.primary,
                color: TOKENS.primaryFg,
                textTransform: 'none',
                '&:hover': { bgcolor: TOKENS.primaryStrong },
              }}
            >
              {submitting ? 'Se emite…' : 'Emite factura de test'}
            </Button>

            {testResult && (
              <Alert severity={testResult.ok ? 'success' : 'error'} sx={{ borderRadius: 1 }}>
                {testResult.message}
                {testResult.link && (
                  <>
                    {' '}
                    <Link href={testResult.link} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 700 }}>
                      Deschide factura
                    </Link>
                  </>
                )}
              </Alert>
            )}
          </Stack>
        </Paper>
      </Box>
  )
}
