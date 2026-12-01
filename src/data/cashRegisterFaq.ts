import type { FaqItem } from './faq'

/** Ghidul din „Casă de marcat”. Primele trei se văd și înainte de activare. */
export const CASH_REGISTER_FAQ: FaqItem[] = [
  {
    q: 'Când trebuie să emit un bon fiscal?',
    a: 'Pentru fiecare cursă încasată direct în numerar de la pasager, emite bonul fiscal și oferă-l pasagerului, chiar dacă acesta nu îl dorește. Factura transmisă prin Uber sau Bolt nu înlocuiește bonul fiscal pentru o încasare directă.',
  },
  {
    q: 'Ce sumă trebuie să fiscalizez?',
    a: 'Verifică suma încasată efectiv de la pasager și documentele cursei. Nu confunda numerarul cu valoarea brută din raportul platformei. Pentru plăți mixte, reduceri sau alte ajustări neclare, cere asistență.',
  },
  {
    q: 'Când scot raportul Z?',
    a: 'La finalul zilei de activitate în care ai utilizat aparatul fiscal, efectuează închiderea fiscală potrivit regulilor aplicabile și instrucțiunilor aparatului. Raportul Z este documentul emis de casa de marcat, nu de RIDElance.',
  },
  {
    q: 'Cum declar raportul Z în RIDElance?',
    a: 'Apasă „Adaugă raport Z”. Introdu data înscrisă pe document, numărul real al raportului și suma aferentă numerarului (nu totalul general, dacă include alte mijloace de plată). Confirmă și trimite. Poți introduce mai multe rapoarte în aceeași zi, dacă au fost efectiv emise.',
  },
  {
    q: 'Trebuie să fotografiez fiecare raport Z?',
    a: 'Nu. Atașarea este opțională, pentru arhiva ta digitală. Păstrează originalele și pune-le la dispoziție la solicitare. Pentru aparatele fiscale cu imprimantă, respectă termenul legal de arhivare de 5 ani, potrivit OUG 28/1999.',
  },
  {
    q: 'Ce fac la finalul lunii?',
    a: 'Verifică toate rapoartele Z, emite raportul MF pentru luna încheiată, conform instrucțiunilor aparatului, și compară numerarul. Dacă raportul sumar este suficient, nu este nevoie de MF extins. Înregistrează suma și, opțional, atașează documentul. MF este doar o verificare, nu un venit suplimentar.',
  },
  {
    q: 'Ce fac dacă toate cursele sunt achitate online?',
    a: 'Pentru plata exclusiv online prin platforma digitală se aplică regulile de facturare din transportul alternativ. Pentru încasările directe prin numerar sau card/POS se aplică regulile aparatelor fiscale; aici se gestionează numai numerarul. Cere asistență pentru plăți directe prin card.',
  },
  {
    q: 'Am greșit datele sau un bon fiscal. Ce fac?',
    a: 'Corectează datele declarate în RIDElance; modificarea rămâne în istoric. Dacă eroarea este pe bonul fiscal sau pe raportul aparatului, nu modifica documentul original: urmează procedura legală și contactează suportul sau service-ul autorizat.',
  },
  {
    q: 'Casa de marcat s-a defectat. Cum procedez?',
    a: 'Anunță unitatea de service autorizată și respectă procedura legală pentru registrul special și documentele emise în perioada defectării. Comunică situația echipei RIDElance.',
  },
]
