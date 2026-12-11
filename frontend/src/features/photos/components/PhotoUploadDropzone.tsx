import { useRef, useState } from 'react'
import { AlertCircle, UploadCloud, X } from 'lucide-react'
import type { RejectedUploadFile } from '@/features/photos/usePhotoUploader'
import { SUPPORTED_PHOTO_MIME_TYPES } from '@/features/photos/types'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/utils/cn'

interface PhotoUploadDropzoneProps {
  onFilesSelected: (files: File[]) => void
  validationErrors: RejectedUploadFile[]
  onDismissErrors: () => void
}

export function PhotoUploadDropzone({
  onFilesSelected,
  validationErrors,
  onDismissErrors,
}: PhotoUploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    onFilesSelected(Array.from(fileList))
  }

  return (
    <section aria-label="Upload Photos" className="flex flex-col gap-3">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          handleFiles(event.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors sm:flex-row sm:justify-between sm:px-6 sm:text-left',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-hairline bg-surface-elevated',
        )}
      >
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink-strong">
            <UploadCloud className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-medium text-ink-strong">
              Drag and drop Photos here, or choose files
            </p>
            <p className="text-xs text-ink-muted">
              Supports JPEG, PNG, WebP, and HEIC up to 50 MB each.
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept={SUPPORTED_PHOTO_MIME_TYPES.join(',')}
          aria-label="Choose Photos to upload"
          className="sr-only"
          onChange={(event) => {
            handleFiles(event.target.files)
            event.target.value = ''
          }}
        />

        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          className="h-9 shrink-0 border-hairline bg-surface text-ink-strong hover:bg-[#ebe8e3]"
        >
          Select Photos
        </Button>
      </div>

      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-failed-bg px-4 py-3 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <ul className="space-y-0.5">
              {validationErrors.map((err, index) => (
                <li key={`${err.filename}-${index}`}>
                  <span className="font-medium">{err.filename}:</span>{' '}
                  {err.reason}
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={onDismissErrors}
            aria-label="Dismiss upload validation errors"
            className="rounded p-0.5 hover:bg-destructive/10"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  )
}
