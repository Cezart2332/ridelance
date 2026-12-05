import { LuPaperclip, LuX } from 'react-icons/lu'

import { FilePick, IconButton } from '../../../pfa-ui'

/** Documentul atașat unui raport: PDF sau fotografie. */
export function CashFilePicker({
  label,
  files,
  existing,
  multiple = false,
  disabled,
  onChange,
}: {
  label: string
  files: File[]
  /** Ce e deja salvat, arătat sub buton. */
  existing: string[]
  multiple?: boolean
  disabled: boolean
  onChange: (files: File[]) => void
}) {
  return (
    <div className="p-stack p-stack--xs">
      <FilePick
        multiple={multiple}
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        disabled={disabled}
        testId="cash-file"
        onFiles={(picked) => onChange(multiple ? [...files, ...picked] : picked)}
      >
        {(open) => (
          <button type="button" className="p-drop" onClick={open} disabled={disabled}>
            <LuPaperclip aria-hidden />
            <strong>{label}</strong>
            <span className="p-xs p-subtle">PDF sau poză</span>
          </button>
        )}
      </FilePick>
      {files.map((file, index) => (
        <div key={`${file.name}-${index}`} className="p-row" style={{ gap: 6 }}>
          <span className="p-small p-ellipsis" style={{ flex: 1 }}>
            {file.name}
          </span>
          <IconButton size="sm" icon={LuX} label={`Scoate ${file.name}`} disabled={disabled} onClick={() => onChange(files.filter((_, i) => i !== index))} />
        </div>
      ))}
      {existing.length > 0 && (multiple || files.length === 0) && <div className="p-xs p-muted">{existing.join(', ')}</div>}
    </div>
  )
}
