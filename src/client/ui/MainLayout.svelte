<script lang="ts">
  import { onDestroy } from "svelte";

  import Toolbar from "./Toolbar.svelte";
  import StatusBar from "./StatusBar.svelte";
  import ImagesList from "./ImagesList.svelte";
  import PackProperties from "./PackProperties.svelte";
  import PackResults from "./PackResults.svelte";
  import MessageBox from "./MessageBox.svelte";
  import ProcessingShader from "./ProcessingShader.svelte";
  import OldBrowserBlocker from "./OldBrowserBlocker.svelte";
  import EditCustomExporter from "./EditCustomExporter.svelte";
  import SheetSplitter from "./SheetSplitter.svelte";
  import Splitter from "./kit/Splitter.svelte";
  import { ASSETS, INSPECTOR, PREVIEW_MIN, dragPane, paneWidths, type IPaneWidths } from "./paneWidths.ts";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { createMessageQueue } from "./messageQueue.ts";
  import type { IMessageBoxDescriptor } from "./types.ts";

  let messageDesc = $state.raw<IMessageBoxDescriptor | null>(null);
  let shader = $state(false);
  let editCustomExporter = $state(false);
  let sheetSplitter = $state(false);

  const stored = (pane: typeof ASSETS): number => Math.max(pane.min, Math.min(pane.max, Number(localStorage.getItem(pane.key)) || pane.initial));

  // The stored pane widths, saved by the splitters. A narrow window changes only what is shown.
  let widths = $state.raw({ assets: stored(ASSETS), inspector: stored(INSPECTOR) });
  // The window's width until the row is measured, so that the first paint already fits.
  let rowWidth = $state(document.documentElement.clientWidth);
  // The row's padding is on both sides.
  let shown = $derived(paneWidths(widths, rowWidth - 12));

  function drag(pane: keyof IPaneWidths, by: "user" | "fit", width: number): void {
    if (by !== "user") return;
    const next = dragPane(widths, pane, width, rowWidth - 12).stored;
    // The splitter saves its own pane only; a drag can also have narrowed the other one.
    if (pane === "assets" && next.inspector !== widths.inspector) localStorage.setItem(INSPECTOR.key, String(next.inspector));
    widths = next;
  }

  function showShader(): void {
    shader = true;
  }

  function hideShader(): void {
    shader = false;
  }

  function showEditCustomExporter(): void {
    editCustomExporter = true;
  }

  function hideEditCustomExporter(): void {
    editCustomExporter = false;
  }

  function showSheetSplitter(): void {
    sheetSplitter = true;
  }

  function hideSheetSplitter(): void {
    sheetSplitter = false;
  }

  // Subscribe at component init so the layout hears events emitted while
  // child components mount, matching the React constructor timing.
  const messages = createMessageQueue((current) => (messageDesc = current));
  Observer.on(GLOBAL_EVENT.SHOW_SHADER, showShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, hideShader);
  Observer.on(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER, showEditCustomExporter);
  Observer.on(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER, hideEditCustomExporter);
  Observer.on(GLOBAL_EVENT.SHOW_SHEET_SPLITTER, showSheetSplitter);
  Observer.on(GLOBAL_EVENT.HIDE_SHEET_SPLITTER, hideSheetSplitter);

  onDestroy(() => {
    messages.dispose();
    Observer.off(GLOBAL_EVENT.SHOW_SHADER, showShader);
    Observer.off(GLOBAL_EVENT.HIDE_SHADER, hideShader);
    Observer.off(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER, showEditCustomExporter);
    Observer.off(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER, hideEditCustomExporter);
    Observer.off(GLOBAL_EVENT.SHOW_SHEET_SPLITTER, showSheetSplitter);
    Observer.off(GLOBAL_EVENT.HIDE_SHEET_SPLITTER, hideSheetSplitter);
  });
</script>

<div class="k-app">
  <Toolbar />
  <main class="k-workspace" bind:clientWidth={rowWidth}>
    <section class="k-pane u-pane-sprites" aria-label="Sprites" style:width="{shown.assets}px">
      <ImagesList />
    </section>
    <Splitter
      label="Resize Sprites pane"
      side="left"
      value={shown.assets}
      onchange={(_, by, width) => drag("assets", by, width)}
      min={ASSETS.min}
      max={ASSETS.max}
      initial={ASSETS.initial}
      rest={PREVIEW_MIN + 8 + INSPECTOR.min}
      storageKey={ASSETS.key}
    />
    <PackResults />
    <Splitter
      label="Resize Inspector pane"
      side="right"
      value={shown.inspector}
      onchange={(_, by, width) => drag("inspector", by, width)}
      min={INSPECTOR.min}
      max={INSPECTOR.max}
      initial={INSPECTOR.initial}
      rest={PREVIEW_MIN + 8 + ASSETS.min}
      storageKey={INSPECTOR.key}
    />
    <section class="k-pane u-pane-inspector" aria-label="Inspector" style:width="{shown.inspector}px">
      <PackProperties />
    </section>
  </main>
  <StatusBar />
</div>

<OldBrowserBlocker />
{#if editCustomExporter}
  <EditCustomExporter />
{/if}
{#if sheetSplitter}
  <SheetSplitter />
{/if}
<!-- After the other dialogs, so that it opens on top of them. -->
<MessageBox message={messageDesc} closeCallback={messages.close} />
{#if shader}
  <ProcessingShader />
{/if}
