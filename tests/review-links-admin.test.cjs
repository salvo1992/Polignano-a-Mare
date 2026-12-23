const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const docs = new Map()
const tags = []
const key = 'siteContent/reviewLinks'
const db = {
  collection: name => ({ doc: id => ({
    path: name + '/' + id,
    async get() { return { exists: docs.has(this.path), data: () => structuredClone(docs.get(this.path)) } },
  }) }),
  async runTransaction(work) {
    const pending = new Map()
    const result = await work({
      get: ref => ref.get(),
      set: (ref, value) => pending.set(ref.path, structuredClone(value)),
    })
    for (const [id, value] of pending) docs.set(id, value)
    return result
  },
}
const firebase = {
  isFirebaseInitialized: () => true,
  getAdminDb: () => db,
  getAdminAuth: () => ({ async verifyIdToken(token) {
    if (token !== 'admin' && token !== 'guest') throw new Error('Invalid test token')
    return { uid: token }
  } }),
}

require.extensions['.ts'] = (module, filename) => {
  const load = module.require.bind(module)
  module.require = name => {
    if (name === 'server-only') return {}
    if (name === '@/lib/firebase-admin' || name === './firebase-admin') return firebase
    if (name === 'next/cache') return { revalidateTag: tag => tags.push(tag), unstable_cache: fn => fn }
    return load(name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name)
  }
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  module._compile(outputText, filename)
}

const { GET, PUT } = require('../app/api/admin/review-links/route')
const { getPublicReviewLinks } = require('../lib/review-links-server')
const { getGoogleReviews } = require('../lib/public-reviews-server')
const { GOOGLE_PLACE_ID } = require('../lib/review-links')
beforeEach(() => {
  docs.clear()
  tags.length = 0
  docs.set('users/admin', { role: 'admin' })
  docs.set('users/guest', { role: 'user' })
})

function request(body, token = 'admin') {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  return new Request('https://example.invalid/api/admin/review-links', {
    method: body === undefined ? 'GET' : 'PUT', headers, body: JSON.stringify(body),
  })
}
const put = (items, revision = 0) => PUT(request({ revision, items }))
const item = (id, date = '2024-01', host = 'maps.app.goo.gl') => ({
  date, url: 'https://' + host + '/example' + String(id).padStart(10, '0'),
})

test('public feed sends only the Google place and widget options, never browser data or credentials', async t => {
  const stub = t.mock.method(global, 'fetch', async () => Response.json({
    placeId: GOOGLE_PLACE_ID,
    reviews: [{
      author: 'Test', publishedAt: new Date().toISOString(), text: 'Example', rating: 1,
      authorPhoto: 'https://example.invalid/avatar', internal: 'not for display',
    }],
  }))
  const reviews = await getGoogleReviews()
  assert.equal(reviews.comments[0].text, 'Example')
  assert.doesNotMatch(JSON.stringify(reviews), /internal|avatar/)
  const [url, options] = stub.mock.calls[0].arguments
  assert.equal(url.origin + url.pathname, 'https://www.replyonthefly.com/api/public/widget-reviews')
  assert.deepEqual(Object.fromEntries(url.searchParams), { place: GOOGLE_PLACE_ID, max: '50', quotes: 'false' })
  assert.deepEqual(Object.keys(options.headers).sort(), ['Accept', 'User-Agent'])
  assert.equal(options.redirect, 'error')
  assert.ok(options.signal instanceof AbortSignal)
})

test('a provider block, network failure or invalid feed never fabricates a comment or a rating', async t => {
  const stub = t.mock.method(global, 'fetch')
  for (const response of [
    () => Promise.reject(new Error('timeout')), () => new Response(null, { status: 403 }),
    () => new Response(null, { status: 502 }), () => new Response('invalid json'),
    () => Response.json({ placeId: GOOGLE_PLACE_ID, rating: 5, reviewCount: 7, blocked: true, reviews: [] }),
  ]) {
    stub.mock.mockImplementation(response)
    assert.deepEqual(await getGoogleReviews(true), { comments: [], summary: null })
  }
})

test('only verified administrators can read or replace review links', async () => {
  for (const [token, status] of [['', 401], ['expired', 401], ['guest', 403]]) {
    assert.equal((await GET(request(undefined, token))).status, status)
    assert.equal((await PUT(request({ revision: 0, items: [] }, token))).status, status)
  }
  assert.equal(docs.has(key), false)
  assert.deepEqual(tags, [])
})

test('only a missing document uses the two December defaults, an empty list stays empty', async () => {
  const response = await GET(request())
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  const { revision, items } = await response.json()
  assert.equal(revision, 0)
  assert.equal(items.length, 2)
  for (const entry of items) assert.match(entry.date, /^\d{4}-12(?:-\d{2})?$/)
  assert.equal(docs.has(key), false)
  assert.equal((await put([])).status, 200)
  assert.deepEqual(await (await GET(request())).json(), { revision: 1, items: [] })
  assert.deepEqual(await getPublicReviewLinks(), [])
})

test('publishing strips query strings, preserves ties and rejects stale updates without invalidating again', async () => {
  const older = item(1)
  const first = { ...item(3, '2024-02-29', 'share.google'), rating: 5, topic: 'Accoglienza' }
  const second = { ...item(2, '2024-02-29'), rating: 1 }
  const response = await put([older, { ...first, url: first.url + '?g_st=aw' }, second])
  assert.equal(response.status, 200)
  const expected = { revision: 1, items: [first, second, older] }
  assert.deepEqual(await response.json(), expected)
  assert.deepEqual(docs.get(key), expected)
  assert.deepEqual(await getPublicReviewLinks(), expected.items)
  assert.equal((await put([], 0)).status, 409)
  assert.deepEqual(await (await GET(request())).json(), expected)
  assert.equal(tags.length, 1)
  assert.equal((await put([], 1)).status, 200)
  assert.equal(docs.get(key).revision, 2)
})

test('invalid input, duplicate targets and a thirteenth link cannot replace the list', async () => {
  const base = item(1)
  const dozen = Array.from({ length: 12 }, (_, i) => item(i))
  for (const patch of [
    { date: '2023-02-29' }, { date: '2024-13' }, { date: '2099-01' }, { date: '2099-01-01' },
    { rating: 0 }, { rating: 6 }, { rating: 2.5 }, { topic: 'a'.repeat(49) },
    { topic: '<b>test</b>' }, { guestName: 'not a supported field' },
    { url: base.url.replace('https:', 'http:') }, { url: item(1, '2024-01', 'share.google.example.invalid').url },
    { url: 'https://maps.app.goo.gl/short' }, { url: base.url + '/other' },
  ]) assert.equal((await put([{ ...base, ...patch }])).status, 400, JSON.stringify(patch))
  assert.equal((await put([base, { ...base, url: base.url + '?source=copy' }])).status, 400)
  assert.equal((await put([...dozen, item(12)])).status, 400)
  assert.equal((await put(null)).status, 400)
  assert.equal((await put([], -1)).status, 400)
  assert.equal(docs.has(key), false)
  assert.deepEqual(tags, [])
  assert.equal((await put(dozen)).status, 200)
})

test('an unreadable stored list is never silently replaced', async () => {
  const broken = { revision: 0, items: [{ url: 'invalid' }] }
  docs.set(key, broken)
  assert.equal((await GET(request())).status, 503)
  assert.equal((await put([])).status, 503)
  assert.deepEqual(await getPublicReviewLinks(), [])
  assert.deepEqual(docs.get(key), broken)
  assert.deepEqual(tags, [])
})
