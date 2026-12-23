import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { LuArrowLeft } from 'react-icons/lu'

import { OwnerAvatar } from '../common/OwnerAvatar'
import '../site/site.css'
import './site/company-site.css'
import { cx } from '../dashboard/pfa-ui'
import type { CompanyPageBlock, PublicCompany } from '../../services/company.service'
import { normalizeContent, normalizeTheme, themeVars } from './companyTheme'
import { blockDefinition, blockLabel, isFilled, normalizeSite } from './site/blocks'
import { useSiteFont } from './site/fonts'
import { avatarStyle, hasCarPin, type SiteContext } from './site/shared'
import { SiteBlock } from './site/SiteBlock'
import { styleVars, toneVars } from './site/style'

/**
 * Site-ul public al unei firme.
 *
 * Un singur component pentru toate locurile: pagina publică de la `/{slug}`, pânza constructorului,
 * miniaturile de template-uri și ecranul de verificare. Previzualizarea nu are cum să mintă, fiindcă
 * nu e o a doua implementare — e exact ce vede vizitatorul, cu datele nesalvate încă.
 *
 * Pagina e o listă de blocuri (`content.site`), fiecare cu aranjamentul lui, iar stilul — fonturi,
 * colțuri, bară — e separat de ele. O pagină fără listă e una dinainte de constructor și se arată în
 * aranjamentul clasic.
 *
 * Tot conținutul e pe o singură pagină: meniul derulează, nu navighează. Pragurile de lățime sunt ale
 * containerului, nu ale ecranului, ca pânza îngustă din dashboard să arate ca pagina pe un ecran de
 * lățimea ei.
 *
 * Culorile și stilul trăiesc în variabile CSS puse pe containerul de aici; în afara lui — subsolul —
 * nimic nu se tematizează. Butonul înapoi spre RIDElance nu se poate scoate.
 */

interface CompanySiteProps {
  company: PublicCompany
  /** În dashboard: fără bară lipită, iar linkurile nu navighează. */
  preview?: boolean
  /** Doar blocurile, fără bara de sus: miniatura unui singur bloc. */
  bare?: boolean
  /** Constructorul: învelește fiecare bloc cu selecția și uneltele lui și le arată și pe cele goale. */
  wrapBlock?: (block: CompanyPageBlock, node: ReactNode, index: number) => ReactNode
}

export function CompanySite({ company: source, preview = false, bare = false, wrapBlock }: CompanySiteProps) {
  const theme = normalizeTheme(source.theme)
  const company = useMemo(() => ({ ...source, content: normalizeContent(source.content) }), [source])
  const site = useMemo(() => normalizeSite(company.content.site), [company.content.site])
  const editing = wrapBlock !== undefined
  const { style } = site
  useSiteFont(style.font)

  const visible = site.blocks.filter((block) => !block.hidden && isFilled(block, company))
  const shown = editing ? site.blocks : visible
  const context: SiteContext = { company, theme, blocks: visible, preview, editing }

  const links = [
    ...visible
      .filter((block) => blockDefinition(block.type)!.menu && (blockDefinition(block.type)!.bound || block.title.trim()))
      .map((block) => ({ id: block.id, label: blockLabel(block), href: `#sectiune-${block.id}` })),
    ...(visible.some((block) => block.type === 'flota' && block.variant === 'harta') && company.cars.some(hasCarPin)
      ? [{ id: 'harta', label: 'Hartă', href: '#harta-flotei' }]
      : []),
  ]
  const active = useActiveSection(preview ? '' : links.map((link) => link.id).join(','))

  // Linkurile sunt aceleași peste tot; în previzualizare doar nu pleacă nicăieri.
  const holdLinks = (event: MouseEvent) => {
    if ((event.target as Element).closest('a')) event.preventDefault()
  }

  return (
    <div
      className={cx('cs', preview && 'cs--preview')}
      style={{ ...themeVars(theme), ...styleVars(style) } as CSSProperties}
      data-buttons={style.buttons}
      data-cards={style.cards}
      data-titles={style.titles}
      data-align={style.align}
      data-pattern={style.pattern}
      data-nav={style.nav}
      onClickCapture={preview ? holdLinks : undefined}
    >
      {!bare && <SiteTopBar company={company} nav={style.nav} links={links} active={active} navStyle={style.nav === 'contrast' ? toneVars(theme, 'contrast') : undefined} />}

      <div className="cs__blocks">
        {shown.map((block, index) => {
          const node = (
            <section
              key={block.id}
              id={preview ? undefined : `sectiune-${block.id}`}
              className={cx('cs-block', `cs-block--${block.type}`, block.tone !== 'fara' && 'cs-block--tone', block.hidden && 'is-hidden')}
              data-variant={block.variant}
              style={toneVars(theme, block.tone) as CSSProperties}
            >
              <SiteBlock block={block} context={context} />
            </section>
          )
          return wrapBlock ? wrapBlock(block, node, index) : node
        })}
      </div>
    </div>
  )
}

/** Secțiunea ajunsă sub bara de sus. */
function useActiveSection(ids: string): string | null {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    const observed = ids
      .split(',')
      .map((id) => document.getElementById(`sectiune-${id}`))
      .filter((element): element is HTMLElement => element !== null)
    if (observed.length === 0) return

    // Banda de sus a ferestrei, sub bara fixă: „activă” e secțiunea care tocmai a ajuns acolo, nu cea
    // care ocupă cel mai mult ecran — altfel Flota ar fi rămas marcată aproape tot timpul. Banda ține
    // până la jumătatea ecranului ca și ultima secțiune să apuce să intre în ea.
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top) setActive(top.target.id.replace('sectiune-', ''))
      },
      { rootMargin: '-140px 0px -45% 0px' },
    )
    observed.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [ids])

  return active
}

/**
 * Bara de sus a site-ului, în locul barei RIDElance: firma, secțiunile (în bară pe ecran lat, într-o
 * bandă derulabilă pe îngust) și un buton mic înapoi spre RIDElance.
 */
function SiteTopBar({
  company,
  nav,
  links,
  active,
  navStyle,
}: {
  company: PublicCompany
  nav: string
  links: { id: string; label: string; href: string }[]
  active: string | null
  navStyle?: Record<string, string>
}) {
  const showLinks = nav !== 'minimal' && links.length > 1

  const renderLinks = () =>
    links.map((link) => (
      // `html` are deja `scroll-behavior: smooth`, deci ancorele derulează lin fără cod.
      <a key={link.id} href={link.href} aria-current={active === link.id ? 'location' : undefined} className={cx('cs-bar__link', active === link.id && 'is-on')}>
        {link.label}
      </a>
    ))

  return (
    <header className="cs-bar" style={navStyle as CSSProperties}>
      <div className="cs-bar__row">
        <a href="#" aria-label={`${company.legalName} — începutul paginii`} className="cs-bar__brand">
          <OwnerAvatar name={company.legalName} logoUrl={company.logoUrl} size={36} style={avatarStyle(company)} />
          <span>{company.legalName}</span>
        </a>

        {showLinks && (
          <nav aria-label="Secțiunile paginii" className="cs-bar__links cs-bar__links--wide">
            {renderLinks()}
          </nav>
        )}

        <RouterLink to="/" className="cs-bar__back" aria-label="Înapoi la RIDElance">
          <LuArrowLeft aria-hidden />
          RIDElance
        </RouterLink>
      </div>

      {showLinks && (
        <nav aria-label="Secțiunile paginii" className="cs-bar__links cs-bar__links--narrow">
          {renderLinks()}
        </nav>
      )}
    </header>
  )
}

export default CompanySite
