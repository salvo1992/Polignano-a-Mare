const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

// Load the TS metadata routes without starting a Next server.
require.extensions['.ts'] = require.extensions['.tsx'] = (module, filename) => {
  const load = module.require.bind(module)
  module.require = name => load(name.startsWith('@/') ? path.resolve(__dirname, '..', name.slice(2)) : name)
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  })
  module._compile(outputText, filename)
}
// Reproduce production, where the privacy inbox is configured separately.
process.env.NEXT_PUBLIC_PRIVACY_EMAIL = 'privacy@example.test'
const { pageMetadata } = require('../lib/seo')
const { PROPERTY } = require('../lib/property')
const { LodgingJsonLd } = require('../components/lodging-json-ld')
const sitemap = require('../app/sitemap').default
const robots = require('../app/robots').default

test('the public contact email is independent of the privacy inbox', () => {
  assert.equal(PROPERTY.email, 'progettocale@gmail.com')
})

test('only public pages appear in the sitemap, with distinct Italian and social metadata', () => {
  const paths = ['/', '/camere', '/camere/1', '/camere/2', '/servizi', '/prenota', '/recensioni', '/contatti', '/cosa-vedere']
  const urls = sitemap().map(entry => entry.url)
  assert.deepEqual(urls.sort(), paths.map(route => 'https://www.al22suite.com' + route).sort())
  const pages = paths.map(route => pageMetadata(route))
  assert.equal(new Set(pages.map(page => page.title)).size, paths.length)
  assert.equal(new Set(pages.map(page => page.description)).size, paths.length)
  for (const [index, page] of pages.entries()) {
    const url = new URL(paths[index], PROPERTY.url).href
    assert.equal(page.alternates.canonical, url)
    assert.equal(page.openGraph.url, url)
    assert.deepEqual(page.robots, { index: true, follow: true })
    for (const social of [page.openGraph, page.twitter]) {
      assert.equal(social.title, page.title)
      assert.equal(social.description, page.description)
      const image = new URL(social.images[0].url)
      assert.equal(image.host, 'www.al22suite.com')
      assert.ok(fs.existsSync(path.join(__dirname, '../public', image.pathname)))
    }
  }
  assert.match(pageMetadata('/camere/1').title, /Acies/)
  assert.match(pageMetadata('/camere/2').title, /Aquarum/)
})

test('robots references the sitemap and allows crawlers to read noindex and room content', () => {
  const { rules, sitemap: url } = robots()
  assert.equal(url, 'https://www.al22suite.com/sitemap.xml')
  assert.ok(rules.allow.includes('/api/rooms$'))
  for (const route of ['/admin', '/admin-login', '/login', '/privacy', '/prenota']) {
    assert.ok(!rules.disallow.some(prefix => route.startsWith(prefix)), route)
  }
})

test('the lodging script is valid JSON-LD with shared contact details and no unverified ratings', () => {
  const html = renderToStaticMarkup(createElement(LodgingJsonLd))
  const schema = JSON.parse(html.match(/^<script type="application\/ld\+json">(.+)<\/script>$/)[1])
  assert.equal(schema['@context'], 'https://schema.org')
  assert.equal(schema['@type'], 'LodgingBusiness')
  assert.equal(schema.address.streetAddress, PROPERTY.streetAddress)
  assert.equal(PROPERTY.checkinWindow, '15:00 – 24:00')
  assert.equal(schema.checkinTime, '15:00')
  assert.equal(schema.checkoutTime, '10:00')
  for (const field of ['url', 'name', 'email', 'telephone', 'checkinTime', 'checkoutTime']) {
    assert.equal(schema[field], PROPERTY[field])
  }
  assert.ok(!('aggregateRating' in schema))
})
