<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import Tabs from "./kit/Tabs.svelte";
  import { panelProps } from "./kit/tabs.ts";
  import { textureBacks } from "./textureBacks.ts";
  import Swatches from "./Swatches.svelte";
  import TextureView from "./TextureView.svelte";
  import SpritesPlayer from "./SpritesPlayer.svelte";
  import type { IPackedSheetData } from "./types.ts";

  const step = 0.1;

  const previewTabs = [
    { id: "preview", label: "Preview" },
    { id: "animations", label: "Animations" },
  ];

  let packResult = $state<IPackedSheetData[] | null>(null);
  let textureBack = $state(textureBacks[0].id);
  let displayOutline = $state(false);
  let selectedImages = $state<string[]>([]);
  let playerVisible = $state(false);
  let scale = $state(1);
  let tab = $derived(playerVisible ? "animations" : "preview");

  let rangeRef: HTMLInputElement;
  let wheelRef: HTMLDivElement;

  function onImagesSelected(data: string[]): void {
    selectedImages = data;
  }

  function updatePackResult(data: IPackedSheetData[]): void {
    packResult = data;
  }

  function clearSelection(): void {
    if (playerVisible) return;

    Observer.emit(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, null);
  }

  function onContainerKeydown(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      clearSelection();
    }
  }

  function handleWheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;

    let value = scale;
    if (event.deltaY >= 0) {
      if (scale > 0.1) {
        value = Number((scale - step).toPrecision(2));
        if (value < 0.1) {
          value = 0.1;
        }
        scale = value;
      }
    } else {
      if (scale < 2) {
        value = Number((scale + step).toPrecision(2));
        scale = value;
      }
    }

    // update range component
    rangeRef.value = String(value);

    event.preventDefault();
    event.stopPropagation();
  }

  function changeOutlines(e: Event): void {
    displayOutline = (e.target as HTMLInputElement).checked;
  }

  function changeScale(e: Event): void {
    scale = Number((e.target as HTMLInputElement).value);
  }

  function onTabChange(id: string): void {
    playerVisible = id === "animations";
  }

  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, updatePackResult);
  Observer.on(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.PACK_COMPLETE, updatePackResult);
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);
  });

  onMount(() => {
    wheelRef.addEventListener("wheel", handleWheel, { passive: false });
    return () => wheelRef.removeEventListener("wheel", handleWheel);
  });
</script>

<section class="k-pane u-pane-preview" aria-label="Atlas preview">
  <div class="k-panebar">
    <Tabs name="preview" label="Preview mode" tabs={previewTabs} selected={tab} onselect={onTabChange} />
  </div>

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
  <div bind:this={wheelRef} class="k-scroll u-stage" {...panelProps("preview", "preview", tab)} tabindex="0" onclick={clearSelection} onkeydown={onContainerKeydown}>
    {#if packResult && packResult.length}
      {#if !playerVisible}
        <div class="u-sheets">
          {#each packResult as item, ix (ix)}
            <TextureView data={item} {scale} {textureBack} {selectedImages} {displayOutline} />
          {/each}
        </div>
      {/if}
    {:else}
      <div class="k-empty"><p class="k-note">Add sprites to see the packed atlas</p></div>
    {/if}
  </div>
  <div class="k-scroll u-stage" {...panelProps("preview", "animations", tab)}>
    {#if playerVisible}
      <SpritesPlayer data={packResult} start={playerVisible} {textureBack} />
    {/if}
  </div>

  <div class="k-toolbar is-bottom u-display" role="toolbar" aria-label="Preview display">
    <Swatches value={textureBack} onchange={(value) => (textureBack = value)} />
    <span class="k-sep" aria-hidden="true"></span>
    <label class="k-option"><input type="checkbox" class="k-check" onchange={changeOutlines} />Outlines</label>
    <span class="k-spacer"></span>
    <label class="k-note u-scale" for="result-view-scale">Scale</label>
    <input bind:this={rangeRef} type="range" id="result-view-scale" class="u-range" aria-label="Scale" min="0.1" max="2" step="0.1" value="1" oninput={changeScale} />
  </div>
</section>

<style>
  .u-display {
    container-type: inline-size;
  }

  /* The pane is at its narrowest in a small window: the slider names itself by its place. */
  @container (max-width: 340px) {
    .u-scale {
      display: none;
    }

    .u-display input[type="range"] {
      width: 56px;
    }
  }

  .u-stage {
    background: var(--surface-sunken);
  }

  .u-sheets {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: var(--space-md);
    padding: var(--space-md);
  }
</style>
