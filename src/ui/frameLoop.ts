/**
 * A frame loop that can only be running ONCE.
 *
 * ⚠ WHY IT EXISTS (review 2026-12-11, item 5). The miniature's chain sweep
 * started a `requestAnimationFrame` loop and kept its handle in a ref, but
 * nothing cancelled it except unmounting the panel. Zooming in mid-sweep reset
 * the step to null — and the old loop put it straight back, so the whole-cell
 * sweep went on playing inside the axon or patch view; firing again mid-sweep
 * started a second loop beside the first, and the two fronts flickered.
 *
 * `start` stops whatever was running first; `stop` is safe to call any time.
 * The tick returns whether it wants another frame.
 */
export interface FrameLoop {
  start(tick: (ms: number) => boolean): void
  stop(): void
  readonly running: boolean
}

export function frameLoop(
  raf: (cb: (ms: number) => void) => number = (cb) => requestAnimationFrame(cb),
  caf: (handle: number) => void = (h) => cancelAnimationFrame(h),
): FrameLoop {
  let handle = 0
  const stop = () => {
    if (handle) caf(handle)
    handle = 0
  }
  return {
    start(tick) {
      stop()
      const step = (ms: number) => {
        handle = 0
        if (tick(ms)) handle = raf(step)
      }
      handle = raf(step)
    },
    stop,
    get running() {
      return handle !== 0
    },
  }
}
