import { useState } from 'react'
import { ArrowLeft, Camera, SearchX, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useEvent } from '@/features/events/hooks'
import { PhotoLightboxModal } from '@/features/photos/components/PhotoLightboxModal'
import { useSearchStore } from '@/features/photos/searchStore'
import { Badge } from '@/shared/components/ui/badge'

function formatSimilarityPercent(similarity: number): string {
  return `${Math.round(similarity * 100)}% match`
}

export function MatchedMomentsPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const eventQuery = useEvent(eventId)
  const searchResult = useSearchStore(
    (state) => state.resultsByEventId[eventId],
  )
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  const matches = searchResult?.matches ?? []
  const selectedMatch =
    selectedIndex !== null ? (matches[selectedIndex] ?? null) : null
  const eventName = eventQuery.data?.name ?? 'Event'

  return (
    <div className="min-h-screen bg-canvas">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/events/${eventId}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink-strong"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to {eventName}
          </Link>

          <Link
            to={`/events/${eventId}/search`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface-elevated px-3.5 text-sm font-medium text-ink-strong hover:bg-[#ebe8e3]"
          >
            <Camera className="size-4" aria-hidden="true" />
            New Selfie Search
          </Link>
        </div>

        <section className="rounded-xl border border-hairline bg-surface-elevated p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl font-medium text-ink-strong sm:text-3xl">
                Matched Moments
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                {searchResult
                  ? `${searchResult.match_count} ${searchResult.match_count === 1 ? 'match' : 'matches'} found in ${eventName}`
                  : `Ephemeral results for ${eventName}`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 text-xs text-ink-muted">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              <span>Stored in memory only</span>
            </div>
          </div>
        </section>

        {!searchResult ? (
          <section className="flex flex-col items-center gap-3 rounded-xl border border-hairline bg-surface-elevated p-8 text-center">
            <h2 className="font-serif text-xl font-medium text-ink-strong">
              No active Selfie Search results
            </h2>
            <p className="max-w-md text-sm text-ink-muted">
              Matched Moments are kept only in your browser&apos;s memory for
              this session and are never saved on the server.
            </p>
            <Link
              to={`/events/${eventId}/search`}
              className="mt-2 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Run Selfie Search
            </Link>
          </section>
        ) : matches.length === 0 ? (
          <section className="flex flex-col items-center gap-3 rounded-xl border border-hairline bg-surface-elevated p-8 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-hairline bg-surface text-ink-muted">
              <SearchX className="size-5" aria-hidden="true" />
            </div>
            <h2 className="font-serif text-xl font-medium text-ink-strong">
              No matching Photos found
            </h2>
            <p className="max-w-md text-sm text-ink-muted">
              Try a well-lit, front-facing solo portrait for better face
              matching.
            </p>
            <Link
              to={`/events/${eventId}/search`}
              className="mt-2 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Try Another Selfie
            </Link>
          </section>
        ) : (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {matches.map((match, index) => (
              <button
                key={match.photo_id}
                type="button"
                aria-label={`View ${match.filename}`}
                onClick={() => setSelectedIndex(index)}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface-elevated text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1c1917]">
                  <img
                    src={match.url}
                    alt={match.filename}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <Badge className="absolute top-2.5 right-2.5 bg-surface-elevated/95 text-ink-strong shadow-xs">
                    {formatSimilarityPercent(match.similarity)}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="truncate text-xs font-medium text-ink-strong">
                    {match.filename}
                  </span>
                </div>
              </button>
            ))}
          </section>
        )}
      </main>

      <PhotoLightboxModal
        photo={
          selectedMatch
            ? {
                id: selectedMatch.photo_id,
                filename: selectedMatch.filename,
                url: selectedMatch.url,
              }
            : null
        }
        subtitle={
          selectedMatch
            ? formatSimilarityPercent(selectedMatch.similarity)
            : undefined
        }
        open={selectedMatch !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedIndex(null)
        }}
        isOrganizer={false}
        isCover={false}
        hasPrev={selectedIndex !== null && selectedIndex > 0}
        hasNext={
          selectedIndex !== null && selectedIndex < matches.length - 1
        }
        onPrev={() =>
          setSelectedIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx))
        }
        onNext={() =>
          setSelectedIndex((idx) =>
            idx !== null && idx < matches.length - 1 ? idx + 1 : idx,
          )
        }
      />
    </div>
  )
}
