import assert from 'node:assert/strict'

globalThis.window = new EventTarget()
const { cachedRead, clearReadCache } = await import('../src/lib/read-cache.ts')
let calls = 0
const load = async () => { calls += 1; return calls }
assert.deepEqual(await Promise.all([cachedRead('list', load), cachedRead('list', load)]), [1, 1])
assert.equal(calls, 1, 'concurrent reads are deduplicated')
assert.equal(await cachedRead('list', load), 1, 'completed results are reused')
window.dispatchEvent(new Event('readr:auth-change'))
assert.equal(await cachedRead('list', load), 2, 'auth changes clear private results')
window.dispatchEvent(new Event('focus'))
assert.equal(await cachedRead('list', load), 3, 'returning to the tab refreshes results')
await assert.rejects(cachedRead('failure', async () => { throw new Error('network') }))
assert.equal(await cachedRead('failure', async () => 'recovered'), 'recovered', 'errors are not cached')
clearReadCache()
let resolveOld
const old = cachedRead('list', () => new Promise((resolve) => { resolveOld = resolve }))
clearReadCache()
const fresh = await cachedRead('list', async () => 'fresh')
resolveOld('old')
await old
assert.equal(fresh, 'fresh')
assert.equal(await cachedRead('list', load), 'fresh', 'invalidated in-flight reads cannot repopulate cache')
clearReadCache()
await cachedRead('expired', load, -1)
assert.equal(await cachedRead('expired', load), 5, 'expired reads are refreshed')
delete globalThis.window
assert.equal(await cachedRead('server', load), 6)
assert.equal(await cachedRead('server', load), 7, 'server requests never share browser cache')
console.log('Read cache: deduplication, expiry, error recovery, auth/focus invalidation and isolation passed.')
