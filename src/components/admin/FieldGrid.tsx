import { useState } from 'react'

import { Button, Switch } from '../dashboard/pfa-ui'
import { Field, type FieldSpec } from './Field'
import { isEmptyValue } from './emptyValue'

/**
 * Un grup de câmpuri, cu golurile ascunse din start.
 *
 * Un câmp necompletat ocupa înainte exact cât unul plin, deci jumătate din suprafață nu spunea
 * nimic. Acum se ascund, iar dacă tot grupul e gol rămâne un singur rând care spune cât e.
 */
export function FieldGrid({ fields, columns = 3 }: { fields: FieldSpec[]; columns?: 2 | 3 }) {
  const [showEmpty, setShowEmpty] = useState(false)

  const emptyCount = fields.filter((f) => isEmptyValue(f.value)).length
  const visible = showEmpty ? fields : fields.filter((f) => !isEmptyValue(f.value))

  if (emptyCount === fields.length && !showEmpty) {
    return (
      <div className="p-kvgrid__none">
        <span>{fields.length} câmpuri necompletate</span>
        <Button size="sm" variant="ghost" onClick={() => setShowEmpty(true)}>
          Arată
        </Button>
      </div>
    )
  }

  return (
    <div className="p-kvgrid__wrap">
      {emptyCount > 0 && <Switch checked={!showEmpty} onChange={(checked) => setShowEmpty(!checked)} label={`Ascunde câmpurile necompletate (${emptyCount})`} />}

      <div className={`p-kvgrid p-kvgrid--${columns}`}>
        {visible.map((field) => (
          <Field key={field.label} {...field} />
        ))}
      </div>
    </div>
  )
}
