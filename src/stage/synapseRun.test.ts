import { describe, expect, it } from 'vitest'
import { tickSynapseRun } from './synapseRun'
import { SYNAPSE_END_HOLD_MS } from './synapseScene'
import stageSource from './NeuronStage.tsx?raw'

const SCREEN = 1000
const DT = 16

/** Walk the loop frame by frame, as the stage does, feeding each tick's result
 *  back in as the next frame's state — the store's FRESH state. */
function walk(frames: number, start: { u: number | null; playing: boolean }) {
  let state = start
  let endAt: number | null = null
  let now = 0
  for (let k = 0; k < frames; k++) {
    now += DT
    const t = tickSynapseRun(state, true, endAt, now, DT, SCREEN, SYNAPSE_END_HOLD_MS)
    endAt = t.endAt
    if (t.reset) return { reset: true, at: now, state }
    state = { u: t.u, playing: t.playing }
  }
  return { reset: false, at: now, state }
}

describe('review item 1 — a finished run goes back to new', () => {
  it('A1: a run played to its end resets itself once the hold is waited out', () => {
    const frames = Math.ceil((SCREEN + SYNAPSE_END_HOLD_MS) / DT) + 10
    const r = walk(frames, { u: 0, playing: true })
    expect(r.reset).toBe(true)
    // …and not before the hold: ending at ~SCREEN, resetting after the hold.
    expect(r.at).toBeGreaterThan(SCREEN + SYNAPSE_END_HOLD_MS)
    expect(r.at).toBeLessThan(SCREEN + SYNAPSE_END_HOLD_MS + 4 * DT)
  })

  it('A1: the end stamp survives the frame that set it', () => {
    // The bug: the stamp was tested against the PREVIOUS u (≈0.99) and wiped.
    const t = tickSynapseRun({ u: 0.999, playing: true }, true, null, 5000, DT, SCREEN, SYNAPSE_END_HOLD_MS)
    expect(t).toEqual({ u: 1, playing: false, endAt: 5000, reset: false })
  })

  it('A1: a user parked at the end by the slider is never yanked back', () => {
    const r = walk(Math.ceil((SYNAPSE_END_HOLD_MS * 3) / DT), { u: 1, playing: false })
    expect(r.reset).toBe(false)
    expect(r.state.u).toBe(1)
  })

  it('A1: the stage asks the decision about the store’s fresh state', () => {
    expect(stageSource).toContain('tickSynapseRun(')
    expect(stageSource).toMatch(/const fresh = useSynapseStore\.getState\(\)/)
    expect(stageSource).not.toMatch(/if \(syn\.u !== 1\) synEndAtRef\.current = null/)
  })
})

describe('review item 2 — the transmitter reaches the scene', () => {
  it('A2: the animation loop reads the pulse from the store, not from a frozen render', () => {
    // The loop is built once; a value closed over at mount is 0 for ever.
    expect(stageSource).toMatch(
      /transmitterAtRef\.current === null &&\s*useMembraneStore\.getState\(\)\.transmitterPulse > 0/,
    )
    expect(stageSource).not.toMatch(/transmitterAtRef\.current === null && transmitterPulse > 0/)
  })
})

describe('review item 3 — leaving the spine puts the run away', () => {
  it('A3: the reset effect watches BOTH places', () => {
    expect(stageSource).toMatch(
      /if \(!atSynapse && !atSpine\) useSynapseStore\.getState\(\)\.reset\(\)\s*\}, \[atSynapse, atSpine\]\)/,
    )
  })
})
