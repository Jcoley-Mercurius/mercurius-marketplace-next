# Service project presentation — prototype (TRACE-156)

**Status:** prototype in the gated review gallery at `/mds/profile-projects` (404 unless `MDS_CATALOG_ENABLED=1`). Not on any public profile, not an accepted design. Draft for owner and Codex review.
**Content:** entirely synthetic. The business name carries "(synthetic)", every project title starts "Synthetic project:", every caption starts "Synthetic caption:", and every provider-photo slot is an inline drawing. A unit test enforces this.

## What it shows

For one selected service, the provider's work grouped as the provider already saved it:

| Element | Source (existing data only) |
|---|---|
| Project title | The saved before/after pair's title (`project_title`) |
| Service context | The photo's saved service assignment (`service_ids`) and the catalog service name |
| Scope ("What was done, in the provider's words") | The captions of the photos shown — nothing else |
| Images | The pair's before and after photos side by side (stacked on phones), labelled |
| Other photos | Photos assigned to the service that are not in a titled pair |

Rules kept from the approved profile foundations (`mediaForService`):

- A photo appears for a service only through its saved assignment. Half of a pair assigned to another service is not borrowed; the project then shows its one photo, labelled "Before photo" or "After photo".
- No title, no project: an untitled pair or a single photo is shown as a photo, never given a made-up title.
- No captions, no description block.
- With nothing assigned to the service, the page says so, shows the provider's unassigned photos as "General business photos · Not specific to <service>", and keeps the reviewed illustrative stock photo in its existing separate dashed panel with its existing label. Stock never sits inside the provider's photo grid.

## Cases demonstrated

| Case | Service | What is saved | What is shown |
|---|---|---|---|
| Complete | Pressure washing | One titled pair, both captions; one more photo | Project card with both photos and two caption lines; "More pressure washing photos" |
| Partial | Window cleaning | A titled pair with no captions; a titled pair whose "before" is assigned elsewhere; one uncaptioned photo | Card without a description; card with "After" only and one caption line; one photo |
| Sparse | Gutter cleaning | Nothing assigned; two unassigned photos | "No gutter cleaning photos have been added yet", general photos under their label, stock panel below |

Screenshots (desktop 1440 wide, phone 390 wide; each image is the whole case, so taller than one screen):
`docs/agent/evidence/trace156-project-presentation/{complete,partial,sparse}-{desktop-1440x900,mobile-390x844}.png`.

## Files

- `src/lib/providerProfile/projects.ts` — `serviceProjects(media, serviceId)`, pure grouping over `mediaForService`.
- `src/components/mds/profiles/ProfileProjectShowcase.tsx` — the presentation (prototype; lives with the gallery, not with the public profile).
- `src/components/mds/profiles/projectFixtures.ts`, `ProfileProjectsPrototype.tsx`, `src/app/mds/profile-projects/page.tsx` — synthetic cases and the gated page.
- The public profile, its gallery component and the pair editor are unchanged.

## Checks (local)

- Unit: 1,647 passed (5 new). Lint and typecheck clean.
- Profile gallery browser lane: 89 passed (7 new: content of the three cases; 320/390/768/1024/1440 px overflow, text alternatives and axe; keyboard reachability from the gallery), including the gate-off test extended to this route.
- Not performed: full default browser suite locally (CI runs it); real provider content; real devices; screen readers.

## Decisions needed

1. Is caption text acceptable as the "scope" of a project, or is a dedicated scope field wanted? A new field would be a schema and editor change and is not proposed here.
2. Should a project with only one photo assigned to the service be shown as a project (as here), or as a plain photo?
3. Should this replace the one-photo-at-a-time gallery on the public profile, sit below it, or be used only when a service has at least one titled pair?
4. Photos enlarge in the current gallery ("View full photo"); the prototype has no enlarge control yet.
