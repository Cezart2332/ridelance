import { useMemo } from 'react'
import { LuCheck, LuPlus } from 'react-icons/lu'

import type { PublicCompany } from '../../../../../../services/company.service'
import { CompanySite } from '../../../../../company/CompanySite'
import { applyTemplate, BLANK, demoContent, TEMPLATES, type SiteTemplate } from '../../../../../company/site/templates'
import { cx } from '../../../../pfa-ui'
import { sampleCars } from '../../../data/sampleData'
import { ScaledSite } from './ScaledSite'

/** Miniaturile sunt site-ul însuși, cu datele firmei; golurile și flota lipsă se umplu cu exemple. */
interface TemplateGalleryProps {
  company: PublicCompany
  current: string | null
  onPick: (template: SiteTemplate) => void
  compact?: boolean
}

const DESCRIPTION = 'Închiriem mașini pentru șoferii de Uber și Bolt, cu predare în București și contract săptămânal.'

export function TemplateGallery({ company, current, onPick, compact }: TemplateGalleryProps) {
  const demo = useMemo<PublicCompany>(() => ({
    ...company,
    tagline: company.tagline ?? 'Mașini pentru ridesharing, pregătite de drum.',
    publicDescription: company.publicDescription ?? DESCRIPTION,
    location: company.location ?? 'București',
    phone: company.phone ?? '07•• ••• •••',
    pickup: company.pickup.address ? company.pickup : { ...company.pickup, address: 'București' },
    cars: company.cars.some((car) => car.images.length > 0) ? company.cars : sampleCars,
  }), [company])

  return (
    <div className={cx('p-sb-gallery', compact && 'p-sb-gallery--compact')}>
      <div className="p-sb-tpl p-sb-tpl--blank">
        <div className="p-sb-tpl__frame"><LuPlus aria-hidden /></div>
        <button type="button" className="p-sb-tpl__name" onClick={() => onPick(BLANK)}>{BLANK.label}</button>
      </div>
      {TEMPLATES.map((template) => (
        <div key={template.id} className={cx('p-sb-tpl', current === template.id && 'is-on')}>
          <div className="p-sb-tpl__frame" inert>
            <Thumbnail template={template} demo={demo} />
          </div>
          {/* Butonul acoperă toată cartela: miniatura are propriile butoane, deci nu poate sta în el. */}
          <button type="button" className="p-sb-tpl__name" aria-pressed={current === template.id} onClick={() => onPick(template)}>
            {template.label}
            {current === template.id && <LuCheck aria-hidden />}
          </button>
        </div>
      ))}
    </div>
  )
}

function Thumbnail({ template, demo }: { template: SiteTemplate; demo: PublicCompany }) {
  const company = useMemo<PublicCompany>(() => {
    const photos = demo.cars.flatMap((car) => car.images.map((image) => image.imageUrl))
    const site = applyTemplate(demo.content.site, template)
    return { ...demo, theme: template.theme, content: demoContent(demo.content, site, photos) }
  }, [demo, template])

  return (
    <ScaledSite width={1280} className="p-sb-tpl__scroll">
      <CompanySite company={company} preview />
    </ScaledSite>
  )
}
