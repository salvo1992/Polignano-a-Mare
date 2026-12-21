const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

require.extensions['.ts'] = (module, filename) => {
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  module._compile(source, filename)
}
const { DEFAULT_ROOM_CONTENT, roomContentSchema, resolveRoomContent, getBookingCover, withRoomContent, MAX_PHOTO_BYTES, MAX_UPLOAD_BYTES } = require('../lib/room-content.ts')
const { roomNameInput, normalizeRoomName } = require('../lib/room-names.ts')
const { getRoomName, getRoomIdByName, resolveToLocalRoomId, convertLocalIdToSmoobuApartmentId } = require('../lib/room-mapping.ts')
const { saveRoomContent, RoomContentError } = require('../lib/room-content-save.ts')
const current = () => structuredClone(DEFAULT_ROOM_CONTENT[0])
const draftOf = room => { const { id, ...draft } = room; return draft }
const jpeg = (key = 'photo-new', size = 12) => {
  const bytes = new Uint8Array(size); bytes.set([255, 216, 255]); return { key, bytes, type: 'image/jpeg' }
}
function harness(overrides = {}) {
  const state = { uploaded: [], removed: [], committed: [] }
  return { state, deps: {
    upload: async (id, file) => { state.uploaded.push(file.key); return { path: `${id}/${file.key}`, src: `https://test.invalid/${id}/${file.key}` } },
    removeUpload: async path => { state.removed.push(path) },
    commit: async (room, revision) => { state.committed.push({ room, revision }) },
    ...overrides,
  } }
}

test('both existing room defaults are valid and retain their identity', () => {
  for (const room of DEFAULT_ROOM_CONTENT) assert.equal(roomContentSchema.safeParse(draftOf(room)).success, true)
  assert.deepEqual(DEFAULT_ROOM_CONTENT.map(room => room.id), ['1', '2'])
  assert.equal(resolveRoomContent('2', undefined).name, DEFAULT_ROOM_CONTENT[1].name)
})

test('ordinary spaces survive typing, pasted separators normalize, and save trims only at submission', async () => {
  let value = ''
  for (const char of 'Suite Acies ') value = roomNameInput(value + char)
  assert.equal(value, 'Suite Acies ')
  assert.equal(roomNameInput('Suite\u00a0\u202f'), 'Suite  ')
  const room = current(), { state, deps } = harness()
  await saveRoomContent(room, { ...draftOf(room), name: '  Suite\u00a0\u202fcon\u200bterrazzo  privato ' }, [], deps)
  assert.equal(state.committed[0].room.name, 'Suite con terrazzo privato')
  assert.equal(state.committed[0].room.id, '1')
  await assert.rejects(saveRoomContent(room, { ...draftOf(room), name: ' \u00a0\u200b ' }, [], deps), RoomContentError)
})

test('fallback, Firestore and old booking labels resolve to the same suite without changing Smoobu IDs', () => {
  const cases = [
    ['1', 'Suite Acies con Balcone Vista Mare', 'Suite Acies con Balcone', '3076136'],
    ['2', 'Suite Aquarum con Jacuzzi e Sauna Private', 'Suite Acquaroom con Idromassaggio', '3075296'],
  ]
  for (const [id, name, old, apartment] of cases) {
    const room = resolveRoomContent(id, undefined)
    assert.equal(room.name, name)
    assert.equal(getRoomName(id), name)
    assert.equal(convertLocalIdToSmoobuApartmentId(id), apartment)
    for (const label of [old, name.replaceAll(' ', '\u00a0'), name.replaceAll(' ', '')]) {
      const restored = resolveRoomContent(id, { ...draftOf(room), name: label, revision: 3 })
      assert.equal(restored.name, name)
      assert.equal(restored.revision, 3)
      assert.equal(getRoomIdByName(label), id)
      assert.equal(resolveToLocalRoomId(label), id)
      assert.match(getBookingCover(label).alt, id === '1' ? /Acies/ : /Aquarum/)
    }
  }
  assert.equal(resolveToLocalRoomId('Acquaroom'), '2')
  assert.equal(normalizeRoomName('Suite Acies con terrazzo'), 'Suite Acies con terrazzo')
})

test('only original image captions are upgraded and custom descriptions and photo order survive', () => {
  const room = current()
  const photos = [
    { src: '/camera/camera5.jpg', alt: 'Polignano di notte' },
    { src: '/camera/camera6.jpg', alt: 'Terrazzo di sera' },
    { src: 'https://test.invalid/upload.jpg', alt: 'Camera con vista' },
    { src: 'https://test.invalid/next.jpg', alt: '' },
  ]
  const restored = resolveRoomContent('1', { ...draftOf(room), description: 'Descrizione personalizzata', photos })
  assert.equal(restored.description, 'Descrizione personalizzata')
  assert.deepEqual(restored.photos.map(photo => photo.src), photos.map(photo => photo.src))
  assert.match(restored.photos[0].alt, /divano verde/)
  assert.deepEqual(restored.photos.slice(1), photos.slice(1))
  assert.match(withRoomContent(restored).photos[3].alt, /Acies/)
  assert.equal(restored.photos[3].alt, '')
})

test('public photo optimization preserves stored originals and custom uploads', () => {
  const path = require('node:path')
  const { photos } = require('../lib/property-photos.ts')
  for (const src of Object.values(photos)) {
    const bytes = fs.readFileSync(path.join(__dirname, '../public', src))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  }
  for (const original of DEFAULT_ROOM_CONTENT) {
    const room = structuredClone(original)
    room.photos.push({ src: 'https://test.invalid/upload.jpg', alt: 'Balcone' })
    const before = structuredClone(room)
    const view = withRoomContent(room)
    assert.equal(view.images[0], room.id === '1' ? photos.acies : photos.aquarum)
    assert.deepEqual(view.images, view.photos.map(photo => photo.src))
    assert.deepEqual(view.photos.at(-1), before.photos.at(-1))
    assert.deepEqual(room, before)
  }
})

test('publishes changed text and ordered gallery together; omitted photos are not physically deleted', async () => {
  const room = current(), { state, deps } = harness()
  const draft = { ...draftOf(room), name: 'Nome aggiornato', photos: [room.photos[1], room.photos[0]] }
  const saved = await saveRoomContent(room, draft, [], deps)
  assert.equal(saved.name, 'Nome aggiornato')
  assert.equal(saved.revision, 1)
  assert.deepEqual(saved.photos, draft.photos)
  assert.equal(state.committed.length, 1)
  assert.equal(state.committed[0].revision, 0)
  assert.deepEqual(state.removed, [])
  assert.equal(room.revision, 0)
})

test('uploads a new cover before publishing and preserves its caption', async () => {
  const room = current(), { state, deps } = harness()
  const saved = await saveRoomContent(room, { ...draftOf(room), photos: [{ upload: 'photo-new', alt: 'Balcone' }, room.photos[0]] }, [jpeg()], deps)
  assert.equal(saved.photos[0].src, 'https://test.invalid/1/photo-new')
  assert.equal(saved.photos[0].alt, 'Balcone')
  assert.deepEqual(state.uploaded, ['photo-new'])
  assert.equal(state.committed.length, 1)
})

test('rejects stale edits without uploading', async () => {
  const room = current(), { state, deps } = harness()
  await assert.rejects(saveRoomContent(room, { ...draftOf(room), revision: 9 }, [], deps), e => e.status === 409)
  assert.deepEqual(state.uploaded, [])
  assert.deepEqual(state.committed, [])
})

test('invalid gallery, foreign URLs, duplicate/missing uploads and spoofed types never publish', async () => {
  const room = current()
  const cases = [
    [{ photos: [] }, []],
    [{ photos: [{ src: 'https://foreign.invalid/a.jpg', alt: '' }] }, []],
    [{ photos: [{ upload: 'photo-new', alt: '' }] }, []],
    [{ photos: [{ upload: 'photo-new', alt: '' }, { upload: 'photo-new', alt: '' }] }, [jpeg(), jpeg()]],
    [{ photos: [{ upload: 'photo-new', alt: '' }] }, [{ ...jpeg(), type: 'image/png' }]],
    [{ photos: [{ upload: 'photo-new', alt: '' }] }, [jpeg('photo-new', MAX_PHOTO_BYTES + 1)]],
    [{ photos: [{ upload: 'photo-a', alt: '' }, { upload: 'photo-b', alt: '' }] }, [jpeg('photo-a', MAX_PHOTO_BYTES), jpeg('photo-b', MAX_UPLOAD_BYTES - MAX_PHOTO_BYTES + 1)]],
    [{ name: '' }, []],
  ]
  for (const [patch, files] of cases) {
    const { state, deps } = harness()
    await assert.rejects(saveRoomContent(room, { ...draftOf(room), ...patch }, files, deps), RoomContentError)
    assert.deepEqual(state.uploaded, [])
    assert.deepEqual(state.committed, [])
  }
})

test('a partial upload failure removes only new unsaved files', async () => {
  const room = current(), { state, deps } = harness()
  const upload = deps.upload
  deps.upload = async (id, file) => { if (file.key === 'photo-b') throw new Error('Storage unavailable'); return upload(id, file) }
  await assert.rejects(saveRoomContent(room, { ...draftOf(room), photos: [{ upload: 'photo-a', alt: '' }, { upload: 'photo-b', alt: '' }] }, [jpeg('photo-a'), jpeg('photo-b')], deps))
  assert.deepEqual(state.removed, ['1/photo-a'])
  assert.deepEqual(state.committed, [])
})

test('transaction conflicts clean up uploads and preserve the other admin changes', async () => {
  const room = current(), { state, deps } = harness({ commit: async () => { throw new RoomContentError('Conflict', 409) } })
  await assert.rejects(saveRoomContent(room, { ...draftOf(room), photos: [{ upload: 'photo-new', alt: '' }] }, [jpeg()], deps), e => e.status === 409)
  assert.deepEqual(state.removed, ['1/photo-new'])
})

test('an uncertain transaction result never deletes potentially published photos', async () => {
  const room = current(), { state, deps } = harness({ commit: async () => { throw new Error('Connection lost after commit') } })
  await assert.rejects(saveRoomContent(room, { ...draftOf(room), photos: [{ upload: 'photo-new', alt: '' }] }, [jpeg()], deps))
  assert.deepEqual(state.removed, [])
})
