import assert from 'node:assert/strict'
import fs from 'node:fs'

const moduleText = fs.readFileSync('../../module/youtube.module', 'utf8')
const chartsModuleText = fs.readFileSync(
  '../../module/youtube-music-charts.module',
  'utf8'
)

const responseRule = moduleText
  .split('\n')
  .find(line => line.startsWith('youtube.response = '))

assert.ok(responseRule, 'The YouTube response rule must exist.')

const requestRule = moduleText
  .split('\n')
  .find(line => line.startsWith('youtube.request = '))

assert.ok(requestRule, 'The YouTube request rule must exist.')
assert.ok(requestRule.includes('youtubei\\/v1\\/browse'))
assert.ok(requestRule.includes('binary-body-mode=1'))
assert.ok(requestRule.includes('youtube.request.js'))
assert.ok(moduleText.includes('排行榜默认地区:TW'))
assert.ok(moduleText.includes('去广告:false'))
assert.ok(moduleText.includes('播放能力增强:false'))
assert.ok(moduleText.includes('首页图标:1155'))
assert.ok(moduleText.includes('用户图标:1158'))
assert.ok(moduleText.includes('Music首页图标:292'))
assert.ok(moduleText.includes('Music媒体库图标:off'))
assert.ok(moduleText.includes('隐藏Music底栏文字:false'))
assert.ok(responseRule.includes('"blockAds":{{{去广告}}}'))
assert.ok(responseRule.includes('"playbackEnhance":{{{播放能力增强}}}'))
assert.ok(responseRule.includes('"homeIcon":"{{{首页图标}}}"'))
assert.ok(responseRule.includes('"youIcon":"{{{用户图标}}}"'))
assert.ok(responseRule.includes('"musicHomeIcon":"{{{Music首页图标}}}"'))
assert.ok(responseRule.includes('"musicLibraryIcon":"{{{Music媒体库图标}}}"'))
assert.ok(responseRule.includes('"hideMusicTabLabels":{{{隐藏Music底栏文字}}}'))

for (const endpoint of [
  'browse',
  'next',
  'player',
  'search',
  'reel\\/reel_watch_sequence',
  'guide',
  'account\\/get_setting',
  'get_watch'
]) {
  assert.ok(responseRule.includes(endpoint), `Missing endpoint: ${endpoint}`)
}

const responsePatternMatch = responseRule.match(/pattern=([^,]+)/)
assert.ok(responsePatternMatch, 'The YouTube response rule must define a pattern.')
const responseRegex = new RegExp(responsePatternMatch[1])
assert.ok(
  responseRegex.test('https://youtubei.googleapis.com/youtubei/v1/player'),
  'The response regex must match /player.'
)
assert.ok(
  responseRegex.test('https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false'),
  'The response regex must match /player with query parameters.'
)
assert.ok(
  !responseRegex.test('https://youtubei.googleapis.com/youtubei/v1/player/heartbeat'),
  'The response regex must not match /player/heartbeat.'
)

assert.ok(!moduleText.includes('[Map Local]'))
assert.ok(!moduleText.includes('googlevideo.com'))
assert.ok(moduleText.includes('hostname = %APPEND% youtubei.googleapis.com'))

const chartsRequestRule = chartsModuleText
  .split('\n')
  .find(line => line.startsWith('youtube.music.charts.request = '))

assert.ok(chartsRequestRule, 'The charts-only request rule must exist.')
assert.ok(chartsRequestRule.includes('type=http-request'))
assert.ok(chartsRequestRule.includes('youtubei\\/v1\\/browse'))
assert.ok(chartsRequestRule.includes('binary-body-mode=1'))
assert.ok(chartsRequestRule.includes('youtube.request.js'))
assert.ok(chartsModuleText.includes('charts_region:ZZ'))
assert.ok(!chartsModuleText.includes('type=http-response'))
assert.ok(!chartsModuleText.includes('[Map Local]'))
assert.ok(!chartsModuleText.includes('googlevideo.com'))
assert.ok(
  chartsModuleText.includes('hostname = %APPEND% youtubei.googleapis.com')
)

console.log('YouTube modules separate charts requests from playback responses.')
