import Image from 'next/image'
import type { Book } from '@/lib/types'

export function BookCover({ book, className = '' }: { book: Book; className?: string }) {
  return (
    <div className={`book-cover ${className}`} aria-label={`Capa de ${book.title}`}>
      {book.cover_url ? (
        <Image src={book.cover_url} alt={`Capa de ${book.title}`} width={300} height={450} unoptimized />
      ) : (
        <div className="book-cover-fallback">
          <span>{book.format === 'readr' ? 'Readr' : book.format}</span>
          <strong>{book.title}</strong>
          {book.author && <small>{book.author}</small>}
        </div>
      )}
    </div>
  )
}
