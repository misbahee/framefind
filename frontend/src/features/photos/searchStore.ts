import { create } from 'zustand'
import type { SearchResponse } from './types'

interface SearchState {
  resultsByEventId: Record<string, SearchResponse>
  setSearchResult: (eventId: string, result: SearchResponse) => void
  resetAll: () => void
}

export const useSearchStore = create<SearchState>((set) => ({
  resultsByEventId: {},

  setSearchResult: (eventId, result) =>
    set((state) => ({
      resultsByEventId: {
        ...state.resultsByEventId,
        [eventId]: result,
      },
    })),

  resetAll: () => set({ resultsByEventId: {} }),
}))
