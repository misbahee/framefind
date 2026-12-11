import { Loader2, ShieldCheck } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'

interface ScanningModalProps {
  open: boolean
}

export function ScanningModal({ open }: ScanningModalProps) {
  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        className="max-w-sm text-center"
      >
        <DialogHeader className="items-center text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-surface text-primary">
            <Loader2 className="size-6 animate-spin" aria-hidden="true" />
          </div>
          <DialogTitle className="font-serif text-xl font-medium text-ink-strong">
            Scanning Event Photos
          </DialogTitle>
          <DialogDescription className="text-sm text-ink-muted">
            Comparing your Selfie strictly in memory. No Selfie or biometric
            embedding is saved.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
          <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
          <span>Ephemeral RAM-only search</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
