/** Categoriile de asigurări prin asigurari.ro, fără iconițe: fiecare UI le alege pe ale lui. */

export const insuranceUrl = (slug: string) => `https://www.asigurari.ro/asigurare/${slug}/p/r1d3l@`

export const INSURANCE_CATEGORIES: ReadonlyArray<{ slug: string; label: string; description: string }> = [
  { slug: 'rca', label: 'RCA', description: 'Asigurarea auto obligatorie de răspundere civilă.' },
  { slug: 'casco', label: 'CASCO', description: 'Asigurare auto facultativă cu acoperire completă.' },
  { slug: 'casco_econom', label: 'CASCO Econom', description: 'Varianta accesibilă a asigurării CASCO.' },
  { slug: 'home', label: 'Locuință', description: 'Asigurare facultativă pentru locuință și bunuri.' },
  { slug: 'pad', label: 'PAD', description: 'Asigurarea obligatorie a locuinței împotriva dezastrelor.' },
  { slug: 'travel', label: 'Călătorie', description: 'Asigurare de călătorie pentru vacanțe și deplasări.' },
  { slug: 'malpraxis', label: 'Malpraxis', description: 'Asigurare de răspundere civilă profesională.' },
  { slug: 'breakdown', label: 'Asistență rutieră', description: 'Ajutor rapid în caz de defecțiuni pe drum.' },
  { slug: 'health', label: 'Sănătate', description: 'Asigurare privată de sănătate.' },
  { slug: 'accidents', label: 'Accidente persoane', description: 'Protecție financiară în caz de accidente.' },
  { slug: 'accidents_taxi', label: 'Accidente taxi & ridesharing', description: 'Asigurare de accidente pentru șoferi și pasageri.' },
  { slug: 'accidents_traveler', label: 'Accidente călători', description: 'Asigurare de accidente pentru pasageri pe durata călătoriei.' },
  { slug: 'cmr', label: 'CMR', description: 'Asigurare pentru mărfurile transportate.' },
]
