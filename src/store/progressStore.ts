'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/* ---------------------------------------------------------------------------
 * Progresso local-first.
 *
 * O leitor grava a posição (âncora global, capítulo e percentual) aqui no
 * mesmo frame em que o usuário rola/vira a página. O localStorage do browser
 * guarda o registro via persist do Zustand; a sincronização com o D1 acontece
 * depois, com debounce e resolução de conflito por `updated_at`.
 *
 * A chave inclui o usuário + livro + origem: dois leitores no mesmo navegador
 * nunca sobrescrevem o progresso um do outro.
 * ------------------------------------------------------------------------- */

export interface LocalProgressEntry {
  /** Índice global da primeira palavra visível. */
  anchor: number
  /** Índice do capítulo correspondente à âncora. */
  chapterIndex: number
  /** Percentual arredondado (0–100). */
  percent: number
  /** Timestamp ISO da última alteração local. */
  updatedAt: string
  /** Último `updated_at` confirmado pelo servidor (base da conciliação). */
  serverUpdatedAt: string | null
}

interface ProgressState {
  entries: Record<string, LocalProgressEntry>
  write: (key: string, entry: LocalProgressEntry) => void
  patchServerTime: (key: string, serverUpdatedAt: string | null) => void
  remove: (key: string) => void
  clear: () => void
}

const MAX_ENTRIES = 250

export const progressKey = (userId: string, bookId: string, source: string) => `${userId}:${bookId}:${source}`

function prune(entries: Record<string, LocalProgressEntry>) {
  const keys = Object.keys(entries)
  if (keys.length <= MAX_ENTRIES) return entries
  // Mantém os 250 registros mais recentes; livros antigos são relidos do D1.
  const keep = new Set(
    keys
      .sort((a, b) => Date.parse(entries[b].updatedAt) - Date.parse(entries[a].updatedAt))
      .slice(0, MAX_ENTRIES),
  )
  return Object.fromEntries(Object.entries(entries).filter(([key]) => keep.has(key)))
}

export const useProgressStore = create<ProgressState>()(persist((set) => ({
  entries: {},
  write: (key, entry) => set((state) => ({ entries: prune({ ...state.entries, [key]: entry }) })),
  patchServerTime: (key, serverUpdatedAt) => set((state) => {
    const current = state.entries[key]
    if (!current) return state
    return { entries: { ...state.entries, [key]: { ...current, serverUpdatedAt } } }
  }),
  remove: (key) => set((state) => {
    if (!state.entries[key]) return state
    const entries = { ...state.entries }
    delete entries[key]
    return { entries }
  }),
  clear: () => set({ entries: {} }),
}), {
  name: 'readr-reading-progress',
  version: 1,
  partialize: (state) => ({ entries: state.entries }),
}))

/** Leitura imperativa: usada pelo reader sem assinar re-render a cada rolagem. */
export const readLocalProgress = (key: string) => useProgressStore.getState().entries[key] ?? null

export const writeLocalProgress = (key: string, entry: LocalProgressEntry) => {
  useProgressStore.getState().write(key, entry)
}

export const patchLocalServerTime = (key: string, serverUpdatedAt: string | null) => {
  useProgressStore.getState().patchServerTime(key, serverUpdatedAt)
}
