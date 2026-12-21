import { openDocument } from '../../../../components/common/documentViewerBus'
import { accountingApi } from '../../api/accountingApi'
import { openBlob } from '../useApi'

/** Documentul încărcat se deschide în aplicație; factura din SPV, ca PDF. */
export async function openExpenseFile(file: { kind: 'CLIENT' | 'DOCUMENT' | 'E_FACTURA'; sourceId: string; fileName: string | null }): Promise<void> {
  if (file.kind === 'E_FACTURA') openBlob(await accountingApi.registers.sourceFile({ kind: 'E_FACTURA', id: file.sourceId }))
  else openDocument(file.sourceId, file.fileName ?? 'Document')
}
