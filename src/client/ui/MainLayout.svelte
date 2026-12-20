<script lang="ts">
  import { onDestroy } from "svelte";

  import ImagesList from "./ImagesList.svelte";
  import MainHeader from "./MainHeader.svelte";
  import PackProperties from "./PackProperties.svelte";
  import PackResults from "./PackResults.svelte";
  import MessageBox from "./MessageBox.svelte";
  import ProcessingShader from "./ProcessingShader.svelte";
  import OldBrowserBlocker from "./OldBrowserBlocker.svelte";
  import EditCustomExporter from "./EditCustomExporter.svelte";
  import SheetSplitter from "./SheetSplitter.svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import type { IMessageBoxButton, IMessageBoxDescriptor } from "./types.ts";

  let messageDesc = $state<IMessageBoxDescriptor | null>(null);
  let shader = $state(false);
  let editCustomExporter = $state(false);
  let sheetSplitter = $state(false);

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

<div class="main-wrapper">
  <MainHeader /><div class="main-layout border-color-gray">
    <ImagesList /><PackProperties /><PackResults /><OldBrowserBlocker />{#if editCustomExporter}
      <EditCustomExporter />
    {/if}{#if sheetSplitter}
      <SheetSplitter />
    {/if}{#if shader}
      <ProcessingShader />
    {/if}{#if messageDesc}<MessageBox
      content={messageDesc.content}
      buttons={messageDesc.buttons}
      closeCallback={closeMessage}
    />{/if}
  </div>
</div>
