/**
 * One frame of the synapse/spine run's clock — the DECISION the stage's loop
 * applies, kept pure so it can be walked in a test.
 *
 * ⚠ IT READS THE STATE AS IT IS AFTER THIS FRAME'S STEP (review 2026-12-11,
 * item 1). The loop used to test the end stamp against the run's `u` as React
 * last rendered it — still ≈0.99 on the very frame the run reached the end —
 * so the stamp was cleared the instant it was set and the "a finished run
 * goes back to new" reset (user, 2026-09-01) could never fire.
 */
export interface SynapseRunState {
  u: number | null
  playing: boolean
}

export interface SynapseRunTick {
  u: number | null
  playing: boolean
  /** Stage-clock stamp of the moment the run PLAYED to its end, or null. */
  endAt: number | null
  /** True when the end-hold has been waited out: the caller resets the run. */
  reset: boolean
}

export function tickSynapseRun(
  state: SynapseRunState,
  live: boolean,
  endAt: number | null,
  now: number,
  dtMs: number,
  screenMs: number,
  holdMs: number,
): SynapseRunTick {
  let { u, playing } = state
  if (live && playing && u !== null) {
    const next = u + dtMs / screenMs
    // Hold AT the end first, and stamp WHEN it ended on the stage's own clock.
    if (next >= 1) {
      u = 1
      playing = false
      endAt = now
    } else u = next
  }
  // Only a run that PLAYED to its end resets itself: a user parked at u = 1 by
  // the slider has no stamp, so is not yanked back to rest under their thumb.
  if (u !== 1) return { u, playing, endAt: null, reset: false }
  if (live && !playing && endAt !== null && now - endAt > holdMs) {
    return { u, playing, endAt: null, reset: true }
  }
  return { u, playing, endAt, reset: false }
}
