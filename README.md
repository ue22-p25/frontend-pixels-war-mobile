# Pixels War — iOS app (React Native / Expo)

A native iOS app for the Pixels War pixel canvas, written in TypeScript with
React Native + Expo.  You write familiar web-style JS/TS code; Expo turns it
into a real iOS app.

---

## Prerequisites

| Tool | Install |
|------|---------|
| **Node.js 20+** | https://nodejs.org or `brew install node` |
| **Xcode 15+** | Mac App Store (needed to build for iOS) |
| **Expo CLI** | installed automatically via `npx` |

---

## Quick start

```bash
cd PixelsWar

# 1. Install dependencies
npm install

# 2a. Run in the Expo Go app (fastest, no Xcode needed)
npx expo start
#    Then scan the QR code with the Expo Go app on your iPhone.
#    ⚠ Cookie handling may be unreliable in Expo Go — use option 2b for full fidelity.

# 2b. Build a local iOS development app (requires Xcode + a simulator or device)
npx expo run:ios
```

---

## Project structure

```
PixelsWar/
├── App.tsx                      # Navigation root
├── src/
│   ├── types.ts                 # TypeScript types shared across the app
│   ├── api.ts                   # HTTP client (fetch-based, manages auth)
│   ├── screens/
│   │   ├── MapListScreen.tsx    # Pick a map to join
│   │   └── CanvasScreen.tsx     # The pixel war canvas + cooldown logic
│   └── components/
│       ├── PixelCanvas.tsx      # Zoomable/pannable grid (Skia GPU rendering)
│       └── ColorPalette.tsx     # Horizontal colour swatch bar
├── app.json                     # Expo app config
├── package.json
└── babel.config.js
```

---

## How it works

### Rendering
The grid is stored as a raw `Uint8Array` (RGBA, 4 bytes per pixel).  When pixels
change, it's uploaded to the GPU as a Skia texture and drawn with
nearest-neighbour filtering — crisp pixel-art, no blur, handles grids of any
size efficiently.

### Gestures
- **Pinch** — zoom in/out (runs on UI thread via Reanimated for 60 fps)
- **Drag** — pan around the canvas (also UI thread)
- **Tap** — place the selected colour at that pixel

### Auth flow
`GET /api/v2/{map}/init` returns an `api_key` JSON field and sets a `signature`
cookie.  Both are injected into every subsequent request.

### Polling
`GET /api/v2/{map}/deltas` is called every 2 seconds.  The first response
contains the full canvas state; subsequent responses contain only the pixels
that changed since the last call.

---

## Known limitations / next steps

- **Expo Go cookie caveat**: on iOS, Expo Go's JavaScript runtime may not expose
  `Set-Cookie` headers to `fetch()`.  The app falls back to the system's automatic
  cookie management (which usually works), but if you get auth errors, use
  `npx expo run:ios` to build a proper native app instead.
- Pixel placement is optimistic (painted immediately); if the server rejects it
  the pixel stays — a future improvement could revert it on error.
- No offline caching — the canvas resets if you leave and re-join a map.
