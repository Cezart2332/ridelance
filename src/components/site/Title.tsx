import { cx } from '../dashboard/pfa-ui'

interface TitleProps {
  thin: string
  bold: string
  as?: 'h1' | 'h2'
  /** `hero` pe prima pagină, `page` în antetul celorlalte. */
  size?: 'hero' | 'page'
  id?: string
}

/** Titlul site-ului public: primul rând subțire, al doilea gros. */
export function Title({ thin, bold, as: Tag = 'h2', size, id }: TitleProps) {
  return (
    <Tag id={id} className={cx('s-title', size && `s-title--${size}`)}>
      <span>{thin}</span> {bold}
    </Tag>
  )
}
