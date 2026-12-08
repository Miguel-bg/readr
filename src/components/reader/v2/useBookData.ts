'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  createHighlight,
  deleteHighlight as deleteHighlightRemote,
  getBookmarks,
  getCreatedBook,
  getCurrentProfile,
  getHighlights,
  getImportedBook,
  getReadingProgress,
  registerBookRead,
  toggleBookmark,
  updateReadingProgress,
} from '@/lib/data'
import { CreatedBookSource, ImportedBookSource } from '@/lib/reader/ReaderSource'
import { patchLocalServerTime, progressKey, readLocalProgress, writeLocalProgress } from '@/store/progressStore'
import { wordCount } from './content'
import type { Book, CreatedBook, HighlightColor, ReaderBookmark, ReaderChapter, ReaderHighlight, UserProfile } from '@/lib/types'

/* Dados + persistência do livro, compartilhados entre o leitor desktop
 * (textstack) e o celular (liseur). O shell chama uma vez e distribui. */

export interface BookData {
  book: Book | null
  profile: UserProfile | null
  chapters: ReaderChapter[]
  bookmarks: ReaderBookmark[]
  highlights: ReaderHighlight[]
  chapterStarts: number[]
  chapterWordCounts: number[]
  totalWords: number
  savedAnchor: number
  savedPercent: number
  loading: boolean
  error: string
  /** true quando o erro não se resolve tentando de novo (ex.: livro pessoal de outro leitor). */
  fatal: boolean
  saveError: string
  reload: () => void
  saveProgress: (anchor: number, chapterIndex: number, percent: number) => void
  flushProgress: () => void
  toggleBookmarkAt: (anchor: number, pageNumber: number) => Promise<boolean | null>
  addHighlight: (input: { anchorStart: number; anchorEnd: number; text: string; color: HighlightColor; note?: string }) => Promise<ReaderHighlight | null>
  removeHighlight: (id: string) => Promise<void>
}

export function useBookData(bookId: string): BookData {
  const search = useSearchParams()
  const router = useRouter()
  const t = useTranslations('reader')
  const source = search.get('source') === 'created' ? 'created' : 'imported'
  const fromParam = search.get('from') || '/'

  const [book, setBook] = useState<Book | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [chapters, setChapters] = useState<ReaderChapter[]>([])
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>([])
  const [highlights, setHighlights] = useState<ReaderHighlight[]>([])
  const [savedAnchor, setSavedAnchor] = useState(0)
  const [savedPercent, setSavedPercent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [fatal, setFatal] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const bookRef = useRef<Book | null>(null)
  const profileRef = useRef<UserProfile | null>(null)
  const pendingProgress = useRef<{ anchor: number; chapterIndex: number; percent: number; updatedAt: string } | null>(null)
  const persistTimer = useRef<number | null>(null)
  const localKeyRef = useRef<string | null>(null)
  const lastServerUpdatedAt = useRef<string | null>(null)
  const syncInFlight = useRef(false)
  const flushRef = useRef<() => void>(() => {})

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      setFatal(false)
      setSaveError('')
      try {
        const currentProfile = await getCurrentProfile()
        if (!active) return
        if (!currentProfile) {
          router.replace(`/auth/login?next=${encodeURIComponent(`/book/${bookId}?source=${source}&from=${encodeURIComponent(fromParam)}`)}`)
          return
        }
        const loadedBook = source === 'created' ? await getCreatedBook(bookId) : await getImportedBook(bookId)
        if (!active) return
        if (!loadedBook) throw new Error('Livro não encontrado.')
        // Livro importado é pessoal do autor: sem cadeia de retries, mensagem direta.
        if (source !== 'created' && loadedBook.access === 'other') {
          if (!active) return
          setError(t('personalBook'))
          setFatal(true)
          return
        }
        const loadedChapters = source === 'created'
          ? await new CreatedBookSource(loadedBook, ((loadedBook as CreatedBook).chapters || []) as never).load()
          : await new ImportedBookSource(loadedBook).load()
        if (!active) return
        if (!loadedChapters.length) throw new Error('Este livro ainda não tem conteúdo legível.')
        await registerBookRead(bookId, source)
        const [progress, savedBookmarks, savedHighlights] = await Promise.all([
          getReadingProgress(currentProfile.id, loadedBook.id, loadedBook.source),
          getBookmarks(currentProfile.id, loadedBook.id, loadedBook.source),
          getHighlights(currentProfile.id, loadedBook.id, loadedBook.source).catch(() => []),
        ])
        if (!active) return
        const key = progressKey(currentProfile.id, loadedBook.id, loadedBook.source)
        localKeyRef.current = key
        const serverUpdatedAt = progress?.updated_at ? String(progress.updated_at) : null
        lastServerUpdatedAt.current = serverUpdatedAt
        // Conciliação local-first: se este navegador tem uma posição mais nova
        // (ex.: leitura offline, aba fechada antes do flush), ela vence o D1.
        const local = readLocalProgress(key)
        const localIsNewer = Boolean(local && (!serverUpdatedAt || Date.parse(local.updatedAt) > Date.parse(serverUpdatedAt)))
        const chosenAnchor = localIsNewer && local ? local.anchor : Number(progress?.anchor_offset || 0)
        const chosenPercent = localIsNewer && local ? local.percent : Number(progress?.percent || 0)
        const chosenChapter = localIsNewer && local ? local.chapterIndex : Number(progress?.current_page || 0)
        bookRef.current = loadedBook
        profileRef.current = currentProfile
        setProfile(currentProfile)
        setBook(loadedBook)
        setChapters(loadedChapters)
        setBookmarks((savedBookmarks || []) as ReaderBookmark[])
        setHighlights(savedHighlights || [])
        setSavedAnchor(chosenAnchor)
        setSavedPercent(chosenPercent)
        if (localIsNewer) {
          pendingProgress.current = { anchor: chosenAnchor, chapterIndex: chosenChapter, percent: chosenPercent, updatedAt: local!.updatedAt }
          // Empurra a posição local mais nova assim que o leitor monta.
          window.setTimeout(() => flushRef.current(), 2500)
        } else {
          writeLocalProgress(key, {
            anchor: chosenAnchor,
            chapterIndex: chosenChapter,
            percent: chosenPercent,
            updatedAt: serverUpdatedAt || new Date().toISOString(),
            serverUpdatedAt,
          })
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o leitor.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [bookId, source, reloadKey, router, fromParam, t])

  const { chapterStarts, chapterWordCounts, totalWords } = useMemo(() => {
    const starts: number[] = []
    const counts: number[] = []
    let acc = 0
    for (const chapter of chapters) {
      let words = 0
      for (const block of chapter.blocks) words += 'text' in block ? wordCount(block.text) : 0
      starts.push(acc)
      counts.push(words)
      acc += words
    }
    return { chapterStarts: starts, chapterWordCounts: counts, totalWords: acc }
  }, [chapters])

  const flushProgress = useCallback(() => {
    if (persistTimer.current !== null) { window.clearTimeout(persistTimer.current); persistTimer.current = null }
    const payload = pendingProgress.current
    const currentBook = bookRef.current
    const currentProfile = profileRef.current
    if (!payload || !currentBook || !currentProfile) return
    if (syncInFlight.current) {
      // Uma posição mais nova chegou enquanto o POST anterior ainda viajava.
      // Não empilha requests: reagenda para quando o atual terminar.
      persistTimer.current = window.setTimeout(() => flushRef.current(), 800)
      return
    }
    syncInFlight.current = true
    const sent = payload
    updateReadingProgress({
      user_id: currentProfile.id,
      book_id: currentBook.id,
      book_source: currentBook.source,
      current_page: sent.chapterIndex,
      anchor_offset: sent.anchor,
      percent: sent.percent,
      updated_at: sent.updatedAt,
      base_updated_at: lastServerUpdatedAt.current,
    }).then((saved) => {
      const serverUpdatedAt = saved?.updated_at || sent.updatedAt
      lastServerUpdatedAt.current = serverUpdatedAt
      if (localKeyRef.current) patchLocalServerTime(localKeyRef.current, serverUpdatedAt)
      if (pendingProgress.current === sent) pendingProgress.current = null
      setSaveError('')
    }).catch(() => {
      // O progresso já está no localStorage; o aviso é só sobre a nuvem.
      setSaveError(t('notSaved'))
    }).finally(() => {
      syncInFlight.current = false
      if (pendingProgress.current && pendingProgress.current !== sent && persistTimer.current === null) {
        persistTimer.current = window.setTimeout(() => flushRef.current(), 900)
      }
    })
  }, [t])

  useEffect(() => { flushRef.current = flushProgress }, [flushProgress])

  const saveProgress = useCallback((anchor: number, chapterIndex: number, percent: number) => {
    const previous = pendingProgress.current
    const updatedAt = new Date().toISOString()
    pendingProgress.current = { anchor, chapterIndex, percent, updatedAt }
    // Estado + localStorage no mesmo frame: trocar de modo, fonte ou tela
    // sempre restaura exatamente daqui, mesmo sem rede.
    setSavedAnchor(anchor)
    setSavedPercent(percent)
    if (localKeyRef.current) {
      writeLocalProgress(localKeyRef.current, {
        anchor,
        chapterIndex,
        percent,
        updatedAt,
        serverUpdatedAt: lastServerUpdatedAt.current,
      })
    }
    if (persistTimer.current !== null) { window.clearTimeout(persistTimer.current); persistTimer.current = null }
    if (previous && previous.chapterIndex !== chapterIndex) {
      // Troca de capítulo: sincroniza já, sem esperar a ociosidade.
      flushRef.current()
    } else {
      persistTimer.current = window.setTimeout(() => flushRef.current(), 3000)
    }
  }, [])

  useEffect(() => {
    const onPageHide = () => flushRef.current()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushRef.current()
    }
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      flushRef.current()
    }
  }, [])

  const toggleBookmarkAt = useCallback(async (anchor: number, pageNumber: number) => {
    const currentBook = bookRef.current
    const currentProfile = profileRef.current
    if (!currentBook || !currentProfile) return null
    try {
      const added = await toggleBookmark(currentProfile.id, currentBook.id, currentBook.source, pageNumber, '', anchor)
      const fresh = await getBookmarks(currentProfile.id, currentBook.id, currentBook.source)
      setBookmarks((fresh || []) as ReaderBookmark[])
      return added === true
    } catch {
      setSaveError(t('notSaved'))
      return null
    }
  }, [t])

  const addHighlight = useCallback(async (input: { anchorStart: number; anchorEnd: number; text: string; color: HighlightColor; note?: string }) => {
    const currentBook = bookRef.current
    const currentProfile = profileRef.current
    if (!currentBook || !currentProfile) return null
    try {
      const created = await createHighlight({
        userId: currentProfile.id,
        bookId: currentBook.id,
        source: currentBook.source,
        anchorStart: input.anchorStart,
        anchorEnd: input.anchorEnd,
        selectedText: input.text,
        color: input.color,
        note: input.note,
      })
      setHighlights((items) => [...items, created])
      return created
    } catch {
      setSaveError(t('highlightUnavailable'))
      return null
    }
  }, [t])

  const removeHighlight = useCallback(async (id: string) => {
    const currentProfile = profileRef.current
    if (!currentProfile) return
    try {
      await deleteHighlightRemote(id, currentProfile.id)
      setHighlights((items) => items.filter((item) => item.id !== id))
    } catch {
      setSaveError(t('highlightUnavailable'))
    }
  }, [t])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  return useMemo(() => ({
    book,
    profile,
    chapters,
    bookmarks,
    highlights,
    chapterStarts,
    chapterWordCounts,
    totalWords,
    savedAnchor,
    savedPercent,
    loading,
    error,
    fatal,
    saveError,
    reload,
    saveProgress,
    flushProgress,
    toggleBookmarkAt,
    addHighlight,
    removeHighlight,
  }), [book, profile, chapters, bookmarks, highlights, chapterStarts, chapterWordCounts, totalWords, savedAnchor, savedPercent, loading, error, fatal, saveError, reload, saveProgress, flushProgress, toggleBookmarkAt, addHighlight, removeHighlight])
}
