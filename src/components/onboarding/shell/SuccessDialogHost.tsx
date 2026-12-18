import { Button, Dialog } from '../../dashboard/pfa-ui'
import { closeSuccessDialog, useSuccessDialog } from '../successDialogStore'

/** Pop-up-ul de după o acțiune reușită; vezi `successDialogStore`. */
export function SuccessDialogHost() {
  const dialog = useSuccessDialog()
  return (
    <Dialog
      open={dialog !== null}
      onClose={closeSuccessDialog}
      title={dialog?.title ?? ''}
      width={440}
      footer={
        <Button variant="primary" onClick={closeSuccessDialog}>
          Am înțeles
        </Button>
      }
    >
      <p className="o-dialogtext">{dialog?.message}</p>
    </Dialog>
  )
}
