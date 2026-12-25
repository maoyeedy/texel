<script lang="ts">
  import { onDestroy } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import StatusMessage, { type Status } from "./kit/StatusMessage.svelte";

  import { duplicateCount } from "./summary.ts";
  import type { IMessageBoxButton, IPackedSheetData, IImagesMap } from "./types.ts";

  /** Auto-clear delay for transient status bar messages. */
  const MESSAGE_CLEAR_MS = 4000;

  let imageCount = $state(0);
  let sheetCount = $state(0);
  let duplicates = $state(0);
  let message = $state.raw<Status | null>(null);

  function onImagesListChanged(images: IImagesMap): void {
    imageCount = Object.keys(images).length;
  }

  function onPackComplete(sheets: IPackedSheetData[]): void {
    sheetCount = sheets.length;
    duplicates = duplicateCount(sheets);
  }

  // The counts of an earlier pack no longer describe the list.
  function onPackFailed(): void {
    sheetCount = 0;
    duplicates = 0;
  }

  let counts = $derived(
    [
      `${imageCount} ${imageCount === 1 ? "sprite" : "sprites"}`,
      sheetCount > 1 && `${sheetCount} sheets`,
      duplicates > 0 && `${duplicates} ${duplicates === 1 ? "duplicate" : "duplicates"}`,
    ]
      .filter(Boolean)
      .join(", "),
  );

  function onShowShader(): void {
    message = { text: "Packing...", timeout: 0 };
  }

  function onHideShader(): void {
    message = null;
  }

  // A question is answered in its dialog; only statements are repeated here.
  function onShowMessage(content: unknown, buttons: Record<string, IMessageBoxButton> | null = null): void {
    if (!buttons) message = { text: String(content), kind: "err", timeout: MESSAGE_CLEAR_MS };
  }

  // Subscribe at component init so the bar hears events emitted while
  // sibling components mount, matching the layout subscription timing.
  Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
  Observer.on(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
    Observer.off(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
    Observer.off(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
    Observer.off(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
    Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);
  });
</script>

<footer class="k-statusbar">
  <span class="k-num u-counts">{imageCount > 0 ? counts : "No sprites"}</span>
  <StatusMessage {message} onclear={() => (message = null)} />
</footer>

<style>
  /* The message after the counts starts in the same place whatever they say. */
  .u-counts {
    min-width: 300px;
  }
</style>
