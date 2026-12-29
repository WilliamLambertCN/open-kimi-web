# Upstream tracking

Open Kimi Web serves the official Kimi Code web bundle and adds a small
launcher and presentation layer. It does not maintain a separate frontend
or a vendored transcript implementation.

## Question card contrast and side-chat selection (2.11.0-r2)

Atmospheric themes apply their existing raised surface to the native question card on desktop and mobile. This changes
only its background, not the geometry, native answer actions or Original appearance. Official 2.11 uses a translucent
background token that is light under the native light scheme; the previous themed override applied only on mobile.
An isolated official 2.11.0 app verified short and long questions across five themes at desktop and 390px touch sizes,
plus Original light and dark. Native selection, submission, minimize, expansion and dismissal passed. Sampled title,
option and description contrast exceeded 4.5:1 in every short-question view. These are Chrome viewport checks, not an
Android device test.

The side-chat send patch recognizes both the legacy flow and the official 2.11 idempotent PUT flow. It reads config
from the session owner's device, including the first question passed with `/btw`. An explicit model and effort win;
otherwise a selected candidate uses its configured compatible effort, with the native fallback when unsupported.
A single fixed candidate can supply the default. Multiple candidates or dynamic provider pools do not imply a default.
Choices stay within the current side chat and are cleared on reload; no main model or global config is written.

An isolated official 2.11.0 backend and local provider verified the actual models and efforts in ten native PUT requests,
including first send, explicit choices, restored following, reload and config changes. This is routing verification,
not a measurement of a hosted model's speed. Native workspace trust checks are unchanged.

## Kimi Code 2.11.0 Web release

Open Kimi Web 2.11.0-r1 bundles the exact official 2.11.0 Web assets and MIT license from the verified npm tarball.
When metadata identifies a 2.11.0 backend, the launcher serves those assets without using a CDN, mirror or runtime cache.
Other backend versions use their matching Web assets. Kimi Code 2.11.0 itself requires Node 24.15.0 or later;
the launcher does not replace an installed CLI or change the existing missing-CLI installation baseline.

## Presentation capabilities (2.11.0-r1)

Mobile session menus copy the exact official row ID in flat and grouped views without opening the session. The launcher
checks both row shapes within the official switcher, not a release label. If identity cannot be verified, it does not
show Copy session ID. Existing pinned rows use their confirmed ID and clipboard failure still falls back to manual copy.

Mobile Pin and Unpin use the official row ID and call `pinSession` or `unpinSession` on the matching official
session store. Both the row ID and store must match uniquely for these actions to appear; there is no version check.
Neither action switches sessions, writes the old `localStorage` mirror, reloads the page or interrupts attachment
preparation. The Pinned section, other pins and drafts stay in place. Older official builds store this preference in
the browser; official 2.9.1 stores it on the server. Copy and Fork are unchanged. Fork still confirms a native row's
ID from the route after opening the source session. Pinned rows use their confirmed ID.

Against the official 2.9.1 backend, Chrome touch at 320px (flat) and 430px (grouped) saved both actions through
`PATCH /api/v1/ui-preferences` without navigation or draft loss. A manual reload read back the saved pin. The old
menu reloaded without sending the pin change. These checks used a desktop Chrome touch viewport, not an Android device.

Conversation paging, built-in archive actions and side-chat scrolling are detected from the bundle. Streaming,
image/media fixes, composer model selection and side-chat defaults each check their own upstream structure and leave
unrecognized paths unchanged. The patched entry bytes determine the cache URL. A running launcher must be restarted
before clients can load this change; it does not hot-replace official assets or change custom web directories.

Subagent controls use the official model catalog and config response, not the server version, to select a normal
`primary` alias or verify restoring inheritance. Removal still requires an authenticated and locally managed backend.
The existing scheduled task capability and write boundaries are unchanged.

## Model controls and project sessions on official 2.11 (2.11.0-r1)

The launcher detects the native pool editor, description draft and mobile settings structure before replacing the legacy
editor. Desktop and mobile share the official candidate picker and save path, with two optional description templates.
Templates change only the open description draft. Existing descriptions are not migrated or edited automatically.

The split model picker uses an explicit selection, then the global thinking preference if supported, then the target
model default. The desktop picker applies on outside click and cancels on Escape. Only the independent settings form
writes the global thinking preference through the native config store. Side-chat selection and the old picker fallback
are unchanged. The new form appears in Agent & Sessions on desktop and in the phone settings sheet.

Project groups initially show at most three unpinned sessions. The active session is not appended beyond that count.
The native Show more action, limit increments, pagination, search, pinned sessions and flat view are unchanged.
All patches use matching bundle structures rather than version allowlists.

Against the isolated official 2.11.0 backend, desktop Chrome and a 390px mobile Chrome viewport saved and read back
both settings, canceled description edits and expanded project lists with two and eight sessions. Desktop browser
requests verified explicit effort, the supported global effort and the model fallback, with no global effort change
on session edits. Bundle matches and syntax were also checked on official 2.10.0 and 2.9.1. No Android device was used.

## Workspace MP4 preview on matching bundles (2.11.0-r1)

The launcher checks the official preview's read, outside-workspace and render branches, not the version string.
On matching bundles, including official 2.9.1, MP4 files from the session link or file tree use the existing authenticated
Range player instead of the size-limited ordinary preview. There is no application-level video size limit. Non-MP4 files,
chat attachments, and custom web directories keep their original behavior. The new bundle uses a separate immutable URL.
Official 2.11.0 has different file preview and mobile menu structures. The existing MP4, copy-ID and pin patches do not
recognize those structures and leave the official UI unchanged. No Android playback claim is made for 2.11.0.

## Main and side-chat request metrics (2.11.0-r1)

Official 2.11 changed its conversation projection and the guards around request debug rows. The launcher matches the
indexed projection and renderer by structure, not version. It adds one metrics row per terminal request after the last
rendered block, preserving the native debug rows and their visibility setting. No additional conversation fetch is needed.

When the official conversation and side-chat projection structures match, request metrics use the native parent session
and side agent from the message data. A missing or filtered saved panel tab no longer hides the row. Older projections
keep the existing identity lookup, and the timing endpoint and its authorization are unchanged. The patched bundle
uses a new immutable URL; a launcher running the old code cannot pick up the fix on browser refresh alone.

With official 2.11.0 and a local test provider, desktop Chromium showed TTFT, average TPS and distinct main and side-chat
cache hit rates after sending and reloading. The main row also displayed at mobile viewport size. This was not a phone test.

## Subagent candidate removal and mobile providers (2.9.1-r4)

The mobile settings link opens the original provider manager and add-provider form when the bundle matches uniquely,
regardless of the version string. An unrecognized structure retains the original UI.

Candidate removal no longer checks a version allowlist, but still requires an authenticated, locally managed backend.
Non-default removal edits only the candidate entry and verifies official config readback; clearing the last entry uses
the official config API. Provider models and other candidates are not deleted.

## Main composer and packaged official Web (2.9.1-r3)

The exact 2.9.1 main composer uses the global thinking default on model changes if the target supports it.
Otherwise it uses the official model fallback. On desktop, clicks outside the picker apply a manual effort change;
Escape retains its native cancellation behavior. Unrecognized bundle structures are left alone.

The release package ships the matching official 2.9.1 Web assets and license from the SHA-512-pinned npm tarball.
That exact version uses packaged assets before the runtime cache; other versions retain the existing resolution path.

## Side chat default, usage alias pricing and bundle fail-fast (2.9.1-r2)

On exact `2.8.0` and `2.8.1` web bundles, when the official side-chat prompt send path matches uniquely, new and
unselected side chats resolve the session owner's `secondaryModel` config via `deviceApi(...).getConfig()` and fall
back to the main model only when no secondary default is configured. Explicit per-chat selection remains isolated to
the active side chat. Unmatched bundle versions retain their original behavior.

Usage statistics group unconfirmed model-ID records by stripped alias name (`alias:<name>`) without merging into
confirmed model IDs, support per-alias price overrides, apply default `-fast` (2.5x) and `-healthcare` (1x,
including tiers) multipliers when no custom override is set, and provide a collapsible public price catalog table.

Official bundle staging checks both `package/web-dist` and `package/dist-web` plus `package/LICENSE`, and stops
without falling back to the mirror when a valid tarball lacks required bundle structure or files. Cold-cache download
and staging were checked against the real `@moonshot-ai/kimi-code@2.9.1` npm tarball; side-chat default and usage
alias pricing were verified with unit and launcher integration suites rather than a live browser run in this release.
General compatibility baseline remains `2.8.0`.

## Kimi Code 2.9 web startup (2.9.1-r1)

The official 2.9.0 and 2.9.1 npm packages moved the web root from `dist-web` to `web-dist`.
The launcher detects either root in the verified archive and extracts only the selected directory and the license.
The cache layout, default fallback and general compatibility baseline remain unchanged.
Cold-cache checks used the actual 2.8.0, 2.9.0 and 2.9.1 npm packages with their matching isolated backends.
The homepage, entry module, boot script, OKW presentation script and authenticated metadata proxy responded successfully;
unauthenticated metadata returned 401. These were HTTP startup checks, not browser feature acceptance.
Version-gated enhancements, including workspace MP4 preview, mobile provider management and session ID copy,
are not enabled on 2.9 by this change.

## Current baseline

- Upstream: [MoonshotAI/kimi-code](https://github.com/MoonshotAI/kimi-code).
- Inspected published package version: `2.8.0`.
- Official release tag commit: `46d9085f37c1b145ccfc82a24387e26aa940e94f`.
- Published package integrity:
  `sha512-SzQariZ0gSJyzhlMy3JZKlC1rN+6ZdQ2x9X+NUQReGCLxHZ3v+4P2GXTAYE46jB4KJ93ktJRU+L/vtNhoREsdA==`.
- Official npm runtime: Node `>=22.19.0`. The launcher's own minimum remains Node `>=22.0.0`.
- Compatibility target: exact `2.8.0`, retaining exact `2.7.2`, `2.6.0` and `2.6.1` behavior.
  No full protocol recapture was performed: `protocolBaseline` and the 0.41.0 contracts remain historical.
  Exact npm runtime checks are summarized below and in `liveTestedServerVersions`; they are not a full protocol guarantee.
  Missing-install preparation and metadata-failure UI fallback select exact `2.8.0`.
  Existing usable CLIs are reused. This adaptation does not upgrade user CLIs, restart production services or change networking.
- Open Kimi Web `2.9.1-r2` retains this baseline. See [the Release page][current-release] for publication status and downloads.
  Exact 2.7.2 and 2.8.0 use paginated v1 session listings, native archive deletion and native streaming.
  Managed web restart must not treat a session inventory as permission to stop either backend.
  Request metric values, formulas and accessible labels are unchanged, with no native hover tooltip.
  Earlier 2.6.1 revisions and the 2.5.2-r4 metrics evidence below remain historical, not current release acceptance.
  Metrics have no version gate; the launcher validates the actual entry bundle before rewriting its module graph.
  It retains per-call TTFT, average TPS, cache-hit rows and independent side-chat model selection.
  It retains the 2.5.2-r2 artwork and the 2.5.2-r1 adaptation, including the mobile outline, native sending and safe update.
  Earlier menus, local CA, logs and PWA remain. Windows process cleanup and same-instance port discovery are strengthened.
  Publication status is determined by the formal Release; unrecorded or pending checks are not passes.
  The 2.5.2-r1, 2.4.1-r3/r2/r1, 2.3.1-r2 and r1 workspace and hotfix results are historical,
  not current acceptance. The [2.3.1-r2 Release][r2-release] also remains a historical record.
  Existing workspace, native trust, session ownership, model confirmation, mobile model, locale, gzip,
  statistics and safe self-update boundaries remain unchanged. No user CLI upgrade or production restart is automatic.
- Machine-readable inspected versions, exact integrity values and historical contracts: `upstream.json`.

## Mobile progress notification titles (2.8.0-r4)

Expanded progress notifications wrap their titles on mobile. Collapsed rows retain the single-line summary;
title-only notifications wrap without a tap. Desktop layout and session data are unchanged.
Chrome touch viewports were tested with the official 2.8.0 and 2.8.1 web apps and fictional session data,
including the original appearance and Nocturne. These were not physical Android device tests.

## Mobile providers and candidate multiselect (2.8.0-r3)

The session settings sheet on exact 2.8.0 and 2.8.1 can open the official provider manager directly. It uses the same
provider forms and authenticated endpoints as the desktop. The launcher does not store a copy of provider credentials.
The version must match and the known component structure must match uniquely. Custom web directories are not patched.

The default subagent model and the candidate pool share one searchable, provider-filtered chooser. The pool keeps the chooser
open for multiple selections. Users can undo unsaved additions without changing existing candidates or switching the main model.
Saving uses the existing incremental configuration endpoint; a fresh GET checks the result. These changes do not establish full
`2.8.1` compatibility. The general baseline remains `2.8.0`.

An isolated official 2.8.1 web bundle and backend were exercised together in Chrome at a 390-pixel touch viewport.
The provider form created two models; both appeared in the pool without a page reload. Selecting both, undoing one and saving
produced one `secondary_model` patch. A fresh config read preserved the primary model, old default candidate and description.
Mobile provider CRUD was also exercised against exact 2.8.0 at 320 and 430 pixels and exact 2.8.1 at 430 pixels.
A failed deletion on 2.8.0 kept the provider and model; retrying with a double tap sent one DELETE. The desktop retained its
original controls. These are Chrome touch viewport checks, not tests on physical phones or with software keyboards.

A config POST that omits a model keeps the candidate on both 2.8.0 and 2.8.1; a null description returns code 40001.
In isolated instances of both releases, editing the one TOML entry triggered a live reload without restarting the server.
The managed launcher authenticates against the loopback backend and checks the expected alias, note and default before writing.
A fresh config read must match the expected pool. External targets cannot edit local configuration.
The last candidate requires explicit confirmation to clear the independent secondary settings via the official config endpoint.
Isolated Chrome tests exercised desktop and touch viewports with real 2.8.0 and 2.8.1 backends. Cancel made no write,
double confirmation sent one request, and refresh preserved the result. Provider models, other descriptions and the main model
were unchanged. On Windows the temporary file must have the same access rules before any config bytes are written;
if Windows cannot preserve these rules, the edit is refused.

## Workspace MP4 preview and mobile session ID copy (2.8.0-r2)

Since `2.8.0-r2`, clicking a `.mp4` file link in the active session or its workspace tree opens native video controls.
Both entrypoints use the active session's file download API. The player requests original bytes through authenticated Range
requests, served as `video/mp4`. There is no application-level file size limit. The preview does not use `fs:read`, Base64 or
Blob to download the whole file first, and does not upload the video to a model.
Ordinary files and chat attachments are unchanged.
The authorization cookie is scoped to one playback URL; the official backend still authenticates the media requests.
Downloads do not follow redirects or links outside the workspace.

The mobile session row's `⋯` menu adds Copy session ID without selecting, loading or navigating to that session.
Flat and grouped rows use the official row ID; pinned rows use their confirmed ID, not the current URL, title or sort order.
If clipboard access fails, a prompt lets the user copy the ID manually. Rows without a confirmed ID do not show the copy action.

Both patches require unique matches for the known bundle structures of exact official `2.8.0` or `2.8.1`.
Unknown structures and custom web directories are untouched. The general compatibility baseline remains `2.8.0`;
these focused patches do not establish full `2.8.1` compatibility or widen other protocol support.

Verification scope:

- With a real official backend and the `2.8.0` web bundle on desktop, both entrypoints played H.264 files of 6,990,087 bytes
  (about 6.7 MiB) and 47,996,215 bytes (about 45.8 MiB). Play, pause, unbuffered seeking and HTTP 206 responses were verified.
  The larger video began playing after about 0.5 MB had transferred, before the download completed.
- With the `2.8.1` web bundle and a real official backend, the larger video played and sought through the session file link.
- Mobile-size browser checks covered Copy session ID on both versions. These are not physical-phone checks.
  Video playback on a physical Android device has not been verified.

Updating does not upgrade an existing official CLI, migrate sessions or restart services automatically.
Restart the old launcher and refresh the page manually after updating. Release-specific CI, package and online delivery
checks remain separate from the focused checks above.

## Kimi Code 2.8.0 adaptation

Since `2.8.0-r1`, the launcher uses the [official 2.8.0 npm package][kimi-280], not a modified backend.
Exact 2.8.0 reports KAP `1.0.0`. The verified package was run in isolation with an empty home and a fictional local provider.

- The mobile message outline follows the new native transcript rows. A narrow viewport listed the latest ten turns,
  loaded earlier entries through the official `before_ordinal` request, and jumped to old, middle and latest messages.
  Switching sessions kept IDs separate. The outline does not fetch or store complete message text.
- A real `ReadMediaFile` crop from a 1200×4800 source returned 800×1200 pixels. The original viewer stretched the crop
  to the source ratio; the enhanced viewer fitted the actual ratio on desktop and mobile in Original and Nocturne.
  Landscape and square previews, Escape, the latest-message button, and returning to an image session with a draft worked.
  The official 2.8.0 bundle already includes synchronous session media routing; it does not receive the 2.7.2 backport.
- The main composer keeps a supported current thinking effort in both its picker preview and confirmed selection.
  An unsupported effort uses the target model's default; an explicit choice wins. The global thinking setting is not written.
  The official local UI may still save the selected default model; model confirmation, sending and side chat are unchanged.
  Desktop and mobile provider requests verified `xhigh` retention and `high` fallback.
  Cancelling a switch did not submit a profile.
- Desktop and mobile showed TTFT and average TPS matching persisted timing and per-call usage, with 75.00% and 0.00% cache hits.
  A mobile reload restored the same recorded metrics. The official backend ran with debug endpoints disabled for these checks.
- A native scheduled task triggered a real completed turn. Desktop and mobile listed the existing task, saved model and
  recorded trigger without loading its cold session, writing its journals or invoking the provider. A missing server event
  journal is reported as incomplete history, not filled with guessed events. The browser cannot access backend debug APIs.
- The mobile secondary-model picker accepts `primary` as a normal configured alias. With a separate candidate pool,
  following the main model warns that the candidates and descriptions will be cleared. Cancelling sent no write;
  confirmation sent one native `secondary_model: null` update, verified by an independent GET in both tested mobile themes.
  The reread can detect an observed concurrent change; it does not make the write atomic.
- A managed restart refused a busy backend and preserved its WebSocket and active provider request. An idle backend accepted
  one `shutdown?if_idle=true` request and handed off at the same address after exiting. An HTTP 200 refusal with `ok: false`
  preserved the old backend and restored proxy traffic. Restart remains available without introducing another engine.

These checks do not cover physical phones, end-to-end SSH workspaces, private sessions, or every source of the session error page.
No production service, user configuration or session was changed during these checks.

[kimi-280]: https://github.com/MoonshotAI/kimi-code/releases/tag/%40moonshot-ai/kimi-code%402.8.0

## Kimi Code 2.7.2 adaptation

The 2.7.2 release line uses the [official 2.7.2 release][kimi-272] and its npm `dist-web`.
Missing-install preparation verifies the fixed 2.7.2 tarball and SHA-512; metadata-failure UI fallback also selects 2.7.2.
Existing usable CLIs, including owned 2.6.1/2.6.0/2.4.1, remain reusable without an official CLI upgrade.
The isolated backend/browser checks below establish specific behavior, not publication or complete protocol coverage.

- The real v1 session list returned 50 items on the first page and a cursor for the next page. A grouped response
  reported the workspace total separately from the two requested preview sessions. Once the upstream index was populated,
  the task inventory paged through all 61 fixture sessions, including archived sessions. A just-created session need not
  appear immediately in the upstream index; the launcher does not force an index rebuild. Inventory requests now order by
  creation time instead of last activity. Duplicate IDs or inconsistent totals prompt a reload rather than claiming completion.
- The mobile outline reused native turn/item frames and older-page requests. A browser run with twelve fixture turns
  covered opening an older item, reconnecting, undoing a turn, and retaining the user's native folding preference.
- The fix for the main composer resetting an inherited thinking effort after sending belongs to upstream 2.7.2.
  The real composer sent two consecutive requests with inherited `high` effort to a local provider; no send override is needed.
- Since `2.7.2-r2`, the main composer in exact 2.7.2 keeps the visible effort if the selected model supports it.
  Otherwise it uses the target model's default. This changes model selection, not global settings, sending, or side chat.
  The launcher applies this change only when the original selection code matches; custom builds are untouched.
  In desktop and mobile-size browsers with the official backend, switching kept `xhigh` with another compatible model.
  An incompatible model used `high`, its default. A fictional provider confirmed the selected effort in the next request.
- The 2.7.2 viewer may use source dimensions for a cropped `ReadMediaFile` result, stretching the displayed crop.
  Since `2.7.2-r3`, the verified native image resolver probes the displayed image first and falls back to metadata on failure.
  An isolated official backend/browser check covered a cropped image, landscape, square and small images on desktop and
  mobile-size viewports; gallery switching and Escape close remain native. Unknown structures and custom builds are untouched.
- In 2.7.2, an unknown session with image or video media can render a Promise as a URL and trigger the error boundary.
  Since `2.7.2-r4`, the launcher backports the [upstream synchronous routing fix][session-media-fix] for exact 2.7.2.
  Known owners keep their local or remote route; an unknown owner initially uses local and is looked up in the background.
  A direct URL for an unknown remote session may initially point to the local host; blob requests remain asynchronous.
  In isolated desktop and mobile-size browsers, newly created image sessions loaded, switched back and retained drafts.
  The original page reproduced the error, an ineffective retry and recovery after refresh. Other errors remain unverified.
  Unknown bundle structures and custom web directories are untouched; this does not alter session or media data.
- The mobile subagent picker accepts the configured `primary` alias. A separate config GET confirmed the selected
  secondary model and effort, then omission of the section after clearing it; the main model did not change.
- Local workspace creation lists `/api/v1/workspaces` without `hosts=include`. The official server only includes SSH
  workspaces in the latter projection. This is not an end-to-end SSH test or a new remote workspace manager.
- The native archive dialog retained the fixture on cancel and removed only that session on confirmation. The real
  read-only cron panel listed the original tasks and trigger history without restoring the cold session or writing its journal.
- Both the sidebar and archive settings use native delete actions. The launcher never binds deletion by title on 2.7.2.
- On 2.7.2, the backend can report HTTP 200 with `data.ok: false` for conditional shutdown if a WebSocket is connected.
  A session can become busy after its listing was read. Neither an empty list nor HTTP 200 proves the backend stopped.
  The UI checks for a different, ready instance at the original address; a lost response never causes a second restart POST.
  In an isolated stock 2.7.2 managed service, a browser restart during a live turn returned 409 without interrupting it.
  After the turn finished, a single confirmation replaced both the launcher and the backend process on the same address.
  The official WebSocket reconnected, and the conversation and unsent draft remained intact.
- Desktop and mobile browser replays finished at the bottom after burst output and kept their position after manual scrolling.
  Tool groups still shrink slightly when they finish. Keep upstream streaming on 2.7.2; metrics still match the shipped bundle.
- The upstream runtime tab title no longer matches the old branding template; the launcher retains the official title.

Release-specific CI, package verification and online installation require their own results;
earlier release checks are not reused.
Physical phones, all-platform installation and end-to-end SSH workspace management remain outside these checks.
No user CLI upgrade, session migration or production restart is automatic. Restart the old launcher and refresh manually.

[kimi-272]: https://github.com/MoonshotAI/kimi-code/releases/tag/%40moonshot-ai/kimi-code%402.7.2
[session-media-fix]: https://github.com/MoonshotAI/kimi-code/pull/5336

## Kimi Code 2.6.3 streaming display (2.6.1-r9)

For exact official `2.6.3`, the launcher validates the chat Markdown render structure and disables its incremental
smoothing. Already received text is displayed without waiting for the smoothing queue; streaming, Markdown parsing,
completion state and model speed remain upstream-owned. This focused change does not claim full 2.6.3 compatibility.

When a running tool group finishes while visible in a chat that follows the latest output, it stays expanded
until it leaves the viewport or the reader collapses it. This does not change the saved folding preference,
reserve empty space or write scroll positions. The activity component is checked separately before applying this change.

The adapter is independent of request metrics and uses a separate revisioned asset namespace. If the version or
structure does not match, it retains the original rendering. Custom web directories are not modified.

## Kimi Code 2.5.2 adaptation

The exact npm package and tagged source, not the historical protocol snapshots, establish this target.
The [official 2.5.2 changelog][official-252-changelog] records these upstream changes:

- `2.5.0` allows model/effort changes during work, applying them from the next eligible turn;
  it adds running-session and selected-turn forks, creation-time environments and multi-directory skill merging.
- `2.5.1` fixes some empty-system-message HTTP 400 failures, automatic titles, image paths containing spaces,
  missing image/video previews, narrow-layout overlays and tool-summary flicker.
- `2.5.2` fixes duplicate MCP tool declarations, steered messages being incorrectly queued and HTTP project creation.

The local launcher adapts only the affected integration points:

- Agent state, usage, goals, todos and tasks arrive in independent official WS frames.
  Transcript responses/reset no longer carry the old state snapshots. Forward these natively without synthesizing old fields.
  The removed GET session `/status` is not called for 2.5.2 task browsing; only legacy writable versions retain that workflow.
- Full-text search is disabled by default. Explain the exact disabled-index error in the selected language, including
  `[database] global_search = true` or `KIMI_CODE_GLOBAL_SEARCH=1`, restart and historical-index scanning costs.
  Do not enable it automatically. This does not disable ordinary title filtering.
- Keep the global mobile subagent picker even with one pool entry. Upstream hides the Agent tool's model argument
  in that case, not the global setting. Do not write removed `force` or reserved `primary` choices.
  Successful same-origin metadata for exact 2.5.2 permits explicit `secondary_model: null` to follow the caller again;
  verify the omitted section in the official response. Older or unverified versions keep the previous clear restriction.
  Other changes preserve the existing pool and main model; an effort must suit the whole pool.
- Exact 2.5.2 adds read-only original cron tasks/history, not creation, editing, pause or independent task models.
  Browsing cold sessions does not restore them or wake tasks; create/remove reject before upstream mutation.
- The one-turn recent-page rewrite now includes exact 2.5.2 after real backend paging and WS reconnect checks.
  Cursor pages still request ten turns; response data and WS semantics are unchanged. This is not a new 500 MB speed guarantee.
- Remove the extra OKW priority button, intent state and automatic steer interception. Official sending/queuing remains native.
- Use the existing app icon and the actual launcher package version in the sidebar; use the same favicon.
  Tab titles follow only the current topic, including switch, rename and browser history, without splitting user separators.
  The mobile message directory is also checked against the new transcript and live WS shapes.

Isolated unmodified-backend checks cover authentication, HTTP workspace registration, saved configuration/readback,
read-only cron/cold state, history paging and reconnect. Complete-app checks use fictional REST/WS for desktop/mobile
Original, Nocturne and Aurora layouts. Earlier results and first failures do not replace release-specific standard gates;
physical-phone acceptance, arbitrary 400–500 MB sessions and a full protocol recapture are not claimed.
Publication requires its own verification; user CLI, production, installer pin and fallback remain unchanged.

## Per-call metrics presentation (2.5.2-r4)

Exact npm `2.5.2` records step usage and timing, but its ordinary Web hides native timing rows and merges multiple calls
inside one assistant container. A container/frame ID is not a model-call boundary.
The launcher applies an all-or-nothing static presentation adapter: preserve native step identity,
attach process timing to the original activity item, and render the existing native final timing location.
Tool grouping, retry details, whole-turn folding and virtualization remain upstream-owned.
No backend debug or Vue-private state is used.
Since r4 there is no metrics version restriction, including older, prerelease, future-major and missing versions.
Startup reads the real index module and requires every semantic shape/count before rewriting the entire module graph.
A revisioned asset namespace keeps module/preload identity consistent without modifying cached official files.
A mismatch or unreadable bundle retains the original graph; startup logs and page metadata report the fixed reason.
The private namespace never falls back to SPA HTML, even when metrics are inactive or a custom directory is selected.
Exact npm 2.5.2/2.5.3 assets and an unmodified 2.5.3 backend with a local fictional provider have been checked.
This does not widen cron, recent-page or global-subagent protocol support; future structure changes can still disable metrics.
Custom web directories receive no presentation injection.
Calls without a rendered assistant frame, or whose duplicate content upstream removed, do not create extra orphan statistics.

Display one row for each exact session/agent/step location, including loaded history;
never attach an entire turn's list to its final answer.
TTFT uses `llmFirstTokenLatencyMs`. At the user's request, Avg TPS divides official output tokens by TTFT plus stream seconds.
This includes the initial wait but excludes tools and other calls; it intentionally differs from upstream stream-only debug TPS.
The first parsed generated part includes streamed reasoning, not only final-answer text or an empty role delta.
Do not add reasoning tokens or timing subcomponents again. Missing timing or a total under 50 ms leaves Avg TPS unavailable.
Cache hit is `inputCacheRead / (inputOther + inputCacheRead + inputCacheCreation)`;
new writes are not hits and output is excluded.
Require explicit nonnegative safe counts and a positive safe total; unavailable counts show a dash, not a fabricated zero.
Client-observed average throughput is not model-only decoder speed; undisclosed internal reasoning is not recoverable.
The 2.5.2/2.5.3 adapter adds no history request or log scan.
Exact local-backend and browser checks, retained first failures and current standard gates are distinct from
older release results.

## Kimi Code 2.6.0/2.6.1 adaptation

This section retains the exact 2.6.0/2.6.1 adaptation and its historical checks.
The 2.6.1-r9 installation commands, package/plugin version and 2.6.1 installer/fallback pins belonged to that release;
current 2.8.0-r4 defaults and differences are documented above. No existing official CLI is upgraded automatically.

The exact 2.6.1 release fixes long-session replay performance and usage-anchored token counting/compaction.
Its 638 `dist-web` files are byte-identical to 2.6.0, including the entry bundle, so the UI and patch decisions stay the same.
This does not prove that the user's minute-long EasyTier/local wait is resolved; record runtime checks separately.

### Conversation, configuration and managed operations

- Exact 2.6.0/2.6.1 use native turns/items: the initial ten main-agent turns arrive over WebSocket;
  earlier pages use `GET /api/v1/sessions/:sid/agents/main/turns` with `before_ordinal` and native page sizes.
  Forward these without the old one-turn transcript rewrite, fake state or an additional full-history request.
- A separate presentation observer retains only short directory labels, exact IDs, order and timestamps.
  It follows initial turns, earlier pages, live turn/item changes, undo and reconnect, rejecting stale-session/socket data.
  Limits remain four sessions, 2,000 entries each and 2 MiB per observed response; skipped metadata never truncates native text.
  Message timestamps and loading feedback use these native identities and paths, without Vue-private state or body storage.
- Successful same-origin exact-2.6.0/2.6.1 metadata also allows `secondary_model: null` to follow the main model.
  A normal model alias named `primary` is valid in 2.6.0/2.6.1, unlike the reserved legacy choice.
  Preserve the existing pool and main model; old-version rules are not relaxed.
- Exact 2.6.0/2.6.1 add read-only original cron tasks/history and managed-service restart.
  Task browsing never resumes a cold session; create/remove reject before mutation, while edit, pause and independent task
  models remain unavailable. Public generic debug and Remote Control remain blocked in the explicit scheduled-task mode.
  Restart retains the existing authentication, busy checks, port/token/configuration and native reconnect behavior.
- Installation prepares the fixed, integrity-checked official 2.6.1 package only when no usable CLI exists;
  metadata-failure UI fallback also selects 2.6.1. Existing usable versions are not upgraded.
  Known owned 2.6.0 and 2.4.1 remain reusable after identity/shell checks;
  legacy 2.3.1/2.1.1 retain their identity/PTY requirements.

### Duplicate-patch decisions

- **Stop only for exact 2.6.0/2.6.1:** `foldingDefaults.js`. The native `kimi-web.activity-run-folding` initializer already treats
  a missing preference as folded. OKW's old missing-only write adds no behavior; do not migrate existing preferences.
  The script remains available to older UIs that still need it.
- **Already delegated to upstream:** sending/queueing/steering has no extra OKW button or interception;
  UI >=2.3.0 already omits the legacy Side Chat scroll guard. Do not restore those patches.
- **Keep, because behavior differs:** per-call average TPS/cache-hit rows, pane-responsive width, mobile message directory,
  message times, global mobile subagent and per-side-chat model selection, navigation/search and workspace ordering.
  Upstream activity folding is not a substitute for these controls or the user-requested metrics formula.
- **Keep image fallback:** normal raster/PDF previews already use native download/Blob, but the enhancement also handles
  legacy/SVG `fs:read` truncated-base64 or 413 paths, validating complete same-origin bytes within its fallback bound.
- **Keep notification guard and mobile reminders:** native notification sending can request permission again after dismissal;
  OKW deduplicates concurrent requests and permits a dismissed prompt only from a direct user action.
  Its completion/approval/question dialog and keyboard isolation are not the native system notification.
- **Keep session-menu and archive enhancements pending a user decision:** native desktop context actions do not replace the
  added three-dot entry; the native mobile menu still lacks Fork and Pin actions. Native settings now has archive deletion,
  but it uses native confirmation/toasts/reactive removal, while OKW also covers completed sidebar rows and uses explicit
  confirmation, error display and page reload. That is overlapping functionality, not identical interaction or scope.
  The fork-prefix guard and recent-workspace default also differ from native title/default-order behavior.

No differing enhancement is deleted in this round. Retain the listed differences for the user's decision rather than silently
changing their workflow. Old-version compatibility files are not obsolete merely because a newer UI does not inject them.

### Remaining limits

Exact 2.6.0/2.6.1 no longer dispatch durable `llm.request` events: request configuration is written to an info logger instead.
`usage.record.model` is the saved alias, and step records contain usage/timing but not the actual API model ID.
Task history therefore omits an unrecorded actual model; usage totals stay counted but unresolved models remain unpriced.
Do not map old calls through today's configuration or scan unrelated global logs to invent historical billing identities.
Older recorded identities remain usable. This is an upstream evidence gap, not lost token totals.

New opt-in diagnostics distinguish subscription, initial turns and earlier-page upstream waits without parsing full chat text.
The proxy also releases duplicate waiting-phase cancellation listeners after response headers; restart tracking removes its
paired terminal listener. Default listener limits, streaming cancellation and backpressure remain intact.
Neither change proves that the user's minute-long native-backend wait is fixed. An isolated 2.6.0 late-attachment replay
issue was reproduced with late attachment forced; a modified official backend is not shipped or installed.
Physical phones, the real EasyTier tunnel, arbitrary 400–500 MB sessions and all-platform installation remain unverified.

### Request metrics

Upstream 2.6.0 replaces transcript frames with conversation turns/items and `RequestDebugRow`.
Ordinary conversation responses include per-step usage but omit timing; enabling all versions cannot restore removed fields.
Timing is still persisted in the official local wire journal. Backend debug remains disabled.

A second all-or-nothing structural adapter uses native item/debug slots, preserving grouping, folding and virtualization.
It indexes each turn once per projection; no parallel conversation store or text matching is added.
Each terminal step is bound to its exact turn/item, agent, step UUID/index and recorded end time.
Usage comes from the ordinary official response; formulas above are unchanged. Missing timing stays unavailable.

For a managed `kimi web` instance, an authenticated same-origin read-only endpoint reads only the selected agent journal.
Reads start at the tail in 256 KiB blocks, at most 8 MiB/750 ms per scan, with bounded continuation and numeric-only caches.
Recent metrics do not download or parse the entire session; old visible items can require additional bounded local scans.
Symlinks, untrusted paths and changed files are rejected. No content, credentials or diagnostic fields are returned.
Short bounded retries account for wire persistence lag. External `serve --target` instances have no trusted local home:
cache hit can still appear from supplied usage, but absent timing remains a dash rather than an estimate.
The new `step-metrics-v3` asset namespace prevents reuse of immutable older patched modules.

Earlier checks covered exact-2.6.0 metrics and exact-2.6.1 conversation, metrics, cron, restart and installation.
The final local checks passed: lint, typecheck, 3249 unit tests, 705 integration tests and the actual package smoke check.
Six existing platform-specific tests are skipped on Windows; concurrency and coverage thresholds are unchanged.
These earlier local checks do not substitute for the exact release commit's CI and package verification;
publication requires separate evidence.
They are not proof that every protocol/device is compatible. This adaptation does not restart production services.

## Subagent pool editor (2.6.1-r4)

Desktop Settings → Agent & Sessions → Subagents and mobile session settings share a candidate/description editor.
It reads the complete official pool; two editable description templates never replace the pool with two models.
Configured models can be added using the existing model picker, and the default candidate can be changed explicitly.
A description guides model choice rather than enforcing a dispatch rule.
A single-candidate pool still hides native tool selection.

Exact 2.6.1 uses outer `secondary_model` with inner `defaultModel`, `defaultEffort` and `models` fields.
The official configuration service recursively merges model descriptions, so omitted keys are not deletions.
This editor never clears and rebuilds a pool, exposes no individual deletion, and keeps the main model and global effort.
Legacy implicit candidates are carried into explicit maps with a declared default.
It rereads before writing, rejects observed same-setting conflicts, posts only changed fields once, and verifies with a fresh GET.
Other candidates and concurrent unrelated changes remain intact. The official API has no compare-and-swap operation;
this is conflict detection, not a claim of atomic multi-client transactions.

Isolated exact-backend/browser checks cover real persistence, native config-event updates and multi-candidate pools,
manual additions, templates, both form factors, six appearances and narrow/landscape bounds, using fictional data only.
Physical touch devices and soft keyboards are not claimed.
No official backend, real user config or production service was changed.
Windows default full-suite acceptance passes: 150 unit files/3351 tests and 35 integration files/706 tests;
six existing platform-specific tests remain skipped. Coverage, lint, typecheck and installed-package smoke pass.
Windows cleanup uses the same ownership algorithm, compiled directly by the system .NET Framework compiler,
without PowerShell startup; compilation and execution share the unchanged three-second deadline.
Installer probes still execute adjacent npm, and HTTP fixtures no longer depend on OS-assigned Fetch-blocked ports.
No timeout, concurrency setting, assertion or coverage gate was weakened.
This feature first shipped in the `2.6.1-r4` release; that revision's publication was established by its formal Release.

## Subagent pool layout (2.6.1-r6)

Candidate entries use a flat, theme-colored divider list instead of
nested cards. Description fields use a transparent single-underline treatment, grow from one to two lines and keep longer
text in an internal scroll area. A native `field-sizing: content` path and a measured fallback preserve the same bound after
window-width changes. Buttons and non-description controls retain visible focus treatment.

This revision changes presentation only. It does not change the pool shape, default candidate, templates, conflict checks,
save protocol or the exact 2.6.0/2.6.1 compatibility boundary. Complete-page checks use fictional data across desktop
Original, desktop Nocturne and mobile Nocturne; physical phones and soft keyboards are not claimed. Current gates, CI,
package privacy review and publication require r6-specific evidence; older release results are not reused.

## Completed sidebar title width (2.6.1-r7)

Official 2.6.1 normally gives an idle session title all
space before the timestamp and reserves action width only during hover. The archived-session enhancement puts reopen and
permanent-delete controls inside the official `.ui-tip`, while the desktop session menu is a sibling in `.ha`; the previous
rule applied the combined action fade even while that action area was hidden. Completed rows therefore appeared to stop well
before their timestamp.

On precise-pointer devices an idle row with that exact wrapper now restores the native zero action fade. Hover and
`:focus-within` keep the full action reservation; no-hover devices keep actions visible. The rule changes neither list DOM nor
view/sort preferences, timestamps, archive requests or session menu behavior. Accurate 2.6.1 scoped markup was checked in
Chromium for flat/grouped views, short/long labels, 260/296/340 px sidebars, Original light and Nocturne dark. Physical touch
devices and other browser engines are not claimed. Gates, CI, package privacy review and publication require r7-specific
evidence; older release results are not reused.

## Workspace duplicate prevention and navigation browsing (2.6.1-r5)

Both new-workspace dialogs read the official workspace list before POST; an already-registered root only reports
"already exists" and sends no POST, without selecting, deleting or merging any existing entry. Pre-existing
duplicate entries stay as they are. A new directory carries a stable namespaced idempotency key derived from the
directory identity, so concurrent submissions and unknown-result retries resolve through the official backend.
Root comparison normalizes common Windows separator, drive-letter case and trailing-separator forms; POSIX keeps
case and backslashes, and roots are not folded through `..`. Symlink aliases and separate mounts are not merged.
A failed or untrusted list read stops the submission; a saved result must return a valid ID with the same root.
The dialogs can browse folders on the Kimi host through the official GET `/api/v1/fs:browse`, one directory per
call, while the pasted-path input stays. Browsing is not a browser-local device picker and never creates
directories, workspaces or trust; closing cancels pending reads and no listing, path or token is persisted.
Desktop list headers add flat/project shortcut buttons that delegate to the native view menu; the active state
follows native state and the original menu entry remains. No second list or preference store is introduced.
The model-pool editor now releases its open-state lock if native `showModal` is missing or throws, shows a retryable
entry error, and synchronizes native close events. These failure paths were reproduced and checked with trusted
browser-emulated touch input in the complete app. The device-specific unresponsive click was not reproduced;
its cause is still unconfirmed. This revision does not claim that every mobile opening problem is resolved.
Acceptance, CI and publication require evidence for this revision; unrecorded checks are not passes.

## Historical baseline records

- Historical `r8` acceptance, not an r9 or 2.4.1-r1 CI or release result:
  Windows passed lint, typecheck, 65 unit-test files/1007 tests, 11 integration-test files/89 tests and test:pack.
  Windows unit line/branch coverage was 87.58%/79.64%; integration coverage was 87.43%/74.87%.
  [PR #24 Ubuntu CI](https://github.com/WilliamLambertCN/open-kimi-web/actions/runs/37879364663) succeeded.
  Ubuntu passed lint, typecheck and test:pack; 65 unit-test files had 1006 passes and one Windows-only skip (1007 total).
  Integration tests had 10 passing files/one skipped file, 87 passes and two Windows-only skips (89 total).
  Ubuntu unit line/branch coverage was 87.31%/79.79%; integration coverage was 86.11%/73.95%, with unchanged gates.
  Chrome checks used the complete official app with fictional REST/WS, not physical devices or real user data.
  The r8 record lists online asset installation and already-current checks as separate post-publication verification.
  Production-user upgrades are outside this isolated acceptance.
- The earlier `2.1.1-r1` release is absent after withdrawal; its withdrawal history remains in CHANGELOG.
  The historical GitHub query found no assets on `r2`–`r4`; retain those historical tags and releases.
  The 2.6.1-r1 publication withdraws older tgz assets after verifying the new package; tags and release notes remain.

## Official 2.3.2 through 2.4.1 changes

The [official changelog][official-changelog], [Tower guide][official-tower] and exact tagged source are authoritative.
These are upstream features and policy changes, not new implementations by Open Kimi Web:

- `2.3.2`: do not proactively delegate by default; AgentSwarm requires the user to explicitly enable swarm mode.
- `2.3.3`: adds a Swarm high-usage warning and updates model-switch confirmation; retain native confirmation.
- `2.4.0`: imports recent Claude Code/Codex sessions (15/30-day windows), adds provider refresh and
  `Ctrl-O` thinking-display control. Tower supports per-task models and raises default concurrency from 16 to 256.
  Plan mode requires an explicit user request and plan review before execution. Idle sessions can unload after
  30 minutes and transparently resume; this is not archive/delete. Approval/question flows share interaction frames
  and the formal interactions response API. node-pty and the unused session terminal are removed.
- `2.4.1`: Read defaults to 100,000 characters or approximately 25,000 tokens, whichever limit is reached first;
  `read.max_chars` is configurable. Built-in prompts and repeated reminders are reduced, with Web fixes.

The launcher transparently proxies the official interaction protocol; it does not maintain a conversion layer,
replace idle-session state, or claim these changes for older user-selected backends.
Metadata failure uses exact UI `2.8.0` since `2.8.0-r1`; the earlier `2.7.2-r4` uses `2.7.2`.
Explicit frontend pins take precedence.
The actual selected frontend version, including explicit pins, still drives Side Chat injection;
UI >=2.3.0 retains native scrolling, while exact legacy 2.1.1/2.2.0 UI keeps its guard.
Mobile reminder keys are isolated at window capture before native document capture: Escape only closes the reminder,
Tab stays local and Enter/Space preserve default button clicks. Native shortcuts resume after closing; no hidden interaction
response is synthesized. Exact-app request-count checks and driver failures are distinct from current release acceptance.
Reconnection that rebuilds the same pending DOM card may still show another reminder; cross-rebuild deduplication is not claimed.

## Effort presentation and Tower boundaries

Only the presentation of existing choices is ordered:
`none -> minimal -> low -> medium -> high -> xhigh -> max`. Unknown entries remain stable before the final Max;
Auto/Off/On retain each control's native semantics. Do not rewrite `supportEfforts`, add supported values, change the
current selection or official fallback/default derivation, or reorder saved arrays. The r2 new-model defaults below remain.
The reproduced cause was Set insertion order: existing `low, medium, max` followed by appended `high, xhigh`
reaches native pickers in that order. Old tests supplied already-sorted arrays and missed this append path.
Keyboard selection must follow the displayed order, not just a CSS reorder.

Tower is not an account/provider entitlement. The Web entry requires `GET /api/v1/meta` to return
`experimental_flags.tower === true`; the experiment defaults off. The per-feature
`KIMI_CODE_EXPERIMENTAL_TOWER` environment override takes precedence over configuration, then the global experimental flag.
The actual backend's inherited environment and `KIMI_CODE_HOME` matter, not a different shell, home or config file.
A session chip additionally requires Tower mode on and a non-Side-Chat composer. No chip does not establish absence;
Side Chat intentionally has no Tower entry.

If a backend starts with Tower off, a live config change to true can expose the entry without assembling the Tower tools:
those tools are assembled at startup. The user must restart the actual backend with the intended environment/home,
not only refresh a page or restart an independent proxy. Follow [the official guide][official-tower]; after choosing to
accept the experimental behavior, the user can set `KIMI_CODE_EXPERIMENTAL_TOWER=true` in the backend's launch environment.
Shell examples are in [the launcher README](packages/launcher/README.md#推理档位与原生-tower).
The launcher neither forces the flag nor automatically restarts production; entry visibility and per-session activation
remain distinct, and no paid prompt is needed to check visibility.

## Historical 2.3.1 changes and adaptation

The exact [official 2.3.1 Release][official-231-release] and tagged source are authoritative for this patch.
It fixes workspace trust when Git Bash is absent and stale POSIX session ownership after crashes, and improves holder-client
names and retry/takeover dialogs. This does not remove the Windows shell prerequisite or authorize automatic takeover.
Official 2.3.0 introduced cloud-config-controlled model-switch confirmation, Remote Control compression/100 MiB handling,
and archive restoration. These are upstream features, not new launcher features or unconditional confirmation guarantees.
Keep native trust, ownership locks, retry/takeover and model-confirmation flows; do not disable locks or auto-trust workspaces.
The selected `officialWebVersion`, including explicit frontend pins, controls Side Chat compatibility, not the backend version.
At that release, metadata failure fell back to official UI `2.3.1`; old 2.1.1/2.2.0 UI kept its scroll guard.

Official 2.3.1 previews PNG/JPG/GIF/WEBP/BMP/ICO/AVIF and PDF using authenticated download/Blob paths.
SVG and older UIs can still use `fs:read`, so `imagePreviewGuard.js` remains. Its 32 MiB limit applies only to the enhanced
truncated-base64 fallback, not all native 2.3.1 previews. Partial reads and unrelated requests retain official behavior.
Historical r1 source and runtime checks passed dual-device workspace submission, native trust confirmation
and restart persistence,
plus exact-2.3.1 cron read-only enforcement and isolated official npm installation/CLI/PTY/authenticated Web checks.
The complete official app passed functional assertions with fictional REST/WS; this is not all-visual acceptance.
Mobile preview opacity, subagent wording and mobile workspace identity/locale fixes passed focused browser/visual checks.
Original and affected atmosphere themes retain native preview geometry; trust/retry/takeover/model dialogs remain reachable.
Standard lint/typecheck/UT/pack and a standalone standard IT run passed with unchanged 70% line/branch gates.
The initial concurrent UT/IT/pack run had four IT timeouts; targeted single-worker and independent standard IT passed unchanged.
The first-failure logs were retained; physical-device and platform limits remain.
These remain r1 evidence; each later release requires its own CI and publication records, not local or historical checks.

## Touch tooltip lifecycle correction (2.6.1-r3)

Exact official 2.6.1 starts tooltip timers from touch pointer movement without dismissing them on touch end or scrolling.
Several path bubbles can remain above a different panel. Earlier checks did not hold a finger over a tooltip source.
The presentation adapter follows actual touch input and invokes native mouseout/mouseleave cleanup after event dispatch.
It does not edit Vue state, tooltip DOM, ARIA or theme colors, and preserves mouse, keyboard, scrolling and text selection.

Focused regression passed 32 unit tests, five launcher-official integration tests and 46 complete-app browser assertions
across mobile portrait/landscape, desktop and six appearances. This is Chromium emulation, not physical-phone acceptance.
Publication depends on this revision's CI and Release. Users restart the old launcher and refresh manually after updating.

## Provider preset-save correction (2.6.1-r2)

In exact official 2.6.1, untouched preset forms use `POST /api/v1/providers:import_catalog`, without a model list.
The previous enhancement merged options only into full-model POST/PUT requests, so displayed selections could be lost.
Earlier tests supplied full-model bodies directly and did not exercise the native preset Save routing.

The correction notifies the official Base URL input only when Save is activated. The official form then submits
its full model list once; no private Vue state, second configuration store or follow-up PUT is introduced.
Mounting, asynchronous catalog loading and cancellation do not mark the form dirty.
Renaming a row rendered from saved metadata preserves its displayed options instead of mixing in the preset's values.
Model-row identity/count mismatches return a local failure envelope before any backend write. Native UI displays the
localized reason and keeps the draft; throwing alone is insufficient because the official SDK labels it a network error.
Only provider error-banner colors change in atmospheric themes; native Original styling and banner geometry remain intact.
The separate `.ap-import` models.dev tab stays upstream-owned and does not show the enhancement's model options.

Exact 2.6.1 isolated-backend checks cover preset POST, manual POST, edit PUT, save/reopen, readable failure/retry and native
models.dev import. Chinese touch-save and narrow-width error banners were checked in Chromium emulation, not a physical phone.
Publication is established by the Release, not local checks. No production service is restarted automatically.
Existing configurations are not migrated automatically; previously lost options require reopening and saving explicitly.

## Historical provider defaults and release 2.3.1-r2

The user explicitly requested r2 for normal updates and restored new-model defaults.
Only `video_in` and `image_out` default to unchecked. `image_in`, `tool_use`, `thinking` and `always_thinking` default to checked,
as do all six efforts (`none`, `low`, `medium`, `high`, `xhigh`, `max`) and `adaptive_thinking`.
Display and POST/PUT/save-reopen behavior must agree. Existing explicit arrays, including empty arrays, unknown values and false
must not be automatically rewritten. Retain r1's discovery/select controls, unique-visible-form scope, row identity checks
and independently edited-field metadata merging; ambiguous or unmatched forms must retain native behavior.

These defaults express user preference, not service capability. Prior authorized environment-key checks completed with low,
reproduced HTTP 400 with xhigh and completed after the fix with thinking:on without an explicit effort.
Medium/high/max were not individually tested. No new paid calls, real-user configuration access or production changes
are in scope.
R1 tests, CI and online checks do not establish r2 acceptance or publication.
After formal r2 publication, existing r1 installations use normal `update --check`/`update`, then manual restart and page refresh.
Source updates still require a clean main tracking origin/main and a fast-forward. Publication must create a new tag/Release,
without moving r1 or replacing its assets. Historical same-r1 reinstall instructions below apply only to that republication.

## Provider discovery hotfix for 2.3.1-r1

The exact official 2.3.1 model field uses `div.pf-label`, including a model count and its native fetch button.
The previous label-only field lookup prevented the enhanced discovery/select/add controls from mounting.
The native fetch button appends all returned model IDs to the draft; it is not the enhanced selective picker.
The compatibility fix accepts both semantic heading forms and adds a localized accessible name for the candidate select.
Native rows, bulk fetch and formal provider POST/PUT saving remain upstream-owned; discovery alone does not save configuration.
Focused complete-app QA also reproduced a hidden preset/manual save-scope error. The old enhancement declared every capability
and six effort levels for unknown models and wrote them back even when untouched, rather than preserving native metadata.
Authorized environment-key tests confirmed direct Coding HTTP 200 and unmodified 2.3.1 completion with low effort;
changing only the declared effort to xhigh with the same old enhanced metadata reproduced `400 Invalid request Error`.
This establishes a reproducible unsupported-parameter failure, not proof of the user's unread production configuration.
Existing persisted metadata requires explicit correction; a package replacement must not silently rewrite user configuration.
Old tests used the earlier label shape and missed this regression. Hotfix verification included exact DOM tests
and focused complete-app checks.

The user authorized replacing only v2.3.1-r1 using an exact old-tip lease, not rewriting shared branch history or other releases.
Initial-publication hashes and acceptance above remain historical. The updater compares npm versions and skips equal versions;
existing one-click users must rerun their matching installer with the same home, while manual npm users must replace their actual
installation from the refreshed package. Source users can fast-forward their clean main checkout. Restart remains manual.

The hotfix is published at the same r1 Release. [PR #31](https://github.com/WilliamLambertCN/open-kimi-web/pull/31) and
[main CI](https://github.com/WilliamLambertCN/open-kimi-web/actions/runs/40299735039) passed the unchanged standard gates.
The tag now points to `5b626e3fa94c5016c0c8d6d3ff248ed514b491ca`; refreshed asset 677671621 has 131 files and 8,414,834 bytes.
Online tgz bytes, immutable installer entries and the real latest-release lookup match the verified release.
Focused save/reopen, default metadata and rename checks have a retained driver failure.
These checks do not establish physical-phone, all-platform installation or unread production-configuration acceptance.

## Unified navigation and search

Navigation, mobile official-index search and Hyper-V fixes shipped in the historical r1 scope.
Desktop and mobile use the same upper-left action order: new session, new workspace, scheduled tasks, search and usage.
Since `2.4.1-r2`, Install app follows usage on both devices and is hidden in an installed standalone window.
Both search controls call the official paginated `/api/v1/search` index.
Results open the owning session, not a claimed turn anchor.
Both workspace controls use the same existing-directory form and official API without leaving the current session or draft.
Input is trimmed and one matching pair of outer quotes is removed. Paths name existing absolute directories on the Kimi host,
not browser-local folders; the launcher neither creates directories nor grants trust.

The task panel lists original sessions, saved tasks and recorded trigger history. Exact 2.1.1/2.2.0 with the legacy protocol
retains native create/remove after explicit restoration and confirmation. It keeps the original home and backend without
another engine, live-log edits or an AI CRUD proxy. The modified-backend experiment remains withdrawn.
Managed `kimi web --scheduled-tasks` explicitly opts in; ordinary startup and external `serve --target` do not expose it.
Read access requires authenticated metadata declaring either the unified protocol `1.0.0` or the legacy v2 backend with no
unified protocol claim. Unknown protocol shapes are refused. A recognized read protocol does not authorize writes.
The inspected 2.4.1 cron/debug core matches 2.3.1;
this does not authorize writes. Historical 2.3.1 dual-backend QA found that a formal prompt returns HTTP 200/code 40931
while another process holds the session lock. Direct debug cron add/remove/flush instead returns code 0 with initially
memory-only changes. Normal close of backend B can persist pending changes while A still holds the lock;
direct debug can also persist after the stale gate returns 40932. No atomic management entry guarantees ownership,
freshness and a durable receipt together; code 0 is not such a guarantee.
The implemented transport and route gates reject read-only-version create/remove before debug mutation.
The UI shows English/Chinese read-only reasons, hides restore/new and disables remove;
read-only browsing never wakes a cold session.
Historical exact-2.3.1 tests and real createLauncher QA passed: read=true/write=false, create/remove 409 read-only-version
with no mutation or outcomeUnknown; the session stayed cold and wire bytes were identical. Raw # RC GET/POST returned 404
without upstream calls. Users may still explicitly open the original session. These and the exact-2.4.1 baseline checks
are historical; the 2.6.1-r1 release requires its own CI and publication evidence.
Canonical and encoded debug paths are blocked before proxy dispatch; opt-in also blocks the whole Remote Control namespace.
Native RC connects directly to the origin, so it cannot run with this mode. State checks and unsafe shutdown are fail-closed
protection, not an atomic cross-process lock or a sandbox against authorized host execution. Real relay isolation is untested.

The legacy protocol uses the formal v2 index and session profile. The unified protocol uses paginated v1 listings and
session detail, including archived sessions.
Inventory combines that index with bounded read-only main wire projection; history uses real origin/turn events
and separately identified server submissions. Cold browsing does not restore sessions. Missing, damaged, changed or limited
records remain explicitly incomplete; recent history is limited to 100 entries and has no pagination. Initial cold reads
still scan journal bytes; there is no task index or durable cache. Models show live/saved session aliases and exact historical
request models where available, not an independent per-task setting. Native completed turns do not prove business success.
Native cron edit, pause/resume and independent cron task-model settings are not implemented or simulated through delete/recreate.
Tower per-task model support does not add those cron capabilities.

Final public-protocol QA used actual superviseWeb/registry/token/guard/frontend with isolated homes for both versions:
20+2 real paginated sessions including archived entries, cold reads, explicit restore, CRUD and same task ID after close/restore.
Both shut down normally with zero model calls and no process/listener leaks. Only the spawn port was substituted to avoid
production. The 2.2.0 backend used the 2.1.1 static UI; complete 2.2.0 UI, migration/fork, physical devices and other platforms
are not covered. Runtime RC failure uses targeted UT/TCP IT, not a real RC enablement test. Those UI and standard results
are historical. That release's authorization superseded the stage's no-publication restriction, not its version limits.
Production restart, release/tag deletion and upgrades of users' actual Kimi remained out of scope;
old tgz withdrawal belonged to that historical release.

Address advertising and certificate SAN enumeration now retain Hyper-V/vEthernet adapters while keeping existing
internal, loopback, IPv6 link-local and other virtual-adapter filters. This does not change operating-system networking.

## Compatibility-first installation

Since `2.8.0-r1`, the installer has prepared fixed official Kimi `2.8.0` only when discovery confirms no usable
installation exists.
The older `2.7.2-r4` installer prepares `2.7.2`. An explicit reuse message distinguishes official Kimi from
the installer source, Node runtime and launcher Release.
Reuse does not download or upgrade that official CLI, although launcher/runtime downloads may be needed.
Broken, unsupported or ambiguous candidates are errors, not missing installations that authorize another download.

As of `2.7.2-r2`, the Windows PowerShell and macOS/Linux sh commands in the README pin a Release and two SHA-256 digests:
one for the installer archive and one for the launcher package. The installer archive contains matching entrypoints and helpers.
They try GitHub first and fall back to GHFast only for the same public attachment. A proxy redirect or a wrong digest is refused.
The commands do not need GitHub's commit API or a repository archive. They do not fall back to a different version.
The npm updater still reads version and digest directly from the GitHub Releases API. Source updates do not use this fallback.
The previous `2.7.2-r1` Release retains its commit-pinned command and package.

A complete matching local checkout can use its adjacent `scripts/install.mjs` and `scripts/install/` helpers.
Both entries consume `--revision` themselves to select the complete immutable archive; it is not forwarded to the coordinator.
A standalone entry without a revision resolves main once, which does not establish matching thin-entry provenance.
These entries install a formal GitHub Release tgz, not development dependencies, without requiring preinstalled Node, npm,
Corepack, pnpm, Git or official Kimi. Network access and standard PATH curl/tar remain prerequisites.
Prefer Node >=22.19.0 with adjacent npm; otherwise SHA-256 check fixed official Node `22.23.3` before extraction into
`runtime/node-v22.23.3-<platform>`. The executable is `node.exe` on Windows and `bin/node` on POSIX.
Custom OPEN_KIMI_WEB_HOME must be absolute and unlinked. Its `official` prefix is separate from launcher `npm`, runtime and bin.

Discovery preserves explicit override/registered-integration priority and normal PATH order. Additional bounded candidates
include official default bin locations, `KIMI_INSTALL_DIR/bin`, uv/XDG/default local bin locations, Windows APPDATA/npm,
read-only persisted Machine/User PATH and standard commands beside the selected Node. Windows HOME and USERPROFILE default
bins are both considered and deduplicated, without inventing priority. This is not an unbounded disk scan.
Boundedly recognized standard legacy POSIX Python/uv console entries still require real version and Web capability probes;
a matching module-name substring alone is not sufficient. Unknown scripts and wrappers remain rejected.
Candidates with no unambiguous priority require an explicit override; unknown PowerShell functions, scripts and argument-taking
wrappers are not executed as guessed CLI commands. Discovery does not modify persisted PATH to search it.
Working supported native/npm/recognized legacy console installations are reused without overwrite. Only confirmed absence
prepares the fixed SHA-512-verified official 2.8.0 package.
Exact owned 2.7.2, 2.6.1, 2.6.0, 2.4.1, 2.3.1 and 2.1.1 remain reusable with their known version/integrity, package identity
and unchanged entry/shim digests. Known 2.7.2/2.6.1/2.6.0/2.4.1 reuse keeps its shell probe rather than requiring legacy PTY.
Altered records and partial installs reject.
Default ignore-scripts avoids official postinstall migration of old Python commands. Unowned dedicated prefixes are not resumed.
Windows canonical npm shims validate JS targets for selected-Node checks and retain the cmd-aware runtime/takeover path;
Windows PATH environment keys are normalized. CLI/Web health alone does not validate shell readiness.

Official 2.8.0, 2.7.2, 2.6.1, 2.6.0 and 2.4.1 have no node-pty dependency.
Each supported npm identity requires a real Node `child_process` shell probe, not a missing-PTY success assumption
or reintroduction of node-pty. Legacy owned 2.3.1/2.1.1 still require real PTY probes.
Ownership is recorded only after the appropriate probe succeeds; repeats probe again, and damaged owned installations reject
without automatic rebuild. Non-owned native/npm installs are not rebuilt. Linux Python 3, C/C++ and make requirements apply
only to an audited legacy rebuild, not unconditionally to new 2.4.1 installs. The legacy rebuild audits fixed node-pty 1.1.0
and node-addon-api 7.1.1, scopes npm rebuild to the absolute node-pty directory, and does not run root migration or other scripts.
It audits noexcept.gypi and filters MAKE-prefix/FLAGS controls. No sudo/apt or automatic full toolchain preparation is attempted.
Legacy Linux uses forkpty; spawn-helper is a macOS build target.
Historical missing-make failures do not establish a 2.4.1 failure.

Official Kimi still requires Git Bash on Windows. Existing working Git Bash is reused; only absence prepares strictly verified
user-directory portable Git without replacing system Git. The SFX preserves the executable module and 7z payload and replaces
only its configuration with `RunProgram=usr\bin\true.exe`; default git-bash.exe/post-install.bat do not run.
Audited allowlisted initialization follows explicitly. Unknown KIMI_SHELL_PATH rejects. Historical portable-Git artifact QA
and the full missing-Git coordinator are separate, not combined acceptance for this version.
No administrator/sudo, login, real-session access or model calls are required. No production service starts automatically.
Release assets retain matching SHA-256 checks. Actual platform checks have limits; this is not an all-platform claim.

PowerShell forwards the coordinator's double-dash options unchanged, for example:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1 --version 2.8.0-r4 --no-integrate
```

`--version` selects the formal launcher Release, not the script revision or official Kimi version.
Default installation writes the command entry to user PATH or the supported shell rc; discovery does not change PATH to search.
Only a first argument of `web` enters OKW option parsing and validation. Non-web calls, including `kimi --debug` and prompts,
pass unchanged to official Kimi without replacing `KIMI_CODE_HOME` or changing cwd, argv or the exit code.
`--no-integrate` installs the package without establishing, changing or removing takeover; use its printed absolute entry.
`--switch-installation` opts into switching a recognized source/prefix, without deleting it; unknown/partial
integration and version downgrade still reject. Existing users should normally use the launcher's `update`.
Both thin entries handle `--help`, including a valid optional revision, before bootstrap: no Node, network or install writes.
Invalid arguments also fail before runtime preparation. Coordinator `--help` only prints usage.
Wrapper ownership and persistent PATH must be checked, not inferred from package installation or status exit alone.
The installer verifies the actual shell rc independently. r9 status still diagnoses the first existing rc and may warn
incorrectly for zsh with multiple rc files; verify the target and real new-shell commands before repairing or switching.
Bash preflight checks `.bash_profile` first, or `.bash_login` only if the former is absent, before Release/npm work.
The existing profile must contain only blank lines, full-line comments and unconditional `source` or `.` lines loading `.bashrc`.
Accepted targets are `~/.bashrc`, `"$HOME/.bashrc"` or `"${HOME}/.bashrc"`. The profile is preserved, never rewritten.
Empty, comment-only, conditional or unknown complex profiles reject; use `--no-integrate` or arrange manual sourcing and retry.
This rejection never reports successful takeover. Native WSL bash `--login -ic` passed with a supported source-only profile.
Unsupported shell persistence or System PATH shadowing must be reported without claiming integration succeeded.
An installed wrapper may use its recorded private Node even if the shell's `node` command is absent or outdated.
On Windows, the installer's private Node User PATH entry remains after r9 integrate uninstall; remove it manually when unused.
Uninstalling takeover removes only OKW command entries and state, not the private runtime, dedicated npm prefix or official Kimi.
Official Kimi that was already on PATH remains available; one that previously needed an absolute path still needs that path.
The dedicated prefix retains standard npm-global identity for `update`; the updater searches adjacent npm before PATH.
Package-only users must execute that prefix's launcher with the selected absolute Node path, rather than a bare node,
default npm root or an older PATH command. The installer prints absolute Node/launcher commands, with `&` for PowerShell.
Existing users can check for `2.8.0-r4` with `update --check` and install it with `update` once the Release is available.
No same-version reinstall, installer rerun or installation switch is required. Source updates still require clean main
tracking origin/main and a fast-forward. Restart and refresh remain manual; historical tags and remaining assets are unchanged.
Some older tgz assets were withdrawn in earlier releases.
Updating does not enable the local CA or install phone trust; users explicitly run setup in the same home if desired.

Previous acceptance covers the old scope only: real Node 22.23.3 download/digest checks and r9 package-only installation on
native Windows x64 PowerShell 5.1 and WSL Ubuntu 22.04 x64 glibc, plus Linux bash/zsh takeover, new shells, repeat and uninstall.
Official Kimi was a fixture; Windows takeover used User PATH mocks. This is not new official-npm or portable-Git acceptance.
The first Windows installation lacked a raw User PATH baseline, so full raw before/after equality is not claimed.
Machine PATH was unchanged and no QA path was persisted. macOS/arm64 and real Windows registry/new-shell takeover
remain unverified. The older standard suite and IT gate closure are historical; coverage keeps its 70% gates.
New-scope stage evidence is recorded separately: real official 2.1.1 installation and actual r9 wrappers on Windows x64 and
native WSL Ubuntu 22.04 x64 passed CLI/Web health checks. Windows takeover uses registry seams, not real registry/new terminals.
Windows real Git Bash PTY and x64 portable QA passed. The early unchanged Linux ignore-scripts install lacked a native binding
and failed real PTY; a verified same-version native fallback also failed with missing pty.node. These failures remain historical.
The audited targeted rebuild now passes actual PTY with existing standard tools, not on tool-free Linux.
Read `.cache/one-click-official-qa/pty-rebuild-real-report.json`: Node 22.23.3, real preparation/rebuild, PTY, Web, record, owned
reuse and cleanup all passed in existing Docker golang 1.26 bookworm tools. This helper QA is not a complete r9 coordinator rerun.
Windows actual PTY and repeated ownership-loss rejection IT passed.
The historical `.cache/one-click-official-qa/final-scenario-report.json` separately records full actual entry scenarios:
Windows x64 installed verified official 2.1.1 and online r9, exercised actual cmd wrappers/managed Web, reuse and uninstall.
User/Machine raw PATH byte-value equality passed; integration still uses registry seams, not persistent real-registry takeover.
Linux x64 in existing golang 1.26 bookworm tools passed full paired sh/r9, audited rebuild, real PTY, new login bash,
actual wrapper/managed Web, reuse and uninstall. Bare WSL exits 1 for missing make; C++ is also absent, so full did not pass.
Portable Git artifact QA and full Windows coordinator QA are separate, not a combined missing-Git scenario.
The review fix audits noexcept.gypi and filters all MAKE-prefix and FLAGS build controls.
The pty-review-boundary report passes real audit/tamper/missing/link rejection and GNU make isolation;
this narrow check uses simulated PTY state, not a new full PTY/coordinator run. Empty-Linux delivery remains unresolved.
The expanded2 suite is historical. Final3 lint/typecheck/UT/IT/pack passed after the PTY/UI/i18n edits, without lowering
70% coverage gates.
The local r9 pack is not a release and excludes root installer scripts. Git Bash is not native POSIX or macOS acceptance.

## Mobile subagent model and locale (r10)

The independent API/View/control/CSS are included in r10.
Existing source, complete-app and standard checks are retained without repetition, not across all platforms;
publication and asset verification require r10-specific evidence.
The exact official 2.1.1 MobileSettingsSheet lacks Subagent fields and has no confirmed public action opening full Settings.
The control reads official config/models and POSTs only `secondary_model` to `/api/v1/config`, merging the existing model pool.
Main model, permissions and other configuration are preserved, without Vue private state, breakpoint tricks or localStorage.
Auto legitimately submits `defaultEffort: ''`, following global thinking settings/model default.
At r10's upstream version, a configured model could not be cleared through this API: empty/null models were invalid and
omitted merge fields did not clear values. The local exact-2.5.2 null-reset exception is documented above; do not generalize it.
The new UI follows official ModelPicker semantics: a bottom sheet, search, provider chips, two-line model rows/check marks
and segmented thinking controls, with identity details collapsed by default rather than numbered native selects.
Official 2.1.1 does not export ModelPicker or a secondary-target mount action; scoped declarations/tokens are reused,
not a private Vue instance or a temporary main-model write. Same-provider/name collisions show a front-loaded unique
fragment of the real alias while saving its full value. Segmented density now matches official Settings.
The 64 targeted UT and followup complete-app 199/199 assertions passed, with 23 images; the parent inspected seven.
Seven appearance samples cover 320/390/640. Standard lint/typecheck/1430 UT/308 IT/pack passed, with two native POSIX
IT tests skipped on Windows. These are local checks, not publication, physical-phone or delivery-package UI acceptance.
The old native-select focused 108 assertions/28 images and explicit Auto/pool/readback checks remain historical evidence,
not acceptance of the replacement UI. Their representative screenshots were inspected before this replacement.
The earlier full command failed in its harness after 98 passing assertions, followed by a 51-pass interaction supplement;
retain those and the earlier seven-theme matrix as history, not a current all-theme rerun.
Physical phones/disk persistence remain unverified. The 108 focused assertions do not cover dynamic subagent locale switching.

Shared locale now follows official kimi-locale, with navigator fallback, rather than treating root lang as authoritative.
Fixed bilingual theme labels, mounted-copy staleness and Chinese-only usage copy are corrected for English mode;
themes/presentation/session/usage/provider and related enhancement system text/title/aria/placeholder use English.
Chinese user model/provider content is preserved. Shared same-tab refresh preserves input/drafts without new backend requests.
Exact official-app locale QA passed 41 assertions/25 images plus provider 2 assertions/1 image using fictional REST/WS.
The parent inspected 320 Original and 390 Nocturne English theme images. Earlier scoped checks passed 13 files/176 UT,
5 asset IT, lint and typecheck. Subagent native same-tab language switches now verify copy, drafts, errors/readback and no extra
requests. The bare-official comparison confirms no visual-anchor regression, without a product patch; the original six
strict absolute-scrollTop failures remain unchanged, not an all-pass report.
Neither complete English/all-platform acceptance nor publication is inferred from these results.

## Session menus and opt-in local CA in 2.4.1-r3

The [2.4.1-r3 Release][release241r3] records this earlier release.
The implementation checks below do not establish CI, online delivery or production deployment for later releases.

- Desktop session-row three-dot controls open the native context menu, including Fork and Pin, without first selecting the source.
  Existing right-click behavior remains native. Keyboard handling is scoped to the menu opened by the added control.
- Mobile adds Fork and Pin/Unpin, plus a top-level Pinned section in flat and grouped lists.
  Ordinary native rows first open the source and close the sheet; the route after that native selection confirms the exact ID.
  Titles, relative times and row order never identify a write target. Fork uses the formal API, preserves native ownership/trust
  failures and does not automatically retry, stop, trust or take over a session.
- Pins use the official browser-origin session-ID preference, separate from workspace pins; devices, IPs and ports do not sync.
  Mobile pin/unpin reloads once to synchronize native state and restores the sheet.
  Unsent text drafts and other pins are retained.
  Attachment preparation or in-flight upload blocks selection and reload until the user retries after completion.
  Exact backend 2.4.1 checks passed 23/23; 193 targeted UT and five asset IT passed. Complete-app first runs of 125/129,
  mobile 42/43 and desktop 30/31 remain recorded, with focused fixes and final two-version Tab/Shift+Tab checks passing 18/18.
  Physical phones, system keyboards and arbitrary large sessions have not been fully tested.
- `open-kimi-web tls setup` explicitly enables a stable local CA in the same OKW home used for normal startup.
  Custom certificates take priority. Daily startup reuses the root and renews the separate server certificate for address changes
  or impending expiry; damaged, missing or expired roots fail rather than silently replacing trust.
  `tls status` reports state/fingerprint; `tls disable` only cancels selection on future startup, without deleting certificates
  or revoking phone trust. These commands do not change device trust/network settings or start/restart services.
- The install panel provides only the validated public root, its fingerprint and Android import guidance.
  No private key is served.
  Users compare the downloaded certificate against the computer terminal's SHA-256 fingerprint, then personally import the CA
  in Android settings and reopen Chrome. A page on an untrusted connection cannot authenticate its own download.
  LAN and EasyTier addresses remain separate origins/logins/installations; one icon does not switch addresses automatically.
  Trusted TLS does not guarantee Android WebAPK support. The old r2 package has no local-CA commands or download guidance.
  CA-stage lint/typecheck/2634 UT/642 IT plus six existing conditional skips/pack and trusted HTTPS/WSS passed;
  exact 2.4.1 app UI checks passed 34 assertions. These are prior local checks, not r3 release CI or physical installation.
  First failures were retained. No user CLI upgrade or production restart is automatic.

## Recent-page, debug and PWA changes in 2.4.1-r2

These retained changes and the [r2 Release][release241r2-release] are historical, not current r3 acceptance.

- The enhanced exact 2.3.1/2.4.1 UI requests one turn for the main recent page without a cursor instead of ten.
  Response bodies, associated entities, history pages and WS semantics stay unchanged. Custom UIs and other versions
  keep their requests. Native Load earlier messages remains available; short pages do not guarantee automatic prefetch.
  Tool activity defaults to folded only when no preference exists; existing values are not migrated.
  Backend restore, associated entities, parsing and a huge single turn can still be slow; instant loading is not promised.
  Isolated low-bandwidth checks do not remove these limits.
- `kimi web --host --debug` and `open-kimi-web serve --lan --debug` enable sanitized OKW logs, with `--debug-log`
  retained as an alias. Only exact `OPEN_KIMI_WEB_DEBUG_LOG=1` enables the environment option.
  These Web options do not enable official debug endpoints. Logs omit content, credentials, raw IDs, paths, IPs and errors.
  They record server-side transfer phases, not browser DOM parsing, rendering or device display time.
  Logs still contain timing and traffic statistics; inspect them before sharing.
- The official enhanced mode includes a PWA manifest, install icons and desktop/mobile Install app entries.
  Installation needs trusted HTTPS and browser support; bypassing a certificate warning is not a trust guarantee.
  No service worker, offline conversation cache or credential-bearing install metadata is added.
  The service must remain reachable, and native login is still required when credentials are absent or expired.
  Custom `--web-dir` stays unchanged. Browser checks and simulated cases do not verify physical-phone
  or operating-system installation.

Updating files does not replace a running launcher. Restart and page refresh remain manual; production is not restarted
and the user's official CLI is not upgraded. The root README is shorter, with detailed commands in the launcher README.

## r9 streaming gzip and remaining boundaries

`packages/launcher/src/responseCompression.mjs` uses only Node zlib and stream, adding no runtime dependency.
It serves HTTP proxy responses, official/custom static files and injected resources. Compressible MIME types
negotiate gzip via Accept-Encoding when known length is at least 1024 bytes or the stream length is unknown.
Level 1 and `Z_SYNC_FLUSH` keep the transfer streaming; no whole-body compression buffer or session cache is added.
Vary is merged; transformed responses drop original Content-Length and encoding-related digest headers,
and valid strong ETags become weak. Pipeline preserves backpressure and cleans up on errors, cancellation and disconnects.
Identity preference, gzip q=0, existing encoding, HEAD, no-body statuses, Range/206, SSE and no-transform skip transcoding.
Payload, pagination, authorization and WS semantics remain intact.
Folding defaults/preferences, observers and themes do not change.
Custom `--web-dir` builds still receive no presentation injection, although eligible static responses can be compressed.

The exact official `2.1.1` main view already requests page_size=10, uses before_turn for history and keeps four resident sessions.
The problem is not downloading all history. The backend fully reduces agent history before paging and includes tasks and other
associated entities on each page; a single turn can also be large. Wire log size is not response size.
Official Remote Control negotiates gzip, whereas the local entry and r8 proxy send raw responses.
The isolated real-backend check passed 48 requests/147 assertions for recent pages, exclusive cursors and entity boundaries.
The complete official app using r9 source passed 10 samples/217 assertions plus 27 edge assertions, with no page errors.
Desktop Original checks used explicit folded tools, n=3 medians, 25 ms latency and 1 MiB/s.
Tool content became visible at 109 ms versus 2885 ms in r8; decoded response size stayed 1,340,243 bytes.
The gzip transfer was 11,710 bytes. Fictional, highly repetitive fixtures do not establish general compression gains,
actual Remote Control tunnel or user LAN performance. Trusted input was tested after content visibility,
not at its earliest availability.
Wheel pagination, zero-download resident switching and slow-B/fast-C stale-response protection passed; B was not aborted.
HTTP 500 triggered official automatic retry. Valid WS append, duplicate and reset, plus missing-sequence REST recovery passed;
the resumed subscribe_v2 used transcript_since.main=9. Raw HTTP integration separately verified upstream closure after client
 disconnect for gzip and identity; the browser race check is not cancellation proof. Representative images were reviewed,
not a full visual acceptance: the existing Original mobile top badge/subtitle contrast issue remains unchanged.

Windows passed lint, typecheck, 66 unit-test files/1146 tests, 13 integration-test files/154 tests and test:pack.
Unit line/branch coverage was 88.14%/80.76%; integration coverage was 87.98%/75.91%, with unchanged gates.
Review follow-ups cover conditional variant metadata, preset response headers, 205 framing and idle timeout after a gzip chunk.
Package smoke verified r9 version, the included compression module and live static/API calls.
Source-app acceptance is not package-browser acceptance; package-browser, PR/main CI and online verification
are separate checks. No CI or online-install result is inferred from local checks.
Shared expanded-tool render/layout still has 400–900 ms long tasks and is not fixed by this revision.
Gzip does not remove full-history reduction, JSON parsing or synchronous rendering. Physical phones, real home Wi-Fi
and production installation are unverified. After upgrading, restart the old launcher and refresh the page;
no session migration or official-cache clearing is needed.

## Retained r8 enhancements and historical acceptance

`r8` added current-session wire size beside the desktop main title and above an empty session, as well as below
mobile titles. Desktop and mobile share request state and the 10-second refresh timer. It includes agent wires,
not image attachments, and does not parse log contents. Only managed local mode is supported; unavailable size
is shown as `会话 —`. This is not a token context limit and does not replace official session state.

The mobile session sheet restores the official flat/grouped controls and each device view preference.
Grouped workspaces offer recent-session, workspace-name and desktop-saved display order; flat and in-group
sessions keep official update-time order. Existing pins require uniquely confirmed workspace identity.
Missing data or conflicting shortened paths disable desktop-saved order rather than guessing IDs.
CSS display order never moves Vue nodes; keyboard and screen-reader DOM order remains upstream order.
For r8, the complete official app passed the 42-case mobile appearance matrix and targeted pagination, collapse,
selection, persistence and breakpoint checks. This is historical isolated Chrome acceptance, not physical-phone testing.

Since `r8`, the launcher provides `update`, `update --check` and `update --help`; the `r7` package has no update command
and must first be upgraded manually. Updates identify the executing installation, not the current directory or default npm prefix.
Source updates require a clean official-repository main tracking origin/main, fast-forward and frozen-lockfile install.
Dirty, ahead, diverged or development branches are rejected without stash, reset or branch switching.
Recognized global/custom-prefix npm installs and simple local direct dependencies use the exact latest formal
GitHub Release tgz, retaining local production/development dependency type and updating the owner manifest/lock.
Temporary npx, links, workspaces, mixed package managers and ambiguous installations are rejected.
Updates do not change official Kimi, another installation, PATH, integration state, certificates, Web cache or sessions.
They are non-atomic: failures report the completed stage and recovery steps, without automatic rollback or restart.
Package-manager caches can change; local npm resolves the owner's dependency tree, not byte-identical unrelated packages.
Unconfirmed descendant termination retains the installation lock until the updater and descendants are confirmed stopped.
Isolated source/npm replacement with test tgz passed; Windows spaces, &, % paths and timeout/cancellation were checked.
Ubuntu CI passed real isolated source/npm replacement, npm Config/Pacote negative checks and POSIX TERM/process-group cleanup.
These checks did not update a production-user installation or install online Release assets for acceptance.

Historically, `r7` added pane-responsive desktop width, mobile session size and reliable missing message timestamps.
Its source passed lint, typecheck, 862 unit tests, 77 integration tests and test:pack before release.
It scopes container-query width rules to the main desktop pane, sharing the official reading-width variable
with the composer and synchronizing the conversation index. It retains the 760px baseline, gutters and scrollbar
compensation. The 3840px Nocturne fixture measured a 3536px pane and a net text column growing from 720px to
2121.59px, approximately 60%. Six before/after cases and real sidebar/panel/divider interactions passed 131
selected layout assertions. Mobile and a natively opened empty Side Chat kept identical geometry.
Missing main-message timestamps require official transcript time and exact message identity. Unknown history,
Side Chat, WS-only messages and responses over 1,048,576 characters are not enhanced.

`r5` keeps manual mappings and rates ahead of automatic defaults. Each model's original default catalog key
is preserved separately from manual mappings: the same key uses the updated price after refresh; if absent,
the last valid entry remains available with an old-price source label. `r4` cache recovery uses only known
built-in origins, never fuzzy suggestions for billing. The earlier `r4` refresh with 7,932 entries left
13 built-in models unpriced; a live public catalog with 7,926 entries was checked after the fix, and all
13 retained their original keys with updated rates. These checks did not access a user's actual local data.

In `2.1.1`, default `fs:read` reads only 1 MiB; a truncated PNG can still decode with an incomplete bottom.
The image guard uses the authenticated official `fs/{path}:download` endpoint for truncated base64 images.
Explicit partial reads and non-image requests retain upstream behavior. Downloads reject redirects and
validate image MIME, expected size and complete bytes, with a 32 MiB limit. Failures are explicit; the guard
never returns a partial image as a successful full preview. Page authorization, credentials and cancellation
remain intact; no image data, paths or tokens are logged or persisted.
The actual r6 tgz equivalent-image Chrome pixel matrix passed 115 assertions with 110 screenshots: opaque
2.69 MB, transparent 1.57 MB, over-10-MiB images, failures and Fit/Actual across all themes. Full RGBA and
normal transparency were correct. This pixel matrix is distinct from complete official-app acceptance.
Separately, the complete official `2.1.1` app dynamically imported the unpacked package's officialPresentation
resources. Four PNGs used native `.fp-image`, reading 1 MiB before downloading full opaque 3,148,932-byte and
transparent 1,833,306-byte files; bottom RGBA and native Fit-to-Actual-to-Fit passed.

The tab layer observes semantic click targets and adds temporary, non-intercepting Loading feedback.
It yields related same-origin transcript, file-read and category-list response delivery for a paint opportunity,
then returns control to native Loading. It does not modify the official bundle, use Vue private state,
copy official session/file state, replay clicks or replace content loaders. Rapid clicks keep only current
feedback; stale responses, errors, closing and navigation clean it up without taking over upstream generation.
The real official `2.1.1` app, with fictional API data, was checked in 14 desktop/mobile appearance groups:
56 network-path clicks reached a visible post-rAF task in 4.6–31.1 ms with native selection/route and spinner.
Slow B then fast C, category errors/retry and closing left no stale feedback or old-response overwrite.
Actual unpacked resources also passed complete-app checks in original desktop and Nocturne mobile: eight
clicks had 9.8–34.5 ms paint opportunities; slow B/fast C, failure and closing passed.
These measure paint opportunities, not operating-system display latency or physical-device acceptance.
About 2.1 MB of inline text still took 453.6 ms, and a cached 45-turn session took 152 ms; both remain blocking.
There is no public outer-layer hook to split upstream synchronous rendering, so not all tab stalls are fixed.
For the historical r6 release, lint, typecheck, 644 unit tests, 61 integration tests, test:pack and actual
package installation/startup passed; PR #22 CI was green. Physical devices and users' actual data were not tested.

The historical `@moonshot-ai/kimi-code@2.1.1` tag resolved to
[`f67e6398`](https://github.com/MoonshotAI/kimi-code/commit/f67e6398fb3210ad8ace970e2dfd5bcc984ed61f);
its integrity came from npm package metadata. Static inspection of the
published `dist-web` confirmed the title composer, archive selectors,
provider model rows (`.pmt-grid`), `prompts:steer`, and the empty-state logo.
The old `.empty-doodle` and `.empty-hint-text` elements are absent, so their
mobile overrides were removed. These are bundle observations, not live server
or browser interaction results.

An isolated `2.1.1` backend returned `server_version: 2.1.1`; the launcher
served that official page with the Side Chat guard before the official module.
Separate headless Chrome checks used fictional content with the official
`2.1.1` CSS to verify scroll behavior and unchanged initial layout across
content lengths, viewports, and affected themes. A real side agent turn was
not run in this isolated environment.

The historical `r4` mobile question checks used the complete `2.1.1` Web app with fictional
API and WebSocket responses. They covered the real `question` field, choices,
answer requests, height dragging and persistence, constrained viewports, and
seven appearances. These are isolated browser results, not physical phone or
real-session acceptance.

The `2.1.1` workspace store reads `kimi-web.workspace-sort` as `manual` or
`recent`. Its recent order uses session update times and workspace
`last_opened_at`; the default script selects `recent` only when this preference
has not been set, leaving an explicit manual choice intact.

The `2.1.1` Web bundle requests non-forced title generation after a turn and
uses `force: true` for manual regeneration. Default fork titles begin with
`Fork: `, but neither v1 session details nor the v2 session list exposes
`forkedFrom`. The presentation guard checks the current v1 title before the
automatic request and preserves it while that prefix remains. Manual title
changes and forced regeneration still use the official API. Requests made
outside Open Kimi Web, including direct CLI traffic, remain upstream behavior.

The `0.43.1` compatibility audit established that, during a running turn,
the regular `.send` control creates a queued prompt. Steering a specific new
prompt requires `POST /api/v1/sessions/{session_id}/prompts:steer` with its
`prompt_id`; `Ctrl+S` promotes the existing queue head. The `2.1.1` bundle
still contains the steer path, but that steer flow has not been checked through
a real-browser click-through or live server protocol validation.

In `2.1.1`, `SideChatPanel` watches a summary of the latest turn and assigns
`.sc-body.scrollTop = .sc-body.scrollHeight` after every streamed change while
the side agent is running. The local guard keeps tail following until the
reader scrolls away, then blocks only that bottom assignment on the Side Chat
body. Scrolling back to the bottom resumes following. Other scroll containers
and user-provided `--web-dir` builds are untouched.

By default the launcher resolves the web bundle version from the target server. If metadata is unavailable,
the 2.8.0 release line has used exact `2.8.0` since `2.8.0-r1`; the earlier `2.7.2-r4` uses `2.7.2`.
The selected frontend version drives compatibility injection.
`--web-version` / `OPEN_KIMI_WEB_VERSION` pins the official frontend version;
it does not pin or upgrade the backend. `--web-dir` / `OPEN_KIMI_WEB_DIR`
serves a prepared build without injecting the presentation layer or theme picker.

## Maintaining enhancements

Kimi Code `2.1.1` persists `usage.record` events with request usage, model alias,
and a millisecond timestamp. The four counters are `inputOther`, `inputCacheRead`,
`inputCacheCreation`, and `output`; total input includes all three input counters.
Durable `llm.request` records carry the model ID sent to the upstream API in `model`;
their `provider` field is a protocol, not a historical billing channel. Statistics
associate compatible request and usage records within each agent wire, accepting
only an unambiguous model ID. Missing or conflicting identities remain unresolved
and unpriced, with their token counts preserved. Unconfirmed records are displayed in separate alias-name groups:
matching names after a single supplier prefix can share a row without merging with confirmed IDs. Cost is an estimate.
Open Model prices to browse the public catalog model-first or supplier-first, and to save separate overrides for alias groups.
Without an explicit price, `-fast` uses 2.5 times the base rates and `-healthcare` uses the base rates, including tiers.
The existing session and transcript APIs do not preserve equivalent history
detail, so full statistics require the known local managed backend data directory.
External `--target` mode must not silently read a different local data source.

Forks copy source agent wire records and append a `forked` marker. Statistics
exclude inherited prefixes and retain physical usage from inactive branches.
Provider cache fields can be normalized to zero when unreported. Statistics and
price mappings use confirmed model IDs; multiple aliases for one ID are combined,
while an alias rebound to different IDs is separated. Old alias-keyed price settings
are not reinterpreted as ID mappings. Historical channels cannot be recovered from
the request protocol. Costs use current public or manually entered prices as API estimates.
Deleted, damaged, unrecorded, and unverified older wire formats may be incomplete.

Keep HTTPS and proxy behavior in the launcher, and keep presentation fixes
in `packages/launcher/src/mobile/`. When adopting another official version,
check the affected selectors and behaviors. Remove a local workaround when
the upstream version fixes the corresponding issue. Do not rebuild session
state management in DOM patches.

Observer-driven enhancements must converge after their own DOM writes. Assigning
the same `textContent` still emits a child-list mutation, so existing controls need
value guards. Keep a real MutationObserver regression with an in-callback stop guard;
a fake observer or an HTTP asset check does not establish browser-side convergence.

The presentation layer also provides five optional CSS atmosphere themes through
the official settings panel. Theme selection uses its own local browser storage
and root attribute; restoring the original appearance removes these overrides
without changing the official light/dark/system preference. Keep theme colors
on upstream semantic tokens where possible and check component selectors when
upgrading the official bundle.

The removed `--web-ui open` frontend is not a fallback. If an official bundle
cannot be loaded, restore access to its package or provide a prepared build.
The historical 0.32 source snapshot is not the active implementation.

## Historical protocol snapshots

`contracts/upstream/openapi.json` and `asyncapi.json` were captured from a real
upstream server at the older 0.41.0 baseline. `metadata.json` records their
origin and original checksums. They remain historical reference material;
the retired standalone-client contract tests and capture workflow no longer
run. The `0.43.1` archive, deletion, and steer behavior was checked separately,
but the full artifacts were not recaptured, so these snapshots do not claim
`0.43.1`, `2.0.2`, `2.1.1`, `2.3.1`, `2.4.1`, `2.5.2`, `2.6.0`, `2.6.1` or `2.7.2` coverage.

[r10-release]: https://github.com/WilliamLambertCN/open-kimi-web/releases/tag/v2.1.1-r10
[r2-release]: https://github.com/WilliamLambertCN/open-kimi-web/releases/tag/v2.3.1-r2
[release241r2-release]: https://github.com/WilliamLambertCN/open-kimi-web/releases/tag/v2.4.1-r2
[release241r3]: https://github.com/WilliamLambertCN/open-kimi-web/releases/tag/v2.4.1-r3
[current-release]: https://github.com/WilliamLambertCN/open-kimi-web/releases/tag/v2.11.0-r1
[official-252-changelog]:
  https://github.com/MoonshotAI/kimi-code/blob/1c142a007c10e881602690def96057c23a2baa12/apps/kimi-code/CHANGELOG.md
[official-231-release]: https://github.com/MoonshotAI/kimi-code/releases/tag/%40moonshot-ai/kimi-code%402.3.1
[official-changelog]: https://www.kimi.com/code/docs/en/kimi-code-cli/release-notes/changelog.html
[official-tower]: https://www.kimi.com/code/docs/en/kimi-code-cli/guides/tower.html
