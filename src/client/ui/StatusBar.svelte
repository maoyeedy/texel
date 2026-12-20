<script lang="ts">
  import { onDestroy } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import type { IPackedSheetData, IImagesMap } from "./types.ts";

  /** Auto-clear delay for transient status bar messages. */
  const MESSAGE_CLEAR_MS = 4000;

  let imageCount = $state(0);
  let sheetWidth = $state(0);
  let sheetHeight = $state(0);
  let fillPercent = $state(0);

  let statusText = $state("Ready");
  let statusError = $state(false);
  let messageTimer: ReturnType<typeof setTimeout> | null = null;

  function setStatus(text: string, isError: boolean): void {
    statusText = text;
    statusError = isError;
  }

  function onImagesListChanged(images: IImagesMap): void {
    imageCount = Object.keys(images).length;

    if (imageCount === 0) {
      sheetWidth = 0;
      sheetHeight = 0;
      fillPercent = 0;
    }
  }

  function onPackComplete(sheets: IPackedSheetData[]): void {
    if (!sheets.length) {
      sheetWidth = 0;
      sheetHeight = 0;
      fillPercent = 0;
      return;
    }

    // Fill ratio aggregates used sprite area over total sheet area so
    // multi-sheet packs report a meaningful percentage. Dimensions come
    // from the first sheet.
    let usedArea = 0;
    let totalArea = 0;

    for (const sheet of sheets) {
      totalArea += sheet.buffer.width * sheet.buffer.height;

      for (const rect of sheet.data) {
        usedArea += rect.frame.w * rect.frame.h;
      }
    }

    sheetWidth = sheets[0].buffer.width;
    sheetHeight = sheets[0].buffer.height;
    fillPercent = totalArea > 0 ? Math.round((usedArea / totalArea) * 100) : 0;
  }

  function onShowShader(): void {
    setStatus("Packing...", false);
  }

  function onHideShader(): void {
    setStatus("Ready", false);
  }

  function onShowMessage(content: unknown): void {
    if (messageTimer !== null) {
      clearTimeout(messageTimer);
      messageTimer = null;
    }

    setStatus(String(content), true);

    messageTimer = setTimeout(() => {
      messageTimer = null;
      setStatus("Ready", false);
    }, MESSAGE_CLEAR_MS);
  }

  // Subscribe at component init so the bar hears events emitted while
  // sibling components mount, matching the layout subscription timing.
  Observer.on(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_CHANGED, onImagesListChanged);
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
    Observer.off(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
    Observer.off(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
    Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);

    if (messageTimer !== null) {
      clearTimeout(messageTimer);
      messageTimer = null;
    }
  });
</script>

<div class="statusbar">
  <div class="statusbar-stats">
    {#if imageCount > 0}
      <span>{imageCount} images</span>
      <span class="statusbar-sep">|</span>
      <span>{#if sheetWidth > 0}{sheetWidth}x{sheetHeight}{:else}-{/if}</span>
      <span class="statusbar-sep">|</span>
      <span>{fillPercent}% fill</span>
    {:else}
      <span>No images</span>
    {/if}
  </div>
  <div class={["statusbar-status", statusError ? "error" : ""]}>{statusText}</div>
</div>

<style>
  .statusbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--statusbar-height);
    padding: 0 var(--space-2);
    background: var(--toolbar-bg);
    border-top: var(--border-hairline) solid var(--toolbar-border);
    font-size: var(--font-size-small);
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .statusbar-stats {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .statusbar-status.error {
    color: var(--text-error);
  }
</style>
