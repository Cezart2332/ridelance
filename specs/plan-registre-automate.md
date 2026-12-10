# Plan — registre automate pentru PFA Full (admin)

Ținta: pentru PFA-urile ținute de noi (PFA Full), RJIP și REF se completează singure din Open Banking,
e-Factura și rapoartele Z. Adminul intervine doar când lipsește o informație sau sunt mai multe
potriviri posibile.

**PFAlone rămâne cum e**: titularul își trece singur încasările și plățile, cu generatorul de declarații.
Nimic din planul de mai jos nu rulează pentru PFAlone.

---

## Faza 0 — Domeniul: doar PFA Full

- Importul automat, potrivirile și coada „De rezolvat” rulează doar pentru PFA-urile cu abonament PFA Full
  (contabilitate ținută de noi).
- PFAlone: fără import automat, fără propuneri; înregistrările rămân cele trecute de titular.
- Trecerea unui PFA de pe un plan pe altul: lunile deja închise rămân cum sunt; regula nouă se aplică de la
  prima lună deschisă.

## Faza 1 — Încasările Uber / Bolt direct din bancă în RJIP

Raportul lunar al platformei nu se potrivește cu banca (Bolt plătește săptămânal), deci nu mai asociem
viramentele cu raportul.

- Fiecare intrare de la Bolt / Uber din Open Banking devine direct încasare în coloana „Încasări bancă”
  a RJIP, la data din extras, cu suma intrată. Fără așteptare, fără „de reconciliat”.
- Platforma se recunoaște ca acum: după contrapartidă și detaliile plății.
- Dispare descompunerea pe raport (payout = brut + comision) și controlul „payout-uri nereconciliate”
  pentru PFA Full.
- Reimportul aceluiași extras nu dublează nimic (cheia rămâne ID-ul tranzacției).
- Numerarul intră în continuare prin rapoartele Z.
- Suma intrată e și venitul din REF (net, decis). Raportul lunar și factura de comision se păstrează ca
  documente la dosar; nu mai blochează nimic și nu generează înregistrări.

Testul Diamantis devine: intrarea de 2.235,35 lei din 02.12 → o singură încasare în RJIP, datată 02.12;
diferența de 950,22 lei față de raportul lunar → zero înregistrări (nu se mai compară).

## Faza 2 — Plățile asociate automat cu e-Factura

- Pentru fiecare plată din bancă se caută factura primită în e-Factura, întâi după **furnizor**, apoi după
  **sumă**:
  - furnizorul: IBAN-ul beneficiarului din plată = IBAN-ul din factură (când factura îl are), CUI-ul în
    detaliile plății, sau numele normalizat;
  - suma: egală cu restul de plată al facturii.
- Potrivire unică → plata se leagă singură de factură, fără confirmare. Categoria și deductibilitatea vin
  din regula furnizorului (învățată o dată, aplicată apoi automat).
- Plăți în tranșe: mai multe plăți către același furnizor care acoperă soldul facturii → fiecare plată
  apare în RJIP la data ei, legată de aceeași factură. Funcționează și fără numărul facturii în detalii,
  când furnizorul și soldul fac potrivirea unică.
- Mai multe facturi posibile (ex. două facturi de 715 lei la același furnizor) → nu se ghicește: intră în
  coada adminului cu întrebarea exactă (faza 4).
- Factura fără plată încă: așteaptă; se leagă singură când apare plata (faza 3).

## Faza 3 — Reluarea automată

- Potrivirile se refac când apare ceva nou: tranzacție nouă din bancă, factură nouă din e-Factura,
  Z nou sau răspunsul adminului la o întrebare. Nu doar la importul zilnic.
- Ex.: factura vine azi, plata mâine → se leagă singure, fără ca adminul să revină.

## Faza 4 — Coada adminului și registrele

- „De rezolvat”, pe client și pe lună, doar cu ce n-a putut fi făcut automat, fiecare cu motivul concret
  („două facturi posibile”, „furnizor necunoscut”, „plată fără document”) și cu variantele de ales.
  Răspunsul se aplică imediat.
- O plată identificată apare în RJIP chiar dacă deductibilitatea ei e încă de stabilit.
- Când coada lunii e goală, registrele se generează fără verificare rând cu rând.
- Din fiecare rând RJIP se deschide documentul care îl justifică (factura, Z-ul, extrasul).

## Faza 5 — Teste

- Testul Diamantis adaptat (faza 1).
- Plată unică ↔ factură unică după IBAN, după CUI și după nume; tranșe 600 = 300 + 300; două facturi de
  715 lei → întrebare, nu potrivire.
- Factura înaintea plății și plata înaintea facturii → aceeași legătură.
- Reimportul extrasului, al facturilor și al Z-urilor lasă totalurile identice.
- Un PFAlone nu primește nicio înregistrare automată.

---

## Decis

- **Venitul din curse în REF = suma netă intrată în bancă.** Factura de comision rămâne doar document la
  dosar: nu se mai înregistrează ca cheltuială deductibilă, ca să nu se scadă comisionul de două ori.
- **Suma returnată de Bolt pentru impozitul de 2% rămâne în venit**, ca parte din viramentul intrat. Nu se
  mai separă din raport.
- **Lunile deja închise rămân neatinse**; regula nouă se aplică de la prima lună deschisă.

Nu mai sunt întrebări deschise; planul poate fi implementat.

## Ordinea

0 → 1 → 2 → 3 → 4, testele din faza 5 scrise odată cu fiecare fază.
