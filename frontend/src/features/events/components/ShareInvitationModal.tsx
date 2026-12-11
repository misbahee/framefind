import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { getErrorMessage } from '@/shared/api/client'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { useEventInvitationLink } from '../hooks'

interface ShareInvitationModalProps {
  eventId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShareInvitationModal({
  eventId,
  open,
  onOpenChange,
}: ShareInvitationModalProps) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const { data, isPending, isError, error, refetch } = useEventInvitationLink(
    eventId,
    open,
  )

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setCopied(false)
      setCopyError(null)
    }
    onOpenChange(nextOpen)
  }

  async function handleCopy() {
    if (!data?.invitation_url) return
    setCopyError(null)
    try {
      await navigator.clipboard.writeText(data.invitation_url)
      setCopied(true)
    } catch {
      setCopyError('Unable to copy automatically. Select and copy the link above.')
    }
  }

  const errorMessage = getErrorMessage(error, 'Unable to load Invitation link.')

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[480px] rounded-2xl border border-hairline bg-surface-elevated p-6 shadow-sm sm:max-w-[480px] sm:p-8">
        <DialogHeader className="gap-1">
          <span className="text-[11px] font-medium tracking-[1.1px] uppercase text-ink-muted">
            INVITATION
          </span>
          <DialogTitle className="font-serif text-2xl font-medium leading-8 text-ink-strong">
            Share Event Invitation
          </DialogTitle>
          <DialogDescription className="pt-1 text-sm leading-5 text-ink-muted">
            Participants can sign in with Clerk and join this Event using the
            link or QR code below.
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="flex flex-col gap-4 py-4">
            <div className="h-[220px] animate-pulse rounded-xl border border-hairline bg-[#f6f3ee]" />
            <div className="h-10 animate-pulse rounded-lg bg-surface" />
          </div>
        ) : isError || !data ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-hairline bg-[#f6f3ee] p-5">
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col items-center rounded-xl border border-hairline bg-[#f6f3ee] p-6">
              <div
                data-testid="invitation-qr-code"
                className="rounded-xl border border-hairline bg-surface-elevated p-4"
              >
                <QRCodeSVG
                  value={data.invitation_url}
                  size={144}
                  fgColor="#4a3728"
                  bgColor="#ffffff"
                  title="Event Invitation QR Code"
                />
              </div>
              <p className="mt-3 text-xs text-ink-muted">
                Scan to open Invitation
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="invitation-link-input"
                  className="text-xs font-medium text-ink-strong"
                >
                  Invitation Link
                </Label>
                {copied && (
                  <Badge className="h-auto gap-1 bg-[#d2e6ea] px-2.5 py-0.5 text-[11px] font-medium tracking-[0.22px] text-[#0c1e21]">
                    <Check className="size-3" aria-hidden="true" />
                    Copied!
                  </Badge>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  id="invitation-link-input"
                  readOnly
                  value={data.invitation_url}
                  className="h-10 flex-1 rounded-lg border-hairline bg-surface-elevated px-3 text-sm text-ink-strong"
                />
                <Button
                  type="button"
                  onClick={handleCopy}
                  className="h-10 shrink-0 rounded-lg bg-primary px-4 text-xs font-medium text-white hover:bg-primary-hover"
                >
                  Copy Link
                </Button>
              </div>

              {copyError && (
                <p role="alert" className="text-xs text-destructive">
                  {copyError}
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="border-t border-hairline bg-transparent px-0 pt-4 pb-0">
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleOpenChange(false)}
            className="h-9 rounded-lg bg-[#e8e2d9] px-5 text-xs font-medium text-ink-strong hover:bg-surface"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
