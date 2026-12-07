import { NextResponse } from 'next/server'
import { getSessionUser } from '@/server/auth'
import { dispatch } from '@/server/store'
import { RpcError } from '@/lib/rpc-contract'

// Only anonymous, argument-free public lists. Private/session responses never enter this cache.
const publicReads = new Set(['library_public', 'created_list_community', 'rankings_get'])
const publicCache = new Map<string, { expires: number; json: string }>()

export async function POST(request: Request) {
  const started = performance.now()
  try {
    const body = await request.json() as { op?: string; args?: Record<string, unknown> }
    const user = await getSessionUser(request)
    const op = String(body.op || '')
    const cacheable = !user && publicReads.has(op) && Object.keys(body.args || {}).length === 0
    const hit = cacheable ? publicCache.get(op) : undefined
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'Server-Timing': `rpc;dur=${(performance.now() - started).toFixed(1)}`,
    }
    if (hit && hit.expires > Date.now()) return new Response(hit.json, { headers })
    const data = await dispatch(op, body.args ?? {}, user)
    const json = JSON.stringify({ ok: true, data })
    if (cacheable) publicCache.set(op, { json, expires: Date.now() + 10_000 })
    else if (!/(?:_get|_list|_mine|_public|_community|_search|_counts)$/.test(op)) publicCache.clear()
    headers['Server-Timing'] = `rpc;dur=${(performance.now() - started).toFixed(1)}`
    return new Response(json, { headers })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado.'
    if (error instanceof RpcError) return NextResponse.json({ ok: false, error: message, code: error.code }, { status: error.code === 'NOT_FOUND' ? 404 : 400 })
    const unauthorized = message.includes('Entre na sua conta')
    return NextResponse.json({ ok: false, error: message }, { status: unauthorized ? 401 : 400 })
  }
}
