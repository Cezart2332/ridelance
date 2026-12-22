import { DECLARATION_ACTION_TARGETS, DECLARATION_STATUSES_LOCKING_DOCUMENTS, canTransition, isActionAllowed } from '../../declarationWorkflow'
import { CASH_STATUSES_REQUIRING_EVIDENCE, canTransitionCash } from '../../cashWorkflow'
import { formatAmount, formatDate, formatLei, formatPeriod, formatValidity } from '../../format'
import { DECLARATION_STATUS, INVENTORY_CATEGORY_LABEL, PLATFORM_LABEL } from '../../statusLabels'
import type { AccountingApi, RuleResource } from '../contract'
import { badRequest, conflict, notFound } from '../errors'
import type {
  MonthlyDeclarationType,
  AccountingYear,
  InventoryCount,
  AccountingPeriod,
  ReconciliationControl,
  AnafDeclarationSchema,
  Asset,
  AuditEntry,
  D100Rule,
  DeclarationDetail,
  DeclarationStatus,
  DeclarationSummary,
  DeclarationType,
  DeclarationVersion,
  DocumentCheck,
  ExpenseCategoryRule,
  ExportFormat,
  ExtractedFieldKey,
  ExtractedFields,
  IsoDate,
  Job,
  JobResultItem,
  JobType,
  LedgerEntry,
  LedgerView,
  OpenExpenseDocument,
  OverviewRow,
  PfaAccountingSettings,
  ClientContact,
  ClientWorkspaceRow,
  VatRegistration,
  AnafConnection,
  SpvAgentKey,
  SpvMessage,
  SpvRequest,
  AnafPfaLink,
  EFacturaMessage,
  PfaAccountingSummary,
  PfaListItem,
  PfaMonthStatus,
  Period,
  Platform,
  PlatformDocument,
  PlatformDocumentDetail,
  PlatformDocumentListItem,
  PlatformInboxItem,
  FiscalOverview,
  FiscalOverviewRow,
  PlatformInboxResult,
  PlatformInboxStatus,
  PlatformDocumentStatus,
  RefView,
  RuleInput,
  StoredFileRef,
  SupplierTaxProfile,
  ValidationLevelResult,
  Validity,
  VatRate,
} from '../types'
import { ANNUAL_DECLARATION_TYPES, DECLARATION_TYPES, EXPLAINABLE_CONTROLS } from '../types'
import { runChecks } from './checks'
import { FIXTURE_PERIOD, MOCK_USERS, buildDocument, createFixtureDb, fileRef } from './fixtures'
import {
  fakeSha256,
  lastDayOfPeriod,
  overlaps,
  periodOf,
  resolveDeductibility,
  retentionUntil,
  round2,
  settingAt,
  settingValueAt,
  validAt,
  withDerivedValidTo,
} from './helpers'
import type { MockDb, MockDeclaration, MockDeclarationVersion, MockDocument, MockPfa } from './mockDb'
import { csvBlob, textPdf } from './pdf'
import { assetAt, candidates, depreciationPlan, isComplete, needsNote, nextInventoryNumber, prefill, reviewOf, withTotals } from './registersMock'
import { calculate } from './taxEngine'
import * as annualMock from './annualMock'
import * as bankMock from './bankClassificationMock'

/**
 * Implementarea mock a `AccountingApi` (Partea A). Ține starea în memorie, pe fixtures, și
 * simulează ce va face backendul: latența (300–800 ms), joburile cu progres, extracția asincronă,
 * verificările, pre-check-ul, calculul și mașina de stări din §3.2 (tranzițiile invalide → 409).
 *
 * Toate răspunsurile sunt copii: ecranele nu pot modifica starea mock-ului decât prin API.
 */

const LATENCY_MS = { min: 300, max: 800 }
const EXTRACTION_MS = { min: 1500, max: 3000 }
const JOB_TICK_MS = { min: 150, max: 400 }
const CURRENT_USER = MOCK_USERS.accountant

let db: MockDb = createFixtureDb()
/** Crește la reset, ca timer-ele pornite pe starea veche să nu scrie în cea nouă. */
let generation = 0

/** Readuce mock-ul la fixtures (pagina de debug, testele). */
export function resetMockAccountingDb(): void {
  db = createFixtureDb()
  inbox = []
  vatRequests = null
  anafConnection = null
  anafLinks = {}
  spvRequests = {}
  spvKeys = []
  generation++
}

/** Încărcarea globală: documentele nealocate și fișierele lor (pentru alocarea manuală). */
let inbox: { item: PlatformInboxItem; file: File; ref: StoredFileRef }[] = []

const OPEN_INBOX: PlatformInboxStatus[] = ['MATCHING', 'NEEDS_REVIEW', 'UNKNOWN_CUI', 'FAILED']

const foldWords = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)

const COMMON_WORDS = new Set(['PFA', 'II', 'IF', 'SRL', 'RAPORT', 'FACTURA', 'BOLT', 'UBER'])

/** Mock-ul nu citește PDF-ul: CUI-ul sau numele clientului din numele fișierului. */
function inboxClientOf(fileName: string): { pfa: MockPfa; byCui: boolean } | null {
  const numbers: string[] = fileName.match(/\d{6,10}/g) ?? []
  const byCui = db.pfas.filter((pfa) => numbers.includes(pfa.cui.replace(/\D/g, '')))
  if (byCui.length === 1) return { pfa: byCui[0], byCui: true }
  const words = new Set(foldWords(fileName))
  const byName = db.pfas.filter((pfa) => {
    const parts = foldWords(pfa.name).filter((word) => word.length > 2 && !COMMON_WORDS.has(word))
    return parts.length >= 2 && parts.every((word) => words.has(word))
  })
  return byName.length === 1 ? { pfa: byName[0], byCui: false } : null
}

function inboxPeriodOf(fileName: string): Period | null {
  const match = fileName.match(/(?:^|\D)(?:(20\d{2})[-_.](\d{2})|(\d{2})[-_.](20\d{2}))(?!\d)/)
  if (!match) return null
  const year = match[1] ?? match[4]
  const month = match[2] ?? match[3]
  return Number(month) >= 1 && Number(month) <= 12 ? `${year}-${month}` : null
}

function inboxEntry(id: string) {
  const entry = inbox.find(({ item }) => item.id === id)
  if (!entry) throw notFound('Documentul din coada de alocare')
  if (!OPEN_INBOX.includes(entry.item.status)) throw conflict('INBOX_RESOLVED', 'Documentul a fost deja alocat sau respins.')
  return entry
}

/** SPV în mock: două mesaje aduse „de aplicația desktop” și cererile puse din web. */
let spvRequests: Record<string, SpvRequest[]> = {}
let spvKeys: SpvAgentKey[] = []

function mockSpvMessages(pfaId: string): SpvMessage[] {
  const pfa = db.pfas.find((item) => item.id === pfaId)
  return [
    {
      id: `spv-${pfaId}-1`,
      type: 'RECIPISA',
      createdAtUtc: nowIso(),
      details: `recipisa pentru CIF ${pfa?.cui ?? ''}, tip D100, perioada raportare 8.2026`,
      status: 'PROCESSED',
      note: 'Recipisă D100 2026-08 atașată declarației.',
      hasDocument: true,
      read: false,
      requestType: null,
    },
    {
      id: `spv-${pfaId}-2`,
      type: 'NOTIFICARE',
      createdAtUtc: nowIso(),
      details: 'Notificare privind obligațiile declarative',
      status: 'NEW',
      note: null,
      hasDocument: true,
      read: true,
      requestType: null,
    },
  ]
}

/** e-Factura în mock: conexiunea „se face” direct, iar un client conectat primește două facturi. */
let anafConnection: AnafConnection | null = null
/** Bonurile încărcate în mock, până la confirmare. */
/** Aceeași împărțire ca în backend (`LedgerViews`): fiecare înregistrare e în exact o parte. */
function ledgerView(entry: LedgerEntry): LedgerView {
  if (entry.transactionType !== 'EXPENSE' || entry.stornoOfEntryId) return 'OTHER'
  if (entry.sourceDocumentId || entry.eFacturaMessageId) return 'LINKED'
  // Fixture-urile marchează plățile din bancă „MATCHED” și fără document; în backend sunt „UNMATCHED”.
  const missing = entry.reconciliationStatus === 'UNMATCHED' || (entry.source === 'BANK' && !/comision/i.test(entry.description))
  return missing || entry.source === 'MANUAL' ? 'UNLINKED' : 'LINKED'
}

const mockExpenseDocuments = new Map<
  string,
  { pfaId: string; documentId: string; total: number | null; date: string | null; merchant: string | null; confirmed?: boolean }
>()

let anafLinks: Record<string, { link: AnafPfaLink; messages: EFacturaMessage[] }> = {}

function anafState(): AnafConnection {
  return anafConnection ?? { configured: true, status: null, connectedBy: null, connectedAtUtc: null, accessExpiresAtUtc: null, refreshExpiresAtUtc: null, lastError: null }
}

function mockEFactura(pfaId: string): EFacturaMessage[] {
  const pfa = db.pfas.find((item) => item.id === pfaId)
  const base = { downloaded: true, downloadError: null, currency: 'RON', details: null, paymentStatus: 'UNPAID' as const, paidAmount: 0 }
  return [
    {
      ...base,
      id: `ef-${pfaId}-1`,
      kind: 'RECEIVED',
      anafType: 'FACTURA PRIMITA',
      createdAtUtc: nowIso(),
      invoiceNumber: 'OMV-2026-0915',
      issueDate: todayIso(),
      supplierName: 'OMV PETROM MARKETING SRL',
      supplierCif: 'RO11201891',
      customerName: pfa?.name ?? null,
      customerCif: pfa?.cui ?? null,
      totalAmount: 363,
      vatAmount: 63,
    },
    // Două facturi de 45 lei de la același furnizor: plata Orange din 18.09 devine „Factură de ales”.
    ...['08', '09'].map((month, index) => ({
      ...base,
      id: `ef-${pfaId}-orange-${index + 1}`,
      kind: 'RECEIVED' as const,
      anafType: 'FACTURA PRIMITA',
      createdAtUtc: nowIso(),
      invoiceNumber: `ORA-2026-${month}`,
      issueDate: `2026-${month}-05`,
      supplierName: 'ORANGE ROMANIA SA',
      supplierCif: 'RO9010105',
      customerName: pfa?.name ?? null,
      customerCif: pfa?.cui ?? null,
      totalAmount: 45,
      vatAmount: 7.18,
    })),
    {
      ...base,
      id: `ef-${pfaId}-2`,
      kind: 'SENT',
      anafType: 'FACTURA TRIMISA',
      createdAtUtc: nowIso(),
      invoiceNumber: 'RDL-0042',
      issueDate: todayIso(),
      supplierName: pfa?.name ?? null,
      supplierCif: pfa?.cui ?? null,
      customerName: 'CLIENT CURSĂ SRL',
      customerCif: 'RO45000000',
      totalAmount: 120,
      vatAmount: 0,
    },
  ]
}

/** Cererile D700 ale mock-ului; prima listare pornește cu una de verificat. */
let vatRequests: VatRegistration[] | null = null

function vatList(): VatRegistration[] {
  if (vatRequests) return vatRequests
  const pfa = db.pfas[db.pfas.length - 1]
  vatRequests = pfa ? [newVatRequest(pfa.id, 'READY_FOR_REVIEW')] : []
  return vatRequests
}

function newVatRequest(pfaId: string, status: VatRegistration['status']): VatRegistration {
  const pfa = db.pfas.find((item) => item.id === pfaId)
  if (!pfa) throw notFound('PFA-ul')
  const client = clientOf(pfa)
  return {
    id: nextId('d700'),
    pfaId,
    userId: client.userId,
    clientName: pfa.name,
    cui: pfa.cui,
    status,
    period: todayIso().slice(0, 7),
    missingData: null,
    rejectionReason: null,
    vatCode: null,
    vatCodeValidFrom: null,
    hasXml: true,
    hasPdf: status === 'READY_FOR_REVIEW',
    hasCertificate: false,
    errors: [],
    warnings: status === 'READY_FOR_REVIEW' ? ['Formularul urmează să fie prelucrat la organul fiscal competent.'] : [],
    createdAtUtc: nowIso(),
    updatedAtUtc: nowIso(),
  }
}

function vatRequest(id: string): VatRegistration {
  const request = vatList().find((item) => item.id === id)
  if (!request) throw notFound('Cererea D700')
  return request
}

const VAT_FROM: Record<'APPROVED' | 'REJECTED' | 'SUBMITTED', VatRegistration['status'][]> = {
  APPROVED: ['READY_FOR_REVIEW'],
  REJECTED: ['GENERATED', 'VALIDATION_FAILED', 'READY_FOR_REVIEW', 'APPROVED'],
  SUBMITTED: ['APPROVED'],
}

// ---------------------------------------------------------------------------------------------
// Infrastructură
// ---------------------------------------------------------------------------------------------

const randomBetween = ({ min, max }: { min: number; max: number }) => min + Math.random() * (max - min)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Latență, apoi execută și întoarce o copie. O excepție devine promisiune respinsă. */
async function respond<T>(work: () => T | Promise<T>): Promise<T> {
  await sleep(randomBetween(LATENCY_MS))
  return structuredClone(await work())
}

const nowIso = () => new Date().toISOString()

function todayIso(): IsoDate {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const nextId = (prefix: string) => `${prefix}-${++db.sequence}`

function requireReason(reason: string | null | undefined, what = 'Motivul'): string {
  const trimmed = reason?.trim() ?? ''
  if (!trimmed) throw badRequest('REASON_REQUIRED', `${what} e obligatoriu.`)
  return trimmed
}

function requireDate(value: string | null | undefined, field: string): IsoDate {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw badRequest('INVALID_DATE', `${field}: dată invalidă.`)
  return value
}

function requirePeriod(period: string): Period {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw badRequest('INVALID_PERIOD', `Perioada „${period}” nu e în formatul yyyy-MM.`)
  return period
}

function audit(
  pfaId: string | null,
  entity: string,
  entityId: string,
  action: string,
  before: unknown,
  after: unknown,
  reason: string | null,
): void {
  const toRecord = (value: unknown) => (value === null || value === undefined ? null : (structuredClone(value) as Record<string, unknown>))
  db.audit.push({
    id: nextId('audit'),
    pfaId,
    entity,
    entityId,
    action,
    before: toRecord(before),
    after: toRecord(after),
    reason,
    user: CURRENT_USER,
    at: nowIso(),
  })
}

async function fileRefFrom(file: File, prefix: string): Promise<StoredFileRef> {
  let hash: string
  try {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  } catch {
    // `crypto.subtle` lipsește în contexte nesigure (http pe altă gazdă decât localhost).
    hash = fakeSha256(`${file.name}:${file.size}:${file.lastModified}`)
  }
  return {
    id: nextId(prefix),
    fileName: file.name,
    contentType: file.type || 'application/pdf',
    sizeBytes: file.size,
    hash,
  }
}

// ---------------------------------------------------------------------------------------------
// PFA
// ---------------------------------------------------------------------------------------------

function findPfa(pfaId: string): MockPfa {
  const pfa = db.pfas.find((item) => item.id === pfaId)
  if (!pfa) throw notFound('PFA-ul')
  return pfa
}

function ensureWritable(pfa: MockPfa): void {
  if (pfa.engagement.status === 'INACTIVE') {
    throw conflict('PFA_READ_ONLY', `Dosarul ${pfa.name} e inactiv și poate fi doar consultat.`)
  }
}

function activeIn(pfa: MockPfa, period: Period): boolean {
  const { startDate, endDate } = pfa.engagement
  return periodOf(startDate) <= period && (!endDate || period <= periodOf(endDate))
}

const historyOf = (pfaId: string) => db.settingsHistory[pfaId] ?? []

/** Data la care se citesc setările „de azi”; pentru un dosar închis, ultima zi a angajamentului. */
function settingsDate(pfa: MockPfa): IsoDate {
  const today = todayIso()
  return pfa.engagement.endDate && pfa.engagement.endDate < today ? pfa.engagement.endDate : today
}

function platformsAt(pfa: MockPfa, date: IsoDate): Platform[] {
  return settingValueAt(historyOf(pfa.id), 'platforms', date) ?? []
}

function art317At(pfa: MockPfa, date: IsoDate): { enabled: boolean; activationDate: IsoDate | null } {
  const entry = settingAt(historyOf(pfa.id), 'art317', date)
  return { enabled: entry?.value ?? false, activationDate: entry?.value ? entry.validFrom : null }
}

function monthStatusOf(pfa: MockPfa, period: Period): PfaMonthStatus {
  return pfa.monthStatus[period]?.status ?? 'NOT_PROCESSED'
}

/** Titularul simulat: derivat din id și nume, ca să fie stabil între reîncărcări. */
function clientOf(pfa: MockPfa): ClientContact {
  const slug = normalizeSearch(pfa.name).replace(/\bpfa\b/g, '').trim().split(/\s+/).join('.')
  return { userId: `user-${pfa.id}`, email: `${slug}@exemplu.ro`, phone: null }
}

function toSummary(pfa: MockPfa): PfaAccountingSummary {
  const date = settingsDate(pfa)
  const art317 = art317At(pfa, date)
  const endDate = pfa.engagement.endDate
  const { yearsAfter, startMonthDay } = db.config.retention
  return {
    id: pfa.id,
    name: pfa.name,
    cui: pfa.cui,
    realSystem: true,
    vatPayer: false,
    art317: art317.enabled,
    art317ActivationDate: art317.activationDate,
    platforms: platformsAt(pfa, date),
    engagement: { ...pfa.engagement },
    currentPeriod: FIXTURE_PERIOD,
    currentMonthStatus: monthStatusOf(pfa, FIXTURE_PERIOD),
    cash: pfa.cash,
    readOnly: pfa.engagement.status === 'INACTIVE',
    retentionUntil:
      pfa.engagement.status === 'INACTIVE' && endDate ? retentionUntil(Number(endDate.slice(0, 4)), yearsAfter, startMonthDay) : null,
    client: clientOf(pfa),
  }
}

function toSettings(pfa: MockPfa): PfaAccountingSettings {
  const date = settingsDate(pfa)
  const history = withDerivedValidTo(historyOf(pfa.id))
  return {
    pfaId: pfa.id,
    realSystem: true,
    vatPayer: false,
    art317: art317At(pfa, date),
    platforms: platformsAt(pfa, date),
    vehicleDeductibility: settingValueAt(history, 'vehicle_deductibility', date) ?? '50_PERCENT',
    cash: pfa.cash,
    history,
    address: pfa.address ?? { street: null, number: null, city: null, county: null },
  }
}

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

// ---------------------------------------------------------------------------------------------
// Documente
// ---------------------------------------------------------------------------------------------

function findDocument(id: string): MockDocument {
  const document = db.documents.find((item) => item.id === id)
  if (!document) throw notFound('Documentul')
  return document
}

const currentExtraction = (document: MockDocument) => document.extractions[document.extractions.length - 1] ?? null

function findDeclarationOfVersion(versionId: string): { declaration: MockDeclaration; version: MockDeclarationVersion } {
  for (const declaration of db.declarations) {
    const version = declaration.versions.find((item) => item.id === versionId)
    if (version) return { declaration, version }
  }
  throw notFound('Versiunea declarației')
}

const currentVersion = (declaration: MockDeclaration) => declaration.versions[declaration.versions.length - 1]

/** De ce e blocat un document confirmat; `null` dacă se mai poate edita. */
function lockReason(document: MockDocument): string | null {
  if (document.status !== 'CONFIRMED') return null
  const period = db.periods.find((item) => item.pfaId === document.pfaId && item.period === document.period)
  if (period?.status === 'CLOSED') return `Perioada ${formatPeriod(document.period)} e închisă.`
  // B5: o rectificativă deschisă care include documentul îl deblochează pentru corecție.
  const openRectification = db.declarations.some((declaration) => {
    const version = currentVersion(declaration)
    return version.kind === 'RECTIFICATIVE' && version.status === 'GENERATED' && version.documentIds.includes(document.id)
  })
  if (openRectification) return null
  for (const declaration of db.declarations) {
    const version = currentVersion(declaration)
    if (version.documentIds.includes(document.id) && DECLARATION_STATUSES_LOCKING_DOCUMENTS.includes(version.status)) {
      return `Inclus în ${declaration.type} v${version.versionNo} (${DECLARATION_STATUS[version.status].label}). Se deblochează doar printr-o rectificativă.`
    }
  }
  return null
}

function effectiveStatus(document: MockDocument): PlatformDocumentStatus {
  return lockReason(document) ? 'LOCKED' : document.status
}

function checksOf(document: MockDocument): DocumentCheck[] {
  const extraction = currentExtraction(document)
  return extraction ? runChecks(db, document, extraction.fields, document.documentType) : []
}

/**
 * Verificările depind și de reguli (de ex. un furnizor adăugat în registru), deci se refac la
 * citire; statusul urmează rezultatul cât timp documentul nu e confirmat.
 */
function refreshReviewStatus(document: MockDocument): DocumentCheck[] {
  const checks = checksOf(document)
  if (document.status === 'NEEDS_REVIEW' || document.status === 'PENDING_CONFIRMATION') {
    document.status = checks.every((check) => check.passed) ? 'PENDING_CONFIRMATION' : 'NEEDS_REVIEW'
  }
  return checks
}

function toDocument(document: MockDocument): PlatformDocument {
  return {
    id: document.id,
    pfaId: document.pfaId,
    period: document.period,
    platform: document.platform,
    documentType: document.documentType,
    fileName: document.fileName,
    status: effectiveStatus(document),
    uploadedBy: document.uploadedBy,
    uploadedAt: document.uploadedAt,
  }
}

function toListItem(document: MockDocument): PlatformDocumentListItem {
  const checks = refreshReviewStatus(document)
  const fields = currentExtraction(document)?.fields ?? null
  return {
    ...toDocument(document),
    mainAmount: fields ? (document.documentType === 'PLATFORM_REPORT' ? fields.amount : fields.commissionAmount) : null,
    currency: fields?.currency ?? null,
    failedChecks: checks.filter((check) => !check.passed).length,
  }
}

function toDetail(document: MockDocument): PlatformDocumentDetail {
  const checks = refreshReviewStatus(document)
  const extraction = currentExtraction(document)
  const fields = extraction?.fields ?? null
  const includedIn = db.declarations.flatMap((declaration) =>
    declaration.versions
      .filter((version) => version.documentIds.includes(document.id))
      .map((version) => ({
        declarationId: declaration.id,
        versionId: version.id,
        type: declaration.type,
        period: declaration.period,
        versionNo: version.versionNo,
        kind: version.kind,
        status: version.status,
      })),
  )
  return {
    ...toDocument(document),
    mainAmount: fields ? (document.documentType === 'PLATFORM_REPORT' ? fields.amount : fields.commissionAmount) : null,
    currency: fields?.currency ?? null,
    failedChecks: checks.filter((check) => !check.passed).length,
    file: document.file,
    extraction,
    checks,
    includedIn,
    lockedReason: lockReason(document),
    reviewedBy: document.reviewedBy,
    reviewedAt: document.reviewedAt,
    extractionError: document.extractionError,
  }
}

/** Aplică extracția „citită” de AI-ul simulat și rulează verificările. */
function extract(document: MockDocument): void {
  const seed = document.pendingExtraction
  document.pendingExtraction = null
  if (!seed || seed.failure) {
    document.status = 'EXTRACTION_FAILED'
    document.extractionError = seed?.failure ?? 'Documentul nu a putut fi citit.'
    return
  }
  document.documentType = seed.documentType
  document.platform = seed.platform
  document.extractionError = null
  document.extractions.push({
    version: document.extractions.length + 1,
    fields: structuredClone(seed.fields),
    sourceSnippets: structuredClone(seed.sourceSnippets),
    modelConfidence: seed.modelConfidence,
    modelId: 'mock-extractor',
    promptVersion: 'mock-v1',
    isManualEdit: false,
    manuallyEditedFields: [],
    createdBy: MOCK_USERS.ai,
    createdAt: nowIso(),
  })
  const checks = runChecks(db, document, seed.fields, seed.documentType)
  document.status = checks.every((check) => check.passed) ? 'PENDING_CONFIRMATION' : 'NEEDS_REVIEW'
}

/** Ce „citește” AI-ul dintr-un fișier încărcat din UI: tipul din numele fișierului, sumele din documentul pereche. */
function seedForUpload(pfa: MockPfa, period: Period, file: File, id: string): MockDocument {
  const name = normalizeSearch(file.name)
  let platform: Platform | null = name.includes('bolt') ? 'BOLT' : name.includes('uber') ? 'UBER' : null
  let kind: 'invoice' | 'report' | null = /factur|invoice|comision/.test(name) ? 'invoice' : /raport|report|statement/.test(name) ? 'report' : null

  // AI-ul real citește conținutul; mock-ul, când numele nu spune destul, alege singurul slot lipsă
  // compatibil cu ce se știe din nume.
  if (!platform || !kind) {
    const present = db.documents.filter((item) => item.pfaId === pfa.id && item.period === period)
    const missing = platformsAt(pfa, lastDayOfPeriod(period)).flatMap((candidate) =>
      (['invoice', 'report'] as const)
        .filter((candidateKind) => !present.some((item) => item.platform === candidate && item.documentType === (candidateKind === 'invoice' ? 'COMMISSION_INVOICE' : 'PLATFORM_REPORT')))
        .map((candidateKind) => ({ platform: candidate, kind: candidateKind })),
    ).filter((slot) => (!platform || slot.platform === platform) && (!kind || slot.kind === kind))
    if (missing.length === 1) {
      platform = missing[0].platform
      kind = missing[0].kind
    }
  }

  if (!platform || !kind) {
    return {
      ...buildDocument({ pfa, platform: 'BOLT', kind: 'invoice', income: 0, commission: 0, period, unprocessed: true, id, fileName: file.name, uploadedAt: nowIso() }, 0),
      pdfText: '',
      pendingExtraction: {
        documentType: 'UNKNOWN',
        platform: null,
        fields: {} as ExtractedFields,
        sourceSnippets: {},
        modelConfidence: 0,
        failure: 'Tipul documentului nu a putut fi recunoscut. Încarcă factura de comision sau raportul lunar Bolt/Uber (numele fișierului trebuie să conțină platforma).',
      },
    }
  }

  const sibling = db.documents
    .filter((item) => item.pfaId === pfa.id && item.period === period && item.platform === platform && item.extractions.length > 0)
    .map((item) => currentExtraction(item)!.fields)[0]
  const commission = sibling?.commissionAmount ?? 750
  const income = sibling && sibling.amount !== null && sibling.amount > commission ? sibling.amount : round2(commission / 0.15)
  const currency = sibling?.currency === 'EUR' ? 'EUR' : 'RON'
  return buildDocument(
    { pfa, platform, kind, income, commission, currency, period, unprocessed: true, id, fileName: file.name, uploadedAt: nowIso() },
    db.sequence % 1000,
  )
}

/** Confirmarea în bloc: sare peste ce nu se poate confirma și spune de ce. */
/** Un PDF încărcat devine documentul clientului și intră în citire. */
function addUploadedDocument(pfa: MockPfa, period: Period, raw: File, file: StoredFileRef): MockDocument {
  const document = seedForUpload(pfa, period, raw, nextId('doc'))
  document.file = file
  document.status = 'EXTRACTING'
  db.documents.push(document)
  audit(pfa.id, 'PlatformDocument', document.id, 'UPLOAD', null, { fileName: document.fileName, period }, null)

  const startedIn = generation
  setTimeout(() => {
    if (startedIn !== generation) return
    extract(document)
    refreshPrecheck(pfa.id, period)
  }, randomBetween(EXTRACTION_MS))
  return document
}

function confirmMany(ids: string[], reason: string): { confirmed: string[]; skipped: { id: string; reason: string }[] } {
  const confirmed: string[] = []
  const skipped: { id: string; reason: string }[] = []
  const touched = new Set<string>()
  for (const id of ids) {
    const document = db.documents.find((item) => item.id === id)
    if (!document) {
      skipped.push({ id, reason: 'Documentul nu există.' })
      continue
    }
    if (findPfa(document.pfaId).engagement.status === 'INACTIVE') {
      skipped.push({ id, reason: 'Dosar inactiv.' })
      continue
    }
    const failed = refreshReviewStatus(document).find((check) => !check.passed)
    if (document.status !== 'PENDING_CONFIRMATION') {
      skipped.push({ id, reason: failed ? failed.message : `Nu așteaptă confirmare (status ${effectiveStatus(document)}).` })
      continue
    }
    document.status = 'CONFIRMED'
    document.reviewedBy = CURRENT_USER
    document.reviewedAt = nowIso()
    audit(document.pfaId, 'PlatformDocument', document.id, 'CONFIRM', { status: 'PENDING_CONFIRMATION' }, { status: 'CONFIRMED' }, reason)
    confirmed.push(id)
    touched.add(`${document.pfaId}|${document.period}`)
  }
  touched.forEach((key) => {
    const [pfaId, period] = key.split('|')
    refreshPrecheck(pfaId, period)
  })
  return { confirmed, skipped }
}

// ---------------------------------------------------------------------------------------------
// Pre-check și luna fiscală
// ---------------------------------------------------------------------------------------------

const SLOT_LABEL = { COMMISSION_INVOICE: 'factura de comision', PLATFORM_REPORT: 'raportul lunar' } as const

function documentName(document: MockDocument): string {
  const platform = document.platform ? PLATFORM_LABEL[document.platform] : ''
  if (document.documentType === 'COMMISSION_INVOICE') return `Factura ${platform}`.trim()
  if (document.documentType === 'PLATFORM_REPORT') return `Raportul ${platform}`.trim()
  return document.fileName
}

/** `PreCheckService.Run` (B3), simplificat pe ce există în mock. */
function runPrecheck(pfa: MockPfa, period: Period): PfaMonthStatus {
  const periodEnd = lastDayOfPeriod(period)
  const documents = db.documents.filter((item) => item.pfaId === pfa.id && item.period === period)
  const missing: string[] = []
  const review: string[] = []

  for (const platform of platformsAt(pfa, periodEnd)) {
    for (const type of ['COMMISSION_INVOICE', 'PLATFORM_REPORT'] as const) {
      if (!documents.some((item) => item.platform === platform && item.documentType === type)) {
        missing.push(`Lipsește ${SLOT_LABEL[type]} ${PLATFORM_LABEL[platform]}.`)
      }
    }
  }

  let pendingConfirmation = 0
  for (const document of documents) {
    if (document.status === 'CONFIRMED') continue
    if (document.status === 'UPLOADED' || document.status === 'EXTRACTING') {
      review.push(`${document.fileName}: încă necitit.`)
    } else if (document.status === 'EXTRACTION_FAILED') {
      review.push(`${document.fileName}: citire eșuată.`)
    } else {
      const failed = refreshReviewStatus(document).find((check) => !check.passed)
      if (failed) review.push(`${documentName(document)}: ${failed.message}`)
      else pendingConfirmation++
    }
  }
  // După problemele reale: un document fără probleme doar așteaptă confirmarea.
  if (pendingConfirmation > 0) {
    review.push(pendingConfirmation === 1 ? 'Un document așteaptă confirmare.' : `${pendingConfirmation} documente așteaptă confirmare.`)
  }

  if (!art317At(pfa, periodEnd).enabled) review.push('Codul special de TVA art. 317 nu e activ în perioadă.')

  if (missing.length === 0 && review.length === 0) review.push(...calculate(db, pfa, period).blockingReasons)

  const status: PfaMonthStatus = missing.length > 0 ? 'MISSING_DOCUMENTS' : review.length > 0 ? 'NEEDS_REVIEW' : 'READY'
  pfa.monthStatus[period] = { status, reasons: [...missing, ...review] }
  return status
}

/** După o schimbare pe documente, pre-check-ul se reface doar dacă luna a fost deja procesată. */
function refreshPrecheck(pfaId: string, period: Period): void {
  const pfa = db.pfas.find((item) => item.id === pfaId)
  if (pfa && pfa.monthStatus[period]) runPrecheck(pfa, period)
}

function declarationSummaries(pfa: MockPfa, period: Period): DeclarationSummary[] {
  const month = pfa.monthStatus[period]
  const preview = month?.status === 'READY' ? calculate(db, pfa, period) : null

  return DECLARATION_TYPES.map((type): DeclarationSummary => {
    const declaration = db.declarations.find((item) => item.pfaId === pfa.id && item.period === period && item.type === type)
    if (declaration) {
      const version = currentVersion(declaration)
      return {
        declarationId: declaration.id,
        pfaId: pfa.id,
        period,
        type,
        status: version.status,
        amount: version.amount,
        currentVersionId: version.id,
        currentVersionNo: version.versionNo,
        currentVersionKind: version.kind,
        blockingReasons: [],
      }
    }
    const empty = { declarationId: null, pfaId: pfa.id, period, type, currentVersionId: null, currentVersionNo: null, currentVersionKind: null }
    if (!month) return { ...empty, status: null, amount: null, blockingReasons: [] }
    if (month.status === 'MISSING_DOCUMENTS') return { ...empty, status: 'BLOCKED_MISSING_DOCUMENTS', amount: null, blockingReasons: month.reasons }
    if (month.status === 'NEEDS_REVIEW') return { ...empty, status: 'BLOCKED_NEEDS_REVIEW', amount: null, blockingReasons: month.reasons }
    // READY, încă negenerată: suma e previzualizarea calculului pe regulile de azi.
    const result = preview!.declarations[type]
    return result.applicable
      ? { ...empty, status: 'DRAFT', amount: result.breakdown.total, blockingReasons: [] }
      : { ...empty, status: 'NOT_APPLICABLE', amount: null, blockingReasons: [] }
  })
}

function platformFigures(pfa: MockPfa, period: Period, platform: Platform) {
  if (!platformsAt(pfa, lastDayOfPeriod(period)).includes(platform)) return null
  const documents = db.documents.filter((item) => item.pfaId === pfa.id && item.period === period && item.platform === platform)
  const report = documents.find((item) => item.documentType === 'PLATFORM_REPORT')
  const invoice = documents.find((item) => item.documentType === 'COMMISSION_INVOICE')
  const reportFields = report ? currentExtraction(report)?.fields : null
  const invoiceFields = invoice ? currentExtraction(invoice)?.fields : null
  return {
    income: reportFields?.amount ?? null,
    commission: invoiceFields?.commissionAmount ?? reportFields?.commissionAmount ?? null,
  }
}

function overviewRow(pfa: MockPfa, period: Period): OverviewRow {
  const summaries = declarationSummaries(pfa, period)
  const cell = (type: DeclarationType) => {
    const summary = summaries.find((item) => item.type === type)!
    return { declarationId: summary.declarationId, versionId: summary.currentVersionId, status: summary.status, amount: summary.amount }
  }
  return {
    pfaId: pfa.id,
    pfaName: pfa.name,
    cui: pfa.cui,
    status: monthStatusOf(pfa, period),
    blockingReasons: pfa.monthStatus[period]?.reasons ?? [],
    bolt: platformFigures(pfa, period, 'BOLT'),
    uber: platformFigures(pfa, period, 'UBER'),
    declarations: { D100: cell('D100'), D301: cell('D301'), D390: cell('D390') },
  }
}

// ---------------------------------------------------------------------------------------------
// Joburi
// ---------------------------------------------------------------------------------------------

interface JobUnit {
  pfaId: string | null
  pfaName: string | null
  run: () => { ok: boolean; message: string }
}

function startJob(type: JobType, units: JobUnit[], onComplete?: (job: Job) => void): { jobId: string } {
  const job: Job = {
    id: nextId('job'),
    type,
    status: 'QUEUED',
    progress: { done: 0, total: units.length },
    results: [],
    errors: [],
    createdAt: nowIso(),
    finishedAt: null,
    file: null,
  }
  db.jobs[job.id] = job
  const startedIn = generation
  let index = 0

  const tick = () => {
    if (startedIn !== generation) return
    job.status = 'RUNNING'
    const batch = 1 + Math.floor(Math.random() * 3)
    for (let step = 0; step < batch && index < units.length; step++, index++) {
      const unit = units[index]
      const item: JobResultItem = { pfaId: unit.pfaId, pfaName: unit.pfaName, message: '' }
      try {
        const outcome = unit.run()
        item.message = outcome.message
        ;(outcome.ok ? job.results : job.errors).push(item)
      } catch (error) {
        item.message = error instanceof Error ? error.message : 'Eroare neașteptată.'
        job.errors.push(item)
      }
      job.progress.done = index + 1
    }
    if (index >= units.length) {
      job.status = 'COMPLETED'
      job.finishedAt = nowIso()
      onComplete?.(job)
      return
    }
    setTimeout(tick, randomBetween(JOB_TICK_MS))
  }
  setTimeout(tick, randomBetween(JOB_TICK_MS))
  return { jobId: job.id }
}

function pfasInPeriod(period: Period): MockPfa[] {
  return db.pfas.filter((pfa) => activeIn(pfa, period)).sort((a, b) => a.name.localeCompare(b.name, 'ro'))
}

const MONTH_STATUS_MESSAGE: Record<PfaMonthStatus, string> = {
  NOT_PROCESSED: 'Neprocesat',
  READY: 'Gata',
  NEEDS_REVIEW: 'Necesită verificare',
  MISSING_DOCUMENTS: 'Document lipsă',
}

// ---------------------------------------------------------------------------------------------
// Declarații
// ---------------------------------------------------------------------------------------------

function escapeXml(value: string | number): string {
  return String(value).replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]!)
}

/** Deliberat NU e formatul ANAF: XML-ul real se generează din XSD-urile oficiale în B4. */
function mockXml(pfa: MockPfa, declaration: MockDeclaration, version: MockDeclarationVersion): string {
  const lines = version.breakdown.lines
    .map(
      (line) =>
        `  <linie document="${escapeXml(line.sourceDocumentLabel)}" furnizor="${escapeXml(line.supplierName)}" codTva="${escapeXml(line.supplierVatId)}" baza="${line.base.toFixed(2)}" cota="${line.rate ?? ''}" valoare="${line.value.toFixed(2)}"/>`,
    )
    .join('\n')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- MOCK RIDElance: acesta NU este formatul ANAF. XML-ul real se generează din XSD-urile oficiale (etapa B4). -->',
    `<mockDeclaratie tip="${declaration.type}" perioada="${declaration.period}" cui="${pfa.cui}" versiune="${version.versionNo}" tipVersiune="${version.kind}" total="${version.amount.toFixed(2)}">`,
    lines,
    '</mockDeclaratie>',
  ].join('\n')
}

function setStatus(pfa: MockPfa, declaration: MockDeclaration, version: MockDeclarationVersion, to: DeclarationStatus, note: string | null): void {
  const from = version.status
  if (!canTransition(from, to)) {
    throw conflict('INVALID_TRANSITION', `Tranziția „${DECLARATION_STATUS[from].label}” → „${DECLARATION_STATUS[to].label}” nu e permisă.`)
  }
  version.status = to
  version.statusHistory.push({ from, to, at: nowIso(), by: CURRENT_USER, note })
  version.rowVersion = String(Number(version.rowVersion) + 1)
  audit(pfa.id, 'DeclarationVersion', version.id, `STATUS_${to}`, { status: from }, { status: to, declaration: declaration.type }, note)
}

/** Recalculează versiunea din documentele și regulile curente (generare, regenerare, rectificativă). */
function applyCalculation(pfa: MockPfa, declaration: MockDeclaration, version: MockDeclarationVersion): void {
  const result = calculate(db, pfa, declaration.period)
  if (result.blockingReasons.length > 0) throw conflict('PRECHECK_BLOCKED', result.blockingReasons[0])
  // Mock-ul calculează doar lunarele; anualele au ecranul lor.
  const { breakdown } = result.declarations[declaration.type as MonthlyDeclarationType]
  version.breakdown = breakdown
  version.amount = breakdown.total
  // D390 agregă pe furnizor; documentele ei sunt aceleași facturi UE ca la D301.
  const perDocument = declaration.type === 'D390' ? result.declarations.D301.breakdown.lines : breakdown.lines
  version.documentIds = [...new Set(perDocument.map((line) => line.sourceDocumentId))]
  version.schemaVersion = validAt(db.anafSchemas, lastDayOfPeriod(declaration.period), (schema) => schema.declarationType === declaration.type)?.version ?? null
  version.validation = null
  version.hasPdf = false
  version.xml = mockXml(pfa, declaration, version)
  version.hasXml = true
}

const isAnnual = (type: DeclarationType) => (ANNUAL_DECLARATION_TYPES as readonly string[]).includes(type)

/** Ecranul anual: calculul din mock-ul anual și înregistrările generate din `db.declarations`. */
function annualView(pfa: MockPfa, year: number) {
  const records = Object.fromEntries(
    db.declarations
      .filter((item) => item.pfaId === pfa.id && item.period === String(year))
      .map((item) => {
        const version = currentVersion(item)
        return [item.type, { declarationId: item.id, versionId: version.id, versionNo: version.versionNo, status: version.status, amount: version.amount }]
      }),
  )
  return annualMock.annualOf(pfa.id, year, yearOf(pfa, year).status === 'CLOSED', records)
}

function newVersion(declaration: MockDeclaration, kind: MockDeclarationVersion['kind'], reason: string | null): MockDeclarationVersion {
  return {
    id: nextId('decl-ver'),
    declarationId: declaration.id,
    versionNo: declaration.versions.length + 1,
    kind,
    status: 'GENERATED',
    amount: 0,
    schemaVersion: null,
    rectificationReason: reason,
    hasXml: false,
    hasPdf: false,
    receiptNumber: null,
    receiptFile: null,
    statusHistory: [{ from: null, to: 'GENERATED', at: nowIso(), by: CURRENT_USER, note: reason }],
    createdAt: nowIso(),
    rowVersion: '1',
    breakdown: { lines: [], total: 0, explanation: '', excludedRideIncome: null, warnings: [], withholding: [] },
    validation: null,
    xml: null,
    documentIds: [],
  }
}

function generateFor(pfa: MockPfa, period: Period): { ok: boolean; message: string } {
  if (db.declarations.some((item) => item.pfaId === pfa.id && item.period === period)) {
    return { ok: true, message: 'Declarațiile existau deja; nimic de generat.' }
  }
  if (runPrecheck(pfa, period) !== 'READY') {
    return { ok: false, message: `Nu mai e gata: ${pfa.monthStatus[period].reasons[0]}` }
  }
  const result = calculate(db, pfa, period)
  const generated: string[] = []
  for (const type of DECLARATION_TYPES) {
    if (!result.declarations[type].applicable) continue
    const declaration: MockDeclaration = { id: nextId('decl'), pfaId: pfa.id, period, type, versions: [] }
    const version = newVersion(declaration, 'INITIAL', null)
    declaration.versions.push(version)
    applyCalculation(pfa, declaration, version)
    db.declarations.push(declaration)
    audit(pfa.id, 'DeclarationVersion', version.id, 'GENERATE', null, { type, period, amount: version.amount }, null)
    generated.push(`${type} ${formatLei(version.amount)}`)
  }
  return { ok: true, message: generated.length > 0 ? `Generate: ${generated.join(', ')}.` : 'Nicio declarație aplicabilă.' }
}

/** Cele 3 niveluri (B4), simulate. RIDElance chiar recalculează din snapshot. */
function validateVersion(pfa: MockPfa, declaration: MockDeclaration, version: MockDeclarationVersion): boolean {
  const expected = round2(version.breakdown.lines.reduce((sum, line) => sum + line.value, 0))
  const ridelanceOk = declaration.type === 'D390' ? version.amount === 0 : expected === version.amount
  const failure = pfa.failFirstValidation
  const failsNow =
    failure !== null &&
    failure.type === declaration.type &&
    !version.statusHistory.some((entry) => entry.to === 'VALIDATION_FAILED')

  const levels: ValidationLevelResult[] = []
  let previousPassed = true
  for (const level of ['RIDELANCE', 'XSD', 'ANAF'] as const) {
    if (!previousPassed) {
      levels.push({ level, passed: false, messages: [{ field: null, text: 'Nu s-a rulat: nivelul anterior a picat.' }] })
      continue
    }
    let passed = true
    const messages: { field: string | null; text: string }[] = []
    if (level === 'RIDELANCE' && !ridelanceOk) {
      passed = false
      messages.push({ field: null, text: `Suma liniilor (${formatAmount(expected)}) nu corespunde totalului (${formatAmount(version.amount)}).` })
    }
    if (failsNow && failure?.level === level) {
      passed = false
      messages.push({ field: null, text: failure.message })
    }
    levels.push({ level, passed, messages })
    previousPassed = passed
  }

  version.validation = { levels, validatedAt: nowIso(), validatorVersion: 'mock' }
  if (levels.every((level) => level.passed)) {
    setStatus(pfa, declaration, version, 'VALIDATED', null)
    version.hasPdf = true
    setStatus(pfa, declaration, version, 'READY_TO_SIGN', 'PDF pentru semnare generat (simulat).')
    return true
  }
  setStatus(pfa, declaration, version, 'VALIDATION_FAILED', null)
  return false
}

function toVersion(version: MockDeclarationVersion): DeclarationVersion {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { breakdown, validation, xml, documentIds, ...rest } = version
  return rest
}

function toDeclarationDetail(declaration: MockDeclaration): DeclarationDetail {
  return {
    id: declaration.id,
    pfaId: declaration.pfaId,
    period: declaration.period,
    type: declaration.type,
    versions: declaration.versions.map(toVersion),
    currentVersionId: currentVersion(declaration).id,
  }
}

// ---------------------------------------------------------------------------------------------
// Reguli
// ---------------------------------------------------------------------------------------------

function ruleResource<T extends Validity & { id: string }>(options: {
  items: () => T[]
  prefix: string
  entity: string
  /** Cheia pe care nu se pot suprapune perioadele de valabilitate. */
  keyOf: (item: RuleInput<T>) => string
  describeKey: (item: RuleInput<T>) => string
}): RuleResource<T> {
  const check = (input: RuleInput<T>, selfId: string | null) => {
    requireDate(input.validFrom, 'Valabil de la')
    if (input.validTo !== null) requireDate(input.validTo, 'Valabil până la')
    if (input.validTo !== null && input.validTo < input.validFrom) {
      throw badRequest('INVALID_VALIDITY', '„Valabil până la” e înainte de „Valabil de la”.')
    }
    const clash = options.items().find((other) => other.id !== selfId && options.keyOf(other) === options.keyOf(input) && overlaps(other, input))
    if (clash) {
      throw conflict(
        'OVERLAPPING_VALIDITY',
        `Pentru ${options.describeKey(input)} există deja o regulă valabilă ${formatValidity(clash.validFrom, clash.validTo)}. Închide-o întâi prin „Valabil până la”.`,
      )
    }
  }
  return {
    list: () => respond(() => [...options.items()].sort((a, b) => options.keyOf(a).localeCompare(options.keyOf(b)) || a.validFrom.localeCompare(b.validFrom))),
    create: (input) =>
      respond(() => {
        check(input, null)
        const item = { ...structuredClone(input), id: nextId(options.prefix) } as T
        options.items().push(item)
        audit(null, options.entity, item.id, 'CREATE', null, item, null)
        return item
      }),
    update: (id, input) =>
      respond(() => {
        const items = options.items()
        const index = items.findIndex((item) => item.id === id)
        if (index < 0) throw notFound('Regula')
        check(input, id)
        const before = items[index]
        const after = { ...structuredClone(input), id } as T
        items[index] = after
        audit(null, options.entity, id, 'UPDATE', before, after, null)
        return after
      }),
  }
}

// ---------------------------------------------------------------------------------------------
// Ledger, perioade, registre
// ---------------------------------------------------------------------------------------------

function findLedgerEntry(id: string): LedgerEntry {
  const entry = db.ledger.find((item) => item.id === id)
  if (!entry) throw notFound('Tranzacția')
  return entry
}

function isPeriodClosed(pfaId: string, period: Period): boolean {
  return db.periods.some((item) => item.pfaId === pfaId && item.period === period && item.status === 'CLOSED')
}

function ensurePeriodOpen(pfaId: string, period: Period): void {
  if (isPeriodClosed(pfaId, period)) {
    throw conflict('PERIOD_CLOSED', `Perioada ${formatPeriod(period)} e închisă. Modificările se fac doar prin „Corecție controlată”.`)
  }
}

function withDeductibility(entry: LedgerEntry): LedgerEntry {
  return { ...entry, ...resolveDeductibility(entry, historyOf(entry.pfaId), db.expenseCategories) }
}

const LEDGER_EDITABLE_FIELDS = [
  'date',
  'documentLabel',
  'counterparty',
  'description',
  'transactionType',
  'paymentMethod',
  'amount',
  'category',
  'sourceDocumentId',
] as const

function applyLedgerChange(entry: LedgerEntry, change: Record<string, unknown>): LedgerEntry {
  const next = { ...entry } as Record<string, unknown>
  for (const field of LEDGER_EDITABLE_FIELDS) {
    if (field in change && change[field] !== undefined) next[field] = change[field]
  }
  const updated = next as unknown as LedgerEntry
  updated.accountingPeriod = periodOf(updated.date)
  updated.rowVersion = String(Number(entry.rowVersion) + 1)
  return withDeductibility(updated)
}

function replaceLedgerEntry(entry: LedgerEntry): void {
  db.ledger[db.ledger.findIndex((item) => item.id === entry.id)] = entry
}

function ledgerInRange(pfaId: string, from: IsoDate, to: IsoDate): LedgerEntry[] {
  return db.ledger
    .filter((entry) => entry.pfaId === pfaId && entry.date >= from && entry.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

function refView(pfa: MockPfa, year: number, asOfOverride?: IsoDate): RefView {
  const entries = ledgerInRange(pfa.id, `${year}-01-01`, asOfOverride ?? `${year}-12-31`)
  // Recunoașterea venitului e DE CONFIRMAT (§6 pct. 8); mock: încasările, așa cum sunt înregistrate.
  const income = round2(entries.filter((entry) => entry.transactionType === 'INCOME').reduce((sum, entry) => sum + entry.amount, 0))
  const deductible = round2(
    entries.filter((entry) => entry.transactionType === 'EXPENSE').reduce((sum, entry) => sum + (entry.deductibleAmount ?? 0), 0),
  )
  const yearPeriods = db.periods.filter((item) => item.pfaId === pfa.id && item.period.startsWith(`${year}-`))
  const closedYear = yearPeriods.length === 12 && yearPeriods.every((item) => item.status === 'CLOSED')
  const endDate = pfa.engagement.endDate
  const intermediate = asOfOverride ?? (!closedYear && pfa.engagement.status === 'INACTIVE' && endDate?.startsWith(`${year}-`) ? endDate : null)
  // Elementele de calcul și categoria, ca în backend (B7): termenii din OMFP 3254/2017 și din Codul fiscal.
  const row = (calculationElement: string, value: number) => ({
    year,
    rectification: false,
    incomeCategory: 'Venituri din activități independente – transport alternativ (ridesharing)',
    calculationElement,
    value,
  })
  const net = round2(income - deductible)
  return {
    pfaId: pfa.id,
    year,
    status: closedYear ? 'FINAL' : intermediate ? 'INTERMEDIATE' : 'CURRENT',
    asOf: closedYear ? null : intermediate,
    rows: [
      row('Venit brut', income),
      row('Cheltuieli deductibile', deductible),
      net >= 0 ? row('Venit net anual', net) : row('Pierdere netă anuală', -net),
    ],
  }
}

function findAsset(pfaId: string, id: string): Asset {
  const asset = db.assets.find((candidate) => candidate.id === id && candidate.pfaId === pfaId)
  if (!asset) throw notFound('Activul')
  return asset
}

function findCount(pfaId: string, id: string): InventoryCount {
  const count = db.inventoryCounts.find((candidate) => candidate.id === id && candidate.pfaId === pfaId)
  if (!count) throw notFound('Inventarierea')
  return count
}

function saveCount(count: InventoryCount): InventoryCount {
  const updated = withTotals(count)
  db.inventoryCounts = db.inventoryCounts.map((candidate) => (candidate.id === count.id ? updated : candidate))
  return updated
}

/** Ce lipsește pentru „Închide anul”: lunile deschise ale colaborării și inventarul final. */
function yearOf(pfa: MockPfa, year: number): AccountingYear {
  const stored = db.years.find((item) => item.pfaId === pfa.id && item.year === year)
  if (stored?.status === 'CLOSED') return stored
  const missing: string[] = []
  const first = Math.max(1, pfa.engagement.startDate.startsWith(String(year)) ? Number(pfa.engagement.startDate.slice(5, 7)) : 1)
  for (let month = first; month <= 12; month += 1) {
    const period = `${year}-${String(month).padStart(2, '0')}`
    if (!isPeriodClosed(pfa.id, period)) missing.push(`Luna ${formatPeriod(period)} nu e închisă.`)
  }
  if (!db.inventoryCounts.some((count) => count.pfaId === pfa.id && count.date.startsWith(String(year)) && count.status === 'FINAL')) {
    missing.push('Inventarul de la sfârșitul anului nu e final.')
  }
  return { pfaId: pfa.id, year, status: 'OPEN', closedBy: null, closedAt: null, hasPackage: false, missing }
}

const MOCK_EXPORT_NOTE = 'Export simulat (mock). Layoutul oficial vine în B7, după confirmarea modelelor OMFP.'

async function exportRows(title: string, format: ExportFormat, header: string[], rows: (string | number)[][]): Promise<Blob> {
  if (format !== 'pdf') return csvBlob(header, rows)
  return textPdf(title, [header.join(' | '), ...rows.map((row) => row.join(' | '))], MOCK_EXPORT_NOTE)
}

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

export function createMockAccountingApi(): AccountingApi {
  const api: AccountingApi = {
    pfas: {
      list: (query) =>
        respond((): PfaListItem[] => {
          const search = normalizeSearch(query?.search?.trim() ?? '')
          return db.pfas
            .filter((pfa) => !query?.status || pfa.engagement.status === (query.status === 'active' ? 'ACTIVE' : 'INACTIVE'))
            .filter((pfa) => !search || normalizeSearch(pfa.name).includes(search) || pfa.cui.includes(search))
            .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
            .map((pfa) => {
              const summary = toSummary(pfa)
              return {
                id: pfa.id,
                name: pfa.name,
                cui: pfa.cui,
                art317: summary.art317,
                platforms: summary.platforms,
                engagementStatus: pfa.engagement.status,
                currentPeriod: summary.currentPeriod,
                currentMonthStatus: summary.currentMonthStatus,
                cashStatus: pfa.cash.status,
                client: summary.client,
              }
            })
        }),

      getSummary: (pfaId) => respond(() => toSummary(findPfa(pfaId))),

      getSettings: (pfaId) => respond(() => toSettings(findPfa(pfaId))),

      updateAddress: (pfaId, address) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const clean = (value: string | null) => value?.trim().replace(/\s+/g, ' ') || null
          const next = { street: clean(address.street), number: clean(address.number), city: clean(address.city), county: clean(address.county) }
          if (!next.street || !next.city) throw badRequest('ADDRESS_INCOMPLETE', 'Completează strada și localitatea.')
          pfa.address = next
          return toSettings(pfa)
        }),

      updateSettings: (pfaId, change) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const note = requireReason(change.note, 'Observația / justificarea')
          const validFrom = requireDate(change.validFrom, 'Valabil de la')
          if (change.field === 'platforms' && change.value.length === 0) {
            throw badRequest('PLATFORMS_REQUIRED', 'Alege cel puțin o platformă.')
          }
          const history = historyOf(pfaId)
          if (history.some((entry) => entry.key === change.field && entry.validFrom === validFrom)) {
            throw conflict('SETTING_EXISTS', `Există deja o valoare cu „Valabil de la” ${formatDate(validFrom)}. Istoricul nu se suprascrie.`)
          }
          const before = settingAt(history, change.field, validFrom)
          const entry = {
            id: nextId('set'),
            key: change.field,
            value: structuredClone(change.value),
            validFrom,
            validTo: null,
            note,
            changedBy: CURRENT_USER,
            changedAt: nowIso(),
          }
          db.settingsHistory[pfaId] = [...history, entry]
          audit(pfaId, 'PfaAccountingSettings', entry.id, 'APPEND', before ? { value: before.value } : null, { key: change.field, value: change.value, validFrom }, note)
          // Deductibilitatea se reaplică pe tranzacțiile din perioadele deschise.
          if (change.field === 'vehicle_deductibility') {
            db.ledger = db.ledger.map((item) =>
              item.pfaId === pfaId && !isPeriodClosed(pfaId, item.accountingPeriod) ? withDeductibility(item) : item,
            )
          }
          return toSettings(pfa)
        }),

      // Mock-ul nu ține procente per categorie: întoarce setările neschimbate.
      updateCategoryDeductibility: (pfaId) => respond(() => toSettings(findPfa(pfaId))),

      uploadCashEvidence: (pfaId, file) =>
        respond(async () => {
          ensureWritable(findPfa(pfaId))
          const stored = await fileRefFrom(file, 'cash-evidence')
          db.cashEvidence[stored.id] = { pfaId, file: stored }
          audit(pfaId, 'CashEvidence', stored.id, 'UPLOAD', null, { fileName: stored.fileName }, null)
          return { documentId: stored.id }
        }),

      transitionCash: (pfaId, request) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const note = requireReason(request.note, 'Nota')
          const from = pfa.cash.status
          if (!canTransitionCash(from, request.to)) {
            throw conflict('INVALID_TRANSITION', `Casa de marcat nu poate trece din ${from} în ${request.to}.`)
          }
          const evidence = request.evidenceDocumentId ? db.cashEvidence[request.evidenceDocumentId] : undefined
          if (CASH_STATUSES_REQUIRING_EVIDENCE.includes(request.to) && (!evidence || evidence.pfaId !== pfaId)) {
            throw badRequest('EVIDENCE_REQUIRED', 'Încarcă dovada de fiscalizare înainte de activarea numerarului.')
          }
          const before = { ...pfa.cash }
          const active = request.to === 'ACTIVE'
          pfa.cash = {
            status: request.to,
            cashRequested: request.to !== 'NOT_REQUIRED_CURRENT_CONFIGURATION',
            cashEnabled: active,
            activationDate: active ? todayIso() : null,
            verifiedBy: active ? CURRENT_USER : null,
            evidenceFile: active ? evidence!.file : request.to === 'NOT_REQUIRED_CURRENT_CONFIGURATION' ? null : before.evidenceFile,
          }
          audit(pfaId, 'CashRegisterState', pfaId, `CASH_${request.to}`, before, pfa.cash, note)
          return pfa.cash
        }),

      deactivate: (pfaId, request) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const endDate = requireDate(request.accountingEndDate, 'Data de sfârșit')
          if (endDate < pfa.engagement.startDate) {
            throw badRequest('INVALID_END_DATE', `Data de sfârșit e înainte de începutul colaborării (${formatDate(pfa.engagement.startDate)}).`)
          }
          const before = { ...pfa.engagement }
          pfa.engagement = { ...pfa.engagement, status: 'INACTIVE', endDate }
          audit(pfaId, 'PfaAccountingEngagement', pfaId, 'DEACTIVATE', before, pfa.engagement, null)
          return toSummary(pfa)
        }),

      createHandoverPackage: (pfaId) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const year = Number((pfa.engagement.endDate ?? todayIso()).slice(0, 4))
          const steps = [
            'RJIP',
            `REF ${refView(pfa, year).status === 'FINAL' ? 'final' : 'intermediar'}`,
            'Registru-inventar',
            'Ledger (Excel)',
            'Documente originale',
            'Declarații (XML + PDF) și recipise',
            'Sumar_predare.pdf',
          ]
          return startJob(
            'HANDOVER_PACKAGE',
            steps.map((step) => ({ pfaId: pfa.id, pfaName: pfa.name, run: () => ({ ok: true, message: `Adăugat în arhivă: ${step}.` }) })),
            (job) => {
              job.file = { ...fileRef(`handover-${pfa.id}-${job.id}`, `RIDElance_PFA_${pfa.cui}_${year}.zip`), contentType: 'application/zip' }
              audit(pfa.id, 'HandoverPackage', job.id, 'GENERATE', null, { fileName: job.file.fileName }, null)
            },
          )
        }),

      getAudit: (pfaId, query) =>
        respond((): AuditEntry[] => {
          findPfa(pfaId)
          return db.audit
            .filter((entry) => entry.pfaId === pfaId)
            .filter((entry) => !query?.from || entry.at.slice(0, 10) >= query.from)
            .filter((entry) => !query?.to || entry.at.slice(0, 10) <= query.to)
            .filter((entry) => !query?.entity || entry.entity === query.entity)
            .sort((a, b) => b.at.localeCompare(a.at))
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            .map(({ pfaId: _pfaId, ...entry }) => entry)
        }),
    },

    onboarding: {
      getCashPreference: () => respond(() => db.myCashPreference),
      setCashPreference: (request) =>
        respond(() => {
          const before = db.myCashPreference
          db.myCashPreference = { cashRequested: request.cashRequested, answeredAt: nowIso() }
          audit(null, 'CashPreference', 'me', request.cashRequested ? 'CASH_PENDING' : 'CASH_NOT_REQUIRED_CURRENT_CONFIGURATION', before, db.myCashPreference, null)
          return db.myCashPreference
        }),
    },

    fiscal: {
      overview: (year) =>
        respond((): FiscalOverview => {
          // Cifre deterministe pe client, ca tabelul să arate toate situațiile: praguri CAS, plafonul TVA.
          const profiles = ['Standard', 'Salariat ≥ 6 salarii', 'Pensionar', 'Standard', 'Student', 'Salariat < 6 salarii', 'Standard']
          const rows = db.pfas.map((pfa, index): FiscalOverviewRow => {
            if (index % 9 === 8) {
              return { pfaId: pfa.id, profileStatus: index % 2 ? 'DRAFT' : 'NOT_STARTED', profileLabel: null, asOf: null, stale: false, grossIncome: null, expenses: null, netIncome: null, cas: null, cass: null, incomeTax: null, totalTaxes: null }
            }
            const gross = 28_000 + ((index * 37_919) % 360_000)
            const expenses = Math.round(gross * (0.28 + (index % 5) * 0.06))
            const net = gross - expenses
            const label = profiles[index % profiles.length]
            const exempt = label === 'Pensionar'
            const casBase = exempt || net < 48_600 ? 0 : net < 97_200 ? 48_600 : 97_200
            const cas = casBase * 0.25
            const cass = Math.round(Math.min(Math.max(net, label === 'Standard' ? 24_300 : 0), 291_600) * 0.1)
            const tax = Math.round(Math.max(0, net - cas - cass) * 0.1)
            return { pfaId: pfa.id, profileStatus: 'COMPLETED', profileLabel: label, asOf: `${year}-09-30`, stale: index % 7 === 3, grossIncome: gross, expenses, netIncome: net, cas, cass, incomeTax: tax, totalTaxes: cas + cass + tax }
          })
          return { year, thresholds: { cas12: 48_600, cas24: 97_200, cassMin: 24_300, cassMax: 291_600, vatArt310: 395_000 }, rows }
        }),
    },

    platformInbox: {
      upload: (period, files) =>
        respond(async (): Promise<PlatformInboxResult[]> => {
          requirePeriod(period)
          if (files.length === 0) throw badRequest('NO_FILES', 'Alege cel puțin un fișier PDF.')
          const results: PlatformInboxResult[] = []
          const seen = new Set<string>()
          for (const raw of files) {
            const result = (message: string, item?: PlatformInboxItem): PlatformInboxResult => ({
              itemId: item?.id ?? null,
              fileName: raw.name,
              status: item?.status ?? null,
              pfaId: item?.pfaId ?? null,
              pfaName: item?.pfaName ?? null,
              matchedBy: item?.matchedBy ?? null,
              message,
            })
            if (!raw.name.toLowerCase().endsWith('.pdf') && !raw.type.includes('pdf')) {
              results.push(result('Doar fișiere PDF.'))
              continue
            }
            const ref = await fileRefFrom(raw, 'file')
            const existing = db.documents.find((document) => document.file.hash === ref.hash)
            const queued = inbox.some((entry) => entry.ref.hash === ref.hash && OPEN_INBOX.includes(entry.item.status))
            if (existing || queued || seen.has(ref.hash)) {
              const owner = existing ? db.pfas.find((pfa) => pfa.id === existing.pfaId) : null
              results.push(result(`Duplicat: fișierul e deja încărcat${owner ? ` la ${owner.name}` : ''}.`))
              continue
            }
            seen.add(ref.hash)

            const item: PlatformInboxItem = {
              id: nextId('inbox'),
              fileName: raw.name,
              period: inboxPeriodOf(raw.name) ?? period,
              status: 'MATCHING',
              reason: null,
              detectedCui: null,
              platform: /uber/i.test(raw.name) ? 'UBER' : /bolt/i.test(raw.name) ? 'BOLT' : null,
              documentType: 'UNKNOWN',
              commissionAmount: null,
              uploadedAt: nowIso(),
              pfaId: null,
              pfaName: null,
              matchedBy: null,
            }
            inbox.push({ item, file: raw, ref })
            const client = inboxClientOf(raw.name)
            const strangerCui = raw.name.match(/\d{6,10}/)?.[0] ?? null
            if (client) {
              addUploadedDocument(client.pfa, item.period, raw, ref)
              const reason = client.byCui ? `CUI ${client.pfa.cui} din document` : 'Numele fișierului'
              Object.assign(item, { status: 'ASSIGNED', pfaId: client.pfa.id, pfaName: client.pfa.name, matchedBy: client.byCui ? 'CUI' : 'FILE_NAME', reason })
              results.push(result(`Alocat: ${reason}.`, item))
            } else if (strangerCui) {
              Object.assign(item, { status: 'UNKNOWN_CUI', detectedCui: strangerCui, reason: `CUI ${strangerCui} nu aparține niciunui client PFA.` })
              results.push(result(item.reason!, item))
            } else {
              item.reason = 'Fără CUI în document: se citește și se caută după comision.'
              results.push(result(item.reason, item))
              const startedIn = generation
              setTimeout(() => {
                if (startedIn !== generation || item.status !== 'MATCHING') return
                Object.assign(item, { status: 'NEEDS_REVIEW', documentType: 'PLATFORM_REPORT', reason: 'De verificat: fără CUI și fără comision potrivit cu un client.' })
              }, randomBetween(EXTRACTION_MS))
            }
          }
          return results
        }),

      list: () =>
        respond(() =>
          inbox
            .map(({ item }) => item)
            .filter((item) => OPEN_INBOX.includes(item.status))
            .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
            .map((item) => ({ ...item })),
        ),

      assign: (id, pfaId) =>
        respond(() => {
          const entry = inboxEntry(id)
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          ensurePeriodOpen(pfa.id, entry.item.period)
          addUploadedDocument(pfa, entry.item.period, entry.file, entry.ref)
          Object.assign(entry.item, { status: 'ASSIGNED', pfaId: pfa.id, pfaName: pfa.name, matchedBy: 'MANUAL', reason: 'Alocat de Admin' })
        }),

      dismiss: (id) =>
        respond(() => {
          inboxEntry(id).item.status = 'DISMISSED'
        }),
    },

    documents: {
      list: (pfaId, period) =>
        respond(() => {
          findPfa(pfaId)
          return db.documents
            .filter((document) => document.pfaId === pfaId && document.period === period)
            .sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt) || a.id.localeCompare(b.id))
            .map(toListItem)
        }),

      upload: (pfaId, request) =>
        respond(async () => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const period = requirePeriod(request.period)
          if (!activeIn(pfa, period)) throw badRequest('PERIOD_OUTSIDE_ENGAGEMENT', `${pfa.name} nu e client în ${formatPeriod(period)}.`)
          ensurePeriodOpen(pfaId, period)
          const file = await fileRefFrom(request.file, 'file')
          const existing = db.documents.find((document) => document.pfaId === pfaId && document.file.hash === file.hash)
          if (existing) {
            throw conflict('DUPLICATE_FILE', `Fișierul a fost deja încărcat ca „${existing.fileName}”.`, { existingDocumentId: existing.id })
          }
          return toDocument(addUploadedDocument(pfa, period, request.file, file))
        }),

      get: (id) => respond(() => toDetail(findDocument(id))),

      getFile: (id) =>
        respond(() => {
          const document = findDocument(id)
          const lines = document.pdfText ? document.pdfText.split('\n') : ['(document fără text)']
          return textPdf(document.fileName, lines, 'Document simulat (mock).')
        }),

      updateExtraction: (id, request) =>
        respond(() => {
          const document = findDocument(id)
          const pfa = findPfa(document.pfaId)
          ensureWritable(pfa)
          const reason = requireReason(request.reason, 'Motivul modificării')
          const locked = lockReason(document)
          if (locked) throw conflict('DOCUMENT_LOCKED', locked)
          const previous = currentExtraction(document)
          if (!previous) throw conflict('NO_EXTRACTION', 'Documentul nu a fost încă citit.')

          const fields: ExtractedFields = { ...previous.fields, ...structuredClone(request.fields) }
          const changed = (Object.keys(request.fields) as ExtractedFieldKey[]).filter(
            (key) => JSON.stringify(previous.fields[key]) !== JSON.stringify(fields[key]),
          )
          if (changed.length === 0) throw badRequest('NO_CHANGES', 'Nicio valoare nu s-a schimbat.')
          const sourceSnippets = { ...previous.sourceSnippets }
          changed.forEach((key) => delete sourceSnippets[key])

          document.extractions.push({
            version: previous.version + 1,
            fields,
            sourceSnippets,
            modelConfidence: previous.modelConfidence,
            modelId: previous.modelId,
            promptVersion: previous.promptVersion,
            isManualEdit: true,
            manuallyEditedFields: [...new Set([...previous.manuallyEditedFields, ...changed])],
            createdBy: CURRENT_USER,
            createdAt: nowIso(),
          })
          const checks = runChecks(db, document, fields, document.documentType)
          document.status = checks.every((check) => check.passed) ? 'PENDING_CONFIRMATION' : 'NEEDS_REVIEW'
          document.reviewedBy = null
          document.reviewedAt = null
          const pick = (source: ExtractedFields) => Object.fromEntries(changed.map((key) => [key, source[key]]))
          audit(document.pfaId, 'DocumentExtraction', document.id, 'MANUAL_EDIT', pick(previous.fields), pick(fields), reason)
          refreshPrecheck(document.pfaId, document.period)
          return toDetail(document)
        }),

      retry: (id) =>
        respond((): void => {
          const document = findDocument(id)
          ensureWritable(findPfa(document.pfaId))
          if (document.status !== 'EXTRACTION_FAILED') throw conflict('EXTRACTION_NOT_FAILED', 'Doar un document cu citirea eșuată se citește din nou.')
          document.status = 'EXTRACTING'
          document.extractionError = null
        }),

      confirm: (id) =>
        respond(() => {
          const document = findDocument(id)
          ensureWritable(findPfa(document.pfaId))
          refreshReviewStatus(document)
          if (document.status === 'NEEDS_REVIEW') throw conflict('CHECKS_FAILED', 'Documentul are verificări picate și nu poate fi confirmat.')
          if (document.status !== 'PENDING_CONFIRMATION') {
            throw conflict('INVALID_TRANSITION', `Documentul nu așteaptă confirmare (status ${effectiveStatus(document)}).`)
          }
          document.status = 'CONFIRMED'
          document.reviewedBy = CURRENT_USER
          document.reviewedAt = nowIso()
          audit(document.pfaId, 'PlatformDocument', document.id, 'CONFIRM', { status: 'PENDING_CONFIRMATION' }, { status: 'CONFIRMED' }, null)
          refreshPrecheck(document.pfaId, document.period)
          return toDetail(document)
        }),

      confirmBulk: (request) => respond(() => confirmMany(request.ids, 'Confirmare în bloc')),
      remove: (id) =>
        respond(() => {
          const index = db.documents.findIndex((document) => document.id === id)
          if (index < 0) throw notFound('Documentul')
          db.documents.splice(index, 1)
        }),
    },

    clients: {
      list: (period) =>
        respond(() => {
          requirePeriod(period)
          const inPeriod = new Set(pfasInPeriod(period).map((pfa) => pfa.id))
          return [...db.pfas]
            .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
            .map((pfa): ClientWorkspaceRow => {
              const client = clientOf(pfa)
              const row = inPeriod.has(pfa.id) ? overviewRow(pfa, period) : null
              return {
                pfaId: pfa.id,
                userId: client.userId,
                name: pfa.name,
                cui: pfa.cui,
                email: client.email,
                stage: pfa.engagement.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
                monthStatus: row?.status ?? null,
                reason: row?.blockingReasons[0] ?? null,
                declarations: row?.declarations ?? {},
                bankStatus: 'LINKED',
                unreadMessages: 0,
              }
            })
        }),
    },

    anaf: {
      connection: () => respond(() => anafState()),
      start: (returnPath) =>
        respond(() => {
          anafConnection = {
            configured: true,
            status: 'ACTIVE',
            connectedBy: 'Admin RIDElance',
            connectedAtUtc: nowIso(),
            accessExpiresAtUtc: new Date(Date.now() + 90 * 86_400_000).toISOString(),
            refreshExpiresAtUtc: new Date(Date.now() + 365 * 86_400_000).toISOString(),
            lastError: null,
          }
          return `${returnPath}${returnPath.includes('?') ? '&' : '?'}anaf=conectat`
        }),
      disconnect: () =>
        respond(() => {
          anafConnection = null
        }),
      forPfa: (pfaId) =>
        respond(() => ({ connection: anafState(), link: anafLinks[pfaId]?.link ?? null, messages: anafLinks[pfaId]?.messages ?? [] })),
      connectPfa: (pfaId) =>
        respond(() => {
          if (anafState().status !== 'ACTIVE') throw badRequest('NOT_CONNECTED', 'Contul ANAF nu e conectat. Conectează-l cu certificatul.')
          anafLinks[pfaId] = { link: { status: 'ACTIVE', enabledAtUtc: nowIso(), lastSyncAtUtc: nowIso(), lastError: null }, messages: mockEFactura(pfaId) }
        }),
      sync: (pfaId) =>
        respond(() => {
          const entry = anafLinks[pfaId]
          if (!entry || entry.link.status !== 'ACTIVE') throw badRequest('NOT_LINKED', 'Clientul nu e conectat la e-Factura.')
          entry.link.lastSyncAtUtc = nowIso()
          return { newMessages: 0, downloaded: 0 }
        }),
      disablePfa: (pfaId) =>
        respond(() => {
          const entry = anafLinks[pfaId]
          if (entry) entry.link.status = 'DISABLED'
        }),
      getFile: (messageId, kind) =>
        respond(() =>
          kind === 'xml' ? new Blob([`<Invoice id="${messageId}"/>`], { type: 'application/xml' }) : textPdf(`Factura ${messageId}`, ['e-Factura']),
        ),
      setRide: (pfaId, messageId, isRide) =>
        respond(() => {
          const message = anafLinks[pfaId]?.messages.find((item) => item.id === messageId)
          if (message) message.isRideInvoice = isRide
        }),
      importInvoices: (_pfaId, files) => respond(() => ({ added: files.length, duplicates: 0, rejected: 0 })),
    },

    spv: {
      forPfa: (pfaId) =>
        respond(() => ({ lastSyncAtUtc: nowIso(), messages: mockSpvMessages(pfaId), requests: spvRequests[pfaId] ?? [] })),
      queueRequest: (pfaId, type, parameters) =>
        respond(() => {
          spvRequests[pfaId] = [
            { id: nextId('spvreq'), type, parameters, status: 'QUEUED', createdAtUtc: nowIso(), sentAtUtc: null, error: null },
            ...(spvRequests[pfaId] ?? []),
          ]
        }),
      markRead: () => respond(() => undefined),
      getFile: (messageId) => respond(() => textPdf(`Document SPV ${messageId}`, ['ANAF'])),
      overview: () => respond(() => ({ keys: spvKeys, lastSuccessAtUtc: nowIso(), lastError: null, needsAttention: 0, queuedRequests: 0 })),
      createKey: (name) =>
        respond(() => {
          const key: SpvAgentKey = { id: nextId('spvkey'), name, prefix: 'rdl_spv_MOCK00', createdAtUtc: nowIso(), lastUsedAtUtc: null }
          spvKeys = [...spvKeys, key]
          return { key, secret: `rdl_spv_MOCK00${key.id}` }
        }),
      revokeKey: (keyId) =>
        respond(() => {
          spvKeys = spvKeys.filter((key) => key.id !== keyId)
        }),
    },

    vatRegistrations: {
      list: () => respond(() => [...vatList()].sort((a, b) => a.clientName.localeCompare(b.clientName, 'ro'))),
      forPfa: (pfaId) => respond(() => vatList().find((item) => item.pfaId === pfaId) ?? null),
      generate: (pfaId) =>
        respond(() => {
          const list = vatList()
          const existing = list.find((item) => item.pfaId === pfaId)
          if (existing && ['APPROVED', 'SUBMITTED', 'REGISTERED'].includes(existing.status)) {
            throw conflict('LOCKED', 'Cererea D700 e deja aprobată sau depusă; nu se mai regenerează.')
          }
          const fresh = newVatRequest(pfaId, 'GENERATED')
          if (existing) Object.assign(existing, { ...fresh, id: existing.id, createdAtUtc: existing.createdAtUtc })
          else list.push(fresh)
          return existing ?? fresh
        }),
      validate: (id) =>
        respond(() => {
          const request = vatRequest(id)
          Object.assign(request, { status: 'READY_FOR_REVIEW', hasPdf: true, errors: [], updatedAtUtc: nowIso() })
          return request
        }),
      transition: (id, to, note) =>
        respond(() => {
          const request = vatRequest(id)
          if (!VAT_FROM[to].includes(request.status)) throw conflict('WRONG_STATUS', 'Acțiunea nu e posibilă în starea curentă.')
          const reason = to === 'REJECTED' ? requireReason(note, 'Motivul respingerii') : null
          Object.assign(request, { status: to, rejectionReason: reason ?? request.rejectionReason, updatedAtUtc: nowIso() })
          return request
        }),
      registerCode: (id, { vatCode, validFrom, file }) =>
        respond(() => {
          const request = vatRequest(id)
          if (!['APPROVED', 'SUBMITTED'].includes(request.status)) throw conflict('WRONG_STATUS', 'Acțiunea nu e posibilă în starea curentă.')
          const code = vatCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
          if (!/^RO\d{2,10}$/.test(code)) throw badRequest('INVALID_VAT_CODE', 'Codul de TVA art. 317 trebuie să fie „RO” urmat de un cod fiscal valid.')
          Object.assign(request, {
            status: 'REGISTERED',
            vatCode: code,
            vatCodeValidFrom: requireDate(validFrom, 'Valabil de la'),
            hasCertificate: Boolean(file),
            updatedAtUtc: nowIso(),
          })
          return request
        }),
      getFile: (id, kind) =>
        respond(() => {
          const request = vatRequest(id)
          return kind === 'xml' ? new Blob([`<D700 cif="${request.cui ?? ''}"/>`], { type: 'application/xml' }) : textPdf(`D700 ${request.clientName}`, [`CUI ${request.cui ?? ''}`])
        }),
    },

    months: {
      getOverview: (period) =>
        respond(() => {
          requirePeriod(period)
          const rows = pfasInPeriod(period).map((pfa) => overviewRow(pfa, period))
          const count = (status: PfaMonthStatus) => rows.filter((row) => row.status === status).length
          return {
            period,
            stats: {
              total: rows.length,
              ready: count('READY'),
              needsReview: count('NEEDS_REVIEW'),
              missingDocuments: count('MISSING_DOCUMENTS'),
              notProcessed: count('NOT_PROCESSED'),
            },
            rows,
          }
        }),

      confirmCleanDocuments: (period) =>
        respond(() => {
          requirePeriod(period)
          const active = new Set(pfasInPeriod(period).map((pfa) => pfa.id))
          const ids = db.documents
            .filter((document) => document.period === period && active.has(document.pfaId))
            .filter((document) => {
              refreshReviewStatus(document)
              return document.status === 'PENDING_CONFIRMATION'
            })
            .map((document) => document.id)
          return confirmMany(ids, 'Confirmare în bloc a documentelor fără probleme')
        }),

      process: (period, pfaId) =>
        respond(() => {
          requirePeriod(period)
          return startJob(
            'PROCESS_PERIOD',
            pfasInPeriod(period).filter((pfa) => !pfaId || pfa.id === pfaId).map((pfa) => ({
              pfaId: pfa.id,
              pfaName: pfa.name,
              run: () => {
                db.documents
                  .filter((document) => document.pfaId === pfa.id && document.period === period && document.status === 'UPLOADED')
                  .forEach(extract)
                const status = runPrecheck(pfa, period)
                const reason = pfa.monthStatus[period].reasons[0]
                return { ok: true, message: reason ? `${MONTH_STATUS_MESSAGE[status]}: ${reason}` : MONTH_STATUS_MESSAGE[status] }
              },
            })),
          )
        }),

      generate: (period, pfaId) =>
        respond(() => {
          requirePeriod(period)
          const candidates = pfasInPeriod(period).filter(
            (pfa) =>
              (!pfaId || pfa.id === pfaId) &&
              monthStatusOf(pfa, period) === 'READY' && !db.declarations.some((item) => item.pfaId === pfa.id && item.period === period),
          )
          return startJob(
            'GENERATE_DECLARATIONS',
            candidates.map((pfa) => ({ pfaId: pfa.id, pfaName: pfa.name, run: () => generateFor(pfa, period) })),
          )
        }),

      validate: (period, pfaId) =>
        respond(() => {
          requirePeriod(period)
          const byPfa = new Map<string, MockDeclaration[]>()
          db.declarations
            .filter((declaration) => declaration.period === period && (!pfaId || declaration.pfaId === pfaId) && currentVersion(declaration).status === 'GENERATED')
            .forEach((declaration) => byPfa.set(declaration.pfaId, [...(byPfa.get(declaration.pfaId) ?? []), declaration]))
          return startJob(
            'VALIDATE_DECLARATIONS',
            [...byPfa.entries()].map(([pfaId, declarations]) => {
              const pfa = findPfa(pfaId)
              return {
                pfaId,
                pfaName: pfa.name,
                run: () => {
                  const failed = declarations.filter((declaration) => !validateVersion(pfa, declaration, currentVersion(declaration)))
                  return failed.length === 0
                    ? { ok: true, message: `Validate: ${declarations.map((item) => item.type).join(', ')}.` }
                    : { ok: false, message: `Validare picată: ${failed.map((item) => item.type).join(', ')}.` }
                },
              }
            }),
          )
        }),
    },

    jobs: {
      get: (jobId) =>
        respond(() => {
          const job = db.jobs[jobId]
          if (!job) throw notFound('Jobul')
          return job
        }),
      // Mock-ul nu construiește arhiva: întoarce lista de conținut, ca text.
      getFile: (jobId) =>
        respond(() => {
          const job = db.jobs[jobId]
          if (!job?.file) throw notFound('Fișierul jobului')
          const lines = [`${job.file.fileName} (simulat)`, '', ...job.results.map((item) => item.message)]
          return new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
        }),
    },

    declarations: {
      list: (pfaId, period) => respond(() => declarationSummaries(findPfa(pfaId), requirePeriod(period))),

      get: (id) =>
        respond(() => {
          const declaration = db.declarations.find((item) => item.id === id)
          if (!declaration) throw notFound('Declarația')
          return toDeclarationDetail(declaration)
        }),

      getBreakdown: (versionId) => respond(() => findDeclarationOfVersion(versionId).version.breakdown),

      getXml: (versionId) =>
        respond(() => {
          const { version } = findDeclarationOfVersion(versionId)
          if (!version.xml) throw notFound('XML-ul')
          return version.xml
        }),

      getPdf: (versionId) =>
        respond(() => {
          const { declaration, version } = findDeclarationOfVersion(versionId)
          if (!version.hasPdf) throw notFound('PDF-ul')
          const pfa = findPfa(declaration.pfaId)
          return textPdf(
            `${declaration.type} – ${pfa.name} – ${formatPeriod(declaration.period)} (v${version.versionNo})`,
            [
              `CUI ${pfa.cui}`,
              `De plată: ${formatLei(version.amount)}`,
              ...version.breakdown.lines.map((line) => `${line.sourceDocumentLabel}: ${line.explanation}`),
            ],
            'PDF simulat (mock) – nu e generat de DUKIntegrator.',
          )
        }),

      getValidation: (versionId) => respond(() => findDeclarationOfVersion(versionId).version.validation),

      transition: (versionId, request) =>
        respond(() => {
          const { declaration, version } = findDeclarationOfVersion(versionId)
          const pfa = findPfa(declaration.pfaId)
          ensureWritable(pfa)
          if (version.id !== currentVersion(declaration).id) {
            throw conflict('NOT_CURRENT_VERSION', 'Doar versiunea curentă își poate schimba statusul. Versiunile vechi rămân neschimbate.')
          }
          if (!isActionAllowed(version.status, request.action)) {
            throw conflict('INVALID_TRANSITION', `Acțiunea nu e permisă din statusul „${DECLARATION_STATUS[version.status].label}”.`)
          }
          const note = request.note?.trim() || null
          if (request.action === 'MARK_REJECTED') requireReason(note, 'Motivul respingerii')

          if (request.action === 'RECORD_INDEX') requireReason(note, 'Indexul de încărcare')

          if (request.action === 'VALIDATE' && isAnnual(declaration.type)) {
            // Anualele se depun manual: validarea e controlul datelor, fără XML.
            setStatus(pfa, declaration, version, 'VALIDATED', null)
            setStatus(pfa, declaration, version, 'READY_TO_SIGN', 'Depunere manuală (aplicația web ANAF / PDF)')
          } else if (request.action === 'VALIDATE') {
            validateVersion(pfa, declaration, version)
          } else if (request.action === 'REGENERATE' && isAnnual(declaration.type)) {
            setStatus(pfa, declaration, version, 'GENERATED', note)
          } else if (request.action === 'REGENERATE') {
            // Întâi calculul: dacă pre-check-ul blochează, versiunea rămâne neatinsă.
            applyCalculation(pfa, declaration, version)
            setStatus(pfa, declaration, version, 'GENERATED', note)
          } else {
            setStatus(pfa, declaration, version, DECLARATION_ACTION_TARGETS[request.action], note)
          }
          return toVersion(version)
        }),

      uploadReceipt: (versionId, request) =>
        respond(async () => {
          const { declaration, version } = findDeclarationOfVersion(versionId)
          const pfa = findPfa(declaration.pfaId)
          ensureWritable(pfa)
          if (version.status !== 'SUBMITTED' && version.status !== 'INDEX_RECEIVED') {
            throw conflict('INVALID_TRANSITION', 'Recipisa se încarcă doar pe o declarație depusă.')
          }
          version.receiptFile = await fileRefFrom(request.file, 'receipt')
          version.receiptNumber = request.receiptNumber?.trim() || null
          setStatus(pfa, declaration, version, 'ACCEPTED', version.receiptNumber ? `Recipisa nr. ${version.receiptNumber}` : null)
          return toVersion(version)
        }),

      createRectification: (declarationId, request) =>
        respond(() => {
          const declaration = db.declarations.find((item) => item.id === declarationId)
          if (!declaration) throw notFound('Declarația')
          const pfa = findPfa(declaration.pfaId)
          ensureWritable(pfa)
          const reason = requireReason(request.reason, 'Motivul rectificativei')
          if (currentVersion(declaration).status !== 'ACCEPTED') {
            throw conflict('INVALID_TRANSITION', 'Rectificativa se creează doar dintr-o versiune cu recipisă validă.')
          }
          const version = newVersion(declaration, 'RECTIFICATIVE', reason)
          if (isAnnual(declaration.type)) version.amount = currentVersion(declaration).amount
          else applyCalculation(pfa, declaration, version)
          declaration.versions.push(version)
          audit(pfa.id, 'DeclarationVersion', version.id, 'RECTIFICATION', null, { type: declaration.type, versionNo: version.versionNo, amount: version.amount }, reason)
          return toVersion(version)
        }),

      attention: () => respond(() => annualMock.attentionOf(db.pfas.map((pfa) => ({ id: pfa.id, name: pfa.name })))),
    },

    annual: {
      get: (pfaId, year) => respond(() => annualView(findPfa(pfaId), year)),
      generate: (pfaId, year) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const view = annualView(pfa, year)
          for (const row of [view.d207, view.d205, view.d212]) {
            if (!row || !row.ready || row.record) continue
            const declaration: MockDeclaration = { id: nextId('decl'), pfaId: pfa.id, period: String(year), type: row.type, versions: [] }
            const version = newVersion(declaration, 'INITIAL', null)
            version.amount = annualMock.amountOf(row)
            declaration.versions.push(version)
            db.declarations.push(declaration)
            audit(pfa.id, 'DeclarationVersion', version.id, 'GENERATE', null, { type: row.type, period: String(year), amount: version.amount }, null)
          }
          return annualView(pfa, year)
        }),
      saveAnswers: (pfaId, year, request) => respond(() => annualMock.saveAnnualAnswers(findPfa(pfaId).id, year, request)),
      listRentalContracts: (pfaId) => respond(() => annualMock.listContracts(findPfa(pfaId).id)),
      rentRules: () =>
        respond(() => [
          { id: 'rule-rent', legalBasis: 'Codul fiscal, Titlul IV (venituri din cedarea folosinței bunurilor), de confirmat', rate: 10, formula: 'WITHHOLD_ON_PAYMENT', confirmed: false, validFrom: '2016-01-01', validTo: null },
        ]),
      createRentalContract: (pfaId, request) =>
        respond(() => {
          if (!/^[1-9]\d{12}$/.test(request.ownerCnp)) throw badRequest('RENTAL_CONTRACT_CNP', 'CNP-ul proprietarului nu e valid.')
          return { id: annualMock.createContract(findPfa(pfaId).id, request).id }
        }),
      addRentPayment: (contractId, request) =>
        respond(() => {
          annualMock.addRentPayment(contractId, request.paymentDate, request.grossAmount)
          return { id: contractId }
        }),
      getC801: (pfaId) => respond(() => annualMock.c801Of(findPfa(pfaId).id, findPfa(pfaId).cui)),
      updateC801: (pfaId, request) =>
        respond(() => {
          try {
            return annualMock.updateC801(findPfa(pfaId).id, findPfa(pfaId).cui, request)
          } catch (error) {
            throw badRequest('C801', (error as Error).message)
          }
        }),
      listNonResidentDecisions: (pfaId, status) => respond(() => annualMock.listDecisions(findPfa(pfaId).id, status)),
      confirmNonResidentDecision: (id, reason) => respond(() => annualMock.confirmDecision(id, requireReason(reason, 'Motivul confirmării'))),
    },

    rules: {
      suppliers: {
        ...ruleResource<SupplierTaxProfile>({
          items: () => db.suppliers,
          prefix: 'supplier',
          entity: 'SupplierTaxProfile',
          keyOf: (item) => item.vatId,
          describeKey: (item) => `${item.supplierName} (${item.vatId})`,
        }),
        remove: (id) =>
          respond(() => {
            const index = db.suppliers.findIndex((item) => item.id === id)
            if (index < 0) throw notFound('Furnizorul')
            db.suppliers.splice(index, 1)
          }),
      },
      vatRates: ruleResource<VatRate>({
        items: () => db.vatRates,
        prefix: 'vat',
        entity: 'VatRate',
        keyOf: () => 'VAT',
        describeKey: () => 'cota de TVA',
      }),
      d100: ruleResource<D100Rule>({
        items: () => db.d100Rules,
        prefix: 'd100',
        entity: 'D100Rule',
        keyOf: (item) => item.code,
        describeKey: (item) => item.code,
      }),
      anafSchemas: ruleResource<AnafDeclarationSchema>({
        items: () => db.anafSchemas,
        prefix: 'schema',
        entity: 'AnafDeclarationSchema',
        keyOf: (item) => item.declarationType,
        describeKey: (item) => `schema ${item.declarationType}`,
      }),
      expenseCategories: ruleResource<ExpenseCategoryRule>({
        items: () => db.expenseCategories,
        prefix: 'category',
        entity: 'ExpenseCategoryRule',
        keyOf: (item) => item.category,
        describeKey: (item) => `categoria ${item.label}`,
      }),
      getExchangeRate: (query) =>
        respond(
          () =>
            db.exchangeRates
              .filter((rate) => rate.currency === query.currency && rate.date <= query.date)
              .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
        ),
    },

    ledger: {
      list: (pfaId, query) =>
        respond(() => {
          findPfa(pfaId)
          const page = Math.max(1, query?.page ?? 1)
          const pageSize = Math.min(200, Math.max(1, query?.pageSize ?? 25))
          const items = db.ledger
            .filter((entry) => entry.pfaId === pfaId)
            .filter((entry) => !query?.from || entry.date >= query.from)
            .filter((entry) => !query?.to || entry.date <= query.to)
            .filter((entry) => !query?.status || entry.status === query.status)
            .filter((entry) => !query?.type || entry.transactionType === query.type)
            .filter((entry) => !query?.source || entry.source === query.source)
            .filter((entry) => !query?.view || ledgerView(entry) === query.view)
            .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
          return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: items.length }
        }),

      openDocuments: (pfaId) =>
        respond(() => {
          findPfa(pfaId)
          const documents: OpenExpenseDocument[] = [...mockExpenseDocuments.entries()]
            .filter(([, document]) => document.pfaId === pfaId && !document.confirmed)
            .map(([id, document]) => ({
              kind: 'DOCUMENT',
              id,
              sourceId: document.documentId,
              date: document.date,
              number: null,
              supplier: document.merchant,
              amount: document.total,
            }))
          const invoices: OpenExpenseDocument[] = (anafLinks[pfaId]?.messages ?? [])
            .filter((message) => message.kind === 'RECEIVED' && !message.isRideInvoice && message.paymentStatus !== 'PAID' && (message.totalAmount ?? 0) > 0)
            .map((message) => ({
              kind: 'E_FACTURA',
              id: message.id,
              sourceId: message.id,
              date: message.issueDate,
              number: message.invoiceNumber,
              supplier: message.supplierName,
              amount: round2((message.totalAmount ?? 0) - message.paidAmount),
            }))
          return [...documents, ...invoices]
        }),

      // Datele mock nu semnalează duplicate.
      removeDuplicateDocument: () => respond(async () => { throw conflict('NOT_A_DUPLICATE', 'Nu mai apare ca duplicat. Reîncarcă pagina.') }),
      removeDuplicateEntry: () => respond(async () => { throw conflict('NOT_A_DUPLICATE', 'Nu mai apare ca duplicat. Reîncarcă pagina.') }),

      update: (id, request) =>
        respond(() => {
          const entry = findLedgerEntry(id)
          ensureWritable(findPfa(entry.pfaId))
          const reason = requireReason(request.reason, 'Motivul modificării')
          ensurePeriodOpen(entry.pfaId, entry.accountingPeriod)
          if (request.fields.date) ensurePeriodOpen(entry.pfaId, periodOf(requireDate(request.fields.date, 'Data')))
          const updated = applyLedgerChange(entry, request.fields)
          replaceLedgerEntry(updated)
          audit(entry.pfaId, 'LedgerEntry', id, 'UPDATE', entry, updated, reason)
          return updated
        }),

      verify: (id) =>
        respond(() => {
          const entry = findLedgerEntry(id)
          ensureWritable(findPfa(entry.pfaId))
          ensurePeriodOpen(entry.pfaId, entry.accountingPeriod)
          if (entry.transactionType === 'EXPENSE' && !entry.category) {
            throw conflict('CATEGORY_REQUIRED', 'Alege categoria cheltuielii înainte de verificare.')
          }
          const updated = { ...entry, status: 'VERIFIED' as const, rowVersion: String(Number(entry.rowVersion) + 1) }
          replaceLedgerEntry(updated)
          audit(entry.pfaId, 'LedgerEntry', id, 'VERIFY', { status: entry.status }, { status: 'VERIFIED' }, null)
          return updated
        }),

      associateD301Payment: (pfaId, id, request) =>
        respond(() => {
          const entry = findLedgerEntry(id)
          const { declaration, version } = findDeclarationOfVersion(request.versionId)
          ensureWritable(findPfa(pfaId))
          ensurePeriodOpen(pfaId, entry.accountingPeriod)
          const reason = requireReason(request.reason)
          if (entry.pfaId !== pfaId || declaration.pfaId !== pfaId || declaration.type !== 'D301' ||
            currentVersion(declaration).id !== version.id || !version.hasPdf || version.status === 'REJECTED' ||
            !request.confirmNonRecoverable || entry.source !== 'BANK' || entry.closedPeriodFlag ||
            entry.settlementGroupId || entry.stornoOfEntryId || entry.amount >= 0 || entry.paymentMethod !== 'BANK' ||
            entry.currency !== 'RON' || entry.personalAmount || !['TAX', 'OTHER', 'EXPENSE'].includes(entry.transactionType)) {
            throw badRequest('D301_PAYMENT', 'Alege o plată bancară și versiunea curentă D301 din același dosar; confirmă TVA-ul nerecuperabil.')
          }
          const docId = `d301-pdf-${version.id}`
          if (entry.sourceDocumentId && entry.sourceDocumentId !== docId) throw conflict('D301_PAYMENT', 'Plata are deja alt document justificativ.')
          const docs = declaration.versions.map((item) => `d301-pdf-${item.id}`)
          const paid = Math.abs(entry.amount) - db.ledger.filter((item) => item.pfaId === pfaId && item.id !== id &&
            item.category === 'NON_RECOVERABLE_VAT' && item.sourceDocumentId && docs.includes(item.sourceDocumentId) && !item.closedPeriodFlag)
            .reduce((sum, item) => sum + item.amount, 0)
          if (paid > Math.round(version.amount)) throw conflict('D301_PAYMENT', 'Plățile asociate depășesc suma D301.')
          const updated = withDeductibility({ ...entry, transactionType: 'EXPENSE', category: 'NON_RECOVERABLE_VAT',
            sourceDocumentId: docId, description: `TVA nerecuperabil achitat la ANAF, D301 ${declaration.period} v${version.versionNo}`,
            proposedClassification: null, reconciliationStatus: 'MATCHED', status: 'VERIFIED',
            rowVersion: String(Number(entry.rowVersion) + 1) })
          replaceLedgerEntry(updated)
          audit(pfaId, 'LedgerEntry', id, 'ASSOCIATE_D301_PAYMENT', entry, updated, reason)
          return updated
        }),

      import: (pfaId) => respond(() => {
        ensureWritable(findPfa(pfaId))
        return [{ source: 'BANK', created: 0, updated: 0, notes: ['Mod demonstrativ: sincronizarea surselor externe este disponibilă pe API-ul real.'] }]
      }),

      createManual: (pfaId, request) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const reason = requireReason(request.reason)
          const date = requireDate(request.date, 'Data')
          ensurePeriodOpen(pfaId, periodOf(date))
          if (!request.description.trim()) throw badRequest('DESCRIPTION_REQUIRED', 'Descrierea e obligatorie.')
          const entry = withDeductibility({
            id: nextId('led'),
            pfaId,
            date,
            documentLabel: request.documentLabel.trim() || 'Notă contabilă',
            sourceDocumentId: null,
            source: 'MANUAL',
            externalId: null,
            counterparty: request.counterparty,
            description: request.description.trim(),
            transactionType: request.transactionType,
            paymentMethod: request.paymentMethod,
            amount: request.amount,
            currency: 'RON',
            category: request.category,
            vehicleRelated: false,
            deductibilityType: null,
            deductiblePercent: null,
            deductibleAmount: null,
            deductibilityRule: null,
            status: 'VERIFIED',
            accountingPeriod: periodOf(date),
            closedPeriodFlag: false,
            reconciliationStatus: 'MATCHED' as const,
            settlementGroupId: null,
            eFacturaMessageId: null,
            documentDate: null,
            personalAmount: 0,
            rowVersion: '1',
          })
          db.ledger.push(entry)
          audit(pfaId, 'LedgerEntry', entry.id, 'CREATE_MANUAL', null, entry, reason)
          return entry
        }),

      uploadExpenseDocument: (pfaId, file) =>
        respond(async () => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const stored = await fileRefFrom(file, 'expdoc')
          const proposedMatch =
            db.ledger
              .filter(
                (entry) =>
                  entry.pfaId === pfaId &&
                  entry.transactionType === 'EXPENSE' &&
                  entry.paymentMethod === 'BANK' &&
                  !entry.sourceDocumentId &&
                  !isPeriodClosed(pfaId, entry.accountingPeriod),
              )
              .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
          audit(pfaId, 'ExpenseDocument', stored.id, 'UPLOAD', null, { fileName: stored.fileName }, null)
          const total = proposedMatch ? Math.abs(proposedMatch.amount) : null
          mockExpenseDocuments.set(stored.id, { pfaId, documentId: stored.id, total, date: proposedMatch?.date ?? null, merchant: proposedMatch?.counterparty ?? null })
          return {
            documentId: stored.id,
            expenseDocumentId: stored.id,
            extracted: {
              merchant: proposedMatch?.counterparty ?? null,
              merchantCui: null,
              date: proposedMatch?.date ?? null,
              total,
              items: proposedMatch ? [proposedMatch.description] : [],
              number: null,
              beneficiaryCui: null,
              lines: proposedMatch ? [{ name: proposedMatch.description, amount: total, personal: false }] : [],
            },
            proposedMatch,
            suggestedPersonalAmount: 0,
          }
        }),

      confirmExpenseDocument: (pfaId, expenseDocumentId, request) =>
        respond(async () => {
          const document = mockExpenseDocuments.get(expenseDocumentId)
          if (!document || document.pfaId !== pfaId) throw conflict('EXPENSE_DOCUMENT_NOT_FOUND', 'Documentul de cheltuială nu există.')
          if (document.confirmed) throw conflict('EXPENSE_DOCUMENT_CONFIRMED', 'Documentul e deja confirmat.')
          const total = document.total ?? request.total ?? null
          const date = document.date ?? request.date ?? null
          if (!total || !date) throw badRequest('EXPENSE_DOCUMENT_UNREAD', 'Completează data și totalul documentului.')
          if (request.payment === 'BANK') {
            const entry = db.ledger.find((item) => item.id === request.ledgerEntryId)
            if (!entry) throw conflict('LEDGER_ENTRY_NOT_FOUND', 'Înregistrarea nu există.')
            entry.sourceDocumentId = document.documentId
            entry.personalAmount = request.personalAmount ?? 0
            entry.reconciliationStatus = 'MATCHED'
            document.confirmed = true
            return entry
          }
          const entry = await api.ledger.createManual(pfaId, {
            date,
            documentLabel: 'Bon fiscal',
            counterparty: document.merchant,
            description: document.merchant ? `Cheltuială ${document.merchant}` : 'Cheltuială',
            transactionType: 'EXPENSE',
            paymentMethod: request.payment === 'CASH' ? 'CASH' : 'MANUAL',
            amount: -total,
            category: request.category,
            reason: 'Plata documentului, aleasă de admin.',
          })
          entry.source = 'UPLOAD'
          entry.sourceDocumentId = document.documentId
          document.confirmed = true
          return entry
        }),

      matchProposals: () => respond(async () => []),
      acceptMatch: () => respond(async () => { throw conflict('MATCH_PROPOSAL_NOT_FOUND', 'Propunerea nu există.') }),
      rejectMatch: () => respond(async () => undefined),

      uploadZReport: (pfaId, file) =>
        respond(async () => {
          const pfa = findPfa(pfaId)
          ensureWritable(pfa)
          const date = todayIso()
          if (pfa.cash.status !== 'ACTIVE' || !pfa.cash.activationDate || pfa.cash.activationDate > date) {
            throw conflict('CASH_NOT_ACTIVE', 'Rapoartele Z se pot încărca doar cu casa de marcat activă la data raportului.')
          }
          ensurePeriodOpen(pfaId, periodOf(date))
          const stored = await fileRefFrom(file, 'zreport')
          const lastNumber = Math.max(
            0,
            ...db.ledger
              .filter((entry) => entry.pfaId === pfaId && entry.source === 'CASH_Z')
              .map((entry) => Number(/(\d+)$/.exec(entry.documentLabel)?.[1] ?? 0)),
          )
          const zNumber = String(lastNumber + 1)
          const total = 250 + ((lastNumber * 37) % 200)
          const entry = withDeductibility({
            id: nextId('led'),
            pfaId,
            date,
            documentLabel: `Raport Z nr. ${zNumber}`,
            sourceDocumentId: stored.id,
            source: 'CASH_Z',
            externalId: `CASH_Z-${zNumber}`,
            counterparty: null,
            description: `Încasări numerar, raport Z nr. ${zNumber}`,
            transactionType: 'INCOME',
            paymentMethod: 'CASH',
            amount: total,
            currency: 'RON',
            category: null,
            vehicleRelated: false,
            deductibilityType: null,
            deductiblePercent: null,
            deductibleAmount: null,
            deductibilityRule: null,
            // Utilizatorul confirmă câmpurile extrase prin „Verifică”.
            status: 'NEEDS_REVIEW',
            accountingPeriod: periodOf(date),
            closedPeriodFlag: false,
            reconciliationStatus: 'MATCHED' as const,
            settlementGroupId: null,
            eFacturaMessageId: null,
            documentDate: null,
            personalAmount: 0,
            rowVersion: '1',
          })
          db.ledger.push(entry)
          audit(pfaId, 'ZReport', stored.id, 'UPLOAD', null, { date, zNumber, total }, null)
          return { extracted: { date, zNumber, total }, ledgerEntry: entry }
        }),
    },

    assets: {
      list: (pfaId, asOf) =>
        respond(() => {
          findPfa(pfaId)
          return db.assets
            .filter((asset) => asset.pfaId === pfaId)
            .map((asset) => assetAt(asset, asOf ?? todayIso()))
            .sort((a, b) => a.inventoryNumber.localeCompare(b.inventoryNumber))
        }),

      get: (pfaId, id) =>
        respond(() => {
          const asset = findAsset(pfaId, id)
          return { asset: assetAt(asset, todayIso()), lines: depreciationPlan(asset) }
        }),

      candidates: (pfaId) =>
        respond(() => {
          findPfa(pfaId)
          return candidates(db, pfaId)
        }),

      decide: (pfaId, ledgerEntryId, decision, name, reason) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          const entry = findLedgerEntry(ledgerEntryId)
          const review = reviewOf(db, entry)
          if (entry.pfaId !== pfaId || !(review === 'PENDING' || review === 'NONE') || entry.transactionType !== 'EXPENSE') {
            throw conflict('FIXED_ASSET_DECIDED', 'Plata nu e o achiziție de clasificat.')
          }
          db.fixedAssetDecisions[entry.id] = decision
          audit(pfaId, 'LedgerEntry', entry.id, 'FIXED_ASSET_DECISION', { review }, { review: decision }, reason)
          if (decision === 'EXPENSE') return null
          const kind = decision === 'FIXED_ASSET' ? 'FIXED_ASSET' : 'INVENTORY_OBJECT'
          const value = Math.abs(entry.amount) - (entry.personalAmount ?? 0)
          const asset: Asset = {
            id: nextId('asset'),
            pfaId,
            inventoryNumber: nextInventoryNumber(db, pfaId, kind),
            name: name?.trim() || entry.description,
            kind,
            status: 'PENDING_CLASSIFICATION',
            acquisitionEntryId: entry.id,
            documentRef: entry.documentLabel,
            supplierName: entry.counterparty,
            entryDate: entry.documentDate ?? entry.date,
            inServiceDate: null,
            entryValue: value,
            depreciationClassCode: null,
            normalLifeMonths: null,
            method: 'Linear',
            disposalDate: null,
            disposalReason: null,
            document: null,
            monthlyDepreciation: null,
            isPassengerCar: false,
            monthlyDeductionCap: null,
            monthlyDeductible: null,
            asOf: todayIso(),
            accumulated: 0,
            remaining: value,
          }
          db.assets.push(asset)
          return assetAt(asset, todayIso())
        }),

      create: (pfaId, request) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          if (!request.name.trim() || !request.documentRef.trim() || !(request.entryValue > 0)) {
            throw badRequest('ASSET_INVALID', 'Denumirea și documentul sunt obligatorii, iar valoarea de intrare trebuie să fie pozitivă.')
          }
          const asset: Asset = {
            id: nextId('asset'),
            pfaId,
            inventoryNumber: nextInventoryNumber(db, pfaId, request.kind),
            name: request.name.trim(),
            kind: request.kind,
            status: 'PENDING_CLASSIFICATION',
            acquisitionEntryId: null,
            documentRef: request.documentRef.trim(),
            supplierName: request.supplierName,
            entryDate: requireDate(request.entryDate, 'Data intrării'),
            inServiceDate: null,
            entryValue: round2(request.entryValue),
            depreciationClassCode: null,
            normalLifeMonths: null,
            method: 'Linear',
            disposalDate: null,
            disposalReason: null,
            document: null,
            monthlyDepreciation: null,
            isPassengerCar: false,
            monthlyDeductionCap: null,
            monthlyDeductible: null,
            asOf: todayIso(),
            accumulated: 0,
            remaining: round2(request.entryValue),
          }
          db.assets.push(asset)
          audit(pfaId, 'PfaAsset', asset.id, 'CREATE', null, asset, request.reason)
          return assetAt(asset, todayIso())
        }),

      classify: (pfaId, id, request) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          const asset = findAsset(pfaId, id)
          if (!request.name.trim() || !request.documentRef.trim()) throw badRequest('ASSET_INVALID', 'Denumirea și documentul sunt obligatorii.')
          if (request.normalLifeMonths !== null && (request.normalLifeMonths < 12 || request.normalLifeMonths > 600)) {
            throw badRequest('ASSET_INVALID', 'Durata normală de funcționare e în luni, între 12 și 600.')
          }
          const isCar = asset.kind === 'FIXED_ASSET' && request.isPassengerCar
          if (isCar && request.normalLifeMonths !== null && (request.normalLifeMonths < 48 || request.normalLifeMonths > 72)) {
            throw badRequest('ASSET_INVALID', 'Un autoturism se amortizează în 48–72 de luni (4–6 ani, HG 2139/2004).')
          }
          if (request.monthlyDeductionCap !== null && (request.monthlyDeductionCap <= 0 || asset.kind !== 'FIXED_ASSET')) {
            throw badRequest('ASSET_INVALID', 'Plafonul deductibil lunar e o sumă pozitivă și se pune doar la un mijloc fix.')
          }
          if (request.inServiceDate && request.inServiceDate < asset.entryDate) throw badRequest('ASSET_INVALID', 'Punerea în funcțiune nu poate fi înainte de data intrării.')
          const updated: Asset = {
            ...asset,
            name: request.name.trim(),
            documentRef: request.documentRef.trim(),
            supplierName: request.supplierName,
            inServiceDate: request.inServiceDate,
            depreciationClassCode: request.depreciationClassCode?.trim() || (isCar ? '2.3.2.1.1' : null),
            normalLifeMonths: asset.kind === 'FIXED_ASSET' ? request.normalLifeMonths : null,
            isPassengerCar: isCar,
            monthlyDeductionCap: request.monthlyDeductionCap,
          }
          if (updated.status !== 'DISPOSED') updated.status = isComplete(updated) ? 'ACTIVE' : 'PENDING_CLASSIFICATION'
          db.assets = db.assets.map((candidate) => (candidate.id === id ? updated : candidate))
          audit(pfaId, 'PfaAsset', id, 'CLASSIFY', asset, updated, request.reason)
          return assetAt(updated, todayIso())
        }),

      dispose: (pfaId, id, date, reason) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          const asset = findAsset(pfaId, id)
          if (asset.status === 'DISPOSED') throw conflict('ASSET_DISPOSED', 'Activul e deja ieșit din gestiune.')
          const disposal = requireDate(date, 'Data ieșirii')
          if (disposal < asset.entryDate) throw badRequest('ASSET_INVALID', 'Ieșirea din gestiune nu poate fi înainte de data intrării.')
          const updated: Asset = { ...asset, status: 'DISPOSED', disposalDate: disposal, disposalReason: requireReason(reason) }
          db.assets = db.assets.map((candidate) => (candidate.id === id ? updated : candidate))
          audit(pfaId, 'PfaAsset', id, 'DISPOSE', null, { disposalDate: disposal }, reason)
          return assetAt(updated, todayIso())
        }),

      exportSheet: (pfaId, id, format) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const asset = findAsset(pfaId, id)
          return exportRows(
            `Fișa mijlocului fix ${asset.inventoryNumber} – ${asset.name} – ${pfa.name} (CUI ${pfa.cui})`,
            format,
            ['Luna', 'Amortizare lunară', 'Amortizare cumulată', 'Valoare rămasă'],
            depreciationPlan(asset).map((line) => [`${String(line.month).padStart(2, '0')}.${line.year}`, formatAmount(line.amount), formatAmount(line.accumulated), formatAmount(line.remaining)]),
          )
        }),

      exportList: (pfaId, asOf, format) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          return exportRows(
            `Lista activelor la ${formatDate(asOf)} – ${pfa.name} (CUI ${pfa.cui})`,
            format,
            ['Nr. inventar', 'Denumire', 'Data intrării', 'Valoare de intrare', 'Amortizare cumulată', 'Valoare rămasă'],
            db.assets
              .filter((asset) => asset.pfaId === pfaId && asset.entryDate <= asOf)
              .map((asset) => assetAt(asset, asOf))
              .map((asset) => [asset.inventoryNumber, asset.name, formatDate(asset.entryDate), formatAmount(asset.entryValue), formatAmount(asset.accumulated), formatAmount(asset.remaining)]),
          )
        }),
    },

    registers: {
      status: (pfaId, year) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const ref = refView(pfa, year)
          const exceptions = db.ledger.filter(
            (entry) =>
              entry.pfaId === pfaId &&
              entry.date.startsWith(String(year)) &&
              (entry.reconciliationStatus === 'UNMATCHED' || entry.reconciliationStatus === 'NEEDS_REVIEW' || entry.transactionType === 'PLATFORM_SETTLEMENT'),
          ).length +
            // Documentele încărcate care își așteaptă plata: „Cum a fost plătit?”.
            [...mockExpenseDocuments.values()].filter(
              (document) => document.pfaId === pfaId && !document.confirmed && (document.date ?? todayIso()).startsWith(String(year)),
            ).length
          const openCount = db.inventoryCounts.filter((count) => count.pfaId === pfaId && count.status !== 'FINAL').sort((a, b) => b.date.localeCompare(a.date))[0]
          const net = ref.rows[ref.rows.length - 1]
          const unclassified = db.ledger.filter(
            (entry) => entry.pfaId === pfaId && entry.date.startsWith(String(year)) && !entry.stornoOfEntryId && !entry.closedPeriodFlag && entry.reconciliationStatus === 'NEEDS_REVIEW',
          ).length
          return {
            pfaId,
            year,
            unclassified,
            rjipOk: exceptions === 0,
            rjipExceptions: exceptions,
            refStatus: ref.status,
            refNet: net.calculationElement === 'Pierdere netă anuală' ? -net.value : net.value,
            inventory: openCount?.status ?? null,
            inventoryCountId: openCount?.id ?? null,
            assetsInClassification: candidates(db, pfaId).length + db.assets.filter((asset) => asset.pfaId === pfaId && asset.status === 'PENDING_CLASSIFICATION').length,
            yearStatus: yearOf(pfa, year).status,
          }
        }),

      exceptions: (pfaId, year) =>
        respond(() => {
          findPfa(pfaId)
          const groups = bankMock.exceptionGroups(
            db.ledger.filter((entry) => entry.pfaId === pfaId && entry.date.startsWith(String(year))),
            anafLinks[pfaId]?.messages ?? [],
          )
          // „Cum a fost plătit?”: documentele încărcate, neconfirmate, cu plățile din bancă de aceeași sumă.
          const unpaid = [...mockExpenseDocuments.entries()]
            .filter(([, document]) => document.pfaId === pfaId && !document.confirmed && (document.date ?? todayIso()).startsWith(String(year)))
            .map(([id, document]) => {
              const merchant = document.merchant ?? 'comerciant necitit'
              const payments = db.ledger
                .filter(
                  (entry) =>
                    entry.pfaId === pfaId && entry.source === 'BANK' && entry.transactionType === 'EXPENSE' && !entry.sourceDocumentId &&
                    document.total !== null && entry.amount === -document.total,
                )
                .map((entry) => ({ ledgerEntryId: entry.id, date: entry.date, counterparty: entry.counterparty, amount: entry.amount }))
              let reason = `Bonul de la ${merchant} n-are plată în extras. Cum a fost plătit?`
              if (!document.total || !document.date) reason = 'Documentul nu s-a putut citi complet: completează data și totalul, apoi alege cum a fost plătit.'
              else if (payments.length > 0) reason = `Bonul de la ${merchant} n-are plata la același comerciant. E una dintre plățile de mai jos?`
              return {
                ledgerEntryId: id,
                date: document.date ?? todayIso(),
                amount: -(document.total ?? 0),
                bankDetails: merchant,
                proposal: null,
                options: [],
                canApplyToSimilar: false,
                reason,
                expenseDocumentId: id,
                payments,
              }
            })
          if (unpaid.length > 0) groups.push({ kind: 'PAYMENT_UNKNOWN', label: 'Cum a fost plătit?', items: unpaid })
          return { pfaId, year, total: groups.reduce((sum, group) => sum + group.items.length, 0), groups }
        }),

      linkDocument: (ledgerEntryId) =>
        respond(() => {
          const entry = db.ledger.find((item) => item.id === ledgerEntryId)
          if (!entry) throw notFound('Înregistrarea')
          throw badRequest('DOCUMENT_LINK_NOT_A_MATCH', 'Bonul nu se potrivește cu plata.')
        }),

      linkInvoice: (ledgerEntryId, eFacturaMessageId) =>
        respond(() => {
          const entry = db.ledger.find((item) => item.id === ledgerEntryId)
          if (!entry) throw notFound('Înregistrarea')
          const invoice = anafLinks[entry.pfaId]?.messages.find((message) => message.id === eFacturaMessageId)
          if (!invoice || !bankMock.invoiceChoices(entry, [invoice]).length) {
            throw badRequest('INVOICE_LINK_NOT_OPEN', 'Factura nu e o factură primită cu rest de plată.')
          }
          const due = (invoice.totalAmount ?? 0) - invoice.paidAmount
          entry.eFacturaMessageId = invoice.id
          entry.reconciliationStatus = -entry.amount < due ? 'PARTIAL' : 'MATCHED'
          entry.description = `Plata facturii ${invoice.invoiceNumber ?? ''} ${invoice.supplierName ?? ''}`.trim()
          invoice.paidAmount += -entry.amount
          invoice.paymentStatus = invoice.paidAmount >= (invoice.totalAmount ?? 0) ? 'PAID' : 'PARTIALLY_PAID'
          audit(entry.pfaId, 'LedgerEntry', entry.id, 'LINK_INVOICE', null, { eFacturaMessageId }, 'Factura aleasă de admin.')
          return entry
        }),

      sourceFile: () => respond(() => new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' })),

      classify: (ledgerEntryId, request) =>
        respond(() => {
          const entry = db.ledger.find((item) => item.id === ledgerEntryId)
          if (!entry) throw notFound('Înregistrarea')
          if (entry.source !== 'BANK') throw badRequest('CLASSIFY_NOT_BANK', 'Se clasifică doar tranzacțiile importate din bancă.')
          if (entry.closedPeriodFlag || entry.status === 'LOCKED') throw conflict('CLASSIFY_LOCKED', 'Înregistrarea e într-o lună închisă; corecția se face prin stornare.')
          if (!bankMock.fits(request.classification, entry.amount)) {
            throw badRequest('CLASSIFY_DIRECTION', 'Clasificarea nu se potrivește cu sensul tranzacției (încasare sau plată).')
          }
          bankMock.applyClassification(entry, request.classification)
          audit(entry.pfaId, 'LedgerEntry', entry.id, 'CLASSIFY', null, { classification: request.classification }, null)
          let classified = 1
          if (request.applyToSimilar) {
            const key = bankMock.nameKey(entry)
            db.ledger
              .filter(
                (other) =>
                  other.id !== entry.id && other.pfaId === entry.pfaId && other.source === 'BANK' && !other.closedPeriodFlag && other.status !== 'LOCKED' &&
                  !other.stornoOfEntryId && (other.amount > 0) === (entry.amount > 0) && bankMock.nameKey(other) === key &&
                  (other.reconciliationStatus === 'NEEDS_REVIEW' || other.reconciliationStatus === 'UNMATCHED'),
              )
              .forEach((other) => {
                bankMock.applyClassification(other, request.classification)
                classified += 1
              })
          }
          return { classified, ruleId: request.applyToSimilar ? nextId('rule') : null }
        }),

      getRjip: (pfaId, range) =>
        respond(() => {
          findPfa(pfaId)
          const categoryLabel = (category: string) => db.expenseCategories.find((rule) => rule.category === category)?.label
          const rows = ledgerInRange(pfaId, range.from, range.to).map((entry) => {
            const value = Math.abs(entry.amount)
            const incoming = entry.amount > 0
            const cash = entry.paymentMethod === 'CASH'
            return {
              ledgerEntryId: entry.id,
              date: entry.date,
              // Felul și numărul: la bancă extrasul cu referința tranzacției; justificativul trece în explicații.
              document: cash ? entry.documentLabel : bankMock.bankDocument(entry),
              operation: bankMock.explain(entry, categoryLabel),
              cashIn: cash && incoming ? value : 0,
              cashOut: cash && !incoming ? value : 0,
              bankIn: !cash && incoming ? value : 0,
              bankOut: !cash && !incoming ? value : 0,
              exception: bankMock.exceptionOf(entry),
              bankDetails: entry.source === 'BANK' ? [entry.counterparty, entry.description].filter(Boolean).join(' · ') : null,
              proposal: entry.proposedClassification ?? null,
              source: entry.eFacturaMessageId
                ? { kind: 'E_FACTURA' as const, id: entry.eFacturaMessageId }
                : entry.sourceDocumentId
                  ? { kind: 'DOCUMENT' as const, id: entry.sourceDocumentId }
                  : null,
            }
          })
          const counters = new Map<string, number>()
          rows.sort((a, b) => a.date.localeCompare(b.date))
          const numbered = rows.map((row) => {
            const period = periodOf(row.date)
            const no = (counters.get(period) ?? 0) + 1
            counters.set(period, no)
            return { ...row, no }
          })
          rows.splice(0, rows.length, ...numbered)
          const totals = new Map<Period, { cashIn: number; cashOut: number; bankIn: number; bankOut: number }>()
          rows.forEach((row) => {
            const period = periodOf(row.date)
            const total = totals.get(period) ?? { cashIn: 0, cashOut: 0, bankIn: 0, bankOut: 0 }
            totals.set(period, {
              cashIn: round2(total.cashIn + row.cashIn),
              cashOut: round2(total.cashOut + row.cashOut),
              bankIn: round2(total.bankIn + row.bankIn),
              bankOut: round2(total.bankOut + row.bankOut),
            })
          })
          return {
            pfaId,
            from: range.from,
            to: range.to,
            rows,
            monthTotals: [...totals.entries()].map(([period, total]) => ({ period, ...total })),
          }
        }),

      exportRjip: (pfaId, range, format) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const rows = ledgerInRange(pfaId, range.from, range.to).map((entry) => {
            const value = formatAmount(Math.abs(entry.amount))
            const cash = entry.paymentMethod === 'CASH'
            const incoming = entry.amount > 0
            return [
              formatDate(entry.date),
              entry.documentLabel,
              entry.description,
              cash && incoming ? value : '',
              !cash && incoming ? value : '',
              cash && !incoming ? value : '',
              !cash && !incoming ? value : '',
            ]
          })
          return exportRows(
            `Registru-jurnal de încasări și plăți – ${pfa.name} (CUI ${pfa.cui}) – ${formatDate(range.from)}–${formatDate(range.to)}`,
            format,
            ['Data operațiunii', 'Documentul (fel, număr)', 'Explicații', 'Încasări numerar', 'Încasări bancă', 'Plăți numerar', 'Plăți bancă'],
            rows,
          )
        }),

      getRef: (pfaId, year) => respond(() => refView(findPfa(pfaId), year)),

      exportRef: (pfaId, year, format, asOf) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const view = refView(pfa, year, asOf)
          const status = view.status === 'INTERMEDIATE' ? `situație intermediară la ${formatDate(view.asOf)}` : view.status === 'FINAL' ? 'final' : 'calcul curent'
          return exportRows(
            `Registrul de evidență fiscală ${year} – ${pfa.name} (CUI ${pfa.cui}) – ${status}`,
            format,
            ['An', 'Rectificare', 'Categoria venitului', 'Element de calcul', 'Valoare'],
            view.rows.map((row) => [row.year, row.rectification ? 'Da' : 'Nu', row.incomeCategory, row.calculationElement, formatAmount(row.value)]),
          )
        }),

      exportInventory: (pfaId, year, format) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          const count =
            db.inventoryCounts.find((item) => item.pfaId === pfaId && item.date.startsWith(String(year)) && item.status === 'FINAL') ??
            withTotals({
              id: 'preview', pfaId, date: `${year}-12-31`, reason: 'YEAR_END', status: 'DRAFT', submittedAt: null, finalizedAt: null, finalizedBy: null,
              snapshotDocumentId: null, items: prefill(db, pfaId, `${year}-12-31`, nextId), total: 0,
            })
          return exportRows(
            `Registru-inventar la ${formatDate(count.date)} – ${pfa.name} (CUI ${pfa.cui})`,
            format,
            ['Categorie', 'Denumirea elementelor inventariate', 'Valoarea de inventar'],
            count.items
              .filter((item) => item.status !== 'REMOVED')
              .map((item) => [INVENTORY_CATEGORY_LABEL[item.category], item.description, formatAmount(item.confirmedValue ?? item.systemValue)]),
          )
        }),
    },

    inventory: {
      list: (pfaId) =>
        respond(() => {
          findPfa(pfaId)
          return db.inventoryCounts.filter((count) => count.pfaId === pfaId).sort((a, b) => b.date.localeCompare(a.date))
        }),

      start: (pfaId, date, reason) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          requireDate(date, 'Data inventarului')
          if (db.inventoryCounts.some((count) => count.pfaId === pfaId && count.date === date && count.reason === reason)) {
            throw conflict('INVENTORY_EXISTS', 'Există deja o inventariere la această dată, cu același motiv.')
          }
          const count = withTotals({
            id: nextId('inventory'),
            pfaId,
            date,
            reason,
            status: 'AWAITING_PFA_CONFIRMATION',
            submittedAt: null,
            finalizedAt: null,
            finalizedBy: null,
            snapshotDocumentId: null,
            items: prefill(db, pfaId, date, nextId),
            total: 0,
          })
          db.inventoryCounts.push(count)
          audit(pfaId, 'InventoryCount', count.id, 'CREATE', null, { date, reason }, null)
          return count
        }),

      updateItem: (pfaId, countId, itemId, request) =>
        respond(() => {
          const count = findCount(pfaId, countId)
          if (count.status === 'FINAL') throw conflict('INVENTORY_READ_ONLY', 'Inventarierea e finală și nu se mai modifică.')
          const item = count.items.find((candidate: InventoryCount['items'][number]) => candidate.id === itemId)
          if (!item) throw notFound('Elementul')
          const note = request.note?.trim() || null
          if (request.action === 'CONFIRM') {
            item.confirmedValue = item.systemValue
            if (item.status !== 'ADDED_MANUALLY') item.status = 'CONFIRMED'
          } else if (request.action === 'ADJUST') {
            if (request.value === null || request.value === undefined || request.value < 0) throw badRequest('INVENTORY_INVALID', 'Valoarea nu poate fi negativă.')
            item.confirmedValue = round2(request.value)
            if (item.status !== 'ADDED_MANUALLY') item.status = item.confirmedValue === item.systemValue ? 'CONFIRMED' : 'ADJUSTED'
          } else if (request.action === 'REMOVE') {
            if (!note) throw badRequest('INVENTORY_NOTE_REQUIRED', 'O diferență, un element scos sau adăugat cere o notă.')
            item.status = 'REMOVED'
          }
          item.note = note ?? item.note
          audit(pfaId, 'InventoryItem', item.id, request.action, null, { ...item }, note)
          return saveCount(count)
        }),

      addItem: (pfaId, countId, request) =>
        respond(() => {
          const count = findCount(pfaId, countId)
          if (count.status === 'FINAL') throw conflict('INVENTORY_READ_ONLY', 'Inventarierea e finală și nu se mai modifică.')
          if (!request.description.trim() || request.value < 0) throw badRequest('INVENTORY_INVALID', 'Descrierea e obligatorie, iar valoarea nu poate fi negativă.')
          count.items.push({
            id: nextId('inv-item'),
            category: request.category,
            description: request.description.trim(),
            systemValue: 0,
            confirmedValue: round2(request.value),
            difference: 0,
            sourceType: null,
            sourceId: null,
            status: 'ADDED_MANUALLY',
            requiresConfirmation: false,
            note: request.note,
          })
          return saveCount(count)
        }),

      finalize: (pfaId, countId) =>
        respond(() => {
          const count = withTotals(findCount(pfaId, countId))
          if (count.status === 'FINAL') throw conflict('INVENTORY_READ_ONLY', 'Inventarierea e finală și nu se mai modifică.')
          const open = count.items.filter((item) => item.status === 'PREFILLED').map((item) => item.description)
          if (open.length > 0) throw badRequest('INVENTORY_UNCONFIRMED', `Mai sunt de confirmat: ${open.join(', ')}.`)
          const missing = count.items.filter((item) => needsNote(item) && !item.note).map((item) => item.description)
          if (missing.length > 0) throw badRequest('INVENTORY_NOTE_REQUIRED', `Diferențele cer o notă: ${missing.join(', ')}.`)
          audit(pfaId, 'InventoryCount', count.id, 'FINALIZE', null, { total: count.total }, null)
          return saveCount({ ...count, status: 'FINAL', finalizedAt: nowIso(), finalizedBy: CURRENT_USER })
        }),
    },

    years: {
      get: (pfaId, year) => respond(() => yearOf(findPfa(pfaId), year)),

      close: (pfaId, year) =>
        respond(() => {
          const current = yearOf(findPfa(pfaId), year)
          if (current.status === 'CLOSED') throw conflict('YEAR_CLOSED', `Anul ${year} e deja închis.`)
          if (current.missing.length > 0) throw conflict('YEAR_NOT_READY', `Anul nu se poate închide: ${current.missing.join(' ')}`)
          const closed: AccountingYear = { ...current, status: 'CLOSED', closedBy: CURRENT_USER, closedAt: nowIso(), hasPackage: true, missing: [] }
          db.years = [...db.years.filter((item) => !(item.pfaId === pfaId && item.year === year)), closed]
          audit(pfaId, 'AccountingYear', `${pfaId}:${year}`, 'CLOSE', { status: 'OPEN' }, { status: 'CLOSED' }, null)
          return closed
        }),

      reopen: (pfaId, year, reason) =>
        respond(() => {
          requireReason(reason, 'Motivul redeschiderii')
          const stored = db.years.find((item) => item.pfaId === pfaId && item.year === year)
          if (stored?.status !== 'CLOSED') throw conflict('YEAR_OPEN', `Anul ${year} nu e închis.`)
          db.years = db.years.filter((item) => item !== stored)
          audit(pfaId, 'AccountingYear', `${pfaId}:${year}`, 'REOPEN', { status: 'CLOSED' }, { status: 'OPEN' }, reason)
          return yearOf(findPfa(pfaId), year)
        }),

      package: (pfaId, year) =>
        respond(() => {
          const pfa = findPfa(pfaId)
          if (yearOf(pfa, year).status !== 'CLOSED') throw notFound('Pachetul anual')
          return textPdf(`Pachet anual ${year} – ${pfa.name}`, ['RJIP, REF, Registru-inventar, fișele MF, lista activelor'], MOCK_EXPORT_NOTE)
        }),
    },

    periods: {
      list: (pfaId) =>
        respond((): AccountingPeriod[] => {
          findPfa(pfaId)
          const today = todayIso().slice(0, 7)
          return db.periods
            .filter((item) => item.pfaId === pfaId)
            .sort((a, b) => b.period.localeCompare(a.period))
            .map((item) => {
              if (item.status !== 'OPEN') return { ...item, canClose: false, blockers: [] }
              // Aceleași reguli ca reconcilierea lunii (QA 6).
              const entries = db.ledger.filter((entry) => entry.pfaId === pfaId && entry.accountingPeriod === item.period)
              const blockers: string[] = []
              if (item.period >= today) blockers.push('Luna nu s-a încheiat.')
              const loose = entries.filter((entry) => entry.reconciliationStatus === 'UNMATCHED' || entry.reconciliationStatus === 'NEEDS_REVIEW').length
              if (loose > 0) blockers.push(`${loose} tranzacții deschise.`)
              const open = entries.filter((entry) => entry.transactionType === 'PLATFORM_SETTLEMENT').length
              if (open > 0) blockers.push(`${open} payout-uri nereconciliate.`)
              return { ...item, canClose: blockers.length === 0, blockers }
            })
        }),

      close: (pfaId, period) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          const item = db.periods.find((candidate) => candidate.pfaId === pfaId && candidate.period === period)
          if (!item) throw notFound('Perioada')
          if (item.status === 'CLOSED') throw conflict('PERIOD_CLOSED', `Perioada ${formatPeriod(period)} e deja închisă.`)
          item.status = 'CLOSED'
          item.closedBy = CURRENT_USER
          item.closedAt = nowIso()
          db.ledger = db.ledger.map((entry) =>
            entry.pfaId === pfaId && entry.accountingPeriod === period ? { ...entry, status: 'LOCKED' as const } : entry,
          )
          audit(pfaId, 'AccountingPeriod', `${pfaId}:${period}`, 'CLOSE', { status: 'OPEN' }, { status: 'CLOSED' }, null)
          return item
        }),

      reconciliation: (pfaId, period) =>
        respond(() => {
          findPfa(pfaId)
          const entries = db.ledger.filter((entry) => entry.pfaId === pfaId && entry.accountingPeriod === period)
          const open = entries.filter((entry) => entry.transactionType === 'PLATFORM_SETTLEMENT')
          const loose = entries.filter((entry) => entry.reconciliationStatus === 'UNMATCHED' || entry.reconciliationStatus === 'NEEDS_REVIEW')
          const passed = (control: ReconciliationControl, detail: string) => ({ control, passed: true, applicable: true, detail })
          const controls = [
            passed('OPEN_BANKING', 'Sincronizat azi.'),
            passed('E_FACTURA', 'Import SPV după sfârșitul lunii.'),
            { control: 'CASH_REGISTER' as const, passed: true, applicable: false, detail: 'Fără casă de marcat în lună.' },
            passed('BOLT_DOCUMENTS', 'Raportul și factura de comision sunt confirmate.'),
            { control: 'UBER_DOCUMENTS' as const, passed: true, applicable: false, detail: 'Fără activitate pe platformă.' },
            { control: 'UNRECONCILED_PAYOUTS' as const, passed: open.length === 0, applicable: true, detail: open.length === 0 ? 'Toate payout-urile sunt reconciliate.' : `${open.length} payout-uri nereconciliate.` },
            { control: 'OPEN_TRANSACTIONS' as const, passed: loose.length === 0, applicable: true, detail: loose.length === 0 ? 'Nicio tranzacție deschisă.' : `${loose.length} tranzacții deschise.` },
            { control: 'PLATFORM_CASH_VS_Z' as const, passed: true, applicable: false, detail: 'Fără încasări numerar.' },
            passed('BANK_BALANCE', 'Variația contului = RJIP bancă.'),
            (() => {
              const pending = candidates(db, pfaId).filter((candidate) => periodOf(candidate.date) <= period).length
              return { control: 'FIXED_ASSETS_CLASSIFIED' as const, passed: pending === 0, applicable: true, detail: pending === 0 ? 'Nicio achiziție de clasificat.' : `${pending} posibile mijloace fixe fără decizie.` }
            })(),
            { control: 'DEPRECIATION' as const, passed: true, applicable: db.assets.some((asset) => asset.pfaId === pfaId && asset.kind === 'FIXED_ASSET'), detail: 'Amortizarea lunii e calculată.' },
            { control: 'CONSISTENCY' as const, passed: true, applicable: true, detail: 'Fiecare tranzacție și fiecare document sunt în registru o singură dată.' },
          ].map((control) => {
            const explanation = db.explanations.filter((item) => item.pfaId === pfaId && item.period === period && item.control === control.control).at(-1)
            return !control.passed && explanation ? { ...control, passed: true, detail: `${control.detail} Explicat: ${explanation.note}` } : control
          })
          const status = db.periods.find((item) => item.pfaId === pfaId && item.period === period)?.status ?? 'OPEN'
          return { pfaId, period, status, canClose: controls.every((control) => control.passed), controls, payouts: [] }
        }),

      reopen: (pfaId, period, reason) =>
        respond(() => {
          const item = db.periods.find((candidate) => candidate.pfaId === pfaId && candidate.period === period)
          if (!item || item.status !== 'CLOSED') throw conflict('PERIOD_OPEN', `Perioada ${formatPeriod(period)} nu e închisă.`)
          requireReason(reason, 'Motivul redeschiderii')
          item.status = 'OPEN'
          item.closedBy = null
          item.closedAt = null
          db.ledger = db.ledger.map((entry) =>
            entry.pfaId === pfaId && entry.accountingPeriod === period && entry.status === 'LOCKED' ? { ...entry, status: 'VERIFIED' as const } : entry,
          )
          audit(pfaId, 'AccountingPeriod', `${pfaId}:${period}`, 'REOPEN', { status: 'CLOSED' }, { status: 'OPEN' }, reason)
          return item
        }),

      explain: (pfaId, period, control, note) =>
        respond(() => {
          if (!EXPLAINABLE_CONTROLS.includes(control)) throw badRequest('CONTROL_NOT_EXPLAINABLE', 'Doar diferența Z vs cash platformă și payout-urile nereconciliate se pot explica.')
          db.explanations.push({ pfaId, period, control, note: requireReason(note, 'Explicația') })
          audit(pfaId, 'ReconciliationExplanation', `${pfaId}:${period}`, 'EXPLAIN', null, { control }, note)
        }),

      createCorrection: (pfaId, period, request) =>
        respond(() => {
          ensureWritable(findPfa(pfaId))
          const reason = requireReason(request.reason, 'Motivul corecției')
          if (!isPeriodClosed(pfaId, period)) {
            throw badRequest('PERIOD_OPEN', `Perioada ${formatPeriod(period)} e deschisă; modifică direct tranzacția.`)
          }
          let ledgerEntryId: string | null = null
          let stornoEntryId: string | null = null
          let replacementEntryId: string | null = null
          if (request.ledgerEntryId) {
            const entry = findLedgerEntry(request.ledgerEntryId)
            if (entry.pfaId !== pfaId || entry.accountingPeriod !== period) {
              throw badRequest('ENTRY_OUTSIDE_PERIOD', 'Tranzacția nu aparține perioadei corectate.')
            }
            if (request.change.date && periodOf(String(request.change.date)) !== period) {
              throw badRequest('ENTRY_OUTSIDE_PERIOD', 'O corecție nu poate muta tranzacția în altă perioadă.')
            }
            if (entry.status === 'LOCKED') {
              // §4: înregistrarea blocată rămâne; în luna curentă intră stornarea și înlocuitoarea corectată.
              if (db.ledger.some((e) => e.stornoOfEntryId === entry.id)) {
                throw conflict('ALREADY_STORNED', 'Înregistrarea e deja stornată; corectează înregistrarea care o înlocuiește, din luna curentă.')
              }
              const today = todayIso()
              const moved = { date: today, accountingPeriod: periodOf(today), documentDate: entry.documentDate ?? entry.date }
              const corrected = applyLedgerChange(entry, request.change)
              if (entry.paymentMethod === 'BANK' && (corrected.amount !== entry.amount || corrected.paymentMethod !== entry.paymentMethod)) {
                throw badRequest('LEDGER_INVARIANT', 'Suma și canalul unei plăți bancare sunt cele din extras; corecția poate schimba doar celelalte câmpuri.')
              }
              const storno: LedgerEntry = {
                ...entry,
                ...moved,
                id: nextId('ledger'),
                source: 'MANUAL',
                externalId: null,
                documentLabel: `Stornare ${entry.documentLabel}`.trim(),
                description: `Stornare: ${entry.description}`,
                amount: -entry.amount,
                deductibleAmount: entry.deductibleAmount === null ? null : -entry.deductibleAmount,
                status: 'LOCKED',
                settlementGroupId: null,
                eFacturaMessageId: null,
                stornoOfEntryId: entry.id,
                rowVersion: '1',
              }
              const replacement: LedgerEntry = {
                ...corrected,
                ...moved,
                id: nextId('ledger'),
                source: 'MANUAL',
                externalId: null,
                status: 'VERIFIED',
                settlementGroupId: null,
                eFacturaMessageId: null,
                correctsEntryId: entry.id,
                rowVersion: '1',
              }
              db.ledger.push(storno, replacement)
              audit(pfaId, 'LedgerEntry', entry.id, 'PERIOD_CORRECTION', entry, { stornoEntryId: storno.id, replacementEntryId: replacement.id }, reason)
              stornoEntryId = storno.id
              replacementEntryId = replacement.id
            } else {
              const updated = { ...applyLedgerChange(entry, request.change), status: 'LOCKED' as const }
              replaceLedgerEntry(updated)
              audit(pfaId, 'LedgerEntry', entry.id, 'PERIOD_CORRECTION', entry, updated, reason)
            }
            ledgerEntryId = entry.id
          }
          const correction = {
            id: nextId('correction'),
            pfaId,
            period,
            ledgerEntryId,
            change: structuredClone(request.change),
            reason,
            by: CURRENT_USER,
            at: nowIso(),
            stornoEntryId,
            replacementEntryId,
          }
          db.corrections.push(correction)
          audit(pfaId, 'PeriodCorrection', correction.id, 'CREATE', null, correction, reason)
          return correction
        }),
    },
  }
  return api
}
