import { cx } from '../dashboard/pfa-ui'

/** Titlul unei secțiuni de pe site: titlu mare și, opțional, o frază sub el. */
export const SectionHeader = ({
  title,
  subtitle,
  eyebrow,
  align = 'center',
  as = 'h2',
}: {
  title: string
  subtitle?: string
  eyebrow?: string
  /**
   * Nivelul titlului în structura paginii. Titlul principal al unei pagini e `h1`; aspectul rămâne
   * același, se schimbă doar eticheta.
   */
  as?: 'h1' | 'h2'
  align?: 'center' | 'left'
  /** Păstrat pentru apelurile vechi; lățimea o dă acum stilul secțiunii. */
  maxWidth?: number
}) => {
  const Title = as
  return (
    <div className={cx('s-head', align === 'center' && 's-head--center')}>
      {eyebrow && <span className="s-eyebrow">{eyebrow}</span>}
      <Title className={as === 'h1' ? 's-h1' : 's-h2'}>{title}</Title>
      {subtitle && <p className="s-lede">{subtitle}</p>}
    </div>
  )
}
