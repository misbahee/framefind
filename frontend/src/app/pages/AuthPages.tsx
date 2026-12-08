import type { ReactNode } from 'react'
import { SignIn, SignUp } from '@clerk/react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

function getSafeRedirectTarget(rawTarget: string | null): string {
  if (
    !rawTarget ||
    !rawTarget.startsWith('/') ||
    rawTarget.startsWith('//') ||
    rawTarget.includes('\\')
  ) {
    return '/events'
  }
  try {
    const parsed = new URL(rawTarget, 'http://localhost')
    if (parsed.origin !== 'http://localhost') {
      return '/events'
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return '/events'
  }
}

const clerkAppearance = {
  variables: {
    colorPrimary: '#4a3728',
    colorBackground: '#ffffff',
    colorText: '#1c1c19',
    colorTextSecondary: '#4e453e',
    colorInputBackground: '#ffffff',
    colorInputText: '#1c1c19',
    borderRadius: '0.75rem',
    fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
  },
  elements: {
    cardBox: 'shadow-none border border-hairline rounded-xl',
    headerTitle: 'font-serif text-2xl font-medium text-ink-strong',
    formButtonPrimary: 'bg-primary hover:bg-primary/90 text-white shadow-none',
  },
} as const

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-auth-canvas text-ink-strong">
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-6 py-4">
        <Link
          to="/"
          className="font-serif text-2xl font-bold leading-8 tracking-tight text-ink-strong"
        >
          FrameFind
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink-strong"
        >
          <ArrowLeft className="size-[18px]" aria-hidden="true" />
          Back to Home
        </Link>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-6">
        {children}

        <p className="flex items-center justify-center gap-2 text-xs text-ink-muted">
          <ShieldCheck className="size-[15px]" aria-hidden="true" />
          <span>Your Selfie is never stored</span>
        </p>
      </main>
    </div>
  )
}

export function SignInPage() {
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect_url')
  const target = getSafeRedirectTarget(rawRedirect)
  const signUpUrl = rawRedirect
    ? `/sign-up?redirect_url=${encodeURIComponent(rawRedirect)}`
    : '/sign-up'

  return (
    <AuthShell>
      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl={signUpUrl}
        fallbackRedirectUrl={target}
        appearance={clerkAppearance}
      />
    </AuthShell>
  )
}

export function SignUpPage() {
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect_url')
  const target = getSafeRedirectTarget(rawRedirect)
  const signInUrl = rawRedirect
    ? `/sign-in?redirect_url=${encodeURIComponent(rawRedirect)}`
    : '/sign-in'

  return (
    <AuthShell>
      <SignUp
        routing="path"
        path="/sign-up"
        signInUrl={signInUrl}
        fallbackRedirectUrl={target}
        appearance={clerkAppearance}
      />
    </AuthShell>
  )
}
