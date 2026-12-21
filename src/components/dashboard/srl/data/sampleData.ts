import coverCorolla from '../../../../assets/srl-sample/corolla.webp'
import coverInterior from '../../../../assets/srl-sample/interior.webp'
import coverLogan from '../../../../assets/srl-sample/logan.webp'
import coverModel3 from '../../../../assets/srl-sample/m3.webp'
import coverModelY from '../../../../assets/srl-sample/y.webp'
import coverModelYRear from '../../../../assets/srl-sample/y-rear.webp'
import type { Car, CarLead } from '../../../../services/cars.service'
import type { Checks, VehicleEvent } from '../../../../services/checks.service'
import type { CarDossier, CarDossierSlot, DocumentSummary } from '../../../../services/document.service'
import type { MaintenanceEntry } from '../../../../services/maintenance.service'
import type { PaymentMethod, RentalPayment } from '../../../../services/payments.service'
import type { Rental, RentalStatus, Tenant } from '../../../../services/rentals.service'

/**
 * Flota inventată din modul „Date exemplu”, în forma în care o trimite serverul. Datele se socotesc
 * față de azi, ca graficele, scadențele și expirările să aibă mereu sens.
 */

const DAY = 86_400_000
const base = new Date()
base.setHours(12, 0, 0, 0)

/** Ziua de la `offset` zile față de azi, la prânz: fusul nu o mai poate muta. */
export const dayIso = (offset: number): string => new Date(base.getTime() + offset * DAY).toISOString()
export const dayKey = (offset: number): string => dayIso(offset).slice(0, 10)

const absolute = (asset: string) => new URL(asset, window.location.href).href

interface CarSeed {
  id: string
  brand: string
  model: string
  year: number
  engine: string
  transmission: string
  plate: string
  mileage: number
  price: number
  deposit: number
  city: string
  color: string
  description: string
  images: string[]
  score: number
  views: number
  rented: boolean
}

const CAR_SEEDS: CarSeed[] = [
  {
    id: 'ex-m3', brand: 'Tesla', model: 'Model 3', year: 2021, engine: 'Electric', transmission: 'Automată', plate: 'B 103 RDL', mileage: 96400,
    price: 1300, deposit: 1500, city: 'București', color: 'Alb', images: [coverModel3, coverInterior], score: 92, views: 486, rented: false,
    description: 'Long Range Dual Motor, tracțiune integrală, interior premium și acces la încărcare rapidă.',
  },
  {
    id: 'ex-y', brand: 'Tesla', model: 'Model Y', year: 2023, engine: 'Electric', transmission: 'Automată', plate: 'IF 023 RDL', mileage: 72450,
    price: 1500, deposit: 1500, city: 'Ilfov', color: 'Negru', images: [coverModelY, coverModelYRear], score: 88, views: 731, rented: true,
    description: 'SUV electric cu cinci locuri, plafon panoramic și portbagaj spațios.',
  },
  {
    id: 'ex-corolla', brand: 'Toyota', model: 'Corolla', year: 2022, engine: 'Hibrid', transmission: 'Automată', plate: 'B 218 RDL', mileage: 118900,
    price: 900, deposit: 1000, city: 'București', color: 'Argintiu', images: [coverCorolla], score: 81, views: 392, rented: true,
    description: 'Sedan hibrid, consum mic în oraș, revizie la zi.',
  },
  {
    id: 'ex-logan', brand: 'Dacia', model: 'Logan', year: 2023, engine: 'GPL', transmission: 'Manuală', plate: 'B 447 RDL', mileage: 64200,
    price: 650, deposit: 800, city: 'București', color: 'Albastru', images: [coverLogan], score: 76, views: 540, rented: true,
    description: 'Sedan pe GPL, potrivit pentru curse zilnice. Predare în București.',
  },
]

export const sampleCars: Car[] = CAR_SEEDS.map((seed) => ({
  id: seed.id,
  slug: seed.id,
  brand: seed.brand,
  model: seed.model,
  year: seed.year,
  engine: seed.engine,
  transmission: seed.transmission,
  location: seed.city,
  pricePerWeek: seed.price,
  discountActive: false,
  garantie: seed.deposit,
  offerType: 'Weekly',
  status: seed.rented ? 'Unavailable' : 'Available',
  uberCategories: [],
  boltCategories: [],
  badges: [],
  description: seed.description,
  active: true,
  listingStatus: 'Published',
  listingSource: 'External',
  approvalStatus: 'Approved',
  paymentStatus: 'NotRequired',
  postedByAdmin: false,
  details: {
    zone: null, latitude: null, longitude: null, showExactLocation: false, useCompanyContacts: true, color: seed.color, seats: 5,
    minimumPeriod: '1 lună', conditions: null, availableFromUtc: null, plateNumber: seed.plate, vin: null, mileage: seed.mileage, firstRegistrationAtUtc: null,
  },
  recommendationScore: seed.score,
  scoreSuggestions: seed.score < 85 ? [{ id: 'poze', label: 'Adaugă 3 poze', points: 7 }] : [],
  images: seed.images.map((asset, index) => ({ id: `${seed.id}-${index}`, imageUrl: absolute(asset), displayOrder: index })),
  createdAtUtc: dayIso(-240),
  stats: { views: seed.views, uniqueViews: Math.round(seed.views * 0.7), viewsLast7Days: Math.round(seed.views * 0.12), clicks: Math.round(seed.views * 0.18), forms: Math.round(seed.views * 0.02) },
}))

const tenant = (id: string, name: string, type: Tenant['type'], cui: string, city: string, phone: string, email: string): Tenant => ({
  id, name, type, cnp: null, idSeries: null, idNumber: null, cui, regCom: null, address: city, phone, email, driverLicenseNumber: null,
})

export const sampleTenants: Tenant[] = [
  tenant('ex-t1', 'Nord Mobilitate SRL', 'Srl', 'RO00000210', 'București', '0700 000 210', 'nord@exemplu.ro'),
  tenant('ex-t2', 'Urban Drive PFA', 'Pfa', '00000211', 'Ilfov', '0700 000 211', 'urban@exemplu.ro'),
  tenant('ex-t3', 'Andrei Marin PFA', 'Pfa', '00000212', 'București', '0700 000 212', 'andrei@exemplu.ro'),
  tenant('ex-t4', 'Meridian Drive PFA', 'Pfa', '00000213', 'București', '0700 000 213', 'meridian@exemplu.ro'),
]

interface RentalSeed {
  code: string
  carId: string
  tenant: number
  start: number
  end: number
  status: RentalStatus
  method: PaymentMethod
  /** Câte săptămâni sunt plătite. */
  paidWeeks: number
}

const RENTAL_SEEDS: RentalSeed[] = [
  { code: 'RL-000124', carId: 'ex-y', tenant: 0, start: -72, end: 110, status: 'active', method: 'Card', paidWeeks: 11 },
  { code: 'RL-000127', carId: 'ex-corolla', tenant: 1, start: -50, end: 41, status: 'active', method: 'Cash', paidWeeks: 7 },
  { code: 'RL-000129', carId: 'ex-logan', tenant: 2, start: -39, end: 5, status: 'ending_soon', method: 'BankTransfer', paidWeeks: 6 },
  { code: 'RL-000118', carId: 'ex-m3', tenant: 3, start: -132, end: -20, status: 'completed', method: 'Card', paidWeeks: 16 },
  { code: 'RL-000112', carId: 'ex-logan', tenant: 1, start: -158, end: -53, status: 'completed', method: 'Cash', paidWeeks: 15 },
]

export const sampleRentals: Rental[] = RENTAL_SEEDS.map((seed) => {
  const car = CAR_SEEDS.find((entry) => entry.id === seed.carId)!
  const weeks = Math.ceil((seed.end - seed.start) / 7)
  return {
    id: `ex-${seed.code}`,
    publicCode: seed.code,
    carId: seed.carId,
    carLabel: `${car.brand} ${car.model}`,
    tenant: sampleTenants[seed.tenant],
    lifecycle: 'Confirmed',
    startAtUtc: dayIso(seed.start),
    endAtUtc: dayIso(seed.end),
    closedAtUtc: seed.status === 'completed' ? dayIso(seed.end) : null,
    weeklyRentBani: car.price * 100,
    depositBani: car.deposit * 100,
    otherCostsBani: 0,
    hasKmLimit: false,
    mileageLimit: null,
    extraKmCostBani: 0,
    fuelRule: null,
    fuelLevelAtPickup: '80%',
    startMileage: car.mileage + seed.start * 140,
    accessories: ['Chei', 'Triunghi', 'Trusă medicală'],
    accessoriesOther: null,
    notes: null,
    status: seed.status,
    contractValueBani: weeks * car.price * 100,
  }
})

/** Plățile, pe închiriere: garanția la predare, apoi chiria în fiecare săptămână. */
export const samplePayments: Record<string, RentalPayment[]> = Object.fromEntries(
  RENTAL_SEEDS.map((seed) => {
    const car = CAR_SEEDS.find((entry) => entry.id === seed.carId)!
    const rent: RentalPayment[] = Array.from({ length: seed.paidWeeks }, (_, week) => ({
      id: `ex-p-${seed.code}-${week}`,
      amountBani: car.price * 100,
      paidOnUtc: dayIso(seed.start + week * 7),
      method: seed.method,
      notes: null,
    }))
    const deposit: RentalPayment = { id: `ex-p-${seed.code}-g`, amountBani: car.deposit * 100, paidOnUtc: dayIso(seed.start), method: seed.method, notes: 'Garanție' }
    return [`ex-${seed.code}`, [deposit, ...rent]]
  }),
)

const check = (offset: number, mileage: number, fuelLevel: string, notes: string) => ({
  id: `ex-check-${offset}-${mileage}`,
  occurredAtUtc: dayIso(offset),
  mileage,
  fuelLevel,
  accessories: ['Chei', 'Triunghi', 'Trusă medicală'],
  notes,
  depositReturnedBani: null,
  depositWithheldBani: null,
  withholdingReason: null,
  extraMileageChargeBani: null,
  otherChargesBani: null,
  photos: [],
})

export const sampleChecks: Record<string, Checks> = Object.fromEntries(
  sampleRentals.map((rental) => {
    const seed = RENTAL_SEEDS.find((entry) => entry.code === rental.publicCode)!
    const km = rental.startMileage ?? 0
    return [
      rental.id,
      {
        checkIn: { ...check(seed.start, km, '84%', 'Două chei, caroserie fără observații.'), kind: 'CheckIn' as const },
        checkOut:
          rental.status === 'completed'
            ? { ...check(seed.end, km + (seed.end - seed.start) * 140, '62%', 'Returnată fără daune.'), kind: 'CheckOut' as const, depositReturnedBani: rental.depositBani }
            : null,
      },
    ]
  }),
)

const service = (id: string, carId: string, title: string, offset: number, mileage: number, cost: number, notes: string | null, reminder: number | null = null): MaintenanceEntry => {
  const car = CAR_SEEDS.find((entry) => entry.id === carId)!
  return {
    id, carId, carLabel: `${car.brand} ${car.model}`, title, notes, performedAtUtc: dayIso(offset), mileage, costBani: cost * 100,
    reminderDateUtc: reminder === null ? null : dayIso(reminder), reminderMileage: null,
  }
}

export const sampleMaintenance: MaintenanceEntry[] = [
  service('ex-s1', 'ex-corolla', 'Revizie periodică', 9, 119800, 620, 'Programată la Atelier București'),
  service('ex-s2', 'ex-m3', 'Schimb anvelope', -6, 96200, 280, 'Setul de iarnă, presiune verificată'),
  service('ex-s3', 'ex-logan', 'Revizie instalație GPL', -21, 62900, 340, 'Filtre și verificare de etanșeitate', 160),
  service('ex-s4', 'ex-y', 'Plăcuțe de frână', -47, 68100, 890, 'Punte față'),
  service('ex-s5', 'ex-corolla', 'Schimb ulei și filtre', -83, 109400, 540, null),
]

const slot = (category: string, label: string, required: boolean, expiresIn: number | null, uploaded = true): CarDossierSlot => ({
  category,
  label,
  required,
  documentId: uploaded ? `ex-doc-${category}` : null,
  fileName: uploaded ? `${label}.pdf` : null,
  expiresAtUtc: uploaded && expiresIn !== null ? dayIso(expiresIn) : null,
  state: !uploaded ? 'missing' : expiresIn === null || expiresIn > 30 ? 'valid' : expiresIn < 0 ? 'expired' : 'expiring_soon',
})

const dossier = (slots: CarDossierSlot[]): CarDossier => ({
  completionPercent: Math.round((slots.filter((entry) => entry.state !== 'missing').length / slots.length) * 100),
  slots,
})

export const sampleDossiers: Record<string, CarDossier> = {
  'ex-m3': dossier([slot('Talon', 'Certificat de înmatriculare', true, null), slot('Rca', 'Poliță RCA', true, 10), slot('Itp', 'Inspecție tehnică (ITP)', true, 210), slot('Casco', 'Poliță CASCO', false, 164)]),
  'ex-y': dossier([slot('Talon', 'Certificat de înmatriculare', true, null), slot('Rca', 'Poliță RCA', true, 188), slot('Itp', 'Inspecție tehnică (ITP)', true, -2), slot('Casco', 'Poliță CASCO', false, 241)]),
  'ex-corolla': dossier([slot('Talon', 'Certificat de înmatriculare', true, null), slot('Rca', 'Poliță RCA', true, 96), slot('Itp', 'Inspecție tehnică (ITP)', true, 301), slot('Casco', 'Poliță CASCO', false, null, false)]),
  'ex-logan': dossier([slot('Talon', 'Certificat de înmatriculare', true, null), slot('Rca', 'Poliță RCA', true, 143), slot('Itp', 'Inspecție tehnică (ITP)', true, 77), slot('Casco', 'Poliță CASCO', false, null, false)]),
}

const document = (id: string, name: string, category: string, uploaded: number, expires: number | null, size: number): DocumentSummary => ({
  id, originalFileName: name, contentType: 'application/pdf', category, status: 'Approved', fileSize: size, uploadedAtUtc: dayIso(uploaded),
  expiresAtUtc: expires === null ? null : dayIso(expires), aiStatus: 'Read', aiRequiresManualReview: false, origin: 'UserUpload', isUserFacing: true,
})

export const sampleDocuments: DocumentSummary[] = [
  document('ex-d1', 'certificat-inregistrare.pdf', 'CertificatInregistrare', -210, null, 412_000),
  document('ex-d2', 'certificat-constatator.pdf', 'CertificatConstatator', -96, null, 688_000),
  document('ex-d3', 'autorizatie-transport.pdf', 'AutorizatieTransportAlternativ', -300, 24, 530_000),
  document('ex-d4', 'asigurare-calatori.pdf', 'AsigurareCalatori', -118, 247, 295_000),
]

export const sampleLeads: CarLead[] = [
  { id: 'ex-l1', carId: 'ex-m3', carName: 'Tesla Model 3', userName: 'Radu Pop', userEmail: 'radu@exemplu.ro', userPhone: '0700 000 301', city: 'București', interestType: 'Rent', intent: 'Request', preferredStartDate: dayIso(3), weeks: 8, message: 'Aș vrea să o văd săptămâna asta.', source: 'vdp', status: 'Nou', createdAtUtc: dayIso(-1) },
  { id: 'ex-l2', carId: 'ex-y', carName: 'Tesla Model Y', userName: 'Ioana Dima', userEmail: 'ioana@exemplu.ro', userPhone: '0700 000 302', city: 'Ilfov', interestType: 'Rent', intent: 'Waitlist', weeks: 12, source: 'vdp', status: 'Contactat', createdAtUtc: dayIso(-4) },
  { id: 'ex-l3', carId: 'ex-logan', carName: 'Dacia Logan', userName: 'Mihai Stan', userEmail: 'mihai@exemplu.ro', userPhone: '0700 000 303', city: 'București', interestType: 'Rent', intent: 'Request', weeks: 4, source: 'vdp', status: 'În discuție', createdAtUtc: dayIso(-6) },
]

export function sampleTimeline(carId: string): VehicleEvent[] {
  const rentals = sampleRentals.filter((rental) => rental.carId === carId)
  const events: VehicleEvent[] = [
    ...rentals.map((rental) => ({ id: `${rental.id}-in`, type: 'Handover', description: `Predată către ${rental.tenant.name}`, occurredAtUtc: rental.startAtUtc })),
    ...rentals.filter((rental) => rental.closedAtUtc).map((rental) => ({ id: `${rental.id}-out`, type: 'Return', description: `Returnată de ${rental.tenant.name}`, occurredAtUtc: rental.closedAtUtc! })),
    ...sampleMaintenance.filter((entry) => entry.carId === carId && entry.performedAtUtc <= dayIso(0)).map((entry) => ({ id: entry.id, type: 'Maintenance', description: entry.title, occurredAtUtc: entry.performedAtUtc })),
  ]
  return events.sort((a, b) => b.occurredAtUtc.localeCompare(a.occurredAtUtc))
}
