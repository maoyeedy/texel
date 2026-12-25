import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import type { IMessageBoxButton } from "./types.ts";

/** The kit's `Status`, which the linter cannot read from its .svelte file. */
export interface IStatus {
  text: string;
  kind?: "ok" | "warn" | "err";
  undo?: () => void;
  timeout?: number;
}

/** Auto-clear delay for errors in the status bar. */
const ERROR_CLEAR_MS = 4000;

/**
 * The one message of the status bar. "Packing..." stands in front of it while a pack runs and does not
 * replace it, so that the Undo of a step survives the repack that the step starts.
 */
export function createStatusSlot(onChange: (shown: IStatus | null) => void): { clear: () => void; dispose: () => void } {
  let message: IStatus | null = null;
  let packing: IStatus | null = null;
  const report = (): void => onChange(packing ?? message);

  const show = (next: IStatus | null): void => {
    message = next;
    report();
  };
  const onShowShader = (): void => {
    packing = { text: "Packing...", timeout: 0 };
    report();
  };
  const onHideShader = (): void => {
    packing = null;
    report();
  };
  // A question is answered in its dialog; only statements are repeated here.
  const onShowMessage = (content: unknown, buttons: Record<string, IMessageBoxButton> | null = null): void => {
    if (!buttons) show({ text: String(content), kind: "err", timeout: ERROR_CLEAR_MS });
  };

  Observer.on(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);
  Observer.on(GLOBAL_EVENT.SHOW_STATUS, show);

  return {
    clear: () => show(null),
    dispose: () => {
      Observer.off(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
      Observer.off(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
      Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);
      Observer.off(GLOBAL_EVENT.SHOW_STATUS, show);
    },
  };
}
