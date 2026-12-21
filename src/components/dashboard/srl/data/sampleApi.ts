import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

import { SRL_ROOT } from '../../../../config/srlNavigation'
import { api } from '../../../../lib/axios'
import type { AttentionItem, SrlHome } from '../../../../services/srlHome.service'
import type { MaintenanceEntry, MaintenanceInput } from '../../../../services/maintenance.service'
import type { PaymentInput, RentalPayments } from '../../../../services/payments.service'
import {
  dayIso,
  sampleCars,
  sampleChecks,
  sampleDocuments,
  sampleDossiers,
  sampleLeads,
  sampleMaintenance,
  samplePayments,
  sampleRentals,
  sampleTenants,
  sampleTimeline,
} from './sampleData'
import { IS_SAMPLE } from './sampleMode'

/**
 * Răspunsurile din modul „Date exemplu”. Cererile despre flotă nu mai pleacă spre server: primesc
 * datele din memorie, deci paginile, serviciile și dialogurile rămân exact cele reale.
 *
 * Regula de siguranță: **nicio scriere** pe resursele de mai jos nu ajunge pe server. Ce nu e
 * implementat aici se refuză cu un mesaj, nu se lasă să treacă.
 */

const SAMPLE_RESOURCES = /^\/(cars|rentals|maintenance|documents|srl)(\/|$|\?)/

const NOT_SAVED = 'Cu datele exemplu pornite, modificarea asta nu se salvează.'

type Reply = { data: unknown } | null

const isPast = (iso: string) => iso <= dayIso(0)

function home(): SrlHome {
  const active = sampleRentals.filter((rental) => rental.status === 'active' || rental.status === 'ending_soon')
  const attention: AttentionItem[] = [
    { id: 'itp', severity: 'danger', title: 'ITP expirat', detail: 'Tesla Model Y · IF 023 RDL', target: 'masini/ex-y' },
    { id: 'rca', severity: 'warning', title: 'RCA expiră în 10 zile', detail: 'Tesla Model 3 · B 103 RDL', target: 'masini/ex-m3' },
    { id: 'return', severity: 'warning', title: 'Returnare în 5 zile', detail: 'Dacia Logan · Andrei Marin PFA', target: 'predari' },
    { id: 'autorizatie', severity: 'info', title: 'Autorizația de transport expiră curând', detail: 'Documente societate', target: 'documente-societate' },
  ]
  return {
    fleetSize: sampleCars.length,
    publishedCount: sampleCars.filter((car) => car.listingStatus === 'Published').length,
    rentedCount: active.length,
    availableCount: sampleCars.length - active.length,
    activeRentals: active.length,
    monthlyContractValueBani: active.reduce((sum, rental) => sum + Math.round((rental.weeklyRentBani * 52) / 12), 0),
    documentsExpiringSoon: 2,
    scheduledMaintenance: sampleMaintenance.filter((entry) => !isPast(entry.performedAtUtc)).length,
    attention,
    activeRentalRows: active.map((rental) => ({
      id: rental.id,
      carLabel: rental.carLabel,
      tenantName: rental.tenant.name,
      startAtUtc: rental.startAtUtc,
      endAtUtc: rental.endAtUtc,
      weeklyRentBani: rental.weeklyRentBani,
      status: rental.status === 'ending_soon' ? 'ending_soon' : 'active',
    })),
    listingQuota: { included: 10, used: sampleCars.length, remaining: 10 - sampleCars.length },
  }
}

function paymentsOf(rentalId: string): RentalPayments {
  const rental = sampleRentals.find((entry) => entry.id === rentalId)
  const payments = samplePayments[rentalId] ?? []
  const recorded = payments.reduce((sum, payment) => sum + payment.amountBani, 0)
  const value = rental?.contractValueBani ?? 0
  return { contractValueBani: value, recordedBani: recorded, remainingBani: value - recorded, payments }
}

function read(path: string, params: Record<string, unknown>): Reply {
  if (path === '/srl/home') return { data: home() }
  if (path === '/cars/mine') return { data: sampleCars }
  if (path === '/cars/mine/listing-quota') return { data: home().listingQuota }
  if (path === '/cars/leads') return { data: sampleLeads }
  if (path === '/rentals') {
    const active = sampleRentals.filter((rental) => rental.status === 'active' || rental.status === 'ending_soon')
    return {
      data: {
        summary: { activeCount: active.length, monthlyContractValueBani: home().monthlyContractValueBani, upcomingHandoverCount: 1, availableCars: sampleCars.length - active.length },
        rentals: sampleRentals,
      },
    }
  }
  if (path === '/rentals/tenants') return { data: sampleTenants }
  if (path === '/rentals/defaults')
    return { data: { weeklyRentBani: null, depositBani: 100_000, minPeriodDays: 30, hasKmLimit: false, mileageLimit: null, extraKmCostBani: null, fuelRule: 'Cel puțin nivelul de la preluare', defaultConditions: null } }
  if (path === '/maintenance') {
    const entries = sampleMaintenance.filter((entry) => !params.carId || entry.carId === params.carId).sort((a, b) => b.performedAtUtc.localeCompare(a.performedAtUtc))
    const month = entries.filter((entry) => isPast(entry.performedAtUtc) && entry.performedAtUtc >= dayIso(-30))
    return {
      data: {
        summary: {
          costLast30DaysBani: month.reduce((sum, entry) => sum + entry.costBani, 0),
          scheduledCount: entries.filter((entry) => !isPast(entry.performedAtUtc)).length,
          activeReminders: entries.filter((entry) => entry.reminderDateUtc).length,
          monitoredCars: new Set(entries.map((entry) => entry.carId)).size,
        },
        entries,
      },
    }
  }
  if (path === '/documents') return { data: sampleDocuments }

  const [, resource, id, sub] = path.split('/')
  if (resource === 'documents' && id === 'car') return { data: sampleDossiers[sub] ?? { completionPercent: 0, slots: [] } }
  if (resource === 'cars' && sub === 'timeline') return { data: sampleTimeline(id) }
  if (resource === 'cars' && id && !sub) {
    const car = sampleCars.find((entry) => entry.id === id)
    return car ? { data: car } : null
  }
  if (resource === 'rentals' && sub === 'payments') return { data: paymentsOf(id) }
  if (resource === 'rentals' && sub === 'checks') return { data: sampleChecks[id] ?? { checkIn: null, checkOut: null } }
  if (resource === 'rentals' && sub === 'documents') return { data: [] }
  return null
}

function write(method: string, path: string, body: unknown): Reply {
  const [, resource, id, sub] = path.split('/')

  if (method === 'post' && resource === 'rentals' && sub === 'payments') {
    const input = body as PaymentInput
    samplePayments[id] = [...(samplePayments[id] ?? []), { id: `ex-p-${Date.now()}`, ...input }]
    return { data: {} }
  }
  if (method === 'delete' && resource === 'rentals' && id === 'payments') {
    for (const key of Object.keys(samplePayments)) samplePayments[key] = samplePayments[key].filter((payment) => payment.id !== sub)
    return { data: {} }
  }
  if (method === 'post' && path === '/maintenance') {
    const input = body as MaintenanceInput
    const car = sampleCars.find((entry) => entry.id === input.carId)
    const entry: MaintenanceEntry = { id: `ex-s-${Date.now()}`, carLabel: car ? `${car.brand} ${car.model}` : '', ...input }
    sampleMaintenance.push(entry)
    return { data: { id: entry.id } }
  }
  if (method === 'delete' && resource === 'maintenance') {
    const index = sampleMaintenance.findIndex((entry) => entry.id === id)
    if (index >= 0) sampleMaintenance.splice(index, 1)
    return { data: {} }
  }
  if (method === 'patch' && resource === 'cars' && sub === 'toggle-active') {
    const car = sampleCars.find((entry) => entry.id === id)
    if (!car) return null
    car.listingStatus = car.listingStatus === 'Published' ? 'Paused' : 'Published'
    car.active = car.listingStatus === 'Published'
    return { data: { listingStatus: car.listingStatus, active: car.active } }
  }
  if (method === 'patch' && path.startsWith('/cars/leads/')) return { data: {} }
  return null
}

function respond(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const path = (config.url ?? '').split('?')[0]
  const method = (config.method ?? 'get').toLowerCase()
  const body: unknown = typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data
  const reply = method === 'get' ? read(path, (config.params as Record<string, unknown>) ?? {}) : write(method, path, body)

  if (reply) {
    // Copie: paginile țin răspunsul în stare, iar datele din memorie se schimbă la următoarea scriere.
    const response: AxiosResponse = { data: structuredClone(reply.data), status: 200, statusText: 'OK', headers: {}, config }
    return Promise.resolve(response)
  }
  const response = { data: { title: 'Date exemplu', detail: NOT_SAVED }, status: 400, statusText: 'Date exemplu', headers: {}, config } as AxiosResponse
  return Promise.reject(new AxiosError(NOT_SAVED, 'ERR_SAMPLE', config, null, response))
}

let installed = false

/** Pornește răspunsurile din memorie, o singură dată, și doar cu exemplul ales de om. */
export function installSampleApi(): void {
  if (!IS_SAMPLE || installed) return
  installed = true
  api.interceptors.request.use((config) => {
    // Doar în dashboard: listarea publică a mașinilor, deschisă din aceeași filă, rămâne cea reală.
    if (!window.location.pathname.startsWith(SRL_ROOT) || !SAMPLE_RESOURCES.test(config.url ?? '')) return config
    config.adapter = respond
    return config
  })
}
