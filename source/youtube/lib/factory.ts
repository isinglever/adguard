import {
  BrowseMessage,
  NextMessage,
  PlayerMessage,
  SearchMessage,
  ShortsMessage,
  GuideMessage,
  SettingMessage,
  WatchMessage
} from '../src/response'
import { YouTubeMessage } from '../src/youtube'

const messages = new Map<string, new () => YouTubeMessage>([
  ['browse', BrowseMessage],
  ['next', NextMessage],
  ['player', PlayerMessage],
  ['search', SearchMessage],
  ['reel_watch_sequence', ShortsMessage],
  ['guide', GuideMessage],
  ['get_setting', SettingMessage],
  ['get_watch', WatchMessage]
])

export default function createMessage (url: string): YouTubeMessage | null {
  const pathname = String(url).split(/[?#]/)[0]
  for (const [path, MessageClass] of messages.entries()) {
    if (pathname.endsWith(`/${path}`)) {
      return new MessageClass()
    }
  }
  return null
}
