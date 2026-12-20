import Grid from "./Grid.ts";
import JsonHash from "./JsonHash.ts";
import JsonArray from "./JsonArray.ts";
import XML from "./XML.ts";
import UIKit from "./UIKit.ts";
import Spine from "./Spine.ts";
import type { SplitterClass } from "./Splitter.ts";

/** All available sheet splitter implementations, in display order. */
const list: SplitterClass[] = [Grid, JsonHash, JsonArray, XML, UIKit, Spine];

/**
 * Finds a splitter class by its type name.
 * @param type - The splitter type string (e.g., "Grid", "JSON (hash)").
 * @returns The splitter class, or null if not found.
 */
function getSplitterByType(type: string): SplitterClass | null {
  for (const item of list) {
    if (item.type === type) {
      return item;
    }
  }
  return null;
}

/** Per-checker sniffing state for order-safe detection. */
interface ICheckState {
  /** Any truthy answer seen from this checker. */
  matched: boolean;
  /** The current batch of answers is complete; no more calls are expected. */
  settled: boolean;
  /** Any answer seen at all. */
  called: boolean;
}

/**
 * Sniffs the data with every non-Grid checker and reports the matching
 * splitter through cb. Checks may answer synchronously or asynchronously
 * (lazy parsers), so answers are collected per checker and the earliest
 * matching checker in registry order wins: a later synchronous match is
 * buffered until every earlier checker has settled without a match. This
 * preserves the priority of the original synchronous loop for every input.
 * When nothing matches, cb is never called, as before.
 */
function getSplitterByData(data: string, cb?: ((splitter: SplitterClass) => void) | null): SplitterClass {
  const states: ICheckState[] = list.map(() => ({ matched: false, settled: false, called: false }));
  let fired = false;

  const fireIfDecided = (): void => {
    if (fired || !cb) return;

    for (let i = 0; i < list.length; i++) {
      if (list[i].type === Grid.type) continue;

      const state = states[i];

      // An earlier checker is still pending; it may match and outrank any
      // later matcher, so no decision yet.
      if (!state.settled) return;

      if (state.matched) {
        fired = true;
        const done = cb;
        cb = null;
        done(list[i]);
        return;
      }
    }
  };

  for (let i = 0; i < list.length; i++) {
    const item = list[i];

    if (item.type === Grid.type) continue;

    const state = states[i];

    item.check(data, (checked) => {
      if (checked) state.matched = true;
      state.called = true;

      // An answer after settlement starts a new batch; stay unsettled until
      // the batch ends (microtask) so all of its calls are collected.
      state.settled = false;
      queueMicrotask(() => {
        state.settled = true;
        fireIfDecided();
      });
    });

    // A checker that answered during this synchronous call has finished its
    // current batch; asynchronous checkers settle in their microtask.
    if (state.called) state.settled = true;
  }

  fireIfDecided();

  return getDefaultSplitter();
}

function getDefaultSplitter(): SplitterClass {
  return Grid;
}

export { getSplitterByType, getSplitterByData, getDefaultSplitter };
export default list;
