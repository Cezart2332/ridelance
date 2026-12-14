# Plan — registre ca la carte (v2)

Obiectiv: RJIP și REF corecte fără verificare rând cu rând. Fiecare leu din bancă, fiecare bon și fiecare factură
ajunge într-un singur loc, din motive pe care le putem arăta. Când lipsește o informație, sistemul pune o întrebare
precisă. Nu ghicește.

Analiză făcută pe 14.12.2026, în admin, pe două PFA Full: Emil-George Gabor (BCR, profil „Angajat”) și
Konstantinos Diamantis (BCR, ridesharing Bolt).

---

## 1. Ce am găsit

### Gabor (noiembrie–decembrie 2026, 12 înregistrări)

| # | Ce se vede | Cauza în cod |
|---|---|---|
| G1 | Taxa A.R.R. de 416 lei, plătită din bancă (George, IBAN de Trezorerie), apare ca „Plată impozite/contribuții ANAF”. | `CounterpartyRules`: orice IBAN `TREZ` = ANAF (R42). Taxa ARR e cheltuială deductibilă (taxe și tarife), nu impozit. |
| G2 | Chitanța ARR e urcată de două ori. Rezultă 2 × „card neconectat” −416, deci în RJIP 2 × (aport 416 + plată numerar 416) = 832 lei în numerar. Banii au ieșit o singură dată, din bancă. | (a) Documentul nu se deduplică (același furnizor, dată și sumă). (b) R36 (bon ↔ plată din bancă) caută doar tranzacții `CounterpartyKind.None`, iar plata era deja „Tax”. (c) R36 rulează doar pe tranzacțiile *noi*; bonul urcat după import nu mai caută plata existentă. (d) Fără plată găsită, documentul primește `PaymentMethod.Manual`, iar `ManualChannelMapping.OwnerContributionAndCash` îl face aport + numerar. **Așa ajung plățile cu cardul în numerar.** |
| G3 | Bonul Lukoil nr. 1 din 14.12 (150,08) are metoda BANK, dar nu are tranzacție bancară (banca e sincronizată până pe 13.12). RJIP arată „Extras bancar” fără extras. Când vine tranzacția, apare a doua oară. | Cheltuiala din document poate primi BANK fără `BankTransactionId`. |
| G4 | Bonul Lukoil nr. 13 din 12.12 (163,49) e trecut „card neconectat”, adică aport + numerar, deși nimeni n-a spus că s-a plătit cu cardul personal. | Aceeași presupunere implicită ca la G2(d). |
| G5 | Trei comisioane BCR rămân „Cheltuială neclasificată”: 0,51 („Comision procesare…”), 3,49 („Comision transmitere card…”), 11,51 („Încasare comision restant cont”). La Diamantis, comisioane de același fel au fost clasificate. | Regula de comision bancar prinde doar „administrare”, nu orice „Comision” plătit băncii proprii. |
| G6 | Patru plăți instant de la o rudă (820 lei în total) rămân „Încasare neidentificată”, fără variante de ales. | Corect că nu sunt venit, dar coada nu întreabă „aport titular / împrumut / venit”. |
| G7 | Trei documente în „Cheltuieli” n-au nimic citit (furnizor, dată și sumă de completat). Două sunt același fișier. | Extragerea AI a eșuat fără să spună de ce, iar fișierul nu se deduplică după hash. |

### Diamantis (decembrie 2026, 71 de înregistrări)

| # | Ce se vede | Cauza |
|---|---|---|
| D1 | „RJIP: 46 de rezolvat”. Sunt 50 de plăți cu cardul, aproape toate fără bon. | La plățile cu cardul BCR contrapartida e goală. Comerciantul stă trunchiat în detalii (`Locatie … RO LU…` = Lukoil, `MCD`, `BURG`, `KEBA`, `CART`), dar clasificarea nu-l citește de acolo. |
| D2 | 20 de plăți sunt clasificate automat „Combustibil”, fără bon. În REF intră 0 (corect: fără document nu sunt deductibile), dar lista arată „Deductibil 784,89”. | Există două cifre pentru același lucru: `deductibleAmount` (după categorie) și `refDeductibleAmount` (după document). |
| D3 | Mâncarea (fast-food, supermarket) plătită din contul PFA apare ca „cheltuială neclasificată”. | Lipsește categoria „plată personală a titularului”: nu e cheltuială și nu intră în REF. |
| D4 | Două facturi VMS de 715 lei, plătite pe 02.12 și 08.12, sunt legate corect de e-Factura, dar n-au categorie, deci deductibil 0. | Categoria nu se învață de la furnizor la prima confirmare. |
| D5 | Venitul Bolt e suma netă din bancă (2.235,35 + 2.294,42). | Decizia din `plan-registre-automate.md`. Vezi decizia 1 de mai jos: nu e varianta „ca la carte”. |
| D6 | Explicația din RJIP la Bolt e textul brut al băncii (IBAN-uri, CODFISC, referințe). | `PlatformPayouts.IncomeDescription` lipește detaliile plății. |
| D7 | Noiembrie (lună închisă) are o încasare de 1 leu din factura Oblio, „fără plată bancară găsită”. | Rămășiță a bug-ului Oblio, într-o lună blocată. Se corectează prin stornare în prima lună deschisă. |

## 2. Cauza de fond

1. **Prea multe drumuri creează înregistrări**: bancă, upload, cheltuieli, e-Factura, Z, Oblio, manual. Fiecare are
   propriile reguli de asociere și își alege singur metoda de plată la creare. Metoda nu se mai revizuiește după aceea.
2. **Potrivirile rulează doar pe ce e nou**: ce vine mai târziu (bonul după plată, plata după bon) nu mai caută
   perechea deja importată.
3. **Nu există un invariant**: nimic nu garantează că o tranzacție bancară are exact o înregistrare sau că un document
   justifică cel mult o plată. Așa apar dublurile (G2, G3).
4. **Valorile implicite ghicesc**: „card neconectat” devine aport + numerar fără ca cineva să fi spus asta.

## 3. Modelul nou (idei luate din tieout și pfasimplu-cli)

Trei straturi, fiecare cu o singură responsabilitate:

### 3.1 Fapte: ce s-a întâmplat, neschimbat

- Tranzacțiile din Open Banking, documentele (e-Factura, bonuri, chitanțe, Z, rapoartele și facturile
  platformelor) și răspunsurile adminului sau ale titularului.
- **AI-ul doar citește documentele în câmpuri.** Nu decide asocieri, categorii sau metoda de plată. Ideea vine din
  pfasimplu: fiecare câmp are o descriere și o validare. Citim și ce scrie pe bon („CARD” / „NUMERAR”), fiindcă e un
  indiciu puternic.
- Validări după citire: CUI cu cifră de control, total = suma liniilor, data în perioadă. Dacă una pică, documentul
  intră în coadă cu motivul, nu tăcut cu câmpuri goale (G7).
- Deduplicare: hash-ul fișierului, apoi cheia naturală (CUI furnizor + număr + dată + total), ca în pfasimplu.
- Comerciantul la plățile cu cardul se scoate din detalii cu un parser pe formatul fiecărei bănci (BCR:
  `Locatie <terminal> RO <comerciant>`), plus un dicționar de comercianți (Lukoil, OMV, Petrom, Rompetrol, MOL, Socar
  → combustibil; fast-food sau supermarket → „plată personală?”).

### 3.2 Potriviri: motor determinist, reprodus integral

Portăm ideile din tieout (nu biblioteca: e v0.1, Python, un singur autor):

- Sume în bani (întregi), fără rotunjiri.
- Reguli declarate, cu prioritate: plată ↔ factură e-Factura (IBAN, CUI, nume), plată ↔ bon (sumă exactă, ±N zile,
  comerciant), payout platformă ↔ raport, Z ↔ numerar.
- Fiecare candidat primește un scor (diferență de sumă, distanță în zile, referință). O pereche se acceptă **doar dacă
  fiecare parte e cea mai bună pentru cealaltă (mutual best)**. Egalitățile devin întrebare, nu potrivire (cele două
  facturi VMS de 715).
- Tranșe și grupuri: mai multe plăți pentru o factură (subset search, mărginit).
- **Invariant verificat la fiecare rulare**: fiecare fapt ajunge exact într-o potrivire sau într-o excepție cu
  motiv. Dacă invariantul e încălcat, rularea se oprește; nu se generează registre greșite.
- Fiecare potrivire are o explicație în limbaj simplu („aceeași sumă, aceeași zi, Lukoil în detaliile plății”).
- Luna deschisă se recalculează **integral** la orice fapt nou: tranzacție, document sau răspuns. Rezultatul e o
  funcție pură de fapte + răspunsuri, deci reimportul nu schimbă nimic.

### 3.3 Registre: doar derivate

RJIP și REF se generează din potriviri și nu se editează direct. O corectură înseamnă un răspuns sau un fapt nou.
Lunile închise nu se ating; erorile lor se corectează prin stornare în prima lună deschisă (D7).

### 3.4 Canalul de plată: reparația pentru „card trecut la numerar”

| Canal | Când e permis |
|---|---|
| Bancă | Doar dacă e legat de o tranzacție reală din contul conectat. |
| Numerar | Raport Z, chitanță, sau bon pe care scrie NUMERAR, la un PFA cu numerar activ. |
| Card personal (aport + plată) | Doar după răspunsul explicit „am plătit cu cardul personal”. **Niciodată implicit.** |
| Necunoscut | Documentul așteaptă plata și nu intră în RJIP. După N zile fără pereche, apare întrebarea „Cum a fost plătit?”, cu tranzacțiile candidate, card personal și numerar. |

### 3.5 Tabelul de clasificare, cu temeiul legal

O singură tabelă, versionată pe date de valabilitate. Pentru fiecare categorie: documentul cerut, coloana din RJIP,
efectul în REF, procentul deductibil și articolul din Codul fiscal. Exemple:

- Comision bancar (orice „comision” încasat de banca proprie): cheltuială deductibilă, documentul e extrasul (G5).
- Taxe și tarife către instituții (ARR, RAR, primărie): cheltuială deductibilă. Plata la un IBAN de Trezorerie
  înseamnă buget, nu ANAF: se decide după beneficiar și detalii (G1).
- Impozite și contribuții proprii (ANAF): nu e cheltuială.
- Transfer de la titular sau de la o rudă: aport sau împrumut, nu venit. Se întreabă, cu variante (G6).
- Plată personală din contul PFA: prelevare a titularului. Nu e cheltuială și nu intră în REF (D3).
- Combustibil: deductibil doar cu bon sau factură pe CUI-ul PFA. Fără document, în REF intră 0 și **interfața arată
  tot 0** (o singură cifră „deductibil”, D2). Procentul (50% sau 100%) vine din profilul vehiculului.
- Regulile învățate: prima confirmare a unui furnizor sau comerciant se salvează și se aplică automat data viitoare
  (D4).

## 4. Modelul AI

Acum: `google/gemini-3.8-flash`, **0,825 $ / 4,125 $** pe milion de tokeni (intrare/ieșire), de opt ori mai scump
decât Haiku 5.5.

La prețul lui Haiku 5.5 (0,10 $ / 0,50 $, cu imagini) sunt pe OpenRouter trei modele:

| Model | Preț in/out | Ce știm |
|---|---|---|
| `anthropic/claude-haiku-5.5` | 0,10 / 0,50 (batch 0,05 / 0,25) | Citește PDF nativ. 100% pe un test independent de pagini scanate (ocr-bench). Peste 100K tokeni pe cerere, prețul crește de 5 ori; un bon e mult sub prag. |
| `meta/muse-ember` | 0,10 / 0,50 | Citește PDF nativ. Cel mai bun pe PerceptionBench (80,6, cifră raportată de Meta) și pe pagini scanate grele (47,1). |
| `openai/gpt-6-luna` | 0,10 / 0,50 | Cel mai slab la imagini dintre cele trei (62,8 PerceptionBench, 38,2 pe scanări grele). |

**Decizia (14.12.2026): `google/gemini-4-hydrogen`** (1,5 $ / 7,5 $; batch 0,75 / 3,75), implicit în cod și în
`docker-compose.hub.yml`. Se schimbă doar din `OPENROUTER_MODEL`, fără cod.

## 4.1 Ce s-a implementat

- Potrivirea document ↔ plată (`DocumentPayments`): un bon trecut „numerar” sau „card neconectat” se leagă de plata din
  bancă cu aceeași sumă, ± 3 zile, același comerciant, doar când perechea e unică; plata „inventată” se anulează (suma 0,
  cu audit). Același bon încărcat de două ori rămâne o singură plată.
- Taxele la instituții (A.R.R., R.A.R., primărie, ONRC) plătite prin Trezorerie nu mai sunt „impozit ANAF”; categorie
  nouă „Taxe și tarife”. Comisioanele BCR („Comision …”) sunt sigur comision bancar. Banii de la o rudă devin propunere
  de aport, nu venit neidentificat.
- Bolt/Uber în RJIP: „Încasare Bolt din curse, ref. PIDnnn”.
- Refacere la deploy (`LedgerRebuildJob`, inițial versiunea `registre-ca-la-carte-v1`): o singură dată pe PFA, doar lunile
  deschise; ce e verificat de om, blocat sau asociat cu documente rămâne neatins.
- Din tieout: scor pe fiecare pereche bon ↔ plată (zile, cât de sigur e comerciantul, ce scrie pe bon); se leagă doar
  perechea cea mai bună pentru ambele; egalitățile devin „Bon de ales” în „De rezolvat”; explicația concretă a fiecărei
  legături în audit („Aceeași sumă (250,00 lei), aceeași zi, OMV PETROM SA în extras, pe bon scrie CARD.”).
- Invariantul: controlul „Fiecare tranzacție și document o singură dată” la închiderea lunii (tranzacții lipsă, sume
  care nu se pupă, bonuri fără plată, un document pe două plăți).
- Din pfasimplu: validări după citire (CUI cu cifră de control, total = suma liniilor, data, câmpuri lipsă), afișate la
  încărcare; „CARD” / „NUMERAR” citit de pe bon (preselectează „Cum ai plătit?”; pe NUMERAR nu se leagă nicio plată din
  bancă); același fișier (SHA-256) sau același bon (CUI + număr + dată + total) nu intră de două ori.
- Comerciantul plăților cu cardul BCR din „Locatie … RO …”, completat din dicționar când e tăiat.
- Canalul de plată (3.4): „Bancă” doar cu o tranzacție din extras (manual: refuzat; modificare: refuzată; o tranzacție
  din extras rămâne „Bancă”); stornările și corecțiile sunt exceptate. Formularul manual pornește de la numerar.
  Plățile vechi „Bancă” fără tranzacție își caută plata la import, iar controlul lunii le arată până atunci.
- „Necunoscut” (3.4): documentul încărcat fără răspuns intră în aceeași potrivire cu scor și se leagă singur de plata
  din extras, oricare a venit prima. După 5 zile fără pereche (`UnpaidDocumentDays`) apare „Cum a fost plătit?” în
  „De rezolvat”, cu plățile de aceeași sumă, numerar și card / cont neconectat. Documentul necitit întreabă imediat;
  data și totalul se completează la răspuns, fără să rescrie ce s-a citit.
- Controlul invariantului rulează și după fiecare import (notele „Control: …”), nu doar la închiderea lunii.
- Tabelul de clasificare (3.5): fiecare categorie are temeiul legal (Cod fiscal art. 68, verificat pe textul ANAF) și
  documentul cerut, afișate în „Reguli fiscale”. Plata personală apare „Plată personală a titularului (prelevare)”,
  nedeductibilă (alin. 7 lit. a).
- Reguli învățate (D4): categoria aleasă de om rămâne a furnizorului și se aplică plăților lui fără categorie, acum și
  la importurile următoare; ultima alegere câștigă; plata personală nu se învață.
- Versiunea refacerii la deploy: `registre-ca-la-carte-v3`.
- Teste: bonul înaintea plății și plata înaintea bonului dau aceeași legătură; ordinea sosirii nu schimbă perechile;
  reimportul lasă totul identic; „Cum a fost plătit?” cu fiecare răspuns; canalul; regulile învățate; migrația.
- Comerciantul la celelalte bănci (BT, ING, Raiffeisen, Revolut): fără să presupunem formatul detaliilor, se caută în
  text numele întregi din dicționar, ca cuvinte; se acceptă doar un singur comerciant cunoscut.
- Rămâne deschis: venitul ridesharing brut vs net (acum net); curățenia din etapa 0 pe datele reale (cere acordul tău);
  testul e2e pe Postgres (Docker cere hypervisorul Windows pornit).

## 5. Etape

0. **Curățenie pe cei doi clienți**, după ce se implementează: o dublură ARR stornată, plata ARR reclasificată,
   comisioanele clasificate, întrebările pentru transferurile de la rudă, VMS clasificat, leul Oblio stornat în
   decembrie.
1. **Faptele**: deduplicarea documentelor, validările după citire, parserul de comerciant BCR (apoi ING, BT,
   Raiffeisen, Revolut), testul de model și schimbarea lui.
2. **Motorul de potriviri**: reguli, mutual best, ambiguitate cu întrebare, invariantul, explicațiile, recalcularea
   integrală a lunii deschise. Înlocuiește R36, `InvoiceMatching`, `MatchProposals` și asocierile din fiecare sursă.
3. **Canalul de plată** (3.4): fără `Manual` implicit; întrebarea „Cum a fost plătit?”.
4. **Tabelul de clasificare** (3.5), cu temei legal și reguli învățate.
5. **Registrele**: explicații curate în RJIP (D6), o singură cifră „deductibil”, stornarea pentru lunile închise.
6. **Testele**: cazurile reale de mai sus devin teste fixe (anonimizate). Mai adăugăm: bonul înaintea plății și
   plata înaintea bonului dau aceeași legătură; documentul urcat de două ori dă o singură înregistrare; reimportul
   lasă totalurile identice.

## 6. Decizii de luat

1. **Venitul din ridesharing: brut sau net?** Ghidurile pe care le-am găsit (art. 68 alin. 2 Cod fiscal) spun:
   venitul = valoarea curselor din raportul platformei, comisionul = cheltuială pe factura platformei (care oricum
   intră în D301/D390). Cu net, cursele plătite cash nu apar nicăieri, iar comisionul e în D301 dar nu în REF.
   **Recomand brut**, cu payout-ul din bancă doar ca dovadă de încasare. Asta răstoarnă decizia din
   `plan-registre-automate.md`.
2. **Plata cu cardul personal în RJIP**: aport + plată în numerar (cum e acum) sau doar plată? Sursele nu sunt de
   acord. Recomand să rămână aport + numerar, dar numai după răspunsul explicit (3.4).
3. **Testul de model** pe documente reale (secțiunea 4).

## Surse

- pfasimplu-cli: https://github.com/ClimenteA/pfasimplu-cli
- tieout: https://pypi.org/project/tieout/ · https://github.com/Vinay-K-Rajith/tieout
- Venit brut / comision ridesharing: https://contapp.ro/blog/contabilitate-uber-bolt-pfa/ ·
  https://quickconta.ro/blog/contabilitate-pfa-bolt-uber-ghid-complet · https://www.uberfleet.ro/ghid-fiscal-pfa-ridesharing/
- Plăți cu cardul personal: https://www.fiscalitatea.ro/plati-cu-cardul-personal-la-un-pfa-cum-le-decontezi-si-cum-le-inregistrezi-25069/ ·
  https://contapp.ro/blog/ai-platit-facturi-ale-pfa-ului-din-contul-personal-iata-ce-trebuie-sa-faci/
- Bon fiscal combustibil / art. 68 alin. (7): https://infotva.manager.ro/articole/legislatie/deductibilitate-cheltuieli-cu-bon-fiscal-fara-cif-cum-procedam-11703.html
- REF pentru persoane fizice (OMFP 3254/2017): https://contabilul.manager.ro/a/29785/registrul-de-evidenta-fiscala-ghid-practic-pentru-pfa-cu-exemple-de-completare.html
- Prețuri modele: https://openrouter.ai/api/v1/models (citit pe 14.12.2026)
- Comparații modele: https://thenomet.github.io/ocr-bench/ · https://open-ocr.com/rankings · https://officechai.com/ai/muse-ember-benchmarks/
