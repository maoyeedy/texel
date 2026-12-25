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

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { createMessageQueue } from "./messageQueue.ts";
  import type { IMessageBoxDescriptor } from "./types.ts";

  let messageDesc = $state.raw<IMessageBoxDescriptor | null>(null);
  let shader = $state(false);
  let editCustomExporter = $state(false);
  let sheetSplitter = $state(false);

  // Pane widths (px), persisted to localStorage by the splitters.
  const ASSETS = { key: "texel-assets-width", initial: 328, min: 150, max: 420 };
  const INSPECTOR = { key: "texel-inspector-width", initial: 312, min: 214, max: 460 };
  /** What the preview between them keeps, with the two splitters. */
  const PREVIEW_MIN = 280 + 8;

  const stored = (pane: typeof ASSETS): number => Math.max(pane.min, Math.min(pane.max, Number(localStorage.getItem(pane.key)) || pane.initial));

  let assetsWidth = $state(stored(ASSETS));
  let inspectorWidth = $state(stored(INSPECTOR));
  // What a narrow window left of each pane: the splitters start from what is on screen.
  let assetsShown = $state(0);
  let inspectorShown = $state(0);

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
  <main class="k-workspace">
    <section class="k-pane u-pane-sprites" aria-label="Sprites" style:width="{assetsWidth}px" bind:offsetWidth={assetsShown}>
      <ImagesList />
    </section>
    <Splitter
      label="Resize Sprites pane"
      side="left"
      value={assetsShown || assetsWidth}
      onchange={(size) => (assetsWidth = size)}
      min={ASSETS.min}
      max={ASSETS.max}
      initial={ASSETS.initial}
      rest={PREVIEW_MIN + INSPECTOR.min}
      storageKey={ASSETS.key}
    />
    <PackResults />
    <Splitter
      label="Resize Inspector pane"
      side="right"
      value={inspectorShown || inspectorWidth}
      onchange={(size) => (inspectorWidth = size)}
      min={INSPECTOR.min}
      max={INSPECTOR.max}
      initial={INSPECTOR.initial}
      rest={PREVIEW_MIN + ASSETS.min}
      storageKey={INSPECTOR.key}
    />
    <section class="k-pane u-pane-inspector" aria-label="Inspector" style:width="{inspectorWidth}px" bind:offsetWidth={inspectorShown}>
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
