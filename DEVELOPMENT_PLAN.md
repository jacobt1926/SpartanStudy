# Study Spots App — Development Plan

## Product goal
Help Michigan State University students find a study spot that fits what they need right now: a particular campus area, noise level, privacy level, and current occupancy. The app should make discovering and comparing spots easy on a phone.

## Product principles
- **Simple & digestible:** present only the most helpful go/no-go facts when a student opens a spot, using plain language and progressive disclosure instead of dense walls of metadata.
- **Mobile-first:** design for quick, one-handed use on campus, with responsive layouts for larger screens.
- **Hyper-specific:** distinguish places by the traits students care about, not just by building.
- **Useful before AI:** collect reliable spot and occupancy data before attempting occupancy prediction or personalized recommendations.
- **Freshness is visible:** show when an occupancy report was submitted so old reports are not mistaken for live conditions.

## Proposed stack
- Next.js with the App Router and React
- TypeScript
- Tailwind CSS
- Backend, database, map provider, and image storage: choose after the initial data model and prototype are clearer

## Core spot information
Each study spot should support:
- Name and building
- Map location (coordinates and a human-readable location)
- Spot type (for example: library floor, lounge, classroom, study room, or outdoor area)
- Noise level, using a small consistent scale with plain-language labels
- Privacy / social setting (private room, semi-private area, open shared space)
- Photos
- Occupancy reports with level, timestamp, and source
- Useful amenities and access details, where verified (such as outlets, food nearby, or accessibility information)

Keep stable place details separate from time-based occupancy observations. That lets us build historical trends later without overwriting prior reports.

## MVP experience
1. Open a campus map or spot list that works well on mobile.
2. Search by spot, building, or area.
3. Filter by noise, privacy, spot type, and reported occupancy.
4. Open a spot card/page to see a clean, scannable overview first (key traits, photo, latest occupancy status/age, and quick directions), with secondary details tucked cleanly below or behind expandable sections.
5. Add or update spot information and occupancy observations through a simple contribution flow.

## Data collection plan
- Start with a small, curated set of MSU spots and verify their locations and descriptions.
- Record the agreed essentials first: noise, location, photos, privacy, and occupancy.
- Capture occupancy as a timestamped observation, not as a permanent property of the spot.
- Decide how reports are submitted and how to handle stale or conflicting reports before presenting occupancy as current.
- Add optional amenities and accessibility details when they can be checked reliably.
- Do not build a prediction model until enough timestamped occupancy data has accumulated to evaluate one.

## Later opportunities
- Recommend spots from a student's selected preferences.
- Estimate busyness by time and day after gathering enough historical reports.
- Add schedules, saved spots, or other features only if they improve the core find-a-spot flow.

## Initial decisions to settle during the prototype
- Map provider and whether the first version should default to map, list, or a combined view
- How users submit occupancy reports and whether sign-in is needed
- Data source and review process for the initial spot catalog
- Occupancy labels and how long a report remains fresh
- Backend and photo storage once the data shape is validated

## First milestone
Create a mobile-friendly prototype with a small set of sample spots, the agreed filters, and spot details. Use it to validate the data fields and navigation before committing to a backend or collecting a large catalog.
