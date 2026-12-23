const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { createHash } = require('node:crypto')

// No live booking, WhatsApp, database or production user is involved.
const rows = new Map()
const tags = []
const collection = 'siteGuestReviews/'
const doc = key => ({ id: key.split('/').pop(), key, get: async () => ({
  exists: rows.has(key), id: key.split('/').pop(), ref: doc(key), data: () => structuredClone(rows.get(key)),
}) })
let lock = Promise.resolve()
const db = {
  collection(name) {
    let order, filter = () => true, cap = Infinity
    return {
      doc: id => doc(name + '/' + id),
      where(field, op, value) { assert.equal(op, '=='); filter = row => row[field] === value; return this },
      orderBy(field, dir) { assert.equal(dir, 'desc'); order = field; return this },
      limit(n) { cap = n; return this },
      async get() {
        const found = [...rows].filter(([key, row]) =>
          key.startsWith(name + '/') && filter(row) && (!order || row[order]))
        if (order) found.sort((a, b) => b[1][order].localeCompare(a[1][order]))
        return { docs: await Promise.all(found.slice(0, cap).map(([key]) => doc(key).get())) }
      },
    }
  },
  runTransaction(work) {
    lock = lock.then(() => work({
      get: ref => ref.get(), set: (ref, data) => rows.set(ref.key, data),
      update: (ref, data) => rows.set(ref.key, { ...rows.get(ref.key), ...data }),
    }))
    return lock
  },
}
const admin = {
  getAdminDb: () => db, isFirebaseInitialized: () => true,
  getAdminAuth: () => ({ verifyIdToken: async token => ({ uid: token }) }),
}
require.extensions['.ts'] = (module, filename) => {
  const load = module.require.bind(module)
  module.require = name => {
    if (name === 'server-only') return {}
    if (name === 'next/cache') return { unstable_cache: fn => fn, revalidateTag: tag => tags.push(tag) }
    if (name === '@/lib/firebase-admin') return admin
    return load(name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name)
  }
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  module._compile(out.outputText, filename)
}
const api = require('../app/api/admin/guest-reviews/route')
const send = require('../app/api/guest-reviews/route').POST
const { publicGuestReviews } = require('../lib/guest-reviews-server')
const { getPublicReviews } = require('../lib/public-reviews-server')
const { GOOGLE_PLACE_ID } = require('../lib/review-links')
const request = (method, body, user = 'staff') => new Request('https://example.invalid/', {
  method, headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + user }) },
  body: body && JSON.stringify(body),
})
const date = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const stay = { status: 'confirmed', checkIn: date(5), checkOut: date(2), phone: '+39 333 123 4567' }
const input = { bookingId: 'stay-A', number: '393331234567', confirmed: true }
const invitation = async () => {
  const response = await api.POST(request('POST', input))
  assert.equal(response.status, 200)
  assert.match(response.headers.get('Cache-Control'), /no-store/)
  const { url } = await response.json()
  assert.match(url, /^https:\/\/www\.al22suite\.com\/lascia-recensione#[\w-]{43}$/)
  return new URL(url).hash.slice(1)
}
const submit = (token, patch) => send(request('POST', {
  token, author: '', rating: 1, text: 'Una prova per il test.', consent: true, ...patch,
}, null))
beforeEach(() => {
  lock = Promise.resolve()
  rows.clear()
  tags.length = 0
  rows.set('bookings/stay-A', { ...stay })
  rows.set('users/staff', { role: 'admin' })
  rows.set('users/guest', { role: 'user' })
})

test('only admins may list, moderate or prepare an invitation for a consenting completed stay', async () => {
  for (const method of ['GET', 'POST', 'PATCH']) {
    for (const [user, code] of [[null, 401], ['guest', 403]]) {
      assert.equal((await api[method](request(method, method === 'POST' ? input : undefined, user))).status, code)
    }
  }
  for (const patch of [{ bookingId: '../other' }, { confirmed: false }]) {
    assert.equal((await api.POST(request('POST', { ...input, ...patch }))).status, 400)
  }
  for (const patch of [{ noShow: true }, { whatsappOptOut: true }, { status: 'cancelled' },
    { checkOut: date(-1) }, { phone: '+39 333 123 4577' }, { isTest: true }]) {
    rows.set('bookings/stay-A', { ...stay, ...patch })
    assert.equal((await api.POST(request('POST', input))).status, 409)
  }
  assert.equal(rows.size, 3)
})

test('expiring one-use links are stable, bound to the stay, and cannot submit spam or implicit consent', async () => {
  const first = await invitation()
  assert.equal(first, await invitation())
  for (const patch of [{ consent: false }, { rating: 0 }, { text: '333 123 4567' }, { author: 'Nome Cognome' },
    { publishedAt: date(0) }, { status: 'published' }, { text: 'visita https://example.org' }]) {
    assert.equal((await submit(first, patch)).status, 400)
  }
  rows.set('bookings/stay-A', { ...stay, isCancelled: true })
  assert.equal((await submit(first)).status, 410)
  rows.set('bookings/stay-A', { ...stay })
  const key = [...rows.keys()].find(key => key.startsWith(collection))
  rows.get(key).expires = Date.now() - 1
  assert.equal((await submit(first)).status, 410)
  const replacement = await invitation()
  assert.notEqual(first, replacement)
  assert.equal((await submit(first)).status, 410)
  const pair = await Promise.all([submit(replacement), submit(replacement)])
  assert.deepEqual(pair.map(r => r.status).sort(), [201, 410])
})

test('a submitted review remains private until approved and can be removed without enabling a replay', async t => {
  rows.set('reviews/placeholder', { autoGenerated: true, rating: 5, comment: 'fake' })
  const code = await invitation()
  assert.equal((await submit(code)).status, 201)
  assert.deepEqual(await publicGuestReviews(), [])
  const { items } = await (await api.GET(request('GET'))).json()
  assert.equal(items.length, 1)
  assert.equal(items[0].status, 'pending')
  assert.equal(items[0].author, 'Ospite')
  const id = items[0].id
  assert.doesNotMatch(JSON.stringify(rows.get(collection + id)), /token|bookingId|contact|stay-A|39333/)
  assert.equal((await api.PATCH(request('PATCH', { id, action: 'publish' }))).status, 200)
  const published = await publicGuestReviews()
  assert.equal(published[0].rating, 1)
  assert.deepEqual(Object.keys(published[0]).sort(), ['author', 'profile', 'publishedAt', 'rating', 'source', 'text'])
  t.mock.method(global, 'fetch', async () => Response.json({
    placeId: GOOGLE_PLACE_ID, rating: 4.7, reviewCount: 17,
    reviews: [{ author: 'Example', rating: 5, text: 'Older comment', publishedAt: date(2) + 'T09:00:00Z' }],
  }))
  const mixed = await getPublicReviews()
  assert.deepEqual(mixed.comments.map(row => row.source), ['direct', 'google'])
  assert.deepEqual(mixed.summary, { rating: 4.7, count: 17 })
  const stats = await require('../app/api/reviews/stats/route').GET()
  assert.deepEqual(await stats.json(), {
    success: true, source: 'google', totalReviews: 17, averageRating: 4.7, bySource: { google: 17 },
  })
  assert.equal((await api.PATCH(request('PATCH', { id, action: 'remove' }))).status, 200)
  assert.deepEqual(await publicGuestReviews(), [])
  assert.equal((await submit(code)).status, 410)
  assert.equal((await api.POST(request('POST', input))).status, 409)
  assert.deepEqual(rows.get(collection + id), { status: 'removed' })
  assert.equal(tags.length, 2)
})

test('invitation form does not load external scripts, share referrers, cache or index private links', async () => {
  const response = require('../app/lascia-recensione/route').GET()
  const html = await response.text()
  const csp = response.headers.get('Content-Security-Policy')
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
  assert.match(response.headers.get('X-Robots-Tag'), /noindex/)
  assert.match(response.headers.get('Cache-Control'), /no-store/)
  assert.match(csp, /connect-src 'self'/)
  for (const element of ['script', 'style']) {
    const body = html.split('<' + element + '>')[1].split('</' + element + '>')[0]
    assert.ok(csp.includes('sha256-' + createHash('sha256').update(body).digest('base64')))
  }
  assert.match(html, /history.replaceState/)
  assert.doesNotMatch(html, /<script src|<iframe|gtag\(|analytics|localStorage|<input[^>]* checked/)
})
