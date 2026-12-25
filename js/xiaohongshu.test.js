const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "xiaohongshu.js"), "utf8");

function createRunner(initialStore = {}) {
  const store = { ...initialStore };
  return function run({
    url,
    body,
    status = 200,
    argument = "",
  }) {
    const calls = [];
    const context = {
      console,
      $argument: argument,
      $request: { url, method: "GET", headers: {} },
      $response: {
        status,
        body: typeof body === "string" ? body : JSON.stringify(body),
      },
      $persistentStore: {
        read(key) {
          return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
        },
        write(val, key) {
          store[key] = String(val);
          return true;
        },
      },
      $done(value) {
        calls.push(JSON.parse(JSON.stringify(value)));
      },
    };
    vm.runInNewContext(source, context, { timeout: 1000 });
    assert.equal(calls.length, 1);
    return calls[0];
  };
}

const run = createRunner();

// 1. system_service/config
{
  const res = run({
    url: "https://edith.xiaohongshu.com/api/sns/v1/system_service/config?launchtimes=15",
    body: {
      code: 0,
      data: {
        app_theme: { id: 1 },
        loading_img: "x",
        splash: { a: 1 },
        store: { open: true },
        homefeed_show_recommend_alert: true,
        show_mall_icon_in_hamburg: true,
        keep_me: "ok",
      },
    },
  });
  const out = JSON.parse(res.body);
  assert.equal("app_theme" in out.data, false);
  assert.equal("loading_img" in out.data, false);
  assert.equal("splash" in out.data, false);
  assert.equal("store" in out.data, false);
  assert.equal(out.data.homefeed_show_recommend_alert, false);
  assert.equal(out.data.show_mall_icon_in_hamburg, false);
  assert.equal(out.data.keep_me, "ok");
}

// 2. system_service/splash_config
{
  const res = run({
    url: "https://edith.xiaohongshu.com/api/sns/v2/system_service/splash_config",
    body: {
      data: {
        ads_groups: [
          { start_time: 100, end_time: 200, ads: [{ start_time: 100, end_time: 200 }] },
        ],
      },
    },
  });
  const out = JSON.parse(res.body);
  assert.equal(out.data.ads_groups[0].start_time, 3818332800);
  assert.equal(out.data.ads_groups[0].ads[0].end_time, 3818419199);
}

// 3. system_service/flag_exp (hideMallTab true vs false)
{
  const flagBody = {
    data: {
      flags: {
        ios: {
          show_mall_tab_bar_exp: { exp: "__racing_", value: 1 },
          ios_mall_2tab_first_request_prefetch: { exp: "__racing_", value: 1 },
          ios_mall_home_tab_idle_preload_exp: { exp: "617983", value: true },
          hot_launch_diversion_market: { exp: "__racing_", value: 1 },
          hot_launch_diversion_market_2: { exp: "__racing_", value: 1 },
          hot_start_diversion_market_when_bg: { exp: "__racing_", value: 1 },
          unrelated_flag: { exp: "123", value: 42 },
        },
      },
    },
  };
  const outDefault = JSON.parse(
    run({
      url: "https://edith.xiaohongshu.com/api/sns/v3/system_service/flag_exp?deviceLevel=3",
      body: flagBody,
    }).body
  );
  assert.equal(outDefault.data.flags.ios.show_mall_tab_bar_exp.value, 0);
  assert.equal(outDefault.data.flags.ios.ios_mall_2tab_first_request_prefetch.value, 0);
  assert.equal(outDefault.data.flags.ios.ios_mall_home_tab_idle_preload_exp.value, false);
  assert.equal(outDefault.data.flags.ios.hot_launch_diversion_market.value, 0);
  assert.equal(outDefault.data.flags.ios.hot_launch_diversion_market_2.value, 0);
  assert.equal(outDefault.data.flags.ios.hot_start_diversion_market_when_bg.value, 0);
  assert.deepEqual(outDefault.data.flags.ios.unrelated_flag, { exp: "123", value: 42 });

  const outKeepMall = JSON.parse(
    run({
      url: "https://edith.xiaohongshu.com/api/sns/v3/system_service/flag_exp?deviceLevel=3",
      body: flagBody,
      argument: JSON.stringify({ hideMallTab: false }),
    }).body
  );
  assert.equal(outKeepMall.data.flags.ios.show_mall_tab_bar_exp.value, 1);
  assert.equal(outKeepMall.data.flags.ios.hot_launch_diversion_market.value, 0);
}

// 4. system/switch_config
{
  const res = run({
    url: "https://edith.xiaohongshu.com/api/sns/v1/system/switch_config?api_level=27.3",
    body: {
      data: {
        configs: {
          ios_market_hot_launch_diversion: JSON.stringify({ enabled: true, landing_deeplink: "xhsdiscover://store" }),
          ios_home_tab_material_config: JSON.stringify([{ id: "cny_2025" }]),
          ios_mall_home_scroll_preload_config: JSON.stringify({ scroll_preload_count: 8 }),
          keep: "yes",
        },
      },
    },
  });
  const out = JSON.parse(res.body);
  assert.equal(JSON.parse(out.data.configs.ios_market_hot_launch_diversion).enabled, false);
  assert.equal(out.data.configs.ios_home_tab_material_config, "[]");
  assert.equal(JSON.parse(out.data.configs.ios_mall_home_scroll_preload_config).scroll_preload_count, 0);
  assert.equal(out.data.configs.keep, "yes");
}

// 5. search endpoints
{
  const notes = JSON.parse(
    run({
      url: "https://so.xiaohongshu.com/api/sns/v10/search/notes?keyword=test",
      body: { data: { items: [{ model_type: "note", id: 1 }, { model_type: "ads", id: 2 }, { model_type: "goods", id: 3 }] } },
    }).body
  );
  assert.deepEqual(notes.data.items, [{ model_type: "note", id: 1 }]);

  const untouched = run({
    url: "https://so.xiaohongshu.com/api/sns/v10/search/notes?keyword=test",
    body: { data: { items: [{ model_type: "ads", id: 2 }] } },
    argument: "cleanSearch=false",
  });
  assert.deepEqual(untouched, {});
}

// 6. homefeed & followfeed & follow_recommend & widgets
{
  const feedBody = {
    data: [
      { id: "normal", related_ques: ["q1"] },
      { id: "live", model_type: "live_v2" },
      { id: "ad", ads_info: {} },
      { id: "card", card_icon: "x" },
      { id: "goods", note_attributes: ["goods"] },
    ],
  };
  const out = JSON.parse(
    run({ url: "https://rec.xiaohongshu.com/api/sns/v6/homefeed?foo=1", body: feedBody }).body
  );
  assert.deepEqual(out.data, [{ id: "normal" }]);

  const outKeepLive = JSON.parse(
    run({
      url: "https://rec.xiaohongshu.com/api/sns/v6/homefeed?foo=1",
      body: feedBody,
      argument: JSON.stringify({ blockLive: false }),
    }).body
  );
  assert.deepEqual(outKeepLive.data, [{ id: "normal" }, { id: "live", model_type: "live_v2" }]);

  const followings = JSON.parse(
    run({
      url: "https://edith.xiaohongshu.com/api/sns/v2/user/followings/followfeed",
      body: { data: { items: [{ id: 1, recommend_reason: "friend_post" }, { id: 2, recommend_reason: "recommend_user" }] } },
    }).body
  );
  assert.deepEqual(followings.data.items, [{ id: 1, recommend_reason: "friend_post" }]);

  const recUser = JSON.parse(
    run({
      url: "https://edith.xiaohongshu.com/api/sns/v5/recommend/user/follow_recommend?u=1",
      body: { data: { title: "你可能感兴趣的人", rec_users: [{ id: 1 }] } },
    }).body
  );
  assert.deepEqual(recUser.data, {});

  const widgets = JSON.parse(
    run({
      url: "https://edith.xiaohongshu.com/api/sns/v2/note/widgets?id=1",
      body: { data: { cooperate_binds: [], widget_list: [], keep: 1 } },
    }).body
  );
  assert.deepEqual(widgets.data, { keep: 1 });
}

// 7. Image feed unlock + quality enhance + LivePhoto watermark removal
{
  const mediaRun = createRunner();
  const feedRes = JSON.parse(
    mediaRun({
      url: "https://edith.xiaohongshu.com/api/sns/v1/note/imagefeed?note_id=n1",
      body: {
        data: [
          {
            note_list: [
              {
                media_save_config: { disable_save: true, disable_watermark: false, disable_weibo_cover: false },
                share_info: { function_entries: [{ type: "share" }] },
                function_switch: [{ type: "image_download", enable: false, reason: "author_disabled" }],
                note_text_press_options: [{ key: "report" }],
                hash_tag: [{ type: "topic" }, { type: "interact_vote" }],
                images_list: [
                  {
                    url: "https://sns-na.xhscdn.com/abc?imageView2/2/w/1080/format/jpg&redImage/frame/0",
                    live_photo_file_id: "lp_1",
                    live_photo: {
                      media: {
                        video_id: "vid_1",
                        stream: {
                          h265: [{ width: 1080, height: 1920, avg_bitrate: 5000, master_url: "https://cdn/nowm.mp4?sign=1" }],
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    }).body
  );
  const note = feedRes.data[0].note_list[0];
  assert.equal(note.media_save_config.disable_save, false);
  assert.equal(note.media_save_config.disable_watermark, true);
  assert.equal(note.share_info.function_entries[0].type, "video_download");
  assert.equal(note.function_switch[0].enable, true);
  assert.equal("reason" in note.function_switch[0], false);
  assert.ok(note.note_text_press_options.some((o) => o.key === "copy"));
  assert.equal(note.hash_tag.length, 1);
  assert.ok(note.images_list[0].url.includes("imageView2/2/w/2160/format"));

  const lpSave = JSON.parse(
    mediaRun({
      url: "https://edith.xiaohongshu.com/api/sns/v1/note/live_photo/save",
      body: { data: { datas: [{ file_id: "lp_1", url: "https://cdn/wm.mp4" }] } },
    }).body
  );
  assert.equal(lpSave.data.datas[0].url, "https://cdn/nowm.mp4");
}

// 8. Video feed best stream selection + save unlock
{
  const videoRun = createRunner();
  videoRun({
    url: "https://edith.xiaohongshu.com/api/sns/v4/note/videofeed?note_id=v1",
    body: {
      data: [
        {
          id: "v1",
          media_save_config: { disable_save: true, disable_watermark: false },
          function_switch: [{ type: "video_download", enable: false, reason: "no" }],
          share_info: { function_entries: [] },
          video_info_v2: {
            media: {
              stream: {
                h265: [
                  { width: 720, height: 1280, avg_bitrate: 2000, master_url: "https://cdn/720.mp4" },
                  { width: 1080, height: 1920, avg_bitrate: 4000, master_url: "https://cdn/1080_low.mp4" },
                  { width: 1080, height: 1920, avg_bitrate: 8000, master_url: "https://cdn/1080_high.mp4" },
                ],
              },
            },
          },
        },
      ],
    },
  });
  const saveRes = JSON.parse(
    videoRun({
      url: "https://edith.xiaohongshu.com/api/sns/v10/note/video/save?note_id=v1",
      body: { data: { note_id: "v1", download_url: "https://cdn/wm.mp4", disable: true, msg: "blocked", status: 0 } },
    }).body
  );
  assert.equal(saveRes.data.download_url, "https://cdn/1080_high.mp4");
  assert.equal("disable" in saveRes.data, false);
  assert.equal(saveRes.data.status, 2);
}

// 9. Comment LivePhoto & Video simultaneous cache (verifying fix for else-if bug)
{
  const cmtRun = createRunner();
  const listRes = JSON.parse(
    cmtRun({
      url: "https://edith.xiaohongshu.com/api/sns/v5/note/comment/list?note_id=n2",
      body: {
        data: {
          comments: [
            {
              id: "c1",
              note_id: "n2",
              red_id: "user123",
              comment_type: 3,
              media_source_type: 1,
              pictures: [
                {
                  video_id: "clp1",
                  video_info: JSON.stringify({ stream: { h265: [{ width: 1080, height: 1440, master_url: "https://cdn/cmt_lp.mp4" }] } }),
                },
              ],
              videos: [
                {
                  video_id: "cvid1",
                  video_info: JSON.stringify({ stream: { h264: [{ width: 720, height: 1280, master_url: "https://cdn/cmt_vid.mp4" }] } }),
                },
              ],
            },
          ],
        },
      },
    }).body
  );
  assert.equal("red_id" in listRes.data.comments[0], false);
  assert.equal(listRes.data.comments[0]._red_id, "user123");
  assert.equal(listRes.data.comments[0].comment_type, 2);
  assert.equal(listRes.data.comments[0].media_source_type, 0);

  const dlLp = JSON.parse(
    cmtRun({
      url: "https://edith.xiaohongshu.com/api/sns/v1/interaction/comment/video/download?x=1",
      body: { data: { video: { video_id: "clp1", video_url: "https://cdn/wm_lp.mp4" } } },
    }).body
  );
  assert.equal(dlLp.data.video.video_url, "https://cdn/cmt_lp.mp4");

  const dlVid = JSON.parse(
    cmtRun({
      url: "https://edith.xiaohongshu.com/api/sns/v1/interaction/comment/video/download?x=1",
      body: { data: { video: { video_id: "cvid1", video_url: "https://cdn/wm_vid.mp4" } } },
    }).body
  );
  assert.equal(dlVid.data.video.video_url, "https://cdn/cmt_vid.mp4");
}

// 10. Safety guards (non-2xx, invalid JSON, unrelated domains)
for (const tc of [
  { url: "https://edith.xiaohongshu.com/api/sns/v1/system_service/config?a=1", body: { data: {} }, status: 500 },
  { url: "https://edith.xiaohongshu.com/api/sns/v1/system_service/config?a=1", body: "not json", status: 200 },
  { url: "https://example.com/api/sns/v1/system_service/config?a=1", body: { data: { store: 1 } }, status: 200 },
]) {
  assert.deepEqual(run(tc), {});
}

// 11. Module file checks (unique names, valid patterns, query-string argument parsing)
{
  const moduleText = fs.readFileSync(path.join(__dirname, "../module/xiaohongshu.module"), "utf8");
  const scriptLines = moduleText.split("\n").filter((line) => line.startsWith("xhs_"));
  assert.equal(scriptLines.length, 8);

  const names = new Set();
  const patterns = {};
  for (const line of scriptLines) {
    const name = line.split("=")[0].trim();
    assert.equal(names.has(name), false, `Duplicate script name: ${name}`);
    names.add(name);
    const match = line.match(/pattern=(.*?),requires-body=1/);
    assert.ok(match, `Missing pattern in line: ${line}`);
    patterns[name] = new RegExp(match[1]);
  }

  assert.ok(patterns.xhs_config.test("https://edith.xiaohongshu.com/api/sns/v1/system_service/config?launchtimes=15"));
  assert.ok(patterns.xhs_config.test("https://edith.rnote.com/api/sns/v2/system_service/splash_config"));
  assert.ok(patterns.xhs_flag_exp.test("https://edith.xiaohongshu.com/api/sns/v3/system_service/flag_exp?deviceLevel=3"));
  assert.ok(patterns.xhs_switch_config.test("https://edith.xiaohongshu.com/api/sns/v1/system/switch_config?api_level=27.3"));
  assert.ok(patterns.xhs_search.test("https://so.xiaohongshu.com/api/sns/v10/search/notes?keyword=abc"));
  assert.ok(patterns.xhs_feed.test("https://rec.xiaohongshu.com/api/sns/v6/homefeed?foo=1"));
  assert.ok(patterns.xhs_feed.test("https://edith.xiaohongshu.com/api/sns/v2/user/followings/followfeed"));
  assert.ok(patterns.xhs_feed.test("https://edith.xiaohongshu.com/api/sns/v5/recommend/user/follow_recommend?u=1"));
  assert.ok(patterns.xhs_widgets.test("https://edith.xiaohongshu.com/api/sns/v2/note/widgets?id=1"));
  assert.ok(patterns.xhs_media.test("https://edith.xiaohongshu.com/api/sns/v1/note/live_photo/save"));
  assert.ok(patterns.xhs_media.test("https://edith.xiaohongshu.com/api/sns/v10/note/video/save?note_id=1"));
  assert.ok(patterns.xhs_comment.test("https://edith.xiaohongshu.com/api/sns/v5/note/comment/list?note_id=1"));
  assert.ok(patterns.xhs_comment.test("https://edith.xiaohongshu.com/api/sns/v1/interaction/comment/video/download?a=1"));
  assert.equal(patterns.xhs_config.test("https://edith.xiaohongshu.com/api/sns/v1/system_service/launch?build=1"), false);
}

console.log("Xiaohongshu: config, splash, flag_exp, switch_config, search, feed, media, comments, guards, and module patterns passed.");
