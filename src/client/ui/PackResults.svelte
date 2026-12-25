<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import APP, { type IPackFailure } from "../APP.ts";
  import { exportFileNames } from "../exporters/fileNames.ts";
  import Tabs from "./kit/Tabs.svelte";
  import { panelProps } from "./kit/tabs.ts";
  import { cutText } from "./kit/cutText.ts";
  import { textureBacks } from "./textureBacks.ts";
  import { nextView, zoomStep, ZOOM_MAX, ZOOM_MIN, type IView } from "./zoom.ts";
  import { fillPercent } from "./summary.ts";
  import Swatches from "./Swatches.svelte";
  import TextureView from "./TextureView.svelte";
  import SpritesPlayer from "./SpritesPlayer.svelte";
  import StageNotice from "./StageNotice.svelte";
  import type { IPackedSheetData } from "./types.ts";

  const previewTabs = [
    { id: "preview", label: "Preview" },
    { id: "animations", label: "Animations" },
  ];

  /** Height of a sheet's caption with its gap, as the styles below draw it. */
  const CAPTION = 16 + 4;
  /** Room a caption needs under a sheet narrower than itself. */
  const CAPTIONED_WIDTH = 220;

  let packResult = $state.raw<IPackedSheetData[] | null>(null);
  let failure = $state.raw<IPackFailure | null>(null);
  let textureBack = $state(textureBacks[0]!.id);
  let displayOutline = $state(false);
  // The selection is kept here: the player is built only when its tab opens.
  let selectedImages = $state.raw<string[]>([]);
  let tab = $state("preview");
  let extrude = $state(0);
  let fileNames = $state.raw<string[]>([]);

  // The preview and the animation each keep their own zoom.
  let sheetZoom = $state({ fit: true, value: 1, shown: 1 });
  let animZoom = $state({ fit: true, value: 1, shown: 1 });
  let zoom = $derived(tab === "preview" ? sheetZoom : animZoom);
  let empty = $derived(!packResult?.length);

  let stageRef: HTMLDivElement;
  let animRef = $state<HTMLDivElement>();
  // Each tab has its own room: the atlas must not refit for the player's.
  let box = $state({ width: 0, height: 0 });
  let sheetBox = $state.raw({ width: 0, height: 0 });
  let gap = $state(0);
  let columns = $state(1);
  let fitted = $state(false);
  let animFitted = $state(false);
  /** Counts the clicks on Fit: each one chooses the view again. */
  let fits = $state(0);
  let fitsDone = 0;
  /** The atlas view to keep over repacks; null lets the next one choose again. */
  let view: IView | null = null;

  function onImagesSelected(data: string[]): void {
    selectedImages = data;
  }

  function nameSheets(): void {
    const options = APP.i?.packOptions;
    if (!options?.exporter || !packResult) return;
    fileNames = exportFileNames(options.textureName as string, options.textureFormat as string, options.exporter.fileExt, packResult.length).images;
  }

  function onPackComplete(data: IPackedSheetData[]): void {
    packResult = data;
    failure = null;
    extrude = APP.i?.packOptions.extrude ?? 0;
    nameSheets();
  }

  // The last good atlas stays, marked as out of date.
  function onPackFailed(next: IPackFailure): void {
    failure = next;
  }

  function onSelectImages(): void {
    tab = "preview";
  }

  function clearSelection(): void {
    Observer.emit(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, null);
  }

  function onStageKeydown(e: KeyboardEvent): void {
    if (e.key === "Escape") clearSelection();
  }

  function setZoom(value: number): void {
    const target = tab === "preview" ? sheetZoom : animZoom;
    target.fit = false;
    target.value = value;
  }

  // Fit is left by picking a zoom.
  function fit(): void {
    zoom.fit = true;
    if (tab === "preview") fits++;
  }

  function onWheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;
    setZoom(zoomStep(zoom.shown, event.deltaY < 0 ? 1 : -1));
    event.preventDefault();
    event.stopPropagation();
  }

  function measure(): void {
    const stage = tab === "preview" ? stageRef : animRef;
    if (!stage?.clientWidth) return;
    const sheets = stage.querySelector<HTMLElement>(".u-sheets");
    const style = getComputedStyle(sheets ?? stage.querySelector(".u-anim") ?? stage);
    gap = parseFloat(style.columnGap) || 0;
    const room = {
      width: stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      height: stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
    };
    if (tab !== "preview") box = room;
    else if (room.width !== sheetBox.width || room.height !== sheetBox.height) {
      // A resized window or pane may refit.
      view = null;
      sheetBox = room;
    }
  }

  $effect(() => {
    void tab;
    void packResult;
    void tick().then(measure);
  });

  $effect(() => {
    const picked = sheetZoom.fit ? null : sheetZoom.value;
    if (!packResult?.length || fits !== fitsDone) view = null;
    fitsDone = fits;
    if (!packResult?.length || sheetBox.width <= 0) {
      if (picked !== null) sheetZoom.shown = picked;
      return;
    }
    const sheets = packResult.map((sheet) => sheet.buffer);
    // The caption's height is taken also by one sheet, so that a second one moves nothing.
    view = nextView(view, sheets, sheetBox, { gap, caption: CAPTION, minWidth: sheets.length > 1 ? CAPTIONED_WIDTH : 0 }, picked);
    sheetZoom.shown = view.zoom;
    columns = view.columns;
    fitted = view.fitted === true;
  });

  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
  Observer.on(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, nameSheets);
  Observer.on(GLOBAL_EVENT.SELECT_IMAGES, onSelectImages);
  Observer.on(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
    Observer.off(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
    Observer.off(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, nameSheets);
    Observer.off(GLOBAL_EVENT.SELECT_IMAGES, onSelectImages);
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);
  });

  onMount(() => {
    const sizes = new ResizeObserver(measure);
    const stages = [stageRef, animRef!];
    for (const stage of stages) {
      stage.addEventListener("wheel", onWheel, { passive: false });
      sizes.observe(stage);
    }
    return () => {
      sizes.disconnect();
      for (const stage of stages) stage.removeEventListener("wheel", onWheel);
    };
  });
</script>

<section class="k-pane u-pane-preview" style:position="relative" aria-label="Atlas preview">
  <div class="k-panebar">
    <Tabs name="preview" label="Preview mode" tabs={previewTabs} selected={tab} onselect={(id) => (tab = id)} />
  </div>

  <!-- Both tabs show the last good pack, so both say that it is out of date. -->
  {#if failure}
    <StageNotice {failure} stale={!empty} onfixed={() => (tab === "preview" ? stageRef : animRef)?.focus()} />
  {/if}

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
  <div bind:this={stageRef} class="k-scroll u-stage" {...panelProps("preview", "preview", tab)} tabindex="0" onclick={clearSelection} onkeydown={onStageKeydown}>
    {#if packResult?.length}
      <div class={["u-sheets", failure && "is-stale"]} style:grid-template-columns="repeat({columns}, max-content)">
        {#each packResult as item, ix (ix)}
          <div class="u-sheet" style:min-width={packResult.length > 1 ? `${Math.min(CAPTIONED_WIDTH, sheetBox.width)}px` : undefined}>
            <div class={["k-note", "k-num", "u-caption", packResult.length === 1 && "is-unused"]}>
              {#key fileNames[ix]}<span class="u-file" {@attach cutText(fileNames[ix] ?? "")}>{fileNames[ix]}</span>{/key}<span>, {item.buffer.width}x{item.buffer.height}, {fillPercent([item])}% full</span>
            </div>
            <TextureView data={item} scale={sheetZoom.shown} {textureBack} {selectedImages} {displayOutline} {extrude} />
          </div>
        {/each}
      </div>
    {:else if !failure}
      <div class="k-empty"><p class="k-note">Add sprites to see the packed atlas</p></div>
    {/if}
  </div>
  <!-- Stays built between tabs, so that play, speed and zoom are kept. -->
  <SpritesPlayer bind:stage={animRef} {tab} data={packResult} stale={!!failure} selected={selectedImages} {textureBack} {box} zoom={animZoom} onshown={(value, isFit) => {
    animZoom.shown = value;
    animFitted = isFit;
  }} />

  <div class="k-toolbar is-bottom u-display" role="toolbar" aria-label="Preview display">
    <Swatches value={textureBack} onchange={(value) => (textureBack = value)} />
    <span class="k-sep" aria-hidden="true"></span>
    <label class="k-option"><input type="checkbox" class="k-check" bind:checked={displayOutline} />Outlines</label>
    <span class="k-spacer"></span>
    <input
      type="range"
      class="u-range"
      aria-label="Zoom"
      aria-valuetext="{Math.round(zoom.shown * 100)}%"
      min={ZOOM_MIN * 100}
      max={ZOOM_MAX * 100}
      step="25"
      value={Math.round(zoom.shown * 100)}
      disabled={empty}
      oninput={(e) => setZoom(Number(e.currentTarget.value) / 100)}
    />
    <button type="button" class="k-btn is-ghost k-num u-percent" title="Switch between 100% and 200% zoom" disabled={empty} onclick={() => setZoom(zoom.shown === 1 ? 2 : 1)}
      >{Math.round(zoom.shown * 100)}%</button
    >
    <button type="button" class="k-btn is-ghost" title="Fit everything in view" aria-pressed={!empty && (tab === "preview" ? fitted : animFitted)} disabled={empty} onclick={fit}>Fit</button>
  </div>
</section>

<style>
  .u-stage {
    background: var(--surface-sunken);
  }

  .u-sheets {
    /* From the top left, so that the first sheet's corner stays when the sheets change. */
    display: grid;
    align-content: start;
    justify-content: start;
    align-items: start;
    justify-items: start;
    gap: var(--space-md);
    width: fit-content;
    min-width: 100%;
    min-height: 100%;
    padding: var(--space-md);
  }

  .u-sheets.is-stale {
    opacity: 0.35;
    filter: grayscale(0.7);
  }

  .u-caption.is-unused {
    visibility: hidden;
  }

  /* The caption takes the sheet's width and never widens it. */
  .u-caption {
    display: flex;
    width: 0;
    min-width: 100%;
    height: 16px;
    margin-bottom: var(--space-xs);
    white-space: pre;
  }

  .u-file {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
  }

  .u-percent {
    width: 46px;
  }

  .u-display {
    container-type: inline-size;
  }

  /* The pane is at its narrowest in a small window: the row closes up and the slider gets shorter. */
  @container (max-width: 340px) {
    .u-display > :global(*) {
      margin-inline: calc(-1 * var(--space-2xs));
    }

    .u-display > .k-sep {
      display: none;
    }

    .u-display input[type="range"] {
      width: 26px;
    }

    .u-percent {
      width: 36px;
      padding-inline: 0;
    }
  }
</style>
