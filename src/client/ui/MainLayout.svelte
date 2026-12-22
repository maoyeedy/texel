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
  import PanelSplitter from "./PanelSplitter.svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import type { IMessageBoxButton, IMessageBoxDescriptor } from "./types.ts";

  let messageDesc = $state<IMessageBoxDescriptor | null>(null);
  let shader = $state(false);
  let editCustomExporter = $state(false);
  let sheetSplitter = $state(false);

  // Panel widths (px), persisted to localStorage
  let assetsWidth = $state(280);
  let inspectorWidth = $state(320);

  // Load persisted panel widths
  const storedAssets = localStorage.getItem("texel-assets-width");
  const storedInspector = localStorage.getItem("texel-inspector-width");
  if (storedAssets) assetsWidth = parseInt(storedAssets, 10) || 280;
  if (storedInspector) inspectorWidth = parseInt(storedInspector, 10) || 320;

  function showMessage(content: unknown, buttons: Record<string, IMessageBoxButton> | null = null): void {
    if (messageDesc) return;
    messageDesc = { content: content, buttons: buttons };
  }

  function closeMessage(): void {
    messageDesc = null;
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

  function onAssetsResize(deltaX: number): void {
    const next = Math.max(200, Math.min(500, assetsWidth + deltaX));
    assetsWidth = next;
    localStorage.setItem("texel-assets-width", String(next));
  }

  function onInspectorResize(deltaX: number): void {
    const next = Math.max(280, Math.min(450, inspectorWidth - deltaX));
    inspectorWidth = next;
    localStorage.setItem("texel-inspector-width", String(next));
  }

  // Subscribe at component init so the layout hears events emitted while
  // child components mount, matching the React constructor timing.
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, showMessage);
  Observer.on(GLOBAL_EVENT.SHOW_SHADER, showShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, hideShader);
  Observer.on(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER, showEditCustomExporter);
  Observer.on(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER, hideEditCustomExporter);
  Observer.on(GLOBAL_EVENT.SHOW_SHEET_SPLITTER, showSheetSplitter);
  Observer.on(GLOBAL_EVENT.HIDE_SHEET_SPLITTER, hideSheetSplitter);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, showMessage);
    Observer.off(GLOBAL_EVENT.SHOW_SHADER, showShader);
    Observer.off(GLOBAL_EVENT.HIDE_SHADER, hideShader);
    Observer.off(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER, showEditCustomExporter);
    Observer.off(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER, hideEditCustomExporter);
    Observer.off(GLOBAL_EVENT.SHOW_SHEET_SPLITTER, showSheetSplitter);
    Observer.off(GLOBAL_EVENT.HIDE_SHEET_SPLITTER, hideSheetSplitter);
  });
</script>

<div class="app-shell">
  <Toolbar />
  <div class="app-body">
    <div class="panel-assets" style="width: {assetsWidth}px">
      <ImagesList />
    </div>
    <PanelSplitter onResize={onAssetsResize} />
    <div class="panel-preview">
      <PackResults />
    </div>
    <PanelSplitter onResize={onInspectorResize} />
    <div class="panel-inspector" style="width: {inspectorWidth}px">
      <PackProperties />
    </div>
  </div>
  <StatusBar />
</div>

<OldBrowserBlocker />
{#if editCustomExporter}
  <EditCustomExporter />
{/if}
{#if sheetSplitter}
  <SheetSplitter />
{/if}
{#if shader}
  <ProcessingShader />
{/if}
{#if messageDesc}
  <MessageBox
    content={messageDesc.content}
    buttons={messageDesc.buttons}
    closeCallback={closeMessage}
  />
{/if}

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--window-bg);
  }

  .app-body {
    display: flex;
    flex: 1;
    overflow: hidden;
    min-height: 0;
  }

  .panel-assets {
    flex-shrink: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-width: 200px;
    max-width: 500px;
  }

  .panel-preview {
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-width: 0;
    background: var(--pane-bg);
  }

  .panel-inspector {
    flex-shrink: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-width: 280px;
    max-width: 450px;
  }

  /* Responsive: stack vertically below 768px */
  @media (max-width: 768px) {
    .app-body {
      flex-direction: column;
    }

    .panel-assets {
      width: 100% !important;
      max-width: none;
      max-height: 200px;
    }

    .panel-inspector {
      width: 100% !important;
      max-width: none;
      max-height: 300px;
    }

    .panel-preview {
      min-height: 200px;
    }

    /* Hide splitters on mobile */
    .app-body :global(.panel-splitter) {
      display: none;
    }
  }
</style>
