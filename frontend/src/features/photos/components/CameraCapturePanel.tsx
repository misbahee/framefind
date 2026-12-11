import { useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'

interface CameraCapturePanelProps {
  onCapture: (file: File) => void
}

export function CameraCapturePanel({ onCapture }: CameraCapturePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [isStarting, setIsStarting] = useState(true)
  const [restartToken, setRestartToken] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function startCamera() {
      setIsStarting(true)
      setCameraError(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera capture is not supported in this browser. Please upload a portrait file instead.',
        )
        setIsStarting(false)
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        })

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error && error.message
              ? error.message
              : 'Camera access was denied.'
          setCameraError(
            `Could not access camera (${message}). Allow camera permissions or upload a portrait file.`,
          )
        }
      } finally {
        if (!cancelled) {
          setIsStarting(false)
        }
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [restartToken])

  function handleCapture() {
    const video = videoRef.current
    if (!video) return

    const width = video.videoWidth || 640
    const height = video.videoHeight || 480
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('Could not capture a frame from the camera.')
      return
    }

    context.drawImage(video, 0, 0, width, height)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Could not encode captured Selfie.')
          return
        }
        const file = new File([blob], 'selfie-capture.jpg', {
          type: 'image/jpeg',
        })
        onCapture(file)
      },
      'image/jpeg',
      0.92,
    )
  }

  if (cameraError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-destructive/30 bg-failed-bg p-6 text-center">
        <p role="alert" className="text-xs font-medium text-destructive">
          {cameraError}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRestartToken((value) => value + 1)}
          className="gap-1.5 border-hairline bg-surface text-ink-strong"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Retry Camera
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-full max-w-sm overflow-hidden rounded-xl border border-hairline bg-[#1c1917] aspect-[4/3]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live camera preview"
          className="size-full object-cover"
        />
        {isStarting && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1c1917]/80 text-xs text-white/80">
            Starting camera...
          </div>
        )}
      </div>

      <Button
        type="button"
        disabled={isStarting}
        onClick={handleCapture}
        className="h-9 gap-1.5 bg-primary text-white hover:bg-primary-hover"
      >
        <Camera className="size-4" aria-hidden="true" />
        Capture Selfie
      </Button>
    </div>
  )
}
