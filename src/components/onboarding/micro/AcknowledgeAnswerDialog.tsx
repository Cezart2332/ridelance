import { Button, Dialog } from '../../dashboard/pfa-ui'

interface AcknowledgeAnswerDialogProps {
  open: boolean
  title: string
  message: string
  onAcknowledge: () => void
}

/**
 * Ce trebuie știut după o alegere care nu oprește parcursul (plățile în numerar). Un singur buton:
 * „Am înțeles” trimite răspunsul și trece mai departe.
 */
export function AcknowledgeAnswerDialog({ open, title, message, onAcknowledge }: AcknowledgeAnswerDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onAcknowledge}
      title={title}
      width={440}
      footer={
        <Button variant="primary" onClick={onAcknowledge} autoFocus>
          Am înțeles
        </Button>
      }
    >
      <p className="o-dialogtext">{message}</p>
    </Dialog>
  )
}
