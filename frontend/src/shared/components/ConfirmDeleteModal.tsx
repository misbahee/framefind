import { AlertTriangle } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

interface ConfirmDeleteModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  warningText?: string
  confirmLabel: string
  isPending: boolean
  errorMessage?: string | null
  onConfirm: () => void | Promise<void>
}

export function ConfirmDeleteModal({
  open,
  onOpenChange,
  title,
  description,
  warningText,
  confirmLabel,
  isPending,
  errorMessage,
  onConfirm,
}: ConfirmDeleteModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-[calc(100%-1.5rem)] sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-failed-bg text-destructive">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle className="font-serif text-xl font-medium text-ink-strong">
            {title}
          </DialogTitle>
          <DialogDescription className="text-sm leading-5 text-ink-muted">
            {description}
          </DialogDescription>
        </DialogHeader>

        {warningText && (
          <div className="rounded-lg border border-destructive/25 bg-failed-bg px-3.5 py-2.5 text-xs leading-5 text-destructive">
            {warningText}
          </div>
        )}

        {errorMessage && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        )}

        <DialogFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => void onConfirm()}
          >
            {isPending ? 'Deleting...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

