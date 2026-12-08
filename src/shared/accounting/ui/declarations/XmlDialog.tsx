import { Button, Dialog } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import { ErrorBlock, LoadingBlock } from '../components'
import { useApi } from '../useApi'

/** Indentarea unui XML pe o linie; cel deja formatat rămâne cum e. */
function prettyXml(xml: string): string {
  if (xml.includes('\n')) return xml
  let depth = 0
  return xml
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map((line) => {
      if (/^<\//.test(line)) depth = Math.max(0, depth - 1)
      const indented = `${'  '.repeat(depth)}${line}`
      if (/^<[^!?/][^>]*[^/]>$/.test(line) && !/<\/.+>$/.test(line)) depth++
      return indented
    })
    .join('\n')
}

/** F4: „Vezi XML” — read-only, formatat. */
export function XmlDialog({ versionId, title, onClose }: { versionId: string; title: string; onClose: () => void }) {
  const xml = useApi(() => accountingApi.declarations.getXml(versionId), [versionId])
  return (
    <Dialog open onClose={onClose} title={title} width={1100} footer={<Button onClick={onClose}>Închide</Button>}>
      {xml.error && <ErrorBlock message={xml.error} onRetry={xml.reload} />}
      {!xml.data && !xml.error && <LoadingBlock />}
      {xml.data && <pre className="ac-pre">{prettyXml(xml.data)}</pre>}
    </Dialog>
  )
}
