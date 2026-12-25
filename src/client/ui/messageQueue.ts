import { Observer, GLOBAL_EVENT, PACK_ERROR } from "../Observer.ts";
import type { IMessageBoxButton, IMessageBoxDescriptor } from "./types.ts";

/**
 * Turns SHOW_MESSAGE events into one dialog at a time and reports the one to
 * show, or null. Messages that arrive while one is open wait, so no question is lost.
 * A packing error describes only the latest pack: the next result replaces or removes it.
 */
export function createMessageQueue(onChange: (current: IMessageBoxDescriptor | null) => void): { close: () => void; dispose: () => void } {
  let queue: IMessageBoxDescriptor[] = [];

  function show(content: unknown, buttons: Record<string, IMessageBoxButton> | null = null, source?: string, title?: string): void {
    const message = { content: content, buttons: buttons, packError: source === PACK_ERROR, title: title };
    const stale = message.packError ? queue.findIndex((shown) => shown.packError) : -1;
    if (stale >= 0) {
      queue[stale] = message;
    } else if (buttons || !queue.some((shown) => shown.content === content)) {
      queue.push(message);
    }
    onChange(queue[0] ?? null);
  }

  function dropPackError(): void {
    queue = queue.filter((shown) => !shown.packError);
    onChange(queue[0] ?? null);
  }

  function close(): void {
    queue.shift();
    onChange(queue[0] ?? null);
  }

  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, show);
  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, dropPackError);

  function dispose(): void {
    Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, show);
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, dropPackError);
  }

  return { close, dispose };
}
