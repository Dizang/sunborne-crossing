# Sunborne — The Crossing

A 2D side-scrolling runner along a Caribbean coast at golden hour. Portrait, phone-first,
zero dependencies: Canvas 2D, Web Audio, no framework, no build step.

Built as a second, visually different Sunborne game after the trading run.

## Run it

```bash
cd "G:/My Drive/Hermes/sunborne-crossing-2026-12-06"
python -m http.server 8901
# open http://127.0.0.1:8901/index.html
```

## The loop

- **Tap** to jump. **Hold** for a longer stride (variable jump height).
- Jump rocks and driftwood. Collect **cowrie** shells.
- Collect five **glyphs** to trigger the spirit burst: four seconds of invulnerability,
  a screen flare and a drum roll.
- Speed climbs with distance. One hit ends the run.
- Best cowrie count persists in `localStorage`.

## Art direction

Afro-Caribbean coastal palette — ochre, terracotta, indigo, teal, bone — with:

- **Backdrop**: an illustrated golden-hour plate (generated, then colour-matched into the palette).
- **Runner**: drawn procedurally in code, not a sprite sheet — braids that stream behind on the
  run, wrap skirt, head wrap, bare feet.
- **Obstacles**: indigo rocks carrying a carved spiral (Taíno petroglyph vocabulary), plus driftwood.
- **Pickups**: cowrie shells, and glyphs drawn as carved spirals.
- **Sound**: synthesised drums (kick, shaker, chimes) via Web Audio — no audio files at all.

## What is real, what is placeholder

- The **backdrop plate is AI-generated** for this prototype. It is fine for testing and a
  portfolio demo; before any commercial release it should be replaced with commissioned or
  self-made art, or the model's licence checked for the intended use.
- The **runner is code-drawn**, so it matches the palette exactly but has no facial detail.
- **No voice** in this build. The Sunborne character package's seven mastered takes belong to the
  merchant, not the runner, so they were not reused here.

## Balance

The first obstacle arrives at ~900 px so a new player gets a beat to learn the tap. Speed is
`300 + 0.62 × metres`, capped at 880 px/s. Jump height was reduced after the first pass because
the runner cleared obstacles so easily that the sea read as the ground.

## Shipping

PWA-ready: `manifest.json`, service worker, generated icons. On a phone, Add to Home Screen
gives a fullscreen offline app.

Store reality is unchanged from the first game: iOS needs macOS + Xcode + $99/yr, Android needs
the SDK installed and $25 once. A static host is the reachable path.

## Files

- `index.html`, `style.css`, `game.js` — the game
- `manifest.json`, `sw.js`, `assets/img/icon-*.png` — installability
- `assets/img/backdrop-portrait.jpg` — the plate (1080×1924)
- `tools/make_icons.py` — icon generator
- `TASK_CARD.md`, `SCRATCH.md` — state and working notes
