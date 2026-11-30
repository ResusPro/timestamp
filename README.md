# Timestamp Logger PWA v1.4.0-rc2

Release candidate for existing personal-device testing with backend v1.4.0-rc1 (production deployment 19). Not yet validated for wider clinical rollout.

## Changes
- Dedicated write-once PHEA button with a 60-second activation countdown, 45-second warning, and recurring 45-minute ROC reminders.
- Sweeping countdown fill, shared event-time anchor and centred idle buttons.
- Protected patient-contact timer and Clear confirmation, including stale-snapshot protection.
- Clear shows an in-app confirmation tied to the current episode. Cancel leaves the shared job open.
- A standalone voice note of “rocuronium” or “ROC” records a dose and restarts the 45-minute countdown. Longer notes mentioning rocuronium require confirmation. The countdown is green above 15 minutes, amber down to 5 minutes and red for the final 5 minutes.
- Select a callsign from the button above the timeline. It persists through Clear and reloads. Selecting it fetches shared state without logging a timestamp.
- One team member presses Mobile to start the shared episode. With no callsign assigned, Mobile opens the callsign picker and starts the job on selection if the chosen team is idle. If it already has an active episode, the device joins it. Other assigned devices pick up the job on the next foreground poll (15 seconds) or on focus. A confirmed active episode is required before logging other events.
- A team change requires a confirmed idle current team, an empty pending queue and no unresolved Clear or draft note. Mobile requires a live state check. Events on an already-loaded episode can still queue offline.
- Approved organisation directory and independent, restricted organisation output files returned by the backend. No master workbook fallback.
- Online-first app navigation with an offline shell, without deleting local event storage.

## Validation and limitations
Run the synthetic frontend checks with `node --test tests/callsign.test.mjs` (Node 22+). They use a simulated backend and synthetic data.

Previous candidates were tested with synthetic data and the backend organisation migration was verified. Re-test this combined candidate on the installed PWA and paired watch before clinical reliance. Browser background alerts are not guaranteed. Ordinary opaque uploads are not definitive acknowledgements; unconfirmed events may need reconciliation. Pending Clear blocks new local jobs until confirmed. Organisation output refresh is periodic; priority refresh on Clear is outstanding. Full PWA/Wear OS API authentication, native watch updates and cross-device validation remain outstanding.

Keep pending timestamps intact when updating: close and reopen the installed PWA online when no job is active. Do not clear browser site storage or uninstall to force an update.

## Earlier development history

Historical notes below describe earlier development candidates, not the current release.

## v1.3.0-rc1 — callsign selection at Mobile

- MAGPAS callers choose HM66, M33, CC01 or Personal at the first Mobile event of a new episode.
- HM66/M33 map to legacy team keys Helimed66/Medic33, preserving old-device compatibility.
- User setup retains organisation, optional operator/device name and an editable personal callsign.
- Team selection is persisted with the episode; Mobile cannot be tapped again to overwrite the first accepted timestamp.
- This release candidate also requires the paired backend v1.3.0-rc1 and watch/Garmin updates. Do not deploy PWA first on production teams.

## v1.1.6 — team-wide PWA sync repair (22 November 2026)

- Never cache cross-origin Google Apps Script episode GET responses in the service worker; stale cached responses previously could leave the other phone behind.
- Treat existing `organisation + user` backend key as `organisation + team callsign` for backward compatibility. Suggested teams: `Helimed66`, `Medic33`.
- Optional operator/device metadata remains separate and is included in POST for future audit support.
- Switch team safely without mixing local completion indicators; preserve queued events from previous team.
- Pull from backend every 15 seconds in foreground and immediately when the app regains focus.
- Ignore a poll from the old team that completes after team switch; distinguish empty upload queue from confirmed server acceptance.
- Still requires the backend and watch to implement canonical team identity and write-once milestones; this PWA patch is not the entire cross-device fix.

## v1.1.5 — client-side duplicate milestone protection (22 November 2026)

- Repeated taps on timeline milestones or named interventions (except ROSC) no longer enqueue, rewrite, or add a second event from this PWA.
- Original local timestamp survives accidental taps and the scene timer is not restarted.
- Already-recorded buttons show the recorded time and give an informative status/haptic response if tapped again.
- Drugs, voice notes, manual notes, and ROSC remain repeatable.
- On a shared-state pull, preserve the earliest known single-occurrence timestamp within the same episode, and reset old completions when the server session ID changes.
- IMPORTANT: Pixel Watch/Garmin apps and the Google Apps Script backend are maintained separately and must implement the same policy. This PWA fix alone does NOT block repeat submissions from those devices or a second client; the backend must reject duplicate write-once events by job/session ID atomically.

## Previous v1.1.4 changes

## Changes

- Aligns with operational meaning of **Clear**:
  - clear from job
  - available for next patient
  - episode remains available in Output
- Clear now resets active local UI and timer.
- Backend `CLEAR` closes active episode state.
- Next Mobile / With Patient starts a fresh session.
- Mark/Generic removed.
- Sync status remains in Local Timeline.
- Output remains a small header link.

## Deploy

Replace GitHub Pages files:

- index.html
- manifest.json
- service-worker.js
- icons

Then hard refresh / clear PWA cache if needed.



## QRID candidate

The MagphAARS QRID integration adds an Airway QRID display and standalone handoff, and an immutable Intubation milestone. Requires the QRID backend rc4 candidate before enabling QR generation. Shared QR payload and exact modules are cached per episode for offline reopening. Clear/new-session/team changes invalidate the old display; a same-session QR conflict is quarantined.

The backend and watch source candidates are not deployed by this PWA change. Run `node --test tests/callsign.test.mjs` for the existing team/ROC regressions and new QR equality/restart/Clear/conflict cases.
