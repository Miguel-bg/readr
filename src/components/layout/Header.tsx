'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { FormEvent, useEffect, useState } from 'react'
import { Moon, Search, Sun, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'

export function Header({ name, avatarUrl }: { name?: string; avatarUrl?: string | null }) {
  const router = useRouter()
  const t = useTranslations('common')
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [query, setQuery] = useState('')
  function search(event: FormEvent) {
    event.preventDefault()
    const value = query.trim()
    router.push(value ? `/library/community?query=${encodeURIComponent(value)}` : '/library/community')
  }
  return (
    <header className="flex h-[92px] items-center justify-between gap-4 px-5 sm:px-8 lg:h-[105px] lg:px-11">
      <form onSubmit={search} className="relative flex max-w-[510px] flex-1 items-center" role="search">
        <Search className="absolute left-0 text-ink" size={18} strokeWidth={1.7} />
        <input id="search-input" value={query} onChange={(event) => setQuery(event.target.value)} className="w-full bg-transparent py-3 pl-8 pr-3 text-xs outline-none placeholder:text-muted" placeholder="Buscar por livro ou autor..." aria-label="Buscar livros" />
      </form>
      <div className="flex items-center gap-2"><button onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')} className="grid size-9 place-items-center rounded-full hover:bg-white/50" aria-label={mounted && resolvedTheme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} disabled={!mounted}>{mounted && resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button><Link href={name ? '/profile' : '/auth/login'} prefetch className="flex items-center gap-3">
        <span className="grid size-9 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#ead4b0] to-[#273b34] text-sm font-semibold text-white">
          {avatarUrl ? <Image src={avatarUrl} alt={`Avatar de ${name || 'usuário'}`} width={36} height={36} unoptimized className="size-full object-cover" /> : name ? name.charAt(0).toUpperCase() : <UserRound size={16} />}
        </span>
        <span className="hidden text-sm font-medium md:block">{name || t('signIn')}</span>
      </Link></div>
    </header>
  )
}
