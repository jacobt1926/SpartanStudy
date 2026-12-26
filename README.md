# SpartanStudy

Mobile-first Michigan State University study spot discovery app built with **Expo (React Native)** and shared TypeScript domain logic.

## Project Structure

- `mobile/` — Expo React Native iOS/Android application (`App.tsx`, native Map/List/Sheet UI, `eas.json`, `.eas/workflows/`)
- `lib/spots/` — Shared TypeScript domain contracts, schedule evaluator, filter logic, observation trust rules, and repository boundary
- `data/` — Study spot catalog with source-checked MSU listings and marked samples (`spots.ts`) plus MSU campus GeoJSON/Mapbox style assets (`msu-buildings.geojson`, `msu-map-style.json`)
- `DEV_SPEC.md` & `DEVELOPMENT_PLAN.md` — Product specification, trust contract, and roadmap

## Exploring campus

Search by building, room code, floor or study style. Map, list and card views share filters. The list puts open spots first and can use your location for approximate straight-line walking estimates. Bookmarks stay on the device. Check-ins last for the session and stop counting as current after 30 minutes.

## Catalog and hours

The four Main Library room profiles link to MSU reservations for [W201I](https://bookings.lib.msu.edu/space/118515), [W201K](https://bookings.lib.msu.edu/space/20663), [W201L](https://bookings.lib.msu.edu/space/20668) and [E102](https://bookings.lib.msu.edu/space/158821). Check availability there before traveling. Room capacity is the listed group limit. Pins point to buildings.

[MSU Libraries hours](https://bookings.lib.msu.edu/hours) were checked December 25, 2026. `data/libraryHours.ts` covers December 20, 2026 through May 8, 2027. Refresh both the Main Library and Digital Scholarship Lab calendars together. Unlisted dates have unknown hours. Facility hours do not guarantee a room reservation.

The [Union Quiet Study Lounge](https://union.msu.edu/study_spaces) uses the [building access policy](https://union.msu.edu/about/buildinginfo), [entrance directions](https://union.msu.edu/directions) and [Union history](https://union.msu.edu/node/679). Holiday hours are unconfirmed. Source checks do not establish on-site verification. Illustrated thumbnails come from `prototypes/vibes/build.py`.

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
