import { useState, useCallback } from 'react'
import { Button, Field, Input } from '../components/dashboard/pfa-ui'
import { SitePage } from '../components/site/SitePage'
import { TaxRow } from '../components/common/TaxRow'
import { DeductibleExpensesList } from '../components/fiscal/DeductibleExpensesList'
import { staticPageSeo, usePageSeo } from '../seo/pageSeo'

const TITLE = 'Calculator Fiscal'
const SUBTITLE = 'Estimează veniturile nete și taxele datorate pentru PFA în sistem real.'

export function CalculatorPage() {
  usePageSeo(staticPageSeo(TITLE, '/fiscal', SUBTITLE))
  const GROSS_SALARY = 4050

  const roundToInt = (value: number) => Math.round(value)
  const toNumber = (value: string) => {
    const parsed = Number(value)
    return Number.isNaN(parsed) ? 0 : parsed
  }

  const [anualIncome, setAnualIncome] = useState(0)
  const [deductibleExpenses, setDeductibleExpenses] = useState(0)
  const [realIncomeTax, setRealIncomeTax] = useState(0)
  const [realCAS, setRealCAS] = useState(0)
  const [realCASS, setRealCASS] = useState(0)
  const [netIncomeRealSystem, setNetIncomeRealSystem] = useState(0)
  /**
   * Baza de impozitare, ținută ca rezultat, nu recalculată la afișare.
   *
   * Rândul din rezumat o refăcea din venitul curent și din CAS/CASS vechi, deci după o schimbare
   * de venit fără reapăsarea butonului amesteca intrări noi cu rezultate vechi.
   */
  const [realTaxableIncome, setRealTaxableIncome] = useState(0)

  const computeTaxes = useCallback(() => {
    // 2026 Logic
    const profit = Math.max(0, anualIncome - deductibleExpenses)
    let CAS = 0
    let CASS = 0

    // CAS (25%)
    if (profit >= GROSS_SALARY * 12 && profit < GROSS_SALARY * 24) {
      CAS = 0.25 * (GROSS_SALARY * 12)
    } else if (profit >= GROSS_SALARY * 24) {
      CAS = 0.25 * (GROSS_SALARY * 24)
    }

    // CASS (10%)
    if (profit < GROSS_SALARY * 6) {
      CASS = 0.1 * (GROSS_SALARY * 6) // Minimum contribution
    } else if (profit >= GROSS_SALARY * 6 && profit < GROSS_SALARY * 72) {
      CASS = 0.1 * profit
    } else if (profit >= GROSS_SALARY * 72) {
      CASS = 0.1 * (GROSS_SALARY * 72) // Maximum cap (72 salaries in 2024+)
    }

    /*
     * Impozit pe venit: 10% din ce rămâne după contribuțiile deductibile.
     *
     * CAS se scade întreg. CASS **nu**: deductibilă e doar partea calculată pe venitul net real,
     * iar diferența plătită până la plafonul de 6 salarii nu e cheltuială deductibilă. Sub 24.300
     * lei venit net, cele două sume diferă — acolo baza ieșea prea mică și impozitul sub cel
     * datorat (la 15.000 lei venit net: 1.257 în loc de 1.350).
     *
     * `min` acoperă toate cele trei benzi: sub plafon ia 10% din venit, în banda din mijloc cele
     * două sunt egale, iar peste plafonul de 72 de salarii ia CASS-ul plafonat, deductibil întreg.
     */
    const deductibleCASS = Math.min(CASS, 0.1 * profit)
    const taxableIncome = Math.max(0, profit - CAS - deductibleCASS)
    const incomeTax = 0.1 * taxableIncome

    // Venit net PFA (What's left from your bank account = Income - Expenses - Taxes)
    const netIncomeAfterTaxes = anualIncome - deductibleExpenses - CAS - CASS - incomeTax

    setRealCAS(roundToInt(CAS))
    setRealCASS(roundToInt(CASS))
    setRealIncomeTax(roundToInt(incomeTax))
    setRealTaxableIncome(roundToInt(taxableIncome))
    setNetIncomeRealSystem(roundToInt(netIncomeAfterTaxes))
  }, [anualIncome, deductibleExpenses])

  return (
    <SitePage thin="Calculator" bold="fiscal." photo="car">
      <section className="s-section">
        <div className="s-container s-calc-page">
          <div className="s-calc">
            <div className="s-calc__side">
              <h2 className="s-calc__h">Configurare Venituri</h2>
              <div className="s-calc__fields">
                <Field label="Venit anual încasat (RON)" htmlFor="calc-income">
                  <Input
                    id="calc-income"
                    type="number"
                    inputMode="decimal"
                    placeholder="Ex: 80000"
                    onChange={(e) => setAnualIncome(toNumber(e.target.value))}
                  />
                </Field>
                <Field label="Cheltuieli deductibile (RON)" htmlFor="calc-expenses">
                  <Input
                    id="calc-expenses"
                    type="number"
                    inputMode="decimal"
                    placeholder="Ex: 5000"
                    onChange={(e) => setDeductibleExpenses(toNumber(e.target.value))}
                  />
                </Field>
                <Button variant="primary" size="lg" block onClick={computeTaxes}>
                  Calculează Taxele
                </Button>
              </div>
            </div>

            <div className="s-calc__side s-calc__side--result">
              <h2 className="s-calc__h">Rezumat Fiscal</h2>
              <div className="s-calc__rows">
                <TaxRow label="Venit impozabil" value={`${realTaxableIncome.toLocaleString()} lei`} />
                <TaxRow label="Contributii CAS" value={`${realCAS.toLocaleString()} lei`} />
                <TaxRow label="Contributii CASS" value={`${realCASS.toLocaleString()} lei`} />
                <TaxRow label="Impozit venit" value={`${realIncomeTax.toLocaleString()} lei`} />
                <hr className="s-calc__rule" />
                <TaxRow label="Venit net" value={`${netIncomeRealSystem.toLocaleString()} lei`} bold highlight />
              </div>
            </div>
          </div>

          <DeductibleExpensesList />
        </div>
      </section>
    </SitePage>
  )
}
