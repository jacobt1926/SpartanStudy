# SpartanStudy

Mobile-first Michigan State University study spot discovery app built with **Expo (React Native)** and shared TypeScript domain logic.

## Project Structure

- `mobile/` — Expo React Native iOS/Android application (`App.tsx`, native Map/List/Sheet UI, `eas.json`, `.eas/workflows/`)
- `lib/spots/` — Shared TypeScript domain contracts, schedule evaluator, filter logic, observation trust rules, and repository boundary
- `data/` — Curated sample study spot catalog (`spots.ts`) plus MSU campus GeoJSON/Mapbox style assets (`msu-buildings.geojson`, `msu-map-style.json`)
- `DEV_SPEC.md` & `DEVELOPMENT_PLAN.md` — Product specification, trust contract, and roadmap

## Running on Your Phone (Expo Go)

```powershell
bun run start
```

Or from inside `mobile/`:

```powershell
cd mobile
bun run start
```

Scan the QR code in the iPhone Camera app to open SpartanStudy in **Expo Go**. Use `bunx expo start --tunnel` if campus/local Wi-Fi blocks peer-to-peer device connections.

## Publishing Updates (EAS Update)

Push to `main` on GitHub to trigger [publish-preview.yml](mobile/.eas/workflows/publish-preview.yml), or publish manually from Windows:

```powershell
bun run publish:preview -- -m "Describe your change"
```

## Checks & Tests

```powershell
bun run typecheck
bun test
```
