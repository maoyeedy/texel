<script lang="ts">
  import { onDestroy } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import StatusMessage, { type Status } from "./kit/StatusMessage.svelte";
  import { isUndo } from "./kit/keys.ts";

  import { createStatusSlot } from "./statusSlot.ts";
  import { duplicateCount } from "./summary.ts";
  import { undoLast } from "./undoStack.ts";
  import type { IPackedSheetData, IImagesMap } from "./types.ts";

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

  function onKeyDown(e: KeyboardEvent): void {
    if (!isUndo(e) || e.defaultPrevented || document.querySelector("dialog[open], .k-scrim")) return;
    // Without this the browser undoes the typing of a field that is not focused.
    e.preventDefault();
    if (!e.repeat) undoLast();
  }

  // Set up at init, like the other subscriptions below.
  const slot = createStatusSlot((shown) => (message = shown));

  // Subscribe at component init so the bar hears events emitted while
  // sibling components mount, matching the layout subscription timing.
  Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onPackFailed);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
    Observer.off(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
    slot.dispose();
  });
</script>

<svelte:window onkeydown={onKeyDown} />

<footer class="k-statusbar">
  <span class="k-num u-counts">{imageCount > 0 ? counts : "No sprites"}</span>
  <StatusMessage {message} onclear={slot.clear} />
</footer>

<style>
  /* The message after the counts starts in the same place whatever they say. */
  .u-counts {
    min-width: 300px;
  }
</style>
