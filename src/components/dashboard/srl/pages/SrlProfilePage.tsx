import { useState } from 'react'
import { LuBadgeCheck } from 'react-icons/lu'

import { DEFAULT_COMPANY_THEME, EMPTY_PAGE_CONTENT } from '../../../company/companyTheme'
import { SRL_PATHS } from '../../../../config/srlNavigation'

import { NotificationPreferencesPanel } from '../../sections/profile/NotificationPreferencesPanel'
import { PrivacyPanel } from '../../sections/profile/PrivacyPanel'
import { SecurityPanel } from '../../sections/profile/SecurityPanel'
import { PhoneVerificationPanel } from '../../sections/profile/PhoneVerificationPanel'
import { Button, Field, Input, Note, Skeleton, Switch } from '../../pfa-ui'
import { PageHeader, Panel, StatusChip } from '../../ui'
import {
  companyService,
  EMPTY_PAGE_MODERATION,
  EMPTY_PICKUP,
  type CompanyProfile,
  type PublicVisibility,
} from '../../../../services/company.service'
import { useCompanyProfile } from '../useCompanyProfile'
import { CompanyLogoPanel } from './CompanyLogoPanel'
import { CompanySignaturePanel } from './CompanySignaturePanel'

/**
 * Profilul SRL (spec §3.1).
 *
 * Reia din Profilul PFA exact ce e despre cont și nu despre entitate — securitate, preferințe de
 * notificări, confidențialitate — și înlocuiește blocul de identitate. Acolo diferența e totală:
 * PFA-ul arată certificatul și CUI-ul persoanei, firma are denumire juridică, Reg. Com.,
 * reprezentant legal și sediu.
 *
 * Datele de identitate trăiesc aici, nu în Setări: §3.1 cere ca Setările să rămână doar
 * preferințe operaționale, ca să nu existe două locuri de unde se editează același CUI.
 *
 * Textul de prezentare a plecat din pagina asta, la „Pagina firmei", unde se scrie cu
 * previzualizarea alături. Din același motiv: un câmp editabil din două ecrane devine, în timp,
 * două texte diferite.
 */

/**
 * Doar cheile cu valoare text — restul profilului (vizibilitate, flag-uri) nu e câmp de formular.
 * `string | null` fiindcă serverul întoarce `null` pentru ce nu s-a completat încă.
 */
type TextField_ = {
  [K in keyof CompanyProfile]: CompanyProfile[K] extends string | null ? K : never
}[keyof CompanyProfile]

const IDENTITY_FIELDS: { key: TextField_; label: string }[] = [
  { key: 'legalName', label: 'Denumire' },
  { key: 'cui', label: 'CUI' },
  { key: 'regCom', label: 'Nr. Reg. Com.' },
  { key: 'legalRepresentative', label: 'Reprezentant legal' },
  { key: 'registeredOffice', label: 'Sediu social' },
  { key: 'iban', label: 'IBAN' },
  { key: 'phone', label: 'Telefon' },
  { key: 'email', label: 'Email' },
  { key: 'website', label: 'Website' },
]

const VISIBILITY_ROWS: { key: keyof PublicVisibility; label: string }[] = [
  { key: 'phone', label: 'Afișează telefonul' },
  { key: 'email', label: 'Afișează emailul' },
  { key: 'whatsapp', label: 'Buton WhatsApp' },
  { key: 'location', label: 'Afișează locația' },
]

/** Profilul gol al unui cont care încă nu a salvat nimic. */
const EMPTY_PROFILE: CompanyProfile = {
  id: '',
  ownerType: 'Srl',
  legalName: '',
  cui: null,
  regCom: null,
  legalRepresentative: null,
  registeredOffice: null,
  iban: null,
  phone: null,
  email: null,
  website: null,
  publicDescription: null,
  tagline: null,
  logoUrl: null,
  coverImageUrl: null,
  pageTheme: DEFAULT_COMPANY_THEME,
  pageContent: EMPTY_PAGE_CONTENT,
  pickup: EMPTY_PICKUP,
  signatureDocumentId: null,
  slug: '',
  isVerified: false,
  visibility: { phone: true, email: true, whatsapp: true, location: true },
  pageModeration: EMPTY_PAGE_MODERATION,
}

export function SrlProfilePage() {
  const { data, loading, error, setProfile } = useCompanyProfile()
  const [draft, setDraft] = useState<CompanyProfile | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupNote, setLookupNote] = useState<string | null>(null)

  // Un cont nou nu are încă profil (204). Atunci se editează unul gol, nu se afișează eroare.
  const profile = draft ?? data ?? (loading ? null : EMPTY_PROFILE)

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} />
        <Skeleton h={280} />
        <Skeleton h={320} />
      </div>
    )
  }

  if (error && !profile) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error}</Note>
      </div>
    )
  }

  if (!profile) {
    return null
  }

  const update = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) => {
    setSaved(false)
    setDraft({ ...profile, [key]: value })
  }

  /**
   * Umple denumirea, numărul de la Registrul Comerțului și sediul din registrul ANAF.
   *
   * Nu suprascrie orbește: câmpurile deja completate rămân cum le-a scris omul. Registrul e o
   * sursă bună pentru ce lipsește, dar nu are dreptate peste cineva care tocmai a corectat ceva.
   */
  const fillFromAnaf = async (current: CompanyProfile) => {
    const cui = (current.cui ?? '').trim()
    if (!cui) return

    setLookingUp(true)
    setLookupNote(null)
    try {
      const found = await companyService.lookupByCui(cui)
      if (!found) {
        setLookupNote('Registrul ANAF nu are acest CUI. Verifică cifrele.')
        return
      }

      const address = [found.address, found.city, found.county].filter(Boolean).join(', ')
      setSaved(false)
      setDraft({
        ...current,
        legalName: current.legalName || found.name,
        regCom: current.regCom ?? found.registrationNumber,
        registeredOffice: current.registeredOffice ?? (address || null),
      })
      setLookupNote(`Preluat din ANAF: ${found.name}`)
    } catch {
      setLookupNote('Registrul ANAF nu răspunde acum. Completează manual sau încearcă mai târziu.')
    } finally {
      setLookingUp(false)
    }
  }

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const updated = await companyService.saveProfile({
        legalName: profile.legalName,
        cui: profile.cui,
        regCom: profile.regCom,
        legalRepresentative: profile.legalRepresentative,
        registeredOffice: profile.registeredOffice,
        iban: profile.iban,
        phone: profile.phone,
        email: profile.email,
        website: profile.website,
        showPhone: profile.visibility.phone,
        showEmail: profile.visibility.email,
        showWhatsApp: profile.visibility.whatsapp,
        showLocation: profile.visibility.location,
      })
      // Serverul întoarce profilul salvat, inclusiv slug-ul generat la prima salvare.
      setProfile(updated)
      setDraft(null)
      setSaved(true)
    } catch {
      setSaveError('Nu am putut salva datele firmei. Încearcă din nou.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader
        title="Profil firmă"
        actions={
          profile.isVerified ? (
            <StatusChip label="Flotă verificată" tone="active" outlined icon={<LuBadgeCheck aria-hidden style={{ width: 16, height: 16 }} />} />
          ) : (
            <StatusChip label="Neverificată" tone="neutral" outlined />
          )
        }
      />

      {saveError && <Note tone="neg">{saveError}</Note>}
      {saved && <Note tone="pos">Datele firmei au fost salvate.</Note>}

      <CompanyLogoPanel
        companyName={profile.legalName || 'Firma ta'}
        logoUrl={profile.logoUrl}
        verified={profile.isVerified}
        hasProfile={profile.id !== ''}
        onLogoChange={(url) => setProfile({ ...profile, logoUrl: url })}
      />

      <CompanySignaturePanel
        signatureDocumentId={profile.signatureDocumentId}
        hasProfile={profile.id !== ''}
        onSignatureChange={(id) => setProfile({ ...profile, signatureDocumentId: id })}
      />

      <Panel
        title="Date societate"
        action={
          <Button variant="primary" loading={saving} disabled={saving || draft === null} onClick={() => void save()}>
            Salvează
          </Button>
        }
      >
        <div className="p-fields">
          {IDENTITY_FIELDS.map((field) =>
            field.key === 'cui' ? (
              <Field key={field.key} label={field.label} hint={lookupNote ?? undefined}>
                <div className="p-inputbtn">
                  <Input value={profile.cui ?? ''} onChange={(event) => update('cui', event.target.value || null)} />
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={lookingUp}
                    onClick={() => void fillFromAnaf(profile)}
                    disabled={lookingUp || !(profile.cui ?? '').trim()}
                  >
                    Din ANAF
                  </Button>
                </div>
              </Field>
            ) : (
              <Field key={field.key} label={field.label}>
                {/* Câmpul golit se trimite ca `null`, nu ca șir gol: „necompletat" și „completat cu
                    nimic" ar ajunge altfel două stări diferite în baza de date. */}
                <Input value={profile[field.key] ?? ''} onChange={(event) => update(field.key, event.target.value || null)} />
              </Field>
            ),
          )}
        </div>
      </Panel>

      <Panel
        title="Vizibilitate publică"
        action={
          <Button to={SRL_PATHS.companyPage} variant="secondary">
            Editează pagina publică
          </Button>
        }
      >
        <ul className="p-prefs">
          {VISIBILITY_ROWS.map((row) => (
            <li key={row.key}>
              <span>{row.label}</span>
              <Switch
                checked={profile.visibility[row.key]}
                onChange={(checked) => update('visibility', { ...profile.visibility, [row.key]: checked })}
                label={row.label}
              />
            </li>
          ))}
        </ul>
      </Panel>

      <SecurityPanel />
      <PhoneVerificationPanel />
      <NotificationPreferencesPanel />
      {/* Confidențialitatea stă la final, ca în Profilul PFA. */}
      <PrivacyPanel />
    </div>
  )
}
