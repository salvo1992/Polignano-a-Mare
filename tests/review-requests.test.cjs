const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

require.extensions['.ts'] = require.extensions['.tsx'] = (module, filename) => {
  const load = module.require.bind(module)
  module.require = name => load(name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name)
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { esModuleInterop: true, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  })
  module._compile(outputText, filename)
}

const { GOOGLE_REVIEW_URL } = require('../lib/review-links')
const { reviewGuests, reviewChatUrl, reviewMessage, whatsappNumber } = require('../lib/review-requests')
const { ReviewRequests } = require('../components/review-requests')
const { LanguageProvider } = require('../components/language-provider')
const ReviewsSection = require('../components/ReviewsSection').default
const { BOOKING_REVIEWS_URL, GOOGLE_REVIEWS_URL, GOOGLE_MAPS_EMBED_URL } = require('../lib/review-links')
const { parsePublicReviews, recentReviews } = require('../lib/public-reviews')
const { GOOGLE_PLACE_ID } = require('../lib/review-links')
const now = new Date('2026-07-12T11:00:00Z')
const recent = {
  id: 'guest-A', status: 'confirmed', checkIn: '2026-07-08', checkOut: '2026-07-10',
  phone: '+39 333 123 4567', guestFirst: 'Anna', guestLast: 'Rossi', email: 'ar@example.invalid',
}

test('Italian checkout uses the local clock in both daylight and standard time', () => {
  const cases = [['07', '08'], ['12', '09']]
  for (const [month, hour] of cases) {
    const day = `2026-${month}-12`
    const stay = { ...recent, checkIn: `2026-${month}-10`, checkOut: day + 'T00:00:00.000Z' }
    const checkout = new Date(`${day}T${hour}:00:00Z`)
    assert.equal(reviewGuests([stay], new Date(checkout.getTime() - 1000)).length, 0)
    assert.equal(reviewGuests([stay], checkout).length, 1)
  }
})

test('only the last 30 Italian calendar days are offered and ambiguous stays stay out', () => {
  const oldest = { ...recent, checkIn: '2026-06-11', checkOut: '2026-06-13' }
  assert.equal(reviewGuests([oldest], now).length, 1)
  const invalid = [
    { ...oldest, checkOut: '2026-06-12' }, { checkIn: '2026-06-31' }, { checkIn: '' },
    { checkOut: '2026-07-13' }, { checkOut: recent.checkIn }, { checkOut: '2026-07-08junk' },
    { isTestBooking: true }, { firstName: 'Test', guestFirst: '' }, { roomName: 'Camera Acies (Test)' },
    { noShow: true }, { isBlocked: true }, { cancelledAt: '2026-07-01' }, { reviewRequestSentAt: '2026-07-11' },
  ]
  for (const patch of invalid) assert.deepEqual(reviewGuests([{ ...recent, ...patch }], now), [])
  for (const status of ['pending', 'cancelled', 'canceled', 'payment_scheduled', 'refunded', 'blocked', 'no_show', '']) {
    assert.deepEqual(reviewGuests([{ ...recent, status }], now), [])
  }
  for (const status of ['confirmed', 'paid', 'completed', 'checked_out']) {
    assert.equal(reviewGuests([{ ...recent, status }], now).length, 1)
  }
})

test('refusals suppress all records with the same normalized phone or email', () => {
  for (const flag of [
    { doNotContact: true }, { whatsappConsent: false }, { contactConsent: false }, { marketingConsent: false },
    { notifications: { promos: false } }, { notifications: { reviewRequests: false } }, { whatsappOptOut: true },
  ]) {
    const other = { ...recent, id: 'guest-B', checkIn: '2025-03-10', checkOut: '2025-03-11', ...flag }
    assert.deepEqual(reviewGuests([recent, { ...other, email: '', phone: '3331234567' }], now), [])
    assert.deepEqual(reviewGuests([{ ...other, email: recent.email.toUpperCase(), phone: '' }, recent], now), [])
  }
})

test('latest guest per contact wins, recent first, without sharing full names or email', () => {
  const duplicate = { ...recent, id: 'duplicate', email: '', phone: '00393331234567', checkOut: '2026-07-09' }
  const latest = { ...recent, id: 'latest', email: 'ab@example.invalid', phone: '+44 7700 900123', checkOut: '2026-07-11' }
  const entries = reviewGuests([duplicate, recent, latest, { ...duplicate, email: recent.email, phone: '+44 7700 900124' }], now)
  assert.deepEqual(entries.map(row => row.id), ['latest', 'guest-A'])
  assert.equal(entries[0].name, 'Anna R.')
  assert.ok(!JSON.stringify(entries).includes('@'))
  assert.deepEqual(reviewGuests([recent, { ...recent, id: 'in-house', checkOut: '2026-07-15' }], now), [])
})

test('Booking.com guests are identified by their stay channel after cross-channel exclusions', () => {
  for (const patch of [{ origin: 'booking' }, { channelName: ' Booking.com ' }, { origin: 'Booking.com' }]) {
    const stay = { ...recent, ...patch }
    assert.equal(reviewGuests([stay], now)[0].fromBooking, true)
    assert.deepEqual(reviewGuests([stay, { ...recent, id: 'other', origin: 'site', doNotContact: true }], now), [])
  }
  for (const patch of [{}, { origin: 'direct' }, { channelName: 'Direct booking' },
    { origin: 'site', channelName: 'booking.com' }, { email: 'ar@guest.booking.com' }]) {
    assert.equal(reviewGuests([{ ...recent, ...patch }], now)[0].fromBooking, false)
  }
  const markup = renderToStaticMarkup(createElement(ReviewRequests, { bookings: [recent] }))
  assert.match(markup, /Solo ospiti Booking\.com/)
})

test('wa.me accepts numeric addresses only and preserves the exact editable, neutral message', () => {
  for (const value of ['+39 333 123 4567', '0039 (333) 123-4567', '393331234567', '3331234567']) {
    assert.equal(whatsappNumber(value), '393331234567')
  }
  assert.equal(whatsappNumber('+44 7700 900123'), '447700900123')
  for (const value of ['+39 123 456 7890', '+39 375 701 7689', '00000000', '555', '1234567890', '++44123456789', '+4401234567891234567', '3331234567?text=spam', null]) {
    assert.equal(whatsappNumber(value), null)
  }
  const invitation = reviewMessage(GOOGLE_REVIEW_URL)
  assert.ok(invitation.includes(GOOGLE_REVIEW_URL))
  assert.doesNotMatch(invitation, /5 stelle|positiva|sconto|premio|Anna|Rossi/)
  const edited = invitation + '\nGrazie & a presto!'
  const link = new URL(reviewChatUrl('393331234567', edited))
  assert.equal(link.origin, 'https://wa.me')
  assert.equal(link.pathname, '/393331234567')
  assert.deepEqual([...link.searchParams], [['text', edited]])
  assert.throws(() => reviewChatUrl('123?text=spam', edited))
})

test('the initial admin view lets the host copy or edit the invitation without exposing a phone or a chat link', () => {
  const markup = renderToStaticMarkup(createElement(ReviewRequests, { bookings: [recent] }))
  assert.match(markup, /<textarea/)
  assert.match(markup, /Copia testo/)
  assert.ok(markup.includes(GOOGLE_REVIEW_URL))
  assert.doesNotMatch(markup, /wa\.me|3331234567|Rossi|guest-A|ar@example/)
  assert.ok(markup.includes('/al22-recensione-google.pdf'))
  assert.ok(fs.existsSync(path.resolve(__dirname, '../public/al22-recensione-google.pdf')))
  const errored = renderToStaticMarkup(createElement(ReviewRequests, { bookings: [recent], bookingsState: 'error' }))
  assert.match(errored, /role="alert"/)
  assert.doesNotMatch(errored, /wa\.me|Nessun contatto/)
})

test('public review sections use the right links and wait for activation before loading Maps', () => {
  for (const standalone of [true, false]) {
    const markup = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ReviewsSection, { standalone })))
    assert.ok(markup.includes(standalone ? '<h1' : '<h2'))
    for (const url of [GOOGLE_REVIEWS_URL, GOOGLE_REVIEW_URL, BOOKING_REVIEWS_URL]) {
      assert.ok(markup.includes('href="' + url + '"'))
    }
    assert.equal(markup.match(/<a href="([^"]+)"/)[1], BOOKING_REVIEWS_URL)
    assert.equal(markup.split(BOOKING_REVIEWS_URL).length, 2)
    assert.match(markup, /Più recenti/)
    assert.match(markup, /Mostra la scheda Google/)
    assert.doesNotMatch(markup, /Leggi i commenti qui|ReplyOnTheFly|Caricamento delle recensioni/)
    assert.doesNotMatch(markup, /<iframe|aggregateRating|reviews\.js|<script/)
    assert.doesNotMatch(markup.replace(/<[^>]*>/g, ''), /4\.8|4\.9|250\+|Marco Rossi|Firestore|Caricamento/)
  }
  assert.equal(new URL(GOOGLE_REVIEW_URL).searchParams.get('placeid'), 'ChIJT2kHwwrLRxMRA5GwBrAdrmk')
  assert.ok(GOOGLE_MAPS_EMBED_URL.includes('0x69ae1db006b09103'))
  assert.ok(GOOGLE_REVIEWS_URL.includes('0x69ae1db006b09103'))
  assert.ok(BOOKING_REVIEWS_URL.includes('booking.com/hotel/it/approdo-polignano-a-mare'))
  assert.equal(new URL(BOOKING_REVIEWS_URL).hash, '#tab-reviews')
})

const firstComment = {
  author: 'Test A', rating: 2, publishedAt: '2026-06-14T15:22:17.157213463Z',
  text: 'Prima prova', authorUri: 'https://www.google.com/maps/contrib/123/reviews',
}
const secondComment = {
  author: 'Test B', rating: 1, publishedAt: '2026-07-07T10:00:00Z',
  authorUri: 'javascript:alert(123)', text: 'Prova', fullText: 'Seconda prova <img src=x>',
}
const makeFeed = (...reviews) => ({ placeId: GOOGLE_PLACE_ID, reviews, reviewCount: 19, rating: 4.1 })

test('only valid textual comments from the correct, active property are eligible regardless of rating', () => {
  for (const data of [null, {}, { ...makeFeed(firstComment), blocked: true },
    { ...makeFeed(firstComment), placeId: 'other' }]) {
    assert.deepEqual(parsePublicReviews(data), { comments: [], summary: null })
  }
  const { comments, summary } = parsePublicReviews(makeFeed(
    firstComment, secondComment, firstComment, null, { ...firstComment, text: '   ', author: 'empty' },
    { ...firstComment, author: 'bad score', rating: 6 }, { ...firstComment, publishedAt: 'not a date' },
    { ...firstComment, author: 'missing', rating: null }, { ...firstComment, author: '' },
  ))
  assert.deepEqual(summary, { rating: 4.1, count: 19 })
  assert.deepEqual(comments.map(c => c.rating), [1, 2])
  assert.equal(comments[0].profile, null)
  assert.equal(comments[1].profile, firstComment.authorUri)
  assert.equal(comments[1].publishedAt, '2026-06-14T15:22:17.157Z')
})

test('age filters follow the Rome calendar and exclude future or year-old comments', () => {
  const dates = ['2025-12-23T12:00:00Z', '2025-12-24T05:10:00Z', '2026-05-31T21:59:59Z',
    '2026-05-31T22:00:00Z', '2026-09-10T18:00:00Z', '2026-12-24T05:00:00Z']
  const feed = parsePublicReviews(makeFeed(...dates.map((publishedAt, i) => ({ ...firstComment, text: String(i), publishedAt }))))
  const today = new Date('2026-12-23T16:30:00Z')
  assert.deepEqual(recentReviews(feed, false, today).comments.map(c => c.text), ['4', '3'])
  assert.deepEqual(recentReviews(feed, true, today).comments.map(c => c.text), ['4', '3', '2', '1'])
})

test('the first comment is readable in initial HTML, with safe attribution and no external embeds or trackers', () => {
  for (const standalone of [true, false]) {
    for (const list of [[firstComment, secondComment], [firstComment]]) {
      const reviews = parsePublicReviews(makeFeed(...list))
      const markup = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ReviewsSection, { standalone, reviews })))
      assert.match(markup, /Reviews by ReplyOnTheFly/)
      assert.match(markup, /<blockquote/)
      assert.match(markup, /Prima prova/)
      assert.ok(markup.includes(firstComment.authorUri))
      assert.doesNotMatch(markup, /<iframe|<script|<img|javascript:|reviews\.js|Leggi i commenti qui|aggregateRating/)
      if (list.length === 2) {
        assert.ok(markup.indexOf('Seconda prova &lt;img') < markup.indexOf('Prima prova'))
        assert.match(markup, /Recensione successiva/)
        assert.match(markup, /Recensione precedente/)
      } else assert.doesNotMatch(markup, /Recensione successiva/)
    }
  }
})

test('direct guest comments have their own attribution, no invented Google score or map link', () => {
  const direct = { source: 'direct', profile: null, author: 'A.', text: 'Una prova per il sito.', rating: 2, publishedAt: '2026-12-23T09:00:00Z' }
  const reviews = { comments: [direct], summary: null }
  const markup = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ReviewsSection, { reviews })))
  assert.match(markup, /Recensione raccolta da AL 22/)
  assert.ok(markup.includes(direct.text))
  assert.doesNotMatch(markup, /blockquote[^>]*cite=|Reviews by ReplyOnTheFly|aggregateRating/)
})

test('individual Google ratings open directly and keep the month precision and supplied order', () => {
  const items = [
    { date: '2026-12', url: 'https://maps.app.goo.gl/example1', rating: 3 },
    { date: '2026-12', url: 'https://maps.app.goo.gl/example2', rating: 5 },
    { date: '2026-07-14', url: 'https://maps.app.goo.gl/example3', topic: 'Accoglienza' },
  ]
  for (const standalone of [true, false]) {
    const markup = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ReviewsSection, { standalone, items })))
    assert.ok(markup.indexOf(items[0].url) < markup.indexOf(items[1].url))
    assert.ok(markup.indexOf(items[1].url) < markup.indexOf('<details'))
    assert.ok(markup.indexOf(items[2].url) > markup.indexOf('<details'))
    for (const item of items) assert.ok(markup.includes('href="' + item.url + '" target="_blank" rel="noopener noreferrer"'))
    const text = markup.replace(/<[^>]*>/g, '')
    assert.match(text, /3\/5dicembre 2026.*5\/5dicembre 2026.*Accoglienza14 luglio 2026/)
    assert.match(text, /Ordina recensioni per.*Più recenti/)
    assert.match(text, /Più pertinenti.*Più recenti/)
    assert.doesNotMatch(markup, /<iframe|aggregateRating/)
  }
})

test('legacy clients cannot create review placeholders or receive fabricated comments', async () => {
  const booking = await require('../app/api/booking-reviews/route').GET()
  assert.deepEqual(await booking.json(), { items: [], url: BOOKING_REVIEWS_URL, external: true })
  const sync = await require('../app/api/smoobu/sync-reviews/route').POST()
  assert.equal(sync.status, 410)
  const cron = require('../app/api/cron/sync-smoobu-reviews/route')
  const before = process.env.CRON_SECRET
  try {
    process.env.CRON_SECRET = 'test'
    assert.equal((await cron.GET(new Request('https://example.invalid'))).status, 401)
    const res = await cron.GET(new Request('https://example.invalid', { headers: { authorization: 'Bearer test' } }))
    assert.deepEqual(await res.json(), { success: true, disabled: true, synced: 0 })
  } finally {
    if (before === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = before
  }
})
