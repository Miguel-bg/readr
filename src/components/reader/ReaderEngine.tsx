'use client'

import '@/styles/reader-v2.css'
import { useEffect, useState, type CSSProperties } from 'react'
import { useReaderStore } from '@/store/readerStore'
import { TextStackReader } from './v2/TextStackReader'
import { LiseurReader } from './v2/LiseurReader'
import { useBookData } from './v2/useBookData'

/* Breakpoint p/ trocar de leitor: desktop recebe o visual textstack e o
 * celular o visual liseur. Antes de 768px é mobile (mesmo critério do
 * restante do site). Durante o SSR a consulta ainda é desconhecida —
 * montamos um shell neutro e resolvemos no primeiro efeito. */
const MOBILE_QUERY = '(max-width: 767px)'

export function ReaderEngine({ bookId }: { bookId: string }) {
  const data = useBookData(bookId)
  const { theme, brightness, readingMode, readingWidth } = useReaderStore()
  const [isMobile, setIsMobile] = useState<boolean | null>(null)

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY)
    const apply = () => setIsMobile(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  // Dois modos, não dois dispositivos: `auto` mantém o padrão histórico
  // (desktop rola, celular pagina); a escolha explícita vale em qualquer tela.
  const resolvedMode = readingMode === 'auto' ? (isMobile ? 'paginated' : 'scroll') : readingMode
  const paginated = resolvedMode === 'paginated'
  const rootStyle = { '--rv-max-width': `${readingWidth}px` } as CSSProperties

  return (
    <div className={`rv-root ${paginated ? 'liseur' : ''}`} data-rv-theme={theme} style={rootStyle}>
      {isMobile === null ? (
        /* Enquanto o client-side resolve a media query, um placeholder neutro
         * evita mismatch de hidratação. */
        <div className="rv-boot" aria-hidden="true" />
      ) : paginated ? (
        <LiseurReader data={data} />
      ) : (
        <TextStackReader data={data} />
      )}
      {brightness < 100 && (
        <div className="rv-dim" style={{ opacity: (100 - brightness) / 100 }} aria-hidden="true" />
      )}
    </div>
  )
}
