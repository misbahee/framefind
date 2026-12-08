import { useAuth, UserButton } from '@clerk/react'
import {
    ArrowRight,
    Camera,
    CloudUpload,
    FolderLock,
    Link2,
    Lock,
    ScanFace,
    ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/shared/components/ui/button'

const SECTION_LINKS = [
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#privacy', label: 'Privacy' },
    { href: '#for-organizers', label: 'For Organizers' },
] as const

const HERO_PHOTOS = [
    { src: '/assets/home/hero-1.jpg', alt: 'Event Participants laughing outdoors at sunset' },
    { src: '/assets/home/hero-2.jpg', alt: 'Friends toasting at an indoor reception' },
    { src: '/assets/home/hero-3.jpg', alt: 'Celebration dance floor moment' },
    { src: '/assets/home/hero-4.jpg', alt: 'Evening portraits at the Event venue' },
] as const

const HOW_IT_WORKS_STEPS = [
    {
        step: '01',
        title: 'Organizer Creates Event & Uploads Photos',
        description:
            'Upload Event Photos directly to private cloud storage via presigned URLs. Background face indexing prepares the Event without touching public feeds.',
        Icon: CloudUpload,
    },
    {
        step: '02',
        title: 'Share Private Invitation Link',
        description:
            'Send a single, scoped Invitation link to your Participants. Only Participants with the Event Invitation can access the Event.',
        Icon: Link2,
    },
    {
        step: '03',
        title: 'Participant Scans Ephemeral Selfie',
        description:
            'Participants take a quick Selfie to find every Photo they appear in. The Selfie is processed strictly in memory and never stored.',
        Icon: ScanFace,
    },
] as const

const FOCUS_RING =
    'rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

export function HomePage() {
    const { isLoaded, isSignedIn } = useAuth()

    return (
        <div className="min-h-screen bg-canvas text-primary">
            <header className="sticky top-0 z-30 border-b border-primary/10 bg-canvas/95 shadow-xs backdrop-blur-md">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                    <Link to="/" className={`flex items-center gap-2.5 ${FOCUS_RING}`}>
                        <span className="flex size-9 items-center justify-center rounded-2xl bg-primary text-white">
                            <Camera className="size-4.5" aria-hidden="true" />
                        </span>
                        <span className="font-serif text-xl font-semibold tracking-tight text-primary">
                            FrameFind
                        </span>
                    </Link>

                    <nav
                        aria-label="Sections"
                        className="hidden items-center gap-8 text-sm font-medium text-ink-muted md:flex"
                    >
                        {SECTION_LINKS.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                className={`transition-colors hover:text-primary ${FOCUS_RING}`}
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>

                    <nav aria-label="Primary" className="flex items-center gap-3">
                        {!isLoaded ? null : isSignedIn ? (
                            <>
                                <Link
                                    to="/events"
                                    className={buttonVariants({ variant: 'default', size: 'sm' })}
                                >
                                    Events Hub
                                </Link>
                                <UserButton />
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/sign-in"
                                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                                >
                                    Sign In
                                </Link>
                                <Link
                                    to="/sign-up"
                                    className={buttonVariants({ variant: 'default', size: 'sm' })}
                                >
                                    Get Started
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                <section
                    aria-labelledby="hero-heading"
                    className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24"
                >
                    <div className="flex flex-col items-start gap-7 lg:col-span-6">
                        <span className="inline-flex items-center gap-2 rounded-full bg-surface-elevated px-3.5 py-1.5 text-xs font-medium tracking-wide text-ink-muted shadow-xs ring-1 ring-primary/10">
                            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                            100% Ephemeral Selfie Search • Zero Biometric Retention
                        </span>

                        <h1
                            id="hero-heading"
                            className="font-serif text-4xl leading-[1.05] font-semibold tracking-tight text-primary sm:text-6xl"
                        >
                            Find every moment you&apos;re in, effortlessly.
                        </h1>

                        <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
                            Organizers upload Event Photos directly to private cloud storage.
                            Participants find their Photos in seconds using an ephemeral
                            Selfie—processed strictly in memory with zero biometric retention.
                        </p>

                        <div className="flex flex-wrap items-center gap-4 pt-1">
                            {!isLoaded ? null : isSignedIn ? (
                                <Link
                                    to="/events"
                                    className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-base font-medium text-white shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                    Open Events Hub
                                    <ArrowRight className="size-4" aria-hidden="true" />
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        to="/sign-up"
                                        className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-base font-medium text-white shadow-xs transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                    >
                                        Create an Event
                                        <ArrowRight className="size-4" aria-hidden="true" />
                                    </Link>
                                    <Link
                                        to="/sign-in"
                                        className="inline-flex items-center gap-2 rounded-2xl bg-surface-elevated px-6 py-3.5 text-base font-medium text-primary shadow-xs ring-1 ring-primary/15 transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                    >
                                        <Link2 className="size-4" aria-hidden="true" />
                                        Join with Invitation
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="relative lg:col-span-6">
                        <div className="flex flex-col gap-4 rounded-3xl bg-surface-elevated p-6 shadow-lg ring-1 ring-primary/10">
                            <div className="flex items-center justify-between border-b border-primary/10 pb-4">
                                <div>
                                    <p className="font-serif text-lg font-semibold text-primary">
                                        Autumn Gala 2025
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        1,240 Event Photos • Private Invitation
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-ready-bg px-3 py-1 text-xs font-medium text-ready-ink">
                                    <span
                                        className="size-2 rounded-full bg-ready-ink"
                                        aria-hidden="true"
                                    />
                                    READY
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                {HERO_PHOTOS.map((photo) => (
                                    <div
                                        key={photo.src}
                                        className="aspect-[4/3] overflow-hidden rounded-2xl bg-canvas"
                                    >
                                        <img
                                            src={photo.src}
                                            alt={photo.alt}
                                            className="size-full object-cover"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-4 flex items-center gap-3.5 rounded-3xl bg-surface-elevated p-4 shadow-xl ring-1 ring-primary/10 lg:absolute lg:-bottom-5 lg:-left-6 lg:mt-0 lg:max-w-[300px]">
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                                <ScanFace className="size-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-sm font-semibold text-primary">18 Photos Matched</p>
                                <p className="text-xs leading-snug text-muted-foreground">
                                    Ephemeral Selfie • Cleared from memory
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section
                    id="how-it-works"
                    aria-labelledby="how-it-works-heading"
                    className="border-y border-primary/10 bg-surface-elevated py-20 lg:py-24"
                >
                    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-6 lg:gap-16">
                        <div className="max-w-2xl space-y-3">
                            <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                                How It Works
                            </p>
                            <h2
                                id="how-it-works-heading"
                                className="font-serif text-3xl leading-tight font-semibold tracking-tight text-primary sm:text-4xl"
                            >
                                From camera roll to your Event Photos in three private steps.
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                            {HOW_IT_WORKS_STEPS.map(({ step, title, description, Icon }) => (
                                <article
                                    key={step}
                                    className="flex flex-col gap-3 rounded-3xl bg-canvas p-8 ring-1 ring-primary/10"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-white">
                                            <Icon className="size-5" aria-hidden="true" />
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="font-serif text-2xl font-medium text-primary/40"
                                        >
                                            {step}
                                        </span>
                                    </div>
                                    <h3 className="pt-3 font-serif text-xl font-semibold text-primary">
                                        {title}
                                    </h3>
                                    <p className="text-sm leading-relaxed text-ink-muted">
                                        {description}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section
                    id="privacy"
                    aria-labelledby="privacy-heading"
                    className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-12 px-6 py-20 lg:grid-cols-12 lg:py-24"
                >
                    <div className="space-y-3 lg:col-span-5">
                        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                            Privacy Guarantee
                        </p>
                        <h2
                            id="privacy-heading"
                            className="font-serif text-3xl leading-tight font-semibold tracking-tight text-primary sm:text-4xl"
                        >
                            Built for memories, never for surveillance.
                        </h2>
                        <p className="pt-2 text-base leading-relaxed text-ink-muted">
                            FrameFind is engineered from the ground up so that neither Organizers
                            nor Participants ever surrender biometric data.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
                        <article className="flex items-start gap-5 rounded-3xl bg-surface-elevated p-6 shadow-xs ring-1 ring-primary/10 sm:col-span-2">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-primary">
                                <ShieldCheck className="size-6" aria-hidden="true" />
                            </span>
                            <div className="space-y-1.5">
                                <h3 className="font-serif text-xl font-semibold text-primary">
                                    Zero Selfie Retention
                                </h3>
                                <p className="text-sm leading-relaxed text-ink-muted">
                                    Every Participant Selfie is processed strictly in volatile
                                    memory during the search request and discarded immediately. No
                                    facial profiles are ever saved or reused.
                                </p>
                            </div>
                        </article>

                        <article className="flex flex-col gap-2.5 rounded-3xl bg-surface-elevated p-6 shadow-xs ring-1 ring-primary/10">
                            <span className="flex size-11 items-center justify-center rounded-2xl bg-surface text-primary">
                                <Lock className="size-5" aria-hidden="true" />
                            </span>
                            <h3 className="pt-1 font-serif text-lg font-semibold text-primary">
                                Presigned S3 Access
                            </h3>
                            <p className="text-sm leading-relaxed text-ink-muted">
                                Event Photos are uploaded and served via time-limited presigned
                                cloud URLs, keeping original Photos private.
                            </p>
                        </article>

                        <article className="flex flex-col gap-2.5 rounded-3xl bg-surface-elevated p-6 shadow-xs ring-1 ring-primary/10">
                            <span className="flex size-11 items-center justify-center rounded-2xl bg-surface text-primary">
                                <FolderLock className="size-5" aria-hidden="true" />
                            </span>
                            <h3 className="pt-1 font-serif text-lg font-semibold text-primary">
                                Event-Scoped Isolation
                            </h3>
                            <p className="text-sm leading-relaxed text-ink-muted">
                                Each Event is strictly isolated. An Invitation grants access only to
                                that specific Event&apos;s Photos.
                            </p>
                        </article>
                    </div>
                </section>

                <section
                    id="for-organizers"
                    aria-labelledby="organizers-heading"
                    className="mx-auto max-w-7xl px-6 pb-20 lg:pb-24"
                >
                    <div className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-primary p-8 text-white shadow-md sm:flex-row sm:items-center sm:p-14">
                        <div className="max-w-xl space-y-3">
                            <h2
                                id="organizers-heading"
                                className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl"
                            >
                                Ready to share your next Event?
                            </h2>
                            <p className="text-base leading-relaxed text-white/80">
                                Create an Event in seconds, upload your Photos directly, and give
                                every Participant a private way to find their moments.
                            </p>
                        </div>
                        {!isLoaded ? null : (
                            <Link
                                to={isSignedIn ? '/events' : '/sign-up'}
                                className="shrink-0 rounded-2xl bg-surface-elevated px-6 py-3.5 text-base font-medium text-primary shadow-xs transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white/70"
                            >
                                {isSignedIn ? 'Go to Events Hub' : 'Create an Event'}
                            </Link>
                        )}
                    </div>
                </section>
            </main>

            <footer className="border-t border-primary/10 bg-surface-elevated">
                <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
                    <p>© 2025 FrameFind. Privacy-first event photography.</p>
                    <div className="flex flex-wrap items-center gap-6">
                        {SECTION_LINKS.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                className={`hover:text-primary ${FOCUS_RING}`}
                            >
                                {item.label}
                            </a>
                        ))}
                    </div>
                </div>
            </footer>
        </div>
    )
}
