# YouTube Enhance source

This directory contains the editable TypeScript and protobuf source for the
deployed scripts in `../../js/youtube/`. It was imported from the
`deserialize_initplayback` branch of `isinglever/sgmodule` at commit `4a7a785`
and reconciled with the current `/guide` behavior from `master`.

The source is based on the original
[Maasea/sgmodule](https://github.com/Maasea/sgmodule) project. Credit belongs to
Maasea and its contributors; modifications in this repository retain the
Apache License 2.0 terms documented in `LICENSE`.

The init-playback/UMP implementation remains experimental and is not enabled by
`../../module/youtube.module`.

## Guide navigation options

- `blockUpload` removes the upload/create entry (`FEuploads`).
- `blockShorts` removes the YouTube Shorts entry (`FEshorts`).
- `blockImmersive` removes the YouTube Music Explore and Immersive entries.
- `homeIcon` overrides the Home tab (`FEwhat_to_watch`) `icon.iconType` (default `1155`, `TAB_SUBSCRIPTIONS_CAIRO`; set `off` to keep the server icon).
- `youIcon` overrides the You tab (`FElibrary`) `icon.iconType` (default `1158`, `ACCOUNT_CIRCLE_CAIRO`; removes the avatar thumbnail field `10` on `iconRender`; set `off` to keep the server avatar/icon).
- `musicHomeIcon` overrides the YouTube Music Home tab (`FEmusic_home`) `icon.iconType` (default `292`, compass `TAB_EXPLORE`; set `off` to keep the server icon).
- `musicLibraryIcon` overrides the YouTube Music Library tab (`FEmusic_library_landing`) `icon.iconType` (default `68`, classic `TAB_LIBRARY`; set `off` to keep the server icon).
- `hideMusicTabLabels` removes the title text field `3` from YouTube Music `labelRender` pivot bar items (default `true`).

## Playback safety and ad filtering

- `blockAds` defaults to `false`. When disabled, ad placements and ad tracking
  are preserved for Premium accounts.
- `playbackEnhance` defaults to `false`. Player capability fields remain
  untouched unless it is explicitly enabled.
- The module no longer intercepts `googlevideo.com` or maps `initplayback`
  requests locally, preserving the native system Now Playing path.

## YouTube Music charts region

When an initial `FEmusic_charts` request has no country selector, the request
script adds one. `chartsRegion` accepts any two-letter uppercase country/region
code (for example `TW` for Taiwan, `ZZ` for Global, `US` for United States;
`module/youtube.module` defaults to `TW`) and can be disabled with `off`.
Explicit country selections and other `/browse` requests are left unchanged.

For charts-only use, install `../../module/youtube-music-charts.module`. It does
not install response scripts, intercept `googlevideo.com`, or modify playback
metadata. Disable the broader `youtube.module` during isolation testing.

## Install

```
npm ci
```

## Build locally

This writes preview bundles under `dist/` without changing deployed files.

```
npm run build
```

After validating the preview bundle, deploy `youtube.response.js` to
`../../js/youtube/` with:

```
npm run deploy
```

Regenerate the protobuf bindings with:

```
npm run build:proto
```
