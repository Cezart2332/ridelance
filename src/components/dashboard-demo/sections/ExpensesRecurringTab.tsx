import { LuPlus } from 'react-icons/lu'

import { Badge, Card, Input } from '../../dashboard/pfa-ui'
import { monthlyRequiredDocuments } from '../dashboardData'

type ExpensesRecurringTabProps = {
  expenses: string[]
  expenseInput: string
  onExpenseChange: (value: string) => void
  onAddExpense: () => void
  viewMode?: 'expenses' | 'doc_recurring'
}

export function ExpensesRecurringTab({
  expenses,
  expenseInput,
  onExpenseChange,
  onAddExpense,
  viewMode,
}: ExpensesRecurringTabProps) {
  const showExpenses = !viewMode || viewMode === 'expenses'
  const showDocRecurring = !viewMode || viewMode === 'doc_recurring'

  return (
    <div className={viewMode ? 'p-demo-expenses p-demo-expenses--single' : 'p-demo-expenses'}>
      {showExpenses && (
        <Card title="Cheltuieli">
          <div className="p-demo-add">
            <Input
              value={expenseInput}
              onChange={(e) => onExpenseChange(e.target.value)}
              placeholder="Introdu numele cheltuielii"
              aria-label="Numele cheltuielii"
            />
            <label className="p-btn p-btn--primary">
              <LuPlus aria-hidden />
              Adaugă
              <input
                type="file"
                hidden
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) onAddExpense()
                }}
              />
            </label>
          </div>
          <ul className="p-demo-rows">
            {expenses.map((expense, idx) => (
              <li key={`${expense}-${idx}`}>
                <strong>{expense}</strong>
                <Badge tone="warn">În verificare</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showDocRecurring && (
        <Card title="Documente lunare obligatorii">
          <ul className="p-demo-rows">
            {monthlyRequiredDocuments.map((documentName) => (
              <li key={documentName}>
                <strong>{documentName}</strong>
                <Badge tone="accent">Obligatoriu</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
