import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { isAxiosError } from 'axios'
import {
  LuBanknote,
  LuCar,
  LuChevronRight,
  LuKeyRound,
  LuLayoutDashboard,
  LuLayoutGrid,
  LuLock,
  LuMenu,
  LuReceipt,
  LuUser,
} from 'react-icons/lu'

import {
  Button,
  Field,
  IconButton,
  Input,
  Note,
  Select,
  Sheet,
  Spinner,
  cx,
  useMediaQuery,
  useToast,
  type Icon,
} from '../dashboard/pfa-ui'
import {
  pfaService,
  type PfaFiscalSettings,
  type PfaPlatformAccount,
  type UpsertPfaPlatformAccountItem,
} from '../../services/pfa.service'
import { documentService } from '../../services/document.service'
import { DateField } from '../common/DateField'
import { openDocument } from '../common/documentViewerBus'

type Provider = 'Uber' | 'Bolt'
type AccountKind = 'Driver' | 'Fleet'
type FiscalSection = 'overview' | 'tax' | 'platforms' | 'cash' | 'vehicle' | 'uber' | 'bolt' | 'fleet'

interface PfaFiscalSettingsPanelProps {
  pfaId: string
  editable?: boolean
  /**
   * User id of the PFA owner. When provided (admin / contabil context),
   * enables uploading the intra-community VAT certificate for that client.
   */
  clientUserId?: string
}

const FIXED_FISCAL_FIELDS = [
  { label: 'Sistem de impozitare', value: 'Sistem real' },
  { label: 'TVA', value: 'Neplătitor TVA' },
  { label: 'Angajați', value: 'Fără angajați' },
  { label: 'Regim contabil', value: 'Partidă simplă' },
]

const specialVatOptions = [
  { value: 'Yes', label: 'Da' },
  { value: 'No', label: 'Nu' },
  { value: 'InProgress', label: 'În curs de obținere' },
  { value: 'ToVerify', label: 'De verificat' },
]

const platformOptions = [
  { value: 'Active', label: 'Activ' },
  { value: 'Inactive', label: 'Inactiv' },
  { value: 'Activating', label: 'În curs de activare' },
  { value: 'Suspended', label: 'Suspendat' },
]

const triOptions = [
  { value: 'Yes', label: 'Da' },
  { value: 'No', label: 'Nu' },
  { value: 'ToVerify', label: 'De verificat' },
]

const cashRegisterOptions = [
  { value: 'Yes', label: 'Da' },
  { value: 'No', label: 'Nu' },
  { value: 'NotApplicable', label: 'Nu se aplică' },
  { value: 'ToVerify', label: 'De verificat' },
]

const vehicleOptions = [
  { value: 'OwnCar', label: 'Mașină proprie' },
  { value: 'RentedCar', label: 'Mașină închiriată' },
  { value: 'CommodatumCar', label: 'Mașină în comodat' },
  { value: 'Other', label: 'Altă situație' },
]

const fleetStatusOptions = [
  { value: 'NotConfigured', label: 'Neconfigurat' },
  { value: 'InProgress', label: 'În curs' },
  { value: 'Configured', label: 'Configurat' },
]

const NAV_ITEMS: { id: FiscalSection; label: string; icon: Icon; group: string }[] = [
  { id: 'overview', label: 'Prezentare generală', icon: LuLayoutDashboard, group: 'Profil' },
  { id: 'tax', label: 'Cod special TVA', icon: LuReceipt, group: 'Profil' },
  { id: 'platforms', label: 'Platforme active', icon: LuLayoutGrid, group: 'Activitate' },
  { id: 'cash', label: 'Cash și casă de marcat', icon: LuBanknote, group: 'Activitate' },
  { id: 'vehicle', label: 'Utilizare auto', icon: LuCar, group: 'Activitate' },
  { id: 'uber', label: 'Conturi Uber', icon: LuUser, group: 'Conturi' },
  { id: 'bolt', label: 'Conturi Bolt', icon: LuUser, group: 'Conturi' },
  { id: 'fleet', label: 'Permisiuni Fleet', icon: LuKeyRound, group: 'Conturi' },
]

function optionLabel(options: { value: string; label: string }[], value?: string | null) {
  return options.find((option) => option.value === value)?.label ?? value ?? '—'
}

function dateInputValue(value?: string | null) {
  if (!value) return ''
  return new Date(value).toISOString().slice(0, 10)
}

function roDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function accountKey(provider: Provider, kind: AccountKind) {
  return `${provider}:${kind}`
}

function findAccount(accounts: PfaPlatformAccount[], provider: Provider, kind: AccountKind) {
  return accounts.find((account) => account.provider === provider && account.kind === kind)
}

function LockedField({ label, value }: { label: string; value: string }) {
  return (
    <Field label={label}>
      <div className="p-locked">
        <span>{value}</span>
        <LuLock aria-hidden />
      </div>
    </Field>
  )
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-setrow">
      <span className="p-setrow__label">{label}</span>
      <span className="p-setrow__value">{value}</span>
    </div>
  )
}

function SettingGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="p-setgroup">
      <h3 className="p-setgroup__title">{title}</h3>
      <div>{children}</div>
    </div>
  )
}

/** Lista derulantă din formular, pe opțiunile panoului. */
function OptionSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={onChange} options={options} aria-label={label} />
    </Field>
  )
}

function buildDefaultSettings(pfaId: string): PfaFiscalSettings {
  return {
    fiscalProfile: {
      id: null,
      pfaRegistrationId: pfaId,
      taxationSystem: 'RealSystem',
      isVatPayer: false,
      hasEmployees: false,
      accountingRegime: 'SingleEntry',
      specialVatCodeStatus: 'ToVerify',
      specialVatCodeObtainedAtUtc: null,
      specialVatCodeDocumentId: null,
      uberStatus: 'Inactive',
      boltStatus: 'Inactive',
      otherPlatformsStatus: 'No',
      cashRevenueStatus: 'ToVerify',
      cashRegisterStatus: 'ToVerify',
      vehicleUsageType: 'OwnCar',
      vehicleSupportingDocumentLabel: null,
      vehicleSupportingDocumentId: null,
      updatedAtUtc: null,
    },
    platformAccounts: [],
    fleetConsent: {
      id: null,
      pfaRegistrationId: pfaId,
      fleetAccountsAccepted: false,
      fleetAccountsAcceptedAtUtc: null,
      boltApiAccepted: false,
      boltApiAcceptedAtUtc: null,
      consentTextVersion: '2026-06',
    },
  }
}

export function PfaFiscalSettingsPanel({ pfaId, editable = false, clientUserId }: PfaFiscalSettingsPanelProps) {
  const isMobile = useMediaQuery('(max-width: 899.95px)')
  const toast = useToast()

  const [settings, setSettings] = useState<PfaFiscalSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [apiUnavailable, setApiUnavailable] = useState(false)
  const [section, setSection] = useState<FiscalSection>('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const [form, setForm] = useState({
    specialVatCodeStatus: 'ToVerify',
    specialVatCodeObtainedAtUtc: '',
    uberStatus: 'Inactive',
    boltStatus: 'Inactive',
    otherPlatformsStatus: 'No',
    cashRevenueStatus: 'ToVerify',
    cashRegisterStatus: 'ToVerify',
    vehicleUsageType: 'OwnCar',
    vehicleSupportingDocumentLabel: '',
  })

  const [accounts, setAccounts] = useState<Record<string, UpsertPfaPlatformAccountItem>>({})
  const [uploadingVatDoc, setUploadingVatDoc] = useState(false)
  const [openingVatDoc, setOpeningVatDoc] = useState(false)

  const applySettings = (data: PfaFiscalSettings) => {
    setSettings(data)
    const profile = data.fiscalProfile
    setForm({
      specialVatCodeStatus: profile.specialVatCodeStatus,
      specialVatCodeObtainedAtUtc: dateInputValue(profile.specialVatCodeObtainedAtUtc),
      uberStatus: profile.uberStatus,
      boltStatus: profile.boltStatus,
      otherPlatformsStatus: profile.otherPlatformsStatus,
      cashRevenueStatus: profile.cashRevenueStatus,
      cashRegisterStatus: profile.cashRegisterStatus,
      vehicleUsageType: profile.vehicleUsageType,
      vehicleSupportingDocumentLabel: profile.vehicleSupportingDocumentLabel ?? '',
    })

    const nextAccounts: Record<string, UpsertPfaPlatformAccountItem> = {}
    ;(['Uber', 'Bolt'] as Provider[]).forEach((provider) => {
      ;(['Driver', 'Fleet'] as AccountKind[]).forEach((kind) => {
        const account = findAccount(data.platformAccounts, provider, kind)
        nextAccounts[accountKey(provider, kind)] = {
          provider,
          kind,
          email: account?.email ?? '',
          phone: account?.phone ?? '',
          fullName: account?.fullName ?? '',
          status: account?.status ?? (kind === 'Fleet' ? 'NotConfigured' : 'Configured'),
        }
      })
    })
    setAccounts(nextAccounts)
  }

  // Alt PFA: panoul pornește de la prezentare și se încarcă până sosesc setările lui.
  const [shownPfaId, setShownPfaId] = useState(pfaId)
  if (shownPfaId !== pfaId) {
    setShownPfaId(pfaId)
    setSection('overview')
  }
  const [loadedPfaId, setLoadedPfaId] = useState<string | null>(null)
  const loading = loadedPfaId !== pfaId

  useEffect(() => {
    let ignore = false
    pfaService.getFiscalSettings(pfaId)
      .then((data) => {
        if (ignore) return
        setError(null)
        setApiUnavailable(false)
        applySettings(data)
      })
      .catch((err) => {
        if (ignore) return
        if (isAxiosError(err) && err.response?.status === 404) {
          setError(null)
          setApiUnavailable(true)
          applySettings(buildDefaultSettings(pfaId))
          return
        }
        setError('Nu s-au putut încărca setările fiscale PFA.')
      })
      .finally(() => {
        if (!ignore) setLoadedPfaId(pfaId)
      })
    return () => {
      ignore = true
    }
  }, [pfaId])

  const selectSection = (next: FiscalSection) => {
    setSection(next)
    setMobileNavOpen(false)
  }

  const updateAccount = (provider: Provider, kind: AccountKind, patch: Partial<UpsertPfaPlatformAccountItem>) => {
    const key = accountKey(provider, kind)
    setAccounts((prev) => ({ ...prev, [key]: { ...prev[key], provider, kind, ...patch } }))
  }

  const handleSaveProfile = async () => {
    if (apiUnavailable) {
      toast('API-ul pentru profil fiscal nu este încă disponibil pe backend.', 'error')
      return
    }

    setSaving(true)
    try {
      const updated = await pfaService.updateFiscalProfile(pfaId, {
        ...form,
        specialVatCodeObtainedAtUtc: form.specialVatCodeObtainedAtUtc || null,
        specialVatCodeDocumentId: settings?.fiscalProfile.specialVatCodeDocumentId ?? null,
        vehicleSupportingDocumentId: settings?.fiscalProfile.vehicleSupportingDocumentId ?? null,
      })
      setSettings((current) => current ? { ...current, fiscalProfile: updated } : current)
      toast('Profilul fiscal a fost salvat.', 'success')
    } catch (err) {
      toast(isAxiosError(err) && err.response?.status === 404
          ? 'API-ul pentru profil fiscal nu este încă disponibil pe backend.'
          : 'Profilul fiscal nu a putut fi salvat.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleUploadVatDocument = async (file: File) => {
    if (!clientUserId || !settings) return
    setUploadingVatDoc(true)
    try {
      const ext = file.name.split('.').pop()
      const namedFile = new File([file], `Certificat TVA intracomunitar.${ext}`, { type: file.type })
      const uploadResponse = await documentService.upload(namedFile, 'CertificatTvaIntracomunitar', pfaId, clientUserId)

      const updated = await pfaService.updateFiscalProfile(pfaId, {
        ...form,
        specialVatCodeObtainedAtUtc: form.specialVatCodeObtainedAtUtc || null,
        specialVatCodeDocumentId: uploadResponse.documentId,
        vehicleSupportingDocumentId: settings.fiscalProfile.vehicleSupportingDocumentId ?? null,
      })
      setSettings((current) => current ? { ...current, fiscalProfile: updated } : current)
      toast('Documentul TVA intracomunitar a fost încărcat.', 'success')
    } catch {
      toast('Documentul TVA intracomunitar nu a putut fi încărcat.', 'error')
    } finally {
      setUploadingVatDoc(false)
    }
  }

  const handleOpenVatDocument = async () => {
    const documentId = settings?.fiscalProfile.specialVatCodeDocumentId
    if (!documentId) return
    setOpeningVatDoc(true)
    try {
      openDocument(documentId, 'Certificat TVA intracomunitar')
    } finally {
      setOpeningVatDoc(false)
    }
  }

  const handleSaveAccounts = async () => {
    if (apiUnavailable) {
      toast('API-ul pentru conturile fleet nu este încă disponibil pe backend.', 'error')
      return
    }

    setSaving(true)
    try {
      const updated = await pfaService.updatePlatformAccounts(pfaId, Object.values(accounts))
      setSettings((current) => current ? { ...current, platformAccounts: updated } : current)
      toast('Conturile au fost salvate.', 'success')
    } catch (err) {
      toast(isAxiosError(err) && err.response?.status === 404
          ? 'API-ul pentru conturile fleet nu este încă disponibil pe backend.'
          : 'Conturile nu au putut fi salvate.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleMarkConfigured = async (provider: Provider) => {
    if (apiUnavailable) {
      toast('API-ul pentru conturile fleet nu este încă disponibil pe backend.', 'error')
      return
    }

    setSaving(true)
    try {
      const updated = await pfaService.markFleetConfigured(pfaId, provider)
      setSettings((current) => {
        if (!current) return current
        const filtered = current.platformAccounts.filter(
          (account) => !(account.provider === provider && account.kind === 'Fleet')
        )
        return { ...current, platformAccounts: [...filtered, updated] }
      })
      updateAccount(provider, 'Fleet', { status: updated.status })
      toast(`${provider} Fleet a fost marcat configurat.`, 'success')
    } catch (err) {
      toast(isAxiosError(err) && err.response?.status === 404
          ? 'API-ul pentru conturile fleet nu este încă disponibil pe backend.'
          : 'Statusul contului fleet nu a putut fi actualizat.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === section)
  const navGroups = useMemo(() => {
    const groups = new Map<string, typeof NAV_ITEMS>()
    NAV_ITEMS.forEach((item) => {
      const list = groups.get(item.group) ?? []
      list.push(item)
      groups.set(item.group, list)
    })
    return Array.from(groups.entries())
  }, [])

  const renderNav = (inSheet = false) => (
    <nav className={cx('p-fsnav', inSheet && 'p-fsnav--sheet')} aria-label="Secțiuni profil fiscal">
      {navGroups.map(([group, items]) => (
        <div key={group} className="p-fsnav__group">
          <span className="p-fsnav__label">{group}</span>
          {items.map((item) => {
            const active = section === item.id
            const IconCmp = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={cx('p-fsnav__item', active && 'is-active')}
                aria-current={active ? 'page' : undefined}
              >
                <IconCmp aria-hidden />
                <span>{item.label}</span>
                {active && <LuChevronRight aria-hidden className="p-fsnav__chev" />}
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )

  // Panoul e doar pentru admin și contabil: titlul ajunge, explicațiile secțiunilor nu mai apar.
  const renderDetailHeader = (title: string) => <h3 className="p-fsdetail__title">{title}</h3>

  const renderFormStack = (children: ReactNode, onSave?: () => void, saveLabel = 'Salvează modificările') => (
    <div className="p-fsform">
      <div className="p-stack" style={{ gap: 14 }}>{children}</div>
      {editable && onSave && (
        <div className="p-fsform__save">
          <Button variant="primary" onClick={onSave} disabled={saving || apiUnavailable} loading={saving}>
            {saving ? 'Se salvează…' : saveLabel}
          </Button>
        </div>
      )}
    </div>
  )

  const renderAccountBlock = (provider: Provider, kind: AccountKind) => {
    const key = accountKey(provider, kind)
    const account = findAccount(settings?.platformAccounts ?? [], provider, kind)
    const draft = accounts[key]

    return (
      <div key={key} className="p-fsaccount">
        <h4 className="p-fsaccount__title">
          {provider} {kind}
        </h4>
        {editable ? (
          <div className="p-stack" style={{ gap: 12 }}>
            <Field label="Email" htmlFor={`${key}-email`}>
              <Input id={`${key}-email`} value={draft?.email ?? ''} onChange={(e) => updateAccount(provider, kind, { email: e.target.value })} />
            </Field>
            <Field label="Nr telefon" htmlFor={`${key}-phone`}>
              <Input id={`${key}-phone`} value={draft?.phone ?? ''} onChange={(e) => updateAccount(provider, kind, { phone: e.target.value })} />
            </Field>
            <Field label="Nume Prenume" htmlFor={`${key}-name`}>
              <Input id={`${key}-name`} value={draft?.fullName ?? ''} onChange={(e) => updateAccount(provider, kind, { fullName: e.target.value })} />
            </Field>
            {kind === 'Fleet' && (
              <>
                <OptionSelect
                  label="Status"
                  value={draft?.status ?? 'NotConfigured'}
                  options={fleetStatusOptions}
                  onChange={(status) => updateAccount(provider, kind, { status })}
                />
                <Button size="sm" variant="link" className="p-selfstart" onClick={() => handleMarkConfigured(provider)} disabled={saving || apiUnavailable}>
                  Marchează configurat
                </Button>
              </>
            )}
          </div>
        ) : (
          <div>
            <SettingRow label="Email" value={account?.email ?? '—'} />
            <SettingRow label="Nr telefon" value={account?.phone ?? '—'} />
            <SettingRow label="Nume Prenume" value={account?.fullName ?? '—'} />
          </div>
        )}
      </div>
    )
  }

  const renderDetail = () => {
    if (!settings) return null
    const profile = settings.fiscalProfile

    switch (section) {
      case 'overview':
        return (
          <>
            {renderDetailHeader('Prezentare generală')}
            <div className="p-fsoverview">
              <SettingGroup title="Profil fiscal standard">
                {FIXED_FISCAL_FIELDS.map((field) => (
                  <SettingRow key={field.label} label={field.label} value={field.value} />
                ))}
              </SettingGroup>
              <SettingGroup title="Cod special TVA">
                <SettingRow label="Cod special TVA" value={optionLabel(specialVatOptions, profile.specialVatCodeStatus)} />
                <SettingRow label="Data obținerii" value={roDate(profile.specialVatCodeObtainedAtUtc)} />
                <SettingRow label="Document" value={profile.specialVatCodeDocumentId ? 'Verificat' : '—'} />
              </SettingGroup>
              <SettingGroup title="Platforme">
                <SettingRow label="Uber" value={optionLabel(platformOptions, profile.uberStatus)} />
                <SettingRow label="Bolt" value={optionLabel(platformOptions, profile.boltStatus)} />
                <SettingRow label="Alte platforme" value={optionLabel(triOptions, profile.otherPlatformsStatus)} />
              </SettingGroup>
              <SettingGroup title="Cash">
                <SettingRow label="Venituri cash" value={optionLabel(triOptions, profile.cashRevenueStatus)} />
                <SettingRow label="Casă de marcat" value={optionLabel(cashRegisterOptions, profile.cashRegisterStatus)} />
              </SettingGroup>
              <SettingGroup title="Auto">
                <SettingRow label="Tip utilizare" value={optionLabel(vehicleOptions, profile.vehicleUsageType)} />
                <SettingRow label="Document justificativ" value={profile.vehicleSupportingDocumentLabel || '—'} />
              </SettingGroup>
              <SettingGroup title="Conturi">
                <SettingRow label="Uber Driver" value={findAccount(settings.platformAccounts, 'Uber', 'Driver')?.email ?? '—'} />
                <SettingRow label="Uber Fleet" value={findAccount(settings.platformAccounts, 'Uber', 'Fleet')?.email ?? '—'} />
                <SettingRow label="Bolt Driver" value={findAccount(settings.platformAccounts, 'Bolt', 'Driver')?.email ?? '—'} />
                <SettingRow label="Bolt Fleet" value={findAccount(settings.platformAccounts, 'Bolt', 'Fleet')?.email ?? '—'} />
              </SettingGroup>
              <SettingGroup title="Permisiuni">
                <SettingRow label="Conturi fleet" value={settings.fleetConsent.fleetAccountsAccepted ? 'Acceptată' : 'Neacceptată'} />
                <SettingRow label="Bolt Fleet API" value={settings.fleetConsent.boltApiAccepted ? 'Acceptat' : 'Neacceptat'} />
              </SettingGroup>
            </div>
          </>
        )

      case 'tax':
        return (
          <>
            {renderDetailHeader('Cod special TVA')}
            {renderFormStack(
              <>
                {FIXED_FISCAL_FIELDS.map((field) => (
                  <LockedField key={field.label} label={field.label} value={field.value} />
                ))}
                {editable ? (
                  <>
                    <OptionSelect
                      label="Cod special TVA"
                      value={form.specialVatCodeStatus}
                      options={specialVatOptions}
                      onChange={(specialVatCodeStatus) => setForm((f) => ({ ...f, specialVatCodeStatus }))}
                    />
                    <DateField label="Data obținerii" value={form.specialVatCodeObtainedAtUtc} onChange={(specialVatCodeObtainedAtUtc) => setForm((f) => ({ ...f, specialVatCodeObtainedAtUtc }))} />
                    <LockedField label="Document TVA intracomunitar" value={profile.specialVatCodeDocumentId ? 'Încărcat' : 'Lipsă'} />
                  </>
                ) : (
                  <>
                    <SettingRow label="Cod special TVA" value={optionLabel(specialVatOptions, profile.specialVatCodeStatus)} />
                    <SettingRow label="Data obținerii" value={roDate(profile.specialVatCodeObtainedAtUtc)} />
                    <SettingRow label="Document TVA intracomunitar" value={profile.specialVatCodeDocumentId ? 'Încărcat' : 'Lipsă'} />
                  </>
                )}
                {(clientUserId || profile.specialVatCodeDocumentId) && (
                  <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                    {clientUserId && (
                      <label className={cx('p-btn p-btn--primary p-btn--sm', uploadingVatDoc && 'is-disabled')} aria-disabled={uploadingVatDoc}>
                        {uploadingVatDoc && <Spinner size="sm" />}
                        {profile.specialVatCodeDocumentId ? 'Reîncarcă documentul TVA intracomunitar' : 'Încarcă documentul TVA intracomunitar'}
                        <input
                          type="file"
                          hidden
                          disabled={uploadingVatDoc}
                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) void handleUploadVatDocument(file)
                            e.target.value = ''
                          }}
                        />
                      </label>
                    )}
                    {profile.specialVatCodeDocumentId && (
                      <Button size="sm" onClick={handleOpenVatDocument} disabled={openingVatDoc}>
                        {openingVatDoc ? 'Se deschide…' : 'Deschide documentul'}
                      </Button>
                    )}
                  </div>
                )}
              </>,
              handleSaveProfile,
            )}
          </>
        )

      case 'platforms':
        return (
          <>
            {renderDetailHeader('Platforme active')}
            {renderFormStack(
              editable ? (
                <>
                  <OptionSelect label="Uber" value={form.uberStatus} options={platformOptions} onChange={(uberStatus) => setForm((f) => ({ ...f, uberStatus }))} />
                  <OptionSelect label="Bolt" value={form.boltStatus} options={platformOptions} onChange={(boltStatus) => setForm((f) => ({ ...f, boltStatus }))} />
                  <OptionSelect
                    label="Alte platforme"
                    value={form.otherPlatformsStatus}
                    options={triOptions}
                    onChange={(otherPlatformsStatus) => setForm((f) => ({ ...f, otherPlatformsStatus }))}
                  />
                </>
              ) : (
                <>
                  <SettingRow label="Uber" value={optionLabel(platformOptions, profile.uberStatus)} />
                  <SettingRow label="Bolt" value={optionLabel(platformOptions, profile.boltStatus)} />
                  <SettingRow label="Alte platforme" value={optionLabel(triOptions, profile.otherPlatformsStatus)} />
                </>
              ),
              handleSaveProfile,
            )}
          </>
        )

      case 'cash':
        return (
          <>
            {renderDetailHeader('Cash și casă de marcat')}
            {renderFormStack(
              editable ? (
                <>
                  <OptionSelect
                    label="Are venituri cash"
                    value={form.cashRevenueStatus}
                    options={triOptions}
                    onChange={(cashRevenueStatus) => setForm((f) => ({ ...f, cashRevenueStatus }))}
                  />
                  <OptionSelect
                    label="Are casă de marcat"
                    value={form.cashRegisterStatus}
                    options={cashRegisterOptions}
                    onChange={(cashRegisterStatus) => setForm((f) => ({ ...f, cashRegisterStatus }))}
                  />
                </>
              ) : (
                <>
                  <SettingRow label="Are venituri cash" value={optionLabel(triOptions, profile.cashRevenueStatus)} />
                  <SettingRow label="Are casă de marcat" value={optionLabel(cashRegisterOptions, profile.cashRegisterStatus)} />
                </>
              ),
              handleSaveProfile,
            )}
          </>
        )

      case 'vehicle':
        return (
          <>
            {renderDetailHeader('Utilizare auto')}
            {renderFormStack(
              editable ? (
                <>
                  <OptionSelect
                    label="Tip utilizare auto"
                    value={form.vehicleUsageType}
                    options={vehicleOptions}
                    onChange={(vehicleUsageType) => setForm((f) => ({ ...f, vehicleUsageType }))}
                  />
                  <Field label="Document justificativ auto" htmlFor="fs-vehicle-doc">
                    <Input
                      id="fs-vehicle-doc"
                      value={form.vehicleSupportingDocumentLabel}
                      onChange={(e) => setForm((f) => ({ ...f, vehicleSupportingDocumentLabel: e.target.value }))}
                      placeholder="Ex: Contract de comodat verificat"
                    />
                  </Field>
                </>
              ) : (
                <>
                  <SettingRow label="Tip utilizare auto" value={optionLabel(vehicleOptions, profile.vehicleUsageType)} />
                  <SettingRow label="Document justificativ" value={profile.vehicleSupportingDocumentLabel || '—'} />
                </>
              ),
              handleSaveProfile,
            )}
          </>
        )

      case 'uber':
      case 'bolt': {
        const provider: Provider = section === 'uber' ? 'Uber' : 'Bolt'
        return (
          <>
            {renderDetailHeader(`Conturi ${provider}`)}
            {renderFormStack(
              <>
                {renderAccountBlock(provider, 'Driver')}
                {renderAccountBlock(provider, 'Fleet')}
              </>,
              handleSaveAccounts,
              `Salvează conturi ${provider}`,
            )}
          </>
        )
      }

      case 'fleet':
        return (
          <>
            {renderDetailHeader('Permisiuni Fleet')}
            <div className="p-fsform">
              <SettingRow label="Permisiune conturi fleet" value={settings.fleetConsent.fleetAccountsAccepted ? 'Acceptată' : 'Neacceptată'} />
              <SettingRow label="Bolt Fleet API" value={settings.fleetConsent.boltApiAccepted ? 'Acceptat' : 'Neacceptat'} />
            </div>
          </>
        )

      default:
        return null
    }
  }

  if (loading) {
    return (
      <div className="p-center" style={{ padding: '48px 0' }}>
        <Spinner />
      </div>
    )
  }

  if (error) {
    return <Note tone="neg" title={error} />
  }

  if (!settings) return null

  return (
    <div className="p-stack" style={{ gap: 16 }}>
      {apiUnavailable && <Note tone="warn" title="API-ul pentru profil fiscal nu este încă disponibil pe backend. Afișez valorile implicite." />}

      <section className="p-card p-card--flush p-fs">
        {/* Profilul fiscal standard — mereu vizibil, blocat */}
        <div className="p-fs__locked">
          <span className="p-fs__lockedlabel">Profil fiscal standard · blocat</span>
          <div className="p-fs__lockedgrid">
            {FIXED_FISCAL_FIELDS.map((field) => (
              <LockedField key={field.label} label={field.label} value={field.value} />
            ))}
          </div>
        </div>

        <div className="p-fs__layout">
          {!isMobile && <aside className="p-fs__side">{renderNav()}</aside>}

          <div className="p-fs__detail">
            {isMobile && (
              <div className="p-row" style={{ gap: 8, marginBottom: 16 }}>
                <IconButton icon={LuMenu} label="Deschide meniul secțiuni" outline onClick={() => setMobileNavOpen(true)} />
                <span className="p-small" style={{ fontWeight: 600, color: 'var(--ink-2)' }}>
                  {activeNav?.label ?? 'Secțiune'}
                </span>
              </div>
            )}

            {!editable && section !== 'overview' && <span className="p-fs__readonly">Mod doar citire</span>}

            {renderDetail()}
          </div>
        </div>
      </section>

      <Sheet open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} side="left" width={280} title="Profil fiscal">
        {renderNav(true)}
      </Sheet>
    </div>
  )
}
