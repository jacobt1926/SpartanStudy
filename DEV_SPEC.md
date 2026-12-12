# MSU Study Spot Discovery App — Development Specification

Status: Living draft, version 0.4  
Last updated: December 12, 2026  
Product name: TBD  
Product owner and technical owner: TBD

## 1. Purpose and decision status

Help students find a study spot that fits their needs now, down to a particular building, floor, room, lounge, or seating area. The product combines hyper-specific discovery, trustworthy occupancy information, and eventually recommendations and predictions.

This document is the editable source of truth for product scope, data contracts, delivery gates, and unresolved decisions. It specifies the product rather than implementing it. Keep `DEV_SPEC.md` in the main Study Spots App project folder, alongside other project-level documentation and outside any `app/` or `src/` directory.

The prior discussion and current request establish the core attributes, data collection from day one, four-phase delivery order, and mobile-first web approach with the starting stack in section 10. Provider choices explicitly marked TBD, thresholds, launch size, timelines, and reporting methodology remain provisional. Do not treat examples as verified campus facts.

MSU is provisionally interpreted as Michigan State University, based on the referenced discussion. Confirm campus scope before sourcing or publishing locations. No current campus access policies, hours, or competitive-market claims have been independently verified for this specification.

When changing this document, record the date, decision, reason, owner, and affected requirements in the change log. Keep unresolved proposals visibly provisional; replace superseded decisions instead of leaving contradictory requirements.

## 2. Product vision and audience

The central question is: “Where can I study nearby that matches my needs, and how trustworthy is the information?” A campus pin alone is insufficient: students need an identifiable indoor destination, access information, environmental attributes, and clear evidence about present conditions.

Primary audiences are students studying alone between classes, students seeking quiet or privacy, and small groups seeking a suitable shared space. Students with mobility, sensory, or other accessibility needs must be able to inspect specific relevant features without relying on a blanket accessibility claim. Secondary users are volunteer contributors and staff who verify and maintain listings.

The product’s differentiators are:

- **Scannable, low-friction discovery:** opening a spot answers “does this fit right now?” within seconds using plain-language highlights and progressive disclosure, without burying students in dense metadata.
- Precise indoor discovery with photos and meaningful study attributes.
- Occupancy and noise information with visible source, age, and uncertainty.
- Preference-aware recommendations, followed only later by evaluated predictive intelligence.

Primary value hypothesis: reliable discovery saves students time and unsuccessful trips. Occupancy usefulness and willingness to contribute are separate hypotheses that require validation.

## 3. Scope and delivery order

1. **Foundation and discovery:** mobile-first map and equivalent list, verified spot profiles, standardized filters, hours/access context, and a verification workflow. Create the observation store and collect structured verifier observations from day one.
2. **Live reporting:** quick community occupancy/noise reports, moderation, freshness handling, and confidence-aware aggregation.
3. **Intelligent recommendations:** weighted geospatial ranking and natural-language interpretation of supported filters and preferences.
4. **Predictive intelligence:** historical baselines, evaluation, and gated ML forecasting when data supports it.

Initial coverage of **30–50 verified spots is a proposed pilot target, not a finalized requirement or launch gate**. Select the eventual scope based on verification effort, useful geographic coverage, user research, and maintenance capacity. Do not increase listing count at the expense of reliability.

## 4. Standardized spot attributes

All controlled categories must be versioned. Unknown means not established; it must never silently become false, zero, closed, full, or inaccessible. Store verification provenance and timestamps alongside maintained attributes.

### 4.1 Location and identity

- Stable spot ID, display name, description, campus, building ID/name, floor label, room/area identifier, and indoor directions.
- Geographic point with source and accuracy class: building centroid, verified entrance, or verified spot position. Do not imply that an outdoor GPS coordinate identifies a precise indoor seat.
- Preserve floor labels such as “ground,” “mezzanine,” and “basement”; do not assume floor numbering conventions.
- Distinguish building, floor, room, and sub-area. Define observation boundaries clearly so reports for an entire lounge are not mixed with one corner of it.
- Public directions should end at a usable entrance and explain indoor travel. Verified accessible entrances/routes are separate attributes.

### 4.2 Core categories

**Noise:** silent, quiet, conversational, loud, unknown. Silent means essentially no conversation; quiet allows occasional low conversation; conversational means sustained ordinary conversation; loud means disruptive raised voices or comparable activity. These are subjective ordinal categories, not calibrated decibel measurements. Store typical noise separately from current observed noise. Posted quiet rules are a third, separate field.

**Privacy:** private, semi-private, shared, open, unknown. Private is an enclosed room for one person or one group; semi-private is a partitioned or secluded area with incomplete separation; shared is a bounded room/area used by unrelated people; open is an unenclosed area or thoroughfare. Privacy does not imply reservation rights, sound isolation, or vacancy.

**Occupancy:** empty, low, moderate, high, full, unknown. Empty means no occupants observed; low means many seats available; moderate means some seats available; high means few seats available; full means no usable seats available within the defined spot. For approximate counts with verified comparable capacity, proposed normalization bands are: low greater than 0 and below 25%, moderate 25% to below 60%, high 60% to below 100%, and full at or above 100%. Version these boundaries and test comprehension. Direct category reports remain categorical; do not manufacture counts from them.

**Capacity:** positive seat count or explicit range, estimated/verified status, source, verification date, and boundary definition. Unknown capacity is permitted. A range cannot support an exact occupancy percentage. Room booking limits and usable study seats may differ and must be labeled separately.

**Outlets:** none, limited, widely available, unknown. Limited means available at some seats; widely available means available at most seats, subject to verification. Typical outlet coverage does not guarantee a currently free outlet.

**Group suitability:** individual-only, small-group-friendly, larger-group-friendly, mixed, unknown. Proposed small-group range is 2–4 people; larger means 5 or more. Store a verified maximum suitable group size where known and distinguish physical capacity from permitted collaboration or booking rules.

**Access:** public, MSU-affiliation-required, building/resident/department-restricted, reservation-required, staff-permission-required, temporarily-unavailable, unknown. Allow multiple applicable restrictions and time-specific rules. Provide plain-language details and an authoritative source where available. No inferred affiliation or guarantee of entry.

**Accessibility:** structured features with yes/no/unknown and supporting detail: step-free entrance, step-free route to spot, elevator needed/available, accessible seating/table, and nearby accessible restroom. Include sensory/environment notes where verified. Do not collapse these into an unsupported “fully accessible” badge. Temporary elevator or route outages are time-bound advisories.

### 4.3 Hours, photos, and optional attributes

- Hours include local timezone, regular weekly intervals, overnight intervals, effective dates, closures, holiday/academic-calendar exceptions, source, and last verification. Track building access and spot/room availability separately. Unknown or conflicting hours must not appear as “open now.”
- Photos include spot association, caption, alt text, capture/upload dates, uploader provenance, permission/license, and moderation status. Prioritize entrances and identifying interior views. Remove embedded location metadata and avoid identifiable people, screens, IDs, or personal belongings. Show a placeholder for missing photos.
- Natural lighting, seating/furniture, Wi-Fi information, and environmental notes are optional later enrichments. Ratings and reviews are deferred until there is evidence they help discovery.

## 5. Static, typical, scheduled, and dynamic information

**Maintained/static attributes** describe relatively stable facts: location, privacy configuration, capacity, outlet coverage, accessibility features, photos, and group suitability. They still require periodic verification.

**Typical attributes** summarize recurring patterns, such as “usually quiet.” Store their source, time context, derivation method, and review date. Do not overwrite them with the latest observation or present them as current conditions.

**Scheduled attributes** describe time-dependent rules: hours, access windows, reservations, and closures. Resolve exceptions before regular hours. A schedule can imply expected opening, not prove that someone can enter.

**Dynamic observations** describe a bounded spot at a particular time: occupancy, noise, current access issues, or temporary conditions. An occupancy report does not prove that a spot is open; an open schedule does not prove vacancy.

## 6. Occupancy and noise trust contract

Every current-condition display must distinguish:

- **Reported:** eligible human observations, with observed time/age, source class, and a qualitative confidence label. Prefer “Low occupancy · reported 12 minutes ago” over “Live.”
- **Predicted:** a forecast or historical estimate labeled as such, with target time/window, generation time, model/baseline version, and uncertainty or evidence-based confidence. Never use predictions as observation labels.
- **Unknown:** insufficient, stale, conflicting, invalid, or unavailable evidence. Show why when useful and offer reporting.

Retain the last report’s age when useful, but do not keep calling it current after expiry. Current-condition confidence, static verification confidence, and prediction uncertainty are separate concepts.

Proposed pilot freshness policy: current occupancy/noise reports expire after 30 minutes; show 0–10 minutes as recent and 10–30 minutes as aging. These are configurable starting hypotheses, not established truths. Tune by spot turnover and pilot evidence. Define separate rules for hours verification and temporary advisories.

Aggregate only valid reports for the same spot boundary in a defined window. Use recency and limited contributor reliability, cap the influence of any contributor, and expose material disagreement. Do not claim corroboration from repeated reports by the same contributor. Start with an auditable deterministic rule; if eligible independent reports disagree substantially, display uncertainty or unknown rather than a precise average.

Proposed confidence labels: low for one eligible report or uncertain provenance; medium for recent independent agreement; high only after reliability criteria are validated. A staff source verifies provenance, not guaranteed accuracy. Version the rule and persist its inputs. Do not display invented probabilities, exact people counts from categories, exact free-seat counts from estimates, or exact arrival availability.

## 7. User flows

### Discover and select

1. Open the mobile map/list without creating an account.
2. Optionally grant foreground location or choose a campus area manually.
3. Filter by noise, privacy, hours/access, outlets, group suitability, accessibility features, and occupancy evidence.
4. Compare concise cards showing only high-signal cues: spot name, indoor location, photo, key attributes, and a single clear condition status.
5. Open a spot to see a clean, digestible overview first (name, building/floor, open status, current condition with age, key traits, and quick directions), with secondary details—full accessibility breakdown, capacity boundary notes, verification provenance, and verifier tools—tucked into collapsible or secondary sections.

Spot detail views must prioritize clarity and simplicity over completeness-at-once: keep language concise, avoid surfacing internal schema jargon in the primary view, and use progressive disclosure so students are never overwhelmed when checking a spot quickly. Hard filters exclude unknown values by default when a requirement cannot be established; offer an explicit “include unknown” option. An occupancy filter must disclose whether it includes reports, predictions, or both. Avoid claiming a route is accessible without supporting route data.

### Report conditions, phase 2

1. Select the exact spot and boundary.
2. Choose occupancy and/or noise using category descriptions; optional approximate count only where appropriate.
3. Confirm that the observation describes now, or supply an allowed recent observation time.
4. Submit with clear contribution/privacy information, receive acknowledgment, and see the resulting status or moderation state.

A report is not a reservation or guarantee. A separate correction flow handles wrong static details; it must not silently mutate the canonical listing.

### Interpret a natural-language request, phase 3

“Quiet, outlets, room for three near my next class” becomes visible structured filters/preferences. Ask for missing destination information when needed; do not access a timetable implicitly. Allow edits and explain tradeoffs when nothing matches. Unsupported requirements remain visibly unresolved.

### Verify and maintain

Authorized editors create or revise a spot, attach sources, verify the physical boundary, review photos and access details, publish it, and schedule re-verification. Users can flag unsafe directions, closures, duplicates, and incorrect attributes. Moderators can quarantine unreliable evidence and audit changes.

## 8. Functional requirements

- **FR-01:** Responsive map and list share result state, selection, filters, and pagination/clustering as needed. A list remains usable if the map fails.
- **FR-02:** Profiles expose exact indoor identification, core attribute states, sources/verification dates where relevant, photos, and corrections using clear visual hierarchy and progressive disclosure—presenting essential go/no-go info at a glance and placing dense details, boundary notes, and provenance behind expandable or secondary sections.
- **FR-03:** Discovery supports geographic area selection, optional location permission, combined filters, and useful empty/error states.
- **FR-04:** Open-now logic respects local time, overnight schedules, effective dates, exceptions, and separate access restrictions; unknown remains explicit.
- **FR-05:** Canonical spot data has a controlled publication and revision workflow. Retired spots remain identifiable for historical observations.
- **FR-06:** The append-only observation contract and verifier capture workflow exist in phase 1; public reporting and moderation arrive in phase 2.
- **FR-07:** Public reports enforce validation, duplicate protection, throttling, moderation, freshness, and uncertainty rules.
- **FR-08:** Phase 3 ranks eligible spots by weighted geographic relevance and user preferences and gives simple explanations.
- **FR-09:** Natural-language interpretation yields validated structured queries; it cannot invent locations, amenities, hours, or occupancy.
- **FR-10:** Phase 4 predictions are served only for supported spots/horizons and labeled separately, with fallback to reports, a labeled baseline, or unknown.

## 9. Nonfunctional requirements

- Mobile-first, keyboard-operable interface; target WCAG 2.2 AA with screen-reader labels, non-color status cues, accessible filters, and equivalent list discovery.
- Proposed performance target: useful first results within 3 seconds at the 75th percentile on a representative midrange phone/mobile connection. Measure conditions explicitly. Avoid loading all full-resolution photos or every marker at once.
- Proposed service objective after pilot: 99.5% monthly availability for discovery. Finalize hosting budget, monitoring, recovery-point and recovery-time objectives before wider release.
- Enforce authorization server-side, least-privilege administrative roles, safe input handling, upload restrictions, secret management, and protected backups. Test backup restoration before launch.
- Degrade clearly when location, maps, reports, schedules, or predictions are unavailable. Cached results retain age and cannot revive expired reports.
- Collect only necessary data with explicit purposes, retention periods, deletion handling, and access controls. Do not require an account or precise device location for browsing.
- Monitor request latency/errors, map cost, stale listings, report rejection/abuse, aggregation health, and later prediction quality. Logs must avoid precise browsing-location trails and raw natural-language personal details.
- Maintain versioned schemas, repeatable migrations, audit trails, and operational documentation. Automated tests should cover meaningful domain behavior and security boundaries.

## 10. Mobile-first web approach and starting architecture

### 10.1 Platform and mobile experience

Build a mobile-first responsive web application. Students open a URL in Safari or Chrome on their phones; desktop browsing remains supported. Development uses familiar web tools, with phone-sized layouts and touch interaction as the primary design target. App Store or Google Play distribution is not required for the first release.

- Prioritize map/list discovery, filters, and spot details on small screens; use comfortable touch targets and avoid hover-only controls.
- Design for simplicity, digestability, and clarity of information: keep spot previews and initial profile views concise with plain-language labels, generous spacing, and progressive disclosure so students can evaluate a spot at a glance without scrolling through walls of metadata.
- Handle location permission denial, manual area selection, on-screen keyboards, browser back navigation, and changing screen sizes gracefully.
- Keep initial downloads and photos lightweight for mobile connections. Maintain the accessible list alternative to the map.
- Test throughout development on real phones, including iOS Safari and Android Chrome, alongside responsive browser previews. Include permission denial, slow connections, and form/keyboard behavior in acceptance checks.

A Progressive Web App (PWA) with home-screen installation may follow once useful. Installation support and any offline caching need explicit scope and testing; cached content must retain freshness labels and expired reports must not appear current. Full offline maps are not an initial requirement.

If native distribution or device capabilities later become necessary, evaluate React Native with Expo. Reuse the database, API contracts, and suitable domain logic where practical; expect interface adaptation rather than assuming the web UI transfers unchanged. Native development is a future decision, not an initial dependency.

### 10.2 Starting technology stack

- **Next.js and React:** responsive screens, navigation, and server-side application endpoints within one application. Do not create a separate backend service initially without a concrete need.
- **TypeScript:** shared types and checks for spot attributes, validated queries, observation contracts, and application logic. Runtime input validation is still required.
- **Tailwind CSS:** responsive styling for phone-first layouts and reusable interface components. Accessibility depends on component behavior and testing, not the styling library alone.
- **Supabase with PostgreSQL and PostGIS:** managed database for canonical spots, schedules, append-only observations, moderation, and derived summaries; PostGIS supports spatial candidate searches.
- **Supabase Storage:** photo object storage with upload validation, access controls, metadata stripping, and moderation before public display.
- **Supabase Auth, when accounts are introduced:** starting authentication option for contributors/editors. Public discovery remains available without an account; the public reporting identity policy is still open.
- **Mapping provider: Mapbox GL JS.** Selected for interactive campus map rendering across phases, with replaceable map wrapper boundaries so campus coverage, mobile usability, attribution, licensing, and privacy requirements remain cleanly encapsulated. Do not assume indoor navigation or accessible routing is included out of the box.

Enforce database/storage permissions and privileged operations server-side. Never expose administrative credentials in browser code. Choose supported dependency versions and document them when implementation begins; this specification does not pin versions or assume a particular paid plan.

### 10.3 Data flow and service boundaries

The browser requests eligible spots from the application layer; PostGIS narrows candidates spatially; the application applies schedules and filters and returns display-ready provenance. Store raw observations separately from derived current summaries. Background jobs expire summaries, refresh materialized views, check verification age, and build versioned analytical datasets. Never let a cache extend evidence validity.

Start with a modular application, not separate microservices. Add a separate batch training/inference process only in phase 4 if justified. Keep mapping, geocoding, analytics, and prediction interfaces replaceable. Web hosting, observability, background-job execution, deployment workflow, and service plans remain open; Vercel or another host is not yet selected.

## 11. Logical data model

The following are logical entities and relationships, not implementation code:

- **Campus / Building / Entrance:** stable IDs, names, geometry with accuracy/provenance, timezone, and access details. Building has many spots and entrances.
- **StudySpot:** ID, parent building/optional parent area, floor/room/area labels, defined boundary, geographic point, indoor directions, publication/retirement status, and canonical attribute references.
- **SpotRevision / AttributeVerification:** effective values, field/source, verifier class, verified time, effective interval, revision reason, and previous revision link. Preserve historical context for changing capacity or boundaries.
- **HoursRule / HoursException / AccessRule:** spot/building scope, timezone, effective intervals, weekly schedules, exceptions, applicable restrictions, source, and verification time.
- **AccessibilityFeature / Amenity:** controlled feature key, yes/no/unknown or controlled category, details, provenance, and verification time.
- **Photo:** object reference, spot, caption/alt text, rights, capture/upload time, moderation state, and metadata-stripping status.
- **ObservationEvent:** immutable occupancy/noise evidence described below. A spot has many events.
- **ObservationDispositionEvent:** observation reference, validation/moderation/supersession action, reason, actor class, and timestamp. Current eligibility is derived from the event history.
- **Contributor:** minimal pseudonymous identifier and restricted trust/abuse state, separate from optional account identity. No public reporter identity is needed.
- **CurrentConditionSummary:** derived value, evidence type, as-of/expiry times, eligible event references, disagreement/confidence, and aggregation version. Rebuildable, never the raw source of truth.
- **AcademicCalendarVersion / CalendarEvent:** campus, authoritative source, effective dates, event types, ingestion time, and revision/version.
- **Prediction:** spot, generated time, target interval, predicted category/distribution, uncertainty, model/baseline version, feature/data version, and eligibility state.
- **ModerationCase / AuditEvent:** target, reason, state, reviewer action, and restricted audit information.
- **ProductAnalyticsEvent:** consent-appropriate, coarse discovery/detail/directions/report outcomes without linking identifiable movement histories.

Index spatial geometry, spot/time observation queries, effective schedules, and moderation state. Preserve stable IDs across renames; explicitly retire or remap merged/split spots without silently reassigning historical evidence.

## 12. Append-only observations and future ML readiness

### 12.1 Required event contract from day one

Each observation records:

- Unique event ID, schema/category version, idempotency key, spot ID, and spot-boundary/revision reference.
- Observation kind: occupancy, noise, or both; only supplied measurements are populated.
- Occupancy category and/or optional nonnegative approximate count with method, plus the applicable capacity revision if a ratio is derived. Noise category and method; no ambient audio capture is required.
- `observed_at` and server-controlled `received_at` in UTC, spot timezone, and capture-time uncertainty where relevant. Keep observation time distinct from submission time.
- Source class such as student report, trained verifier, or approved external integration; collection method; pseudonymous contributor reference when applicable; and optional session/deduplication reference.
- Instrument/category version, initial validation result, and structured quality flags. Preserve uncertainty and disagreement rather than replacing them with a single unqualified value.

Raw evidence is append-only in normal operation. Corrections, retractions, and moderation create linked disposition or replacement events. Derived aggregates may be recomputed. Privacy deletion and retention obligations are explicit exceptions: delete or anonymize covered personal material and invalidate/rebuild affected datasets as necessary. “Append-only” must never mean indefinite personal-data retention.

### 12.2 Temporal and academic-calendar features

Build versioned features from local hour/time bucket, weekday, term, teaching versus break period, examination/finals period, holidays, and known campus events when sourced. Preserve the calendar source/version and event effective dates; missing calendar data stays unknown. Handle daylight-saving transitions correctly using UTC and a named timezone.

Keep raw observations and reproducible feature-generation definitions so derived calendar attributes can be corrected. Store both event/effective time and availability/ingestion time for external information to support honest historical evaluation. Weather, timetable, room bookings, and sensor integrations are optional future sources requiring separate permission, licensing, and validation decisions.

### 12.3 Validation and anti-abuse

- Require a known spot, supported categories, valid schema, and a plausible observation time. Proposed public-report limits are no more than 15 minutes delayed and 2 minutes future clock skew; quarantine exceptions rather than inventing corrected times.
- Accept unknown capacity and do not compute a ratio without defensible capacity. Flag impossible or inconsistent counts for review. Crowded standing occupants may exceed seats; do not silently clamp raw counts to capacity.
- Use idempotency, per-contributor/session limits, coarse abuse signals, and burst detection. Proposed starting cooldown is one current-condition submission per spot per contributor per 5 minutes, subject to pilot review.
- Detect repeated coordinated patterns and suspicious disagreement. Do not infer that an account or device proves independence. Human review and an appeal/correction path are required for material moderation errors.
- Keep public submission separate from canonical edits. Validate any external feed and distinguish its provenance from human reports.

### 12.4 Privacy and contributor safety

Do not collect background movement, Wi-Fi/Bluetooth identifiers, audio recordings, or identifiable occupant counts by identity. Foreground location is optional for discovery and is not proof that a report is truthful. A coarse presence check, if later adopted, needs a documented purpose and retention rule; precise reporter coordinates should not be retained by default.

Separate identity from observation records; restrict abuse evidence and trust scores; avoid public individual histories or leaderboards that reveal routines. Limit free text, moderate photos, strip metadata, and explain contribution use in aggregate analytics and future modeling. Define retention/deletion periods, export/deletion handling, minimum group sizes for public analytics, and restricted-space publication rules before public reporting. Do not publish sensitive or unauthorized rooms merely because they are physically discoverable.

## 13. Cold start and data collection plan

Begin with a curator-verified subset across useful campus areas, building types, privacy levels, and access conditions. Confirm permission and sources for listings/photos. Record capacity, boundaries, directions, hours, and uncertainty before publication. Every core field must have a value or explicit unknown state.

In phase 1, trained verifiers record occupancy/noise through the same event contract later used by public reporting. Sample across weekday/time periods and include quiet periods, peaks, and exam/break conditions when feasible. Keep a coverage ledger showing gaps; do not fabricate activity to populate the UI.

Phase 2 recruits a small contributor cohort and measures comprehension, burden, abuse, and agreement against independent verifier checks. Public contributions may overrepresent busy or popular locations, so collect some scheduled independent checks rather than treating report volume as a representative sample.

For spots with no current evidence, show static/typical attributes and “current occupancy unknown.” Borrowed building-wide patterns may be explored later only as labeled estimates after evaluation, never as spot observations. A new spot can remain unpredicted until it has adequate coverage.

## 14. Ranking and natural-language interpretation

Phase 1 may use straightforward proximity sorting after hard filters. Phase 3 introduces a versioned weighted score over normalized geographic proximity, preference match, availability evidence, and evidence quality. Define each component, missing-value behavior, and weights before release; tune them using observed usefulness rather than assumed precision.

Hard requirements such as confirmed access, required accessibility features, or group restrictions are applied before scoring. Unknown eligibility cannot be promoted into a match. Missing occupancy evidence must not be scored as empty or full. Display uncertainty and let users choose whether to consider unknowns.

Use geospatial distance for candidate retrieval, with explicitly approximate distance labels. Straight-line distance is not walking time; route distance and accessible-route time require provider support and validation. Ranking must account for indoor destination clarity and avoid suggesting a closed or restricted spot merely because it is close.

Natural-language interpretation converts requests into a constrained, validated query schema. Show interpreted filters and soft preferences, allow correction, and handle ambiguity visibly. Use only stored spot facts. If an external language model is selected, minimize query data sent externally, define retention/cost limits, and treat user text as data rather than instructions to bypass filters. Retain structured feedback where useful without storing sensitive raw queries by default.

## 15. Predictive ML baseline and evaluation plan

Do not train or ship a model simply because an observation table exists. First audit coverage, independent reference labels, sampling bias, category consistency, and retention permissions.

Proposed initial forecasting horizon is 15–60 minutes, to be confirmed through research. Build simple baselines first: most recent eligible observation, per-spot/time-of-week typical category, and an explicitly labeled broader fallback where evaluated. Compare on the same eligible cases and report abstention/coverage. Recent reports remain reports; extrapolation to a future time is a prediction even when simple.

Use chronological train/validation/test splits and rolling backtests. Separate near-duplicate reports and account for correlated contributors. Compute every feature using only information available at forecast generation time; future reports, later capacity corrections, or revised calendars must not leak into historical features. Evaluate a separate new/sparse-spot cohort rather than masking it with popular-spot performance.

Measure ordinal error, category accuracy, dangerous optimistic errors such as predicting low when full, uncertainty calibration where probabilities are shown, and coverage/abstention. Break results down by spot, time period, exam/break period, data density, and horizon. Evaluate noise separately if forecasting it is later added. Use scheduled independent checks to assess the limits of crowdsourced labels.

Before promotion, agree minimum sample/coverage requirements, acceptable optimistic-error rate, and practical improvement over the strongest baseline. No numerical gate is finalized here. Run in shadow mode, inspect failures, and release only supported spot/horizon combinations. Persist model/data/feature versions, monitor drift and calibration, and roll back or abstain when performance falls. Never silently substitute predictions for missing reports.

## 16. Acceptance criteria and release gates

### Phase 1 gate

- A mobile user can select an area, combine core filters, inspect a precise indoor destination, and obtain entrance/indoor directions without signing in or granting location.
- Opening a spot presents a scannable, plain-language summary first without overwhelming the user, while keeping deeper accessibility, capacity, and provenance details easily accessible on demand.
- Map/list results agree; keyboard and screen-reader discovery work; map failure leaves usable list discovery.
- Each published spot has a verified identity/boundary and provenance; all core fields are populated or explicitly unknown. Permissions and photo rights are checked.
- Representative schedule checks cover overnight hours, exceptions, timezone transitions, and unknown/conflicting access. Unknown is never shown as confirmed open.
- A verifier can append an observation, retrieve its source/time/version, and record a correction without overwriting original evidence.
- A spot without reports displays unknown occupancy, with typical noise clearly separate from current noise.
- Pilot scope and maintenance ownership are approved; the proposed 30–50 count is not required by this gate.

### Phase 2 gate

- Report submission is understandable and quick in pilot usability sessions; invalid time/category/spot submissions and duplicate retries are handled correctly.
- Freshness expiry changes current status even when summaries are cached. Test single, agreeing, conflicting, stale, and moderated reports.
- Abuse limits, photo/report moderation, privacy notices, retention/deletion operations, and restricted editor roles work as designed.
- Users can identify whether information is reported, predicted, or unknown and how old it is in observed comprehension tests. Finalize a numeric comprehension target before wider launch.

### Phase 3 gate

- Hard filters are never overridden by ranking; unknown occupancy is never treated as vacant.
- Ranking explanations match actual score inputs, and missing-location/no-results cases remain usable.
- A representative natural-language query set yields correct editable filters, including ambiguity and unsupported requests. Verify that generated text cannot invent spot facts.
- Compare useful-spot selection and unsuccessful-trip rates with the simpler discovery experience before broader rollout.

### Phase 4 gate

- Reproducible leakage-safe evaluation, baseline comparison, coverage/error thresholds, shadow testing, and rollback are complete.
- Prediction labels include target time and uncertainty; unsupported or expired forecasts become unknown or a separately labeled eligible fallback.
- Demonstrated practical improvement and acceptable optimistic-error rates justify deployment. A failed gate means keep collecting data and serving discovery/reports.

## 17. Roadmap and dependencies

**Milestone 0 — Validate scope:** confirm campus, user jobs, publication permissions, core category comprehension, owners, and pilot area. Select mapping/hosting options and a verification process.

**Milestone 1 — Foundation and discovery:** implement the canonical data model, observation event contract, verifier capture, schedule logic, map/list, profiles, and filters. Seed and verify pilot coverage; validate findability with students.

**Milestone 2 — Live reporting:** release reporting to a small cohort, establish moderation and retention operations, tune freshness and aggregation, and compare reports with scheduled verifier checks. Expand only when reliability and maintenance are sustainable.

**Milestone 3 — Recommendations:** add weighted spatial ranking, explainable preferences, and constrained natural-language interpretation after discovery behavior provides evaluation data.

**Milestone 4 — Prediction:** audit data sufficiency, build baselines, run temporal evaluation and shadow forecasts, then consider ML promotion. Calendar coverage may require collecting across academic periods; no fixed training or delivery date is promised.

No delivery dates, staffing commitments, budget, or provider choices are finalized. Each milestone depends on its acceptance gate rather than elapsed time alone.

## 18. Adoption and validation metrics

Define event names, consent handling, cohorts, denominators, and review cadence before instrumentation. Pilot targets are to be agreed after an initial baseline; raw traffic alone is not evidence of usefulness.

- **Discovery success:** fraction of sampled discovery sessions where a student finds a suitable spot; validate with optional feedback/usability observation rather than assuming a directions click proves arrival.
- **Time to useful choice:** elapsed time from discovery start to a student-confirmed suitable choice, with abandonment reported separately.
- **Unsuccessful trips:** fraction of sampled visits where access, closure, fullness, or misleading directions prevented use. Keep reasons separate.
- **Adoption and retention:** weekly active discovery users and week-1/week-4 return rates by pilot cohort, with an active user defined consistently.
- **Coverage quality:** published verified spots by useful area/type, share with recent verification, unknown-field rate, and correction turnaround.
- **Live evidence coverage:** fraction of spot-hours with eligible fresh reports, plus agreement with independent checks and conflict rate. High report count alone is insufficient.
- **Contribution health:** reporting completion, time/burden, independent contributor coverage, repeat participation, and confirmed abuse rate.
- **Recommendation value:** suitable-choice rate and unsuccessful-trip rate versus basic discovery, with uncertainty and cohort effects reported.
- **Prediction quality:** ordinal/optimistic error, calibration, baseline improvement, and eligible forecast coverage by horizon and spot cohort.

Review pilot findings weekly with an assigned owner. Avoid collecting individual movement trails merely to improve measurement.

## 19. Risks and mitigations

- **Stale or misleading information:** show evidence age, expire conditions, prioritize re-verification, and make corrections easy.
- **Sparse/biased reports:** keep unknown explicit, recruit scheduled verifier checks, track coverage, and delay ML claims.
- **Malicious reporting:** rate limits, influence caps, anomaly review, reversible moderation, and minimal contributor trust signals.
- **Crowding and restricted-space exposure:** confirm publication suitability, respect access rules, and monitor whether recommendations overwhelm small spaces.
- **Indoor location ambiguity:** define boundaries, verify entrances/directions, retain accuracy classes, and separate room/area reports.
- **Accessibility harm from overclaiming:** publish feature-level evidence and unknowns, verify routes, and support temporary advisories.
- **Privacy/photo risks:** minimize identity/location data, moderate images, strip metadata, and implement retention/deletion procedures.
- **Operational burden and provider cost:** launch within maintenance capacity, track costs, and choose replaceable providers.
- **Premature complexity:** gate language interpretation and ML behind useful discovery, trusted data, and measurable improvement.
- **Weak adoption:** test real student workflows early; improve coverage and usefulness before expanding feature count.

## 20. Open decisions

- Confirm Michigan State University/campus boundary and first pilot audiences/areas.
- Product name, ownership, staffing, budget, hosting, and repository placement.
- Walking directions, indoor-map availability/licensing, and Mapbox plan limits as usage scales. The starting application/data stack and Mapbox GL JS mapping choice are recorded in section 10; hosting, service plans, and dependency versions remain open.
- Pilot scope and whether the proposed 30–50 verified spots is practical.
- Listing/photo permission process, official data sources, and re-verification cadence.
- Public reporting identity model: anonymous, pseudonymous, authenticated, or a staged combination; account authentication and eligibility verification are separate choices.
- Exact category wording, occupancy bands, freshness windows, aggregation rules, and contributor reliability policy after comprehension/reliability testing.
- Moderation ownership, response expectations, contributor appeals, retention periods, and deletion operations.
- Accessibility verification process and treatment of restricted/private spaces.
- Analytics/consent tooling and quantitative launch/adoption targets.
- Ranking weights, natural-language provider versus local/rule-based interpretation, query retention, and cost limits.
- Authoritative academic-calendar source, update cadence, prediction horizon, data sufficiency rules, and model promotion thresholds.

## 21. Non-goals for the initial product

- Reserving or guaranteeing seats/rooms, replacing official access/booking systems, or promising exact arrival availability.
- Continuous tracking, person identification, passive audio monitoring, or unapproved campus sensor integrations.
- Exact real-time seat counts without an independently validated source.
- ML predictions, generative recommendations, native apps, multi-campus expansion, social feeds, gamification, and ratings as phase 1 requirements.
- Claiming exhaustive campus coverage, official MSU affiliation, complete accessible routing, or a proven market gap without evidence.

## 22. Immediate development handoff

1. Resolve campus/pilot scope and assign product, verification, and moderation owners.
2. Validate categories and discovery tasks with a small student sample.
3. Confirm data/photo permissions and collect a representative verified seed set.
4. Decide mapping/hosting and set up the starting stack in section 10, documenting dependency versions and required service configuration.
5. Turn phase 1 requirements and acceptance criteria into a backlog, preserving the observation contract from the first release.

## 23. Change log

- **2026-12-12 — Version 0.4:** Added explicit emphasis on simplicity, digestability, and clarity of information through visual hierarchy and progressive disclosure so users see go/no-go essentials first when opening a spot instead of dense metadata. Affected sections: 2, 7, 8 (FR-02), 10.1, 16.

- **2026-12-12 — Version 0.3:** Confirmed Mapbox GL JS (`mapbox-gl`) as the selected mapping provider across phases while keeping map integration behind replaceable component boundaries; walking directions, indoor-map licensing, and hosting plans remain open. Affected sections: 10.2, 20.

- **2026-12-12 — Version 0.2:** Recorded the mobile-first responsive web approach and starting stack: Next.js/React, TypeScript, Tailwind CSS, Supabase PostgreSQL/PostGIS, Storage, and Auth when accounts are needed. Added real-phone testing, optional later PWA support, and a future Expo evaluation path. This keeps initial delivery within familiar web development while supporting phone use. Mapping and web hosting remain undecided. Established the project root as this document's location. Affected sections: 1, 10, 20, and 22; supplements phase 1 mobile acceptance criteria. Product and technical owners remain unassigned.

- **2026-11-24 — Version 0.1:** Created the living development specification from the Study Spot App Idea discussion and development handoff request. Established phased scope, standardized attributes, evidence semantics, append-only observations, future ML evaluation, and explicit provisional decisions. Decision owners remain unassigned.

Source discussion: [Study Spot App Idea](chatgpt-conversation://6b05e7d1-ac34-83ea-8951-380e29eb4f09). This document supersedes illustrative examples as a development contract; it does not verify campus-specific factual claims made in that discussion.
