/**
 * Xiaohongshu (小红书) Surge HTTP response enhancement script.
 *
 * Features:
 * - Ad & splash cleanup (splash_config, system_service/config, homefeed, search, widgets, recommendations)
 * - Bottom mall tab experiment toggle & hot-launch market diversion block (flag_exp, switch_config)
 * - Watermark removal & save/copy unlock (notes, videos, LivePhotos, comments)
 * - Optional image quality enhancement (2k / original / off)
 */

const STORE_KEYS = {
  feedImages: "xhs.enhance.feed.images",
  videoFeed: "xhs.enhance.video.feed",
  commentLivePhotos: "xhs.enhance.comment.live",
  commentVideos: "xhs.enhance.comment.videos",
};

const DEFAULTS = {
  hideMallTab: true,
  blockLive: true,
  cleanSearch: true,
  unlockMedia: true,
  imageQuality: "2k", // "2k" | "original" | "off"
  debug: false,
};

function parseBool(value, fallback) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "true" || v === "1" || v === "yes" || v === "on") return true;
    if (v === "false" || v === "0" || v === "no" || v === "off") return false;
  }
  return fallback;
}

function parseQuality(value, fallback) {
  if (typeof value !== "string") return fallback;
  const v = value.trim().toLowerCase();
  if (v === "2k" || v === "original" || v === "off") return v;
  return fallback;
}

function parseArguments() {
  const opts = { ...DEFAULTS };
  if (typeof $argument === "undefined" || $argument === null || $argument === "") {
    return opts;
  }

  let parsed = null;
  if (typeof $argument === "object") {
    parsed = $argument;
  } else if (typeof $argument === "string") {
    const raw = $argument.trim();
    if (raw.startsWith("{") && raw.endsWith("}")) {
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        parsed = null;
      }
    }
    if (!parsed) {
      parsed = {};
      for (const pair of raw.split("&")) {
        const idx = pair.indexOf("=");
        if (idx === -1) continue;
        const k = decodeURIComponent(pair.slice(0, idx).trim());
        const v = decodeURIComponent(pair.slice(idx + 1).trim());
        parsed[k] = v;
      }
    }
  }

  if (parsed && typeof parsed === "object") {
    opts.hideMallTab = parseBool(parsed.hideMallTab, opts.hideMallTab);
    opts.blockLive = parseBool(parsed.blockLive, opts.blockLive);
    opts.cleanSearch = parseBool(parsed.cleanSearch, opts.cleanSearch);
    opts.unlockMedia = parseBool(parsed.unlockMedia, opts.unlockMedia);
    opts.imageQuality = parseQuality(parsed.imageQuality, opts.imageQuality);
    opts.debug = parseBool(parsed.debug, opts.debug);
  }
  return opts;
}

function readStore(key) {
  try {
    if (typeof $persistentStore !== "undefined" && typeof $persistentStore.read === "function") {
      return $persistentStore.read(key);
    }
    if (typeof $prefs !== "undefined" && typeof $prefs.valueForKey === "function") {
      return $prefs.valueForKey(key);
    }
  } catch (_) {}
  return null;
}

function writeStore(key, value) {
  try {
    if (typeof $persistentStore !== "undefined" && typeof $persistentStore.write === "function") {
      return $persistentStore.write(String(value), key);
    }
    if (typeof $prefs !== "undefined" && typeof $prefs.setValueForKey === "function") {
      return $prefs.setValueForKey(String(value), key);
    }
  } catch (_) {}
  return false;
}

function log(opts, ...args) {
  if (opts.debug && typeof console !== "undefined" && typeof console.log === "function") {
    console.log("[XHS]", ...args);
  }
}

function selectBestStream(h265List, h264List) {
  const sortStream = (a, b) => {
    const resA = (a.width || 0) * (a.height || 0);
    const resB = (b.width || 0) * (b.height || 0);
    if (resB !== resA) return resB - resA;
    return (b.avg_bitrate || b.video_bitrate || 0) - (a.avg_bitrate || a.video_bitrate || 0);
  };
  const pick = (list) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    const valid = list.filter((item) => item && typeof item.master_url === "string" && item.master_url.length > 0);
    if (valid.length === 0) return null;
    valid.sort(sortStream);
    return valid[0];
  };
  return pick(h265List) || pick(h264List);
}

function enhanceImages(imagesList, quality) {
  if (!Array.isArray(imagesList) || quality === "off") return imagesList;
  try {
    let str = JSON.stringify(imagesList);
    if (quality === "original") {
      str = str.replace(/\?imageView2\/2[^&"]*(?:&redImage\/frame\/0)/g, "?imageView2/0/format/png&redImage/frame/0");
    } else if (quality === "2k") {
      str = str.replace(/imageView2\/2\/w\/\d+\/format/g, "imageView2/2/w/2160/format");
      str = str.replace(/imageView2\/2\/h\/\d+\/format/g, "imageView2/2/h/2160/format");
    }
    return JSON.parse(str);
  } catch (_) {
    return imagesList;
  }
}

function replaceLivePhotoUrls(targetList, cachedList) {
  const videoBaseRegex = /(.*\.(mp4|mov|webm|m3u8|ts|avi|mkv|flv))/i;
  for (const itemA of targetList) {
    if (!itemA || !itemA.file_id) continue;
    const itemB = cachedList.find((c) => c && c.file_id === itemA.file_id);
    if (!itemB || !itemB.url) continue;
    if (itemA.url) {
      const m = itemB.url.match(videoBaseRegex);
      itemA.url = m ? m[1] : itemB.url;
    } else {
      itemA.url = itemB.url;
    }
  }
}

function deduplicateByVideoId(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item || !item.videoId || seen.has(item.videoId)) return false;
    seen.add(item.videoId);
    return true;
  });
}

function renameRedId(node) {
  if (Array.isArray(node)) {
    for (const item of node) renameRedId(item);
  } else if (node && typeof node === "object") {
    if (Object.prototype.hasOwnProperty.call(node, "red_id")) {
      node._red_id = node.red_id;
      delete node.red_id;
    }
    for (const key of Object.keys(node)) {
      renameRedId(node[key]);
    }
  }
}

function unlockNoteItem(item) {
  if (!item || typeof item !== "object") return;

  if (item.media_save_config && typeof item.media_save_config === "object") {
    item.media_save_config.disable_save = false;
    item.media_save_config.disable_watermark = true;
    item.media_save_config.disable_weibo_cover = true;
  }

  if (item.share_info && Array.isArray(item.share_info.function_entries)) {
    const hasDownload = item.share_info.function_entries.some((e) => e && e.type === "video_download");
    if (!hasDownload) {
      item.share_info.function_entries.unshift({ type: "video_download" });
    }
  }

  if (Array.isArray(item.function_switch)) {
    for (const sw of item.function_switch) {
      if (!sw || typeof sw !== "object") continue;
      if (sw.type === "image_download" || sw.type === "video_download") {
        sw.enable = true;
        if (Object.prototype.hasOwnProperty.call(sw, "reason")) {
          delete sw.reason;
        }
      }
    }
  }

  if (Array.isArray(item.note_text_press_options)) {
    const hasCopy = item.note_text_press_options.some((o) => o && o.key === "copy");
    if (!hasCopy) {
      item.note_text_press_options.push({ key: "copy", extra: "" });
    }
  }

  if (Array.isArray(item.hash_tag)) {
    item.hash_tag = item.hash_tag.filter((tag) => !tag || tag.type !== "interact_vote");
  }
}

function setFlagValue(flagsObj, key, value) {
  if (!flagsObj || !Object.prototype.hasOwnProperty.call(flagsObj, key)) return false;
  const entry = flagsObj[key];
  if (entry && typeof entry === "object" && Object.prototype.hasOwnProperty.call(entry, "value")) {
    if (entry.value === value) return false;
    entry.value = value;
    return true;
  }
  if (entry === value) return false;
  flagsObj[key] = value;
  return true;
}

function handleFlagExp(obj, opts) {
  const iosFlags = obj && obj.data && obj.data.flags && obj.data.flags.ios;
  if (!iosFlags || typeof iosFlags !== "object") return false;

  let modified = false;

  // Always disable forced hot-launch diversion to the market/shopping tab
  const alwaysOff = [
    ["hot_launch_diversion_market", 0],
    ["hot_launch_diversion_market_2", 0],
    ["hot_start_diversion_market_when_bg", 0],
  ];
  for (const [k, v] of alwaysOff) {
    if (setFlagValue(iosFlags, k, v)) modified = true;
  }

  if (opts.hideMallTab) {
    const mallFlags = [
      ["show_mall_tab_bar_exp", 0],
      ["ios_mall_2tab_first_request_prefetch", 0],
      ["ios_mall_home_tab_idle_preload_exp", false],
      ["ios_flag_back_to_mall", 0],
      ["message_to_mall", 0],
      ["pay_success_to_mall", 0],
      ["live_pay_success_jump_market", 0],
      ["live_pay_success_jump_market_v2", 0],
    ];
    for (const [k, v] of mallFlags) {
      if (setFlagValue(iosFlags, k, v)) modified = true;
    }
  }

  return modified;
}

function handleSwitchConfig(obj, opts) {
  const configs = obj && obj.data && obj.data.configs;
  if (!configs || typeof configs !== "object") return false;

  let modified = false;

  if (typeof configs.ios_market_hot_launch_diversion === "string") {
    try {
      const div = JSON.parse(configs.ios_market_hot_launch_diversion);
      if (div && div.enabled !== false) {
        div.enabled = false;
        configs.ios_market_hot_launch_diversion = JSON.stringify(div);
        modified = true;
      }
    } catch (_) {}
  }

  if (typeof configs.ios_home_tab_material_config === "string" && configs.ios_home_tab_material_config !== "[]") {
    configs.ios_home_tab_material_config = "[]";
    modified = true;
  }

  if (opts.hideMallTab && typeof configs.ios_mall_home_scroll_preload_config === "string") {
    try {
      const preload = JSON.parse(configs.ios_mall_home_scroll_preload_config);
      if (preload && preload.scroll_preload_count !== 0) {
        preload.scroll_preload_count = 0;
        configs.ios_mall_home_scroll_preload_config = JSON.stringify(preload);
        modified = true;
      }
    } catch (_) {}
  }

  return modified;
}

function fixCommentType(comment) {
  if (!comment || typeof comment !== "object") return;
  if (comment.comment_type === 3) comment.comment_type = 2;
  if (comment.media_source_type === 1) comment.media_source_type = 0;
}

function extractCommentLivePhotos(pictures, outList) {
  if (!Array.isArray(pictures)) return;
  for (const pic of pictures) {
    if (!pic || !pic.video_id || !pic.video_info) continue;
    try {
      const info = typeof pic.video_info === "string" ? JSON.parse(pic.video_info) : pic.video_info;
      const best = selectBestStream(info && info.stream && info.stream.h265, info && info.stream && info.stream.h264);
      if (best && best.master_url) {
        outList.push({ videoId: pic.video_id, videoUrl: best.master_url });
      }
    } catch (_) {}
  }
}

function extractCommentVideos(videos, outList) {
  if (!Array.isArray(videos)) return;
  for (const video of videos) {
    if (!video || !video.video_id || !video.video_info) continue;
    try {
      const info = typeof video.video_info === "string" ? JSON.parse(video.video_info) : video.video_info;
      const best = selectBestStream(info && info.stream && info.stream.h265, info && info.stream && info.stream.h264);
      if (best && best.master_url) {
        outList.push({ videoId: video.video_id, videoUrl: best.master_url });
      }
    } catch (_) {}
  }
}

function mergeNoteCache(storeKey, noteId, newItems) {
  if (!newItems.length) return;
  let cache = { noteId, items: newItems };
  const raw = readStore(storeKey);
  if (raw) {
    try {
      const prev = JSON.parse(raw);
      if (prev && prev.noteId === noteId && Array.isArray(prev.items)) {
        cache = { noteId, items: deduplicateByVideoId(prev.items.concat(newItems)) };
      }
    } catch (_) {}
  }
  writeStore(storeKey, JSON.stringify(cache));
}

function findCachedCommentVideoUrl(videoId) {
  for (const key of [STORE_KEYS.commentLivePhotos, STORE_KEYS.commentVideos]) {
    const raw = readStore(key);
    if (!raw) continue;
    try {
      const cache = JSON.parse(raw);
      if (cache && Array.isArray(cache.items)) {
        const hit = cache.items.find((i) => i && i.videoId === videoId && i.videoUrl);
        if (hit) return hit.videoUrl;
      }
    } catch (_) {}
  }
  return null;
}

function processResponse(url, obj, opts) {
  let modified = false;

  // 1. Search cleanup
  if (opts.cleanSearch) {
    if (url.includes("/search/banner_list")) {
      obj.data = {};
      return true;
    }
    if (url.includes("/search/hot_list") && obj.data) {
      obj.data.items = [];
      return true;
    }
    if (url.includes("/search/hint") && obj.data) {
      obj.data.hint_words = [];
      return true;
    }
    if (url.includes("/search/trending") && obj.data) {
      obj.data.queries = [];
      obj.data.hint_word = {};
      return true;
    }
    if (url.includes("/search/notes") && obj.data && Array.isArray(obj.data.items)) {
      obj.data.items = obj.data.items.filter((i) => i && i.model_type === "note");
      return true;
    }
  }

  // 2. Startup config & splash
  if (url.includes("/system_service/config")) {
    if (obj.data && typeof obj.data === "object") {
      for (const k of ["app_theme", "loading_img", "splash", "store"]) {
        if (Object.prototype.hasOwnProperty.call(obj.data, k)) {
          delete obj.data[k];
          modified = true;
        }
      }
      if (obj.data.homefeed_show_recommend_alert === true) {
        obj.data.homefeed_show_recommend_alert = false;
        modified = true;
      }
      if (obj.data.show_mall_icon_in_hamburg === true) {
        obj.data.show_mall_icon_in_hamburg = false;
        modified = true;
      }
    }
    return modified;
  }

  if (url.includes("/system_service/splash_config")) {
    if (obj.data && Array.isArray(obj.data.ads_groups) && obj.data.ads_groups.length > 0) {
      for (const group of obj.data.ads_groups) {
        group.start_time = 3818332800; // 2090-12-31 00:00:00 UTC
        group.end_time = 3818419199;
        if (Array.isArray(group.ads)) {
          for (const ad of group.ads) {
            ad.start_time = 3818332800;
            ad.end_time = 3818419199;
          }
        }
      }
      return true;
    }
    return false;
  }

  // 3. AB experiments & remote switches (bottom mall tab & market diversion)
  if (url.includes("/system_service/flag_exp")) {
    return handleFlagExp(obj, opts);
  }

  if (url.includes("/system/switch_config")) {
    return handleSwitchConfig(obj, opts);
  }

  // 4. Widgets cleanup
  if (url.includes("/note/widgets") && obj.data && typeof obj.data === "object") {
    for (const k of ["cooperate_binds", "generic", "note_next_step", "widget_list"]) {
      if (Object.prototype.hasOwnProperty.call(obj.data, k)) {
        delete obj.data[k];
        modified = true;
      }
    }
    return modified;
  }

  // 5. Homefeed & Followfeed ad/recommendation filtering
  if (/\/api\/sns\/v\d+\/homefeed(?:\?|$)/.test(url)) {
    if (Array.isArray(obj.data) && obj.data.length > 0) {
      const next = [];
      for (const item of obj.data) {
        if (!item) continue;
        if (opts.blockLive && item.model_type === "live_v2") continue;
        if (Object.prototype.hasOwnProperty.call(item, "ads_info")) continue;
        if (Object.prototype.hasOwnProperty.call(item, "card_icon")) continue;
        if (Array.isArray(item.note_attributes) && item.note_attributes.includes("goods")) continue;
        if (item.related_ques) delete item.related_ques;
        next.push(item);
      }
      obj.data = next;
      return true;
    }
    return false;
  }

  if (url.includes("/user/followings/followfeed")) {
    if (obj.data && Array.isArray(obj.data.items)) {
      obj.data.items = obj.data.items.filter((i) => i && i.recommend_reason === "friend_post");
      return true;
    }
    return false;
  }

  if (/\/api\/sns\/v\d+\/followfeed(?:\?|$)/.test(url)) {
    if (obj.data && Array.isArray(obj.data.items)) {
      obj.data.items = obj.data.items.filter((i) => !i || i.recommend_reason !== "recommend_user");
      return true;
    }
    return false;
  }

  if (url.includes("/recommend/user/follow_recommend")) {
    if (obj.data && obj.data.title === "你可能感兴趣的人" && Array.isArray(obj.data.rec_users) && obj.data.rec_users.length > 0) {
      obj.data = {};
      return true;
    }
    return false;
  }

  // 6. Media unlock, watermark removal, and image quality enhancement
  if (!opts.unlockMedia) return false;

  if (url.includes("/note/imagefeed") || url.includes("/v2/note/feed")) {
    if (Array.isArray(obj.data) && obj.data.length > 0 && Array.isArray(obj.data[0].note_list) && obj.data[0].note_list.length > 0) {
      for (const item of obj.data[0].note_list) {
        unlockNoteItem(item);
      }
      const firstNote = obj.data[0].note_list[0];
      if (Array.isArray(firstNote.images_list)) {
        writeStore(STORE_KEYS.feedImages, JSON.stringify(firstNote.images_list));
        firstNote.images_list = enhanceImages(firstNote.images_list, opts.imageQuality);
      }
      return true;
    }
    return false;
  }

  if (url.includes("/note/live_photo/save")) {
    const rawCache = readStore(STORE_KEYS.feedImages);
    if (!rawCache) return false;
    try {
      const cachedImages = JSON.parse(rawCache);
      const newData = [];
      for (const img of cachedImages) {
        if (!img || !img.live_photo_file_id) continue;
        const media = img.live_photo && img.live_photo.media;
        const best = selectBestStream(
          media && media.stream && media.stream.h265,
          media && media.stream && media.stream.h264
        );
        if (best && best.master_url) {
          newData.push({
            file_id: img.live_photo_file_id,
            video_id: media ? media.video_id : "",
            url: best.master_url,
          });
        }
      }
      if (!newData.length) return false;
      if (obj.data && Array.isArray(obj.data.datas)) {
        replaceLivePhotoUrls(obj.data.datas, newData);
      } else {
        obj.code = 0;
        obj.success = true;
        obj.data = { datas: newData };
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  if (url.includes("/v3/note/videofeed")) {
    if (Array.isArray(obj.data) && obj.data.length > 0) {
      for (const item of obj.data) unlockNoteItem(item);
      return true;
    }
    return false;
  }

  if (url.includes("/v4/note/videofeed")) {
    if (Array.isArray(obj.data) && obj.data.length > 0) {
      const cachedVideos = [];
      for (const item of obj.data) {
        unlockNoteItem(item);
        const stream = item && item.video_info_v2 && item.video_info_v2.media && item.video_info_v2.media.stream;
        const best = selectBestStream(stream && stream.h265, stream && stream.h264);
        if (item && item.id && best && best.master_url) {
          cachedVideos.push({ id: item.id, url: best.master_url });
        }
      }
      if (cachedVideos.length > 0) {
        writeStore(STORE_KEYS.videoFeed, JSON.stringify(cachedVideos));
      }
      return true;
    }
    return false;
  }

  if (url.includes("/v10/note/video/save")) {
    const rawCache = readStore(STORE_KEYS.videoFeed);
    if (rawCache && obj.data && obj.data.note_id) {
      try {
        const videoFeed = JSON.parse(rawCache);
        if (Array.isArray(videoFeed)) {
          const hit = videoFeed.find((v) => v && v.id === obj.data.note_id && v.url);
          if (hit) {
            obj.data.download_url = hit.url;
            modified = true;
          }
        }
      } catch (_) {}
    }
    if (obj.data && obj.data.disable) {
      delete obj.data.disable;
      delete obj.data.msg;
      obj.data.status = 2;
      modified = true;
    }
    return modified;
  }

  // 7. Comments watermark & live photo / video download
  if (url.includes("/note/comment/list") || url.includes("/note/comment/sub_comments")) {
    if (!obj.data || typeof obj.data !== "object") return false;
    renameRedId(obj.data);
    const livePhotos = [];
    const commentVideos = [];
    let noteId = "";
    if (Array.isArray(obj.data.comments) && obj.data.comments.length > 0) {
      noteId = obj.data.comments[0].note_id || "";
      for (const comment of obj.data.comments) {
        fixCommentType(comment);
        extractCommentLivePhotos(comment.pictures, livePhotos);
        extractCommentVideos(comment.videos, commentVideos);
        if (Array.isArray(comment.sub_comments)) {
          for (const sub of comment.sub_comments) {
            fixCommentType(sub);
            extractCommentLivePhotos(sub.pictures, livePhotos);
            extractCommentVideos(sub.videos, commentVideos);
          }
        }
      }
    }
    if (noteId) {
      mergeNoteCache(STORE_KEYS.commentLivePhotos, noteId, livePhotos);
      mergeNoteCache(STORE_KEYS.commentVideos, noteId, commentVideos);
    }
    return true;
  }

  if (url.includes("/interaction/comment/video/download")) {
    const videoId = obj.data && obj.data.video && obj.data.video.video_id;
    if (!videoId) return false;
    const targetUrl = findCachedCommentVideoUrl(videoId);
    if (targetUrl) {
      obj.data.video.video_url = targetUrl;
      return true;
    }
    return false;
  }

  return false;
}

(function main() {
  if (typeof $request === "undefined" || typeof $response === "undefined") {
    $done({});
    return;
  }

  const status = $response.status;
  if (typeof status === "number" && (status < 200 || status >= 300)) {
    $done({});
    return;
  }
  if (typeof status === "string" && !/\b2\d\d\b/.test(status)) {
    $done({});
    return;
  }

  const body = $response.body;
  if (typeof body !== "string" || body.length === 0) {
    $done({});
    return;
  }

  const url = String($request.url || "");
  if (!/^https?:\/\/[^/]*\.(?:xiaohongshu|rnote)\.com\//i.test(url)) {
    $done({});
    return;
  }

  let obj;
  try {
    obj = JSON.parse(body);
  } catch (_) {
    $done({});
    return;
  }

  if (!obj || typeof obj !== "object") {
    $done({});
    return;
  }

  const opts = parseArguments();
  try {
    const modified = processResponse(url, obj, opts);
    if (modified) {
      log(opts, "Modified:", url);
      $done({ body: JSON.stringify(obj) });
      return;
    }
  } catch (err) {
    log(opts, "Error:", err && err.message ? err.message : String(err));
  }
  $done({});
})();
