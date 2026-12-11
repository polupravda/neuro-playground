import { describe, expect, it } from 'vitest'
import { frameLoop } from './frameLoop'
import panelSource from './NeuronMapPanel.tsx?raw'

/** A hand-cranked requestAnimationFrame: `frame(ms)` runs what is queued. */
function fakeRaf() {
  let next = 1
  let queue = new Map<number, (ms: number) => void>()
  return {
    raf: (cb: (ms: number) => void) => {
      queue.set(next, cb)
      return next++
    },
    caf: (h: number) => void queue.delete(h),
    frame(ms: number) {
      const due = queue
      queue = new Map()
      for (const cb of due.values()) cb(ms)
    },
    get pending() {
      return queue.size
    },
  }
}

describe('review item 5 — the miniature runs one sweep, and it can be stopped', () => {
  it('A5: starting again replaces the running loop instead of adding a second', () => {
    const f = fakeRaf()
    const loop = frameLoop(f.raf, f.caf)
    const writes: string[] = []
    loop.start(() => (writes.push('old'), true))
    f.frame(0)
    loop.start(() => (writes.push('new'), true))
    f.frame(16)
    f.frame(32)
    // Two loops would write 'old' and 'new' on the same frame — two fronts.
    expect(writes).toEqual(['old', 'new', 'new'])
    expect(f.pending).toBe(1)
  })

  it('A5: stop means no further frame writes anything', () => {
    const f = fakeRaf()
    const loop = frameLoop(f.raf, f.caf)
    let writes = 0
    loop.start(() => (writes++, true))
    f.frame(0)
    loop.stop()
    f.frame(16)
    f.frame(32)
    expect(writes).toBe(1)
    expect(loop.running).toBe(false)
  })

  it('A5: a tick that is done ends the loop by itself', () => {
    const f = fakeRaf()
    const loop = frameLoop(f.raf, f.caf)
    let n = 0
    loop.start(() => ++n < 3)
    for (let k = 0; k < 6; k++) f.frame(k * 16)
    expect(n).toBe(3)
    expect(loop.running).toBe(false)
  })

  it('A5: the map panel stops the sweep before it clears the step, and starts it through the loop', () => {
    // The wiring, because the loop above protects nothing the panel bypasses.
    const reset = panelSource.indexOf('chainSweepRef.current.stop()')
    const cleared = panelSource.indexOf('setChainStep(null)')
    expect(reset).toBeGreaterThan(-1)
    expect(reset).toBeLessThan(cleared)
    expect(panelSource).toContain('chainSweepRef.current.start(')
    expect(panelSource).not.toMatch(/chainFrameRef/)
  })
})
