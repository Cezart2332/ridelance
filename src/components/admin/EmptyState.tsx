import { Button } from '../dashboard/pfa-ui'

/** Text și, dacă există ceva de făcut, o acțiune. Fără ilustrații. */
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="p-adm-empty">
      <p>{title}</p>
      {description && <p className="p-adm-empty__sub">{description}</p>}
      {action && (
        <Button size="sm" variant="ghost" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  )
}
