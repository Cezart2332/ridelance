import { Badge, type Tone } from '../dashboard/pfa-ui'

export type StatusTone = 'success' | 'warning' | 'error' | 'neutral'

const TONES: Record<StatusTone, Tone> = { success: 'pos', warning: 'warn', error: 'neg', neutral: 'neutral' }

/** Fundal subtil + text colorat, atât. */
export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: StatusTone }) {
  return <Badge tone={TONES[tone]}>{label}</Badge>
}
