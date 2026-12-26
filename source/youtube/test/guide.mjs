import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

import { WireType, proto3 } from '@bufbuild/protobuf'
import {
  Guide,
  GuideIcon,
  GuideSectionRenderer,
  Item,
  RendererItem,
  guideEntryRenderer
} from '../lib/protobuf/response/guide_pb.js'

const browseIds = [
  'SPunlimited',
  'FEuploads',
  'FEmusic_explore',
  'FEmusic_immersive',
  'FEshorts',
  'FEhome'
]
const retainedId = 'FEsubscriptions'

function createFixture () {
  const rendererItems = [...browseIds, retainedId].map((browseId, index) => {
    const entry = new guideEntryRenderer({ browseId })
    return index % 2 === 0
      ? new RendererItem({ iconRender: entry })
      : new RendererItem({ labelRender: entry })
  })

  return new Guide({
    items4: [
      new Item({
        guideSectionRenderer: new GuideSectionRenderer({ rendererItems })
      })
    ]
  }).toBinary()
}

function readBrowseIds (body) {
  const guide = Guide.fromBinary(body)
  return guide.items4[0].guideSectionRenderer.rendererItems.map(item =>
    item.iconRender?.browseId || item.labelRender?.browseId
  )
}

async function runBundle (path, body, argument) {
  const code = fs.readFileSync(path, 'utf8')
  const globals = [
    '$argument',
    '$done',
    '$httpClient',
    '$notification',
    '$persistentStore',
    '$request',
    '$response'
  ]
  const previous = new Map(globals.map(key => [
    key,
    Object.prototype.hasOwnProperty.call(globalThis, key)
      ? { exists: true, value: globalThis[key] }
      : { exists: false }
  ]))

  return await new Promise((resolve, reject) => {
    let settled = false
    const timeout = setTimeout(() => {
      restoreGlobals()
      reject(new Error(`Bundle did not call $done: ${path}`))
    }, 2000)

    function restoreGlobals () {
      clearTimeout(timeout)
      for (const [key, prior] of previous) {
        if (prior.exists) globalThis[key] = prior.value
        else delete globalThis[key]
      }
    }

    globalThis.$argument = JSON.stringify(argument)
    globalThis.$httpClient = {}
    globalThis.$notification = { post () {} }
    globalThis.$persistentStore = {
      read () { return null },
      write () { return true }
    }
    globalThis.$request = {
      url: 'https://youtubei.googleapis.com/youtubei/v1/guide'
    }
    globalThis.$response = { body }
    globalThis.$done = result => {
      if (settled) return
      settled = true
      const output = result?.response?.body ?? result?.body ?? body
      queueMicrotask(() => {
        restoreGlobals()
        resolve(output instanceof Uint8Array ? output : new Uint8Array(output))
      })
    }

    try {
      vm.runInThisContext(code, { filename: path })
    } catch (error) {
      restoreGlobals()
      reject(error)
    }
  })
}

const bundles = process.env.PREVIEW_ONLY
  ? ['./dist/youtube.response.preview.js']
  : [
      '../../js/youtube/youtube.response.js',
      './dist/youtube.response.preview.js'
    ]

function encodeLengthDelimitedString (text) {
  const bytes = new TextEncoder().encode(text)
  return Uint8Array.from([bytes.length, ...bytes])
}

function createIconFixture () {
  const buildSection = () => {
    const home = new guideEntryRenderer({
      browseId: 'FEwhat_to_watch',
      icon: new GuideIcon({ iconType: 1154 })
    })
    const shorts = new guideEntryRenderer({
      browseId: 'FEshorts',
      icon: new GuideIcon({ iconType: 1157 })
    })
    const you = new guideEntryRenderer({
      browseId: 'FElibrary'
    })
    proto3.bin.onUnknownField(you, 2, WireType.LengthDelimited, encodeLengthDelimitedString('pivot-you'))
    proto3.bin.onUnknownField(you, 10, WireType.LengthDelimited, encodeLengthDelimitedString('fake-thumbnail-payload'))

    return new Item({
      guideSectionRenderer: new GuideSectionRenderer({
        rendererItems: [
          new RendererItem({ iconRender: home }),
          new RendererItem({ iconRender: shorts }),
          new RendererItem({ iconRender: you })
        ]
      })
    })
  }

  return new Guide({
    items4: [buildSection()],
    items6: [buildSection()]
  }).toBinary()
}

function readIconState (body) {
  const guide = Guide.fromBinary(body)
  const extract = (items) => items[0].guideSectionRenderer.rendererItems.map(item => {
    const entry = item.iconRender || item.labelRender
    const unknownNos = proto3.bin.listUnknownFields(entry).map(field => field.no)
    return {
      browseId: entry.browseId,
      iconType: entry.icon?.iconType ?? null,
      unknownNos
    }
  })
  return {
    items4: extract(guide.items4),
    items6: extract(guide.items6)
  }
}

function createMusicFixture () {
  const makeMusicItem = (browseId, iconType, title, targetId) => {
    const entry = new guideEntryRenderer({
      browseId,
      icon: new GuideIcon({ iconType })
    })
    proto3.bin.onUnknownField(entry, 3, WireType.LengthDelimited, encodeLengthDelimitedString(title))
    proto3.bin.onUnknownField(entry, 4, WireType.LengthDelimited, encodeLengthDelimitedString(title))
    if (targetId) {
      proto3.bin.onUnknownField(entry, 10, WireType.LengthDelimited, encodeLengthDelimitedString(targetId))
    }
    return new RendererItem({ labelRender: entry })
  }

  return new Guide({
    items4: [
      new Item({
        guideSectionRenderer: new GuideSectionRenderer({
          rendererItems: [
            makeMusicItem('FEmusic_home', 65, 'Home', ''),
            makeMusicItem('FEsearch', 60, 'Search', 'pivot-music-search'),
            makeMusicItem('FEmusic_library_landing', 1266, 'Library', 'pivot-music-library')
          ]
        })
      })
    ]
  }).toBinary()
}

function readItems4State (body) {
  const guide = Guide.fromBinary(body)
  return guide.items4[0].guideSectionRenderer.rendererItems.map(item => {
    const entry = item.iconRender || item.labelRender
    const unknownNos = proto3.bin.listUnknownFields(entry).map(field => field.no)
    return {
      browseId: entry.browseId,
      iconType: entry.icon?.iconType ?? null,
      unknownNos
    }
  })
}

for (const bundle of bundles) {
  const blocked = await runBundle(bundle, createFixture(), {
    blockUpload: true,
    blockShorts: true,
    blockImmersive: true
  })
  assert.deepEqual(
    readBrowseIds(blocked),
    ['FEhome', retainedId],
    bundle
  )

  const requested = await runBundle(bundle, createFixture(), {
    blockUpload: true,
    blockShorts: true,
    blockImmersive: false
  })
  assert.deepEqual(
    readBrowseIds(requested),
    ['FEmusic_explore', 'FEmusic_immersive', 'FEhome', retainedId],
    bundle
  )

  const allowed = await runBundle(bundle, createFixture(), {
    blockUpload: false,
    blockShorts: false,
    blockImmersive: false
  })
  assert.deepEqual(
    readBrowseIds(allowed),
    [...browseIds.slice(1), retainedId],
    bundle
  )

  const defaultIcons = await runBundle(bundle, createIconFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false
  })
  const expectedDefault = [
    { browseId: 'FEwhat_to_watch', iconType: 1155, unknownNos: [] },
    { browseId: 'FEshorts', iconType: 1157, unknownNos: [] },
    { browseId: 'FElibrary', iconType: 1158, unknownNos: [2] }
  ]
  assert.deepEqual(
    readIconState(defaultIcons),
    { items4: expectedDefault, items6: expectedDefault },
    bundle
  )

  const customIcons = await runBundle(bundle, createIconFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false,
    homeIcon: '65',
    youIcon: '44'
  })
  const expectedCustom = [
    { browseId: 'FEwhat_to_watch', iconType: 65, unknownNos: [] },
    { browseId: 'FEshorts', iconType: 1157, unknownNos: [] },
    { browseId: 'FElibrary', iconType: 44, unknownNos: [2] }
  ]
  assert.deepEqual(
    readIconState(customIcons),
    { items4: expectedCustom, items6: expectedCustom },
    bundle
  )

  const disabledIcons = await runBundle(bundle, createIconFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false,
    homeIcon: 'off',
    youIcon: 'off'
  })
  const expectedDisabled = [
    { browseId: 'FEwhat_to_watch', iconType: 1154, unknownNos: [] },
    { browseId: 'FEshorts', iconType: 1157, unknownNos: [] },
    { browseId: 'FElibrary', iconType: null, unknownNos: [2, 10] }
  ]
  assert.deepEqual(
    readIconState(disabledIcons),
    { items4: expectedDisabled, items6: expectedDisabled },
    bundle
  )

  const musicDefault = await runBundle(bundle, createMusicFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false
  })
  assert.deepEqual(
    readItems4State(musicDefault),
    [
      { browseId: 'FEmusic_home', iconType: 292, unknownNos: [3, 4] },
      { browseId: 'FEsearch', iconType: 60, unknownNos: [3, 4, 10] },
      { browseId: 'FEmusic_library_landing', iconType: 1266, unknownNos: [3, 4, 10] }
    ],
    bundle
  )

  const musicCustom = await runBundle(bundle, createMusicFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false,
    musicHomeIcon: '292',
    musicLibraryIcon: '68',
    hideMusicTabLabels: true
  })
  assert.deepEqual(
    readItems4State(musicCustom),
    [
      { browseId: 'FEmusic_home', iconType: 292, unknownNos: [4] },
      { browseId: 'FEsearch', iconType: 60, unknownNos: [4, 10] },
      { browseId: 'FEmusic_library_landing', iconType: 68, unknownNos: [4, 10] }
    ],
    bundle
  )

  const musicDisabled = await runBundle(bundle, createMusicFixture(), {
    blockUpload: true,
    blockShorts: false,
    blockImmersive: false,
    musicHomeIcon: 'off',
    musicLibraryIcon: 'off',
    hideMusicTabLabels: false
  })
  assert.deepEqual(
    readItems4State(musicDisabled),
    [
      { browseId: 'FEmusic_home', iconType: 65, unknownNos: [3, 4] },
      { browseId: 'FEsearch', iconType: 60, unknownNos: [3, 4, 10] },
      { browseId: 'FEmusic_library_landing', iconType: 1266, unknownNos: [3, 4, 10] }
    ],
    bundle
  )
}

console.log(
  process.env.PREVIEW_ONLY
    ? 'Guide behavior matches for the preview bundle.'
    : 'Guide behavior matches for deployed and preview bundles.'
)
