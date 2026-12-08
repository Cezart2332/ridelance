import { useState } from 'react'
import { cx } from '../dashboard/pfa-ui'
import { deductibleExpensesData } from '../../data/cheltuieliDeductibile'

export function DeductibleExpensesList() {
  const [activeTab, setActiveTab] = useState(0)

  if (!deductibleExpensesData || deductibleExpensesData.length === 0) {
    return null
  }

  const activeCategory = deductibleExpensesData[activeTab]

  return (
    <div className="s-deduct">
      <h2 className="s-deduct__title">Cheltuieli Deductibile</h2>

      <div className="s-deduct__box">
        <div className="s-deduct__tabs" role="tablist" aria-label="Categorii de cheltuieli">
          {deductibleExpensesData.map((category, index) => (
            <button
              key={category.name}
              type="button"
              role="tab"
              aria-selected={index === activeTab}
              className={cx('s-deduct__tab', index === activeTab && 'is-on')}
              onClick={() => setActiveTab(index)}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="s-deduct__items" role="tabpanel">
          {activeCategory.items.map((item) => (
            <div key={item.name} className="s-deduct__item">
              <span>{item.name}</span>
              <b>{item.deductible}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
