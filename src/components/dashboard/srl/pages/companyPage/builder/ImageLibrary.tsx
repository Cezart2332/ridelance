import { useState } from 'react'
import { LuTrash2, LuUpload } from 'react-icons/lu'

import { uploadUrl } from '../../../../../../lib/api'
import { prepareCoverImage } from '../../../../../../lib/imageProcessing'
import { companyService } from '../../../../../../services/company.service'
import { getErrorMessage } from '../../../../../../utils/errorHandler'
import { Button, Dialog, Empty, FilePick, IconButton, Note } from '../../../../pfa-ui'

/** Fotografiile firmei. O apăsare pe una o pune în bloc; cele încărcate rămân pentru data viitoare. */
interface ImageLibraryProps {
  images: string[]
  onImages: (images: string[]) => void
  onPick: (url: string) => void
  onClose: () => void
}

const MAX_SOURCE_BYTES = 25 * 1024 * 1024

export function ImageLibrary({ images, onImages, onPick, onClose }: ImageLibraryProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (files: File[]) => {
    setBusy(true)
    setError(null)
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/') || file.size > MAX_SOURCE_BYTES) {
          setError('Alege o imagine de cel mult 25 MB.')
          continue
        }
        const prepared = await prepareCoverImage(file)
        onImages(await companyService.uploadPageImage(prepared.file))
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error && uploadError.message === 'decode' ? 'Imaginea nu se poate citi. Salveaz-o ca JPG.' : getErrorMessage(uploadError))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (url: string) => {
    setBusy(true)
    setError(null)
    try {
      onImages(await companyService.deletePageImage(url))
    } catch (deleteError) {
      setError(getErrorMessage(deleteError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Fotografii"
      width={760}
      footer={
        <FilePick accept="image/*" multiple disabled={busy} onFiles={(files) => void upload(files)} testId="library-upload">
          {(open) => <Button variant="primary" icon={LuUpload} loading={busy} disabled={busy} onClick={open}>Încarcă fotografii</Button>}
        </FilePick>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      {images.length === 0 ? (
        <Empty title="Nicio fotografie încărcată" />
      ) : (
        <div className="p-sb-library">
          {images.map((url, index) => (
            <div key={url}>
              <button type="button" aria-label={`Alege fotografia ${index + 1}`} onClick={() => onPick(url)}>
                <img src={uploadUrl(url)} alt="" loading="lazy" />
              </button>
              <IconButton size="sm" icon={LuTrash2} label={`Șterge fotografia ${index + 1}`} disabled={busy} onClick={() => void remove(url)} />
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}
