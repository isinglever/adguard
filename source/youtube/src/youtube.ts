import { Message, WireType } from '@bufbuild/protobuf'
import { $ } from '../lib/env'

export abstract class YouTubeMessage {
  name: string
  needProcess: boolean
  needSave: boolean
  message: any
  version: string = '1.0'
  whiteNo: number[] = []
  blackNo: number[] = []
  whiteEml: string[] = []
  blackEml: string[] = ['inline_injection_entrypoint_layout.eml']
  msgType: Message<any>
  argument: Record<string, any>
  decoder = new TextDecoder('utf-8', {
    fatal: false,
    ignoreBOM: true
  })

  protected constructor (msgType: Message<any>, name: string) {
    this.name = name
    this.msgType = msgType
    this.argument = this.decodeArgument()
    $.isDebug = Boolean(this.argument.debug)
    $.debug(this.name)

    const storedData: Record<string, any> = $.getJSON('YouTubeAdvertiseInfo')
    $.debug(`currentVersion:  ${this.version}`)
    $.debug(`storedVersion:  ${storedData.version as string}`)
    if (storedData?.version === this.version) {
      Object.assign(this, storedData)
    }
  }

  decodeArgument (): Record<string, any> {
    const args = {
      lyricLang: 'zh-Hans',
      captionLang: 'zh-Hans',
      blockUpload: true,
      blockShorts: true,
      blockImmersive: true,
      homeIcon: 1155,
      youIcon: 1158,
      musicHomeIcon: 292,
      musicLibraryIcon: 'off',
      hideMusicTabLabels: false,
      blockAds: false,
      playbackEnhance: false,
      debug: false
    }
    return $.decodeParams(args)
  }

  fromBinary (binaryBody: Uint8Array | undefined | string): YouTubeMessage {
    if (binaryBody instanceof Uint8Array) {
      this.message = this.msgType.fromBinary(binaryBody)
      $.debug(`raw: ${Math.floor(binaryBody.length / 1024)} kb`)
      return this
    }
    $.log('YouTube can not get binaryBody')
    $.exit()
    return this
  }

  abstract pure (): Promise<YouTubeMessage> | YouTubeMessage

  async modify (): Promise<YouTubeMessage> {
    const pureMessage = this.pure()
    if (pureMessage instanceof Promise) {
      return await pureMessage
    } else {
      return pureMessage
    }
  }

  toBinary (): Uint8Array {
    return this.message.toBinary()
  }

  listUnknownFields (msg: any): ReadonlyArray<{ no: number, wireType: WireType, data: Uint8Array }> {
    if (msg instanceof Message) {
      return msg.getType().runtime.bin.listUnknownFields(msg)
    }
    return []
  }

  removeUnknownField (msg: any, fieldNo: number, wireType?: WireType): boolean {
    if (!(msg instanceof Message)) return false
    const bin = msg.getType().runtime.bin
    const unknownFields = bin.listUnknownFields(msg)
    let removed = false
    const remaining = unknownFields.filter((field) => {
      const match = field.no === fieldNo && (wireType === undefined || field.wireType === wireType)
      if (match) removed = true
      return !match
    })
    if (!removed) return false
    bin.discardUnknownFields(msg)
    for (const field of remaining) {
      bin.onUnknownField(msg, field.no, field.wireType, field.data)
    }
    return true
  }

  save (): void {
    if (this.needSave) {
      $.debug('Update Config')
      const YouTubeAdvertiseInfo = {
        version: this.version,
        whiteNo: this.whiteNo,
        blackNo: this.blackNo,
        whiteEml: this.whiteEml,
        blackEml: this.blackEml
      }
      $.debug(YouTubeAdvertiseInfo)
      $.setJSON(YouTubeAdvertiseInfo, 'YouTubeAdvertiseInfo')
    }
  }

  done (): void {
    this.save()
    if (this.needProcess) {
      $.timeStart('toBinary')
      const bodyBytes = this.toBinary()
      $.timeEnd('toBinary')
      $.debug(`modify: ${Math.floor(bodyBytes.length / 1024)} kb`)
      $.done({ bodyBytes })
    }
    $.debug('use $done({})')
    $.exit()
  }

  iterate (obj: any = {}, target: string, call: Function): any {
    const stack: any[] = (typeof obj === 'object') ? [obj] : []
    while (stack.length) {
      const item = stack.pop()
      const keys = Object.keys(item)

      for (const key of keys) {
        if (key === target) {
          call(item, stack)
        } else if (typeof item[key] === 'object') {
          stack.push(item[key])
        }
      }
    }
  }

  isAdvertise (o: Message<any>): boolean {
    const filed = this.listUnknownFields(o)[0]
    return filed ? this.handleFieldNo(filed) : this.handleFieldEml(o)
  }

  handleFieldNo (field): boolean {
    const no = field.no
    // 增加白名单直接跳过用于提升性能
    if (this.whiteNo.includes(no)) {
      return false
    } else if (this.blackNo.includes(no)) {
      return true
    }
    const adFlag = this.checkBufferIsAd(field)
    adFlag ? this.blackNo.push(no) : this.whiteNo.push(no)
    this.needSave = true
    return adFlag
  }

  handleFieldEml (field): boolean {
    let adFlag = false
    let eml = ''
    this.iterate(field, 'renderInfo', (obj, stack) => {
      eml = obj.renderInfo.layoutRender.eml.split('|')[0]
      if (this.whiteEml.includes(eml)) {
        adFlag = false
      } else if (this.blackEml.includes(eml) || /shorts(?!_pivot_item)/.test(eml)) {
        adFlag = true
      } else {
        const videoContent = obj?.videoInfo?.videoContext?.videoContent
        if (videoContent) {
          adFlag = this.checkUnknownFiled(videoContent)
          adFlag ? this.blackEml.push(eml) : this.whiteEml.push(eml)
          this.needSave = true
        }
      }
      stack.length = 0
    })
    return adFlag
  }

  // 仅检查至少 1000 字节的缓冲区，匹配到 pagead 字节序列时判定为广告
  checkBufferIsAd (filed): boolean {
    if (!filed || filed.data.length < 1000) return false

    const data = filed.data as Uint8Array
    const needle = [112, 97, 103, 101, 97, 100]
    const skip = new Int32Array(256).fill(needle.length + 1)

    for (let i = 0; i < needle.length; i++) {
      skip[needle[i]] = needle.length - i
    }

    for (let i = 0; i <= data.length - needle.length;) {
      if (
        data[i] === needle[0] &&
        data[i + 1] === needle[1] &&
        data[i + 2] === needle[2] &&
        data[i + 3] === needle[3] &&
        data[i + 4] === needle[4] &&
        data[i + 5] === needle[5]
      ) {
        return true
      }
      i += skip[data[i + needle.length]] || needle.length + 1
    }

    return false
  }

  checkUnknownFiled (unknown): boolean {
    if (!unknown) return false
    const unknownFields = this.listUnknownFields(unknown)
    return unknownFields?.some(field => this.checkBufferIsAd(field)) ?? false
  }

  isShorts (field): boolean {
    let flag = false
    this.iterate(field, 'eml', (obj, stack) => {
      flag = /shorts(?!_pivot_item)/.test(obj.eml)
      stack.length = 0
    })
    return flag
  }
}
