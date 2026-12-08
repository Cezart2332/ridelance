import { Button, Dialog } from '../../dashboard/pfa-ui'

interface BlockingAnswerDialogProps {
  open: boolean
  title: string
  message: string
  onClose: () => void
  onContactSupport: () => void
}

/**
 * De ce nu se poate merge mai departe după un „Nu” care oprește parcursul. Omul rămâne pe
 * întrebare: poate corecta un clic greșit sau ne poate scrie.
 */
export function BlockingAnswerDialog({ open, title, message, onClose, onContactSupport }: BlockingAnswerDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      width={440}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => {
              onClose()
              onContactSupport()
            }}
          >
            Scrie-ne
          </Button>
          <Button variant="primary" onClick={onClose} autoFocus>
            Am înțeles
          </Button>
        </>
      }
    >
      <p className="o-dialogtext">{message}</p>
    </Dialog>
  )
}
