import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import type { IMessageBoxButton, IMessageBoxDescriptor } from "./types.ts";

/**
 * Turns SHOW_MESSAGE events into one dialog at a time and reports the one to
 * show, or null. Messages that arrive while one is open wait, so no question is lost.
 */
export function createMessageQueue(onChange: (current: IMessageBoxDescriptor | null) => void): { close: () => void; dispose: () => void } {
  const queue: IMessageBoxDescriptor[] = [];

  function show(content: unknown, buttons: Record<string, IMessageBoxButton> | null = null, title?: string): void {
    if (buttons || !queue.some((shown) => shown.content === content)) queue.push({ content: content, buttons: buttons, title: title });
    onChange(queue[0] ?? null);
  }

  function close(): void {
    queue.shift();
    onChange(queue[0] ?? null);
  }

  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, show);

  function dispose(): void {
    Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, show);
  }

  return { close, dispose };
}
