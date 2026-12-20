<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import TabStrip from "./TabStrip.svelte";
  import TextureView from "./TextureView.svelte";
  import SpritesPlayer from "./SpritesPlayer.svelte";
  import type { IPackedSheetData } from "./types.ts";

  const textureBackColors: string[] = ["grid-back", "white-back", "pink-back", "black-back"];
  const textureBackLabels: Record<string, string> = {
    "grid-back": "Grid",
    "white-back": "White",
    "pink-back": "Pink",
    "black-back": "Black",
  };
  const step = 0.1;

  const previewTabs = [
    { id: "preview", label: "Preview" },
    { id: "animations", label: "Animations" },
  ];

  let packResult = $state<IPackedSheetData[] | null>(null);
  let textureBack = $state(textureBackColors[0]);
  let displayOutline = $state(false);
  let selectedImages = $state<string[]>([]);
  let playerVisible = $state(false);
  let scale = $state(1);

  let rangeRef: HTMLInputElement;
  let wheelRef: HTMLDivElement;

  function onImagesSelected(data: string[]): void {
    selectedImages = data;
  }

  function updatePackResult(data: IPackedSheetData[]): void {
    packResult = data;
  }

  function setBack(e: MouseEvent): void {
    const classNames = (e.target as HTMLElement).className.split(" ");
    for (const name of classNames) {
      if (textureBackColors.indexOf(name) >= 0) {
        textureBack = name;
        return;
      }
    }
  }

  function clearSelection(): void {
    if (playerVisible) return;

    Observer.emit(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, null);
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

  function toggleSpritesPlayer(): void {
    playerVisible = !playerVisible;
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

<div class="results-view">
  <TabStrip tabs={previewTabs} activeId={playerVisible ? "animations" : "preview"} onTabChange={onTabChange} />

  <div bind:this={wheelRef} class="results-view-container" onclick={clearSelection}>
    <div class={playerVisible ? "block-hidden" : "block-visible"}>
      {#if packResult && packResult.length}
        {#each packResult as item, ix (ix)}
          <TextureView data={item} {scale} {textureBack} {selectedImages} {displayOutline} />
        {/each}
      {:else}
        <div class="empty-state">Add images to see the packed result</div>
      {/if}
    </div>
    <div class={!playerVisible ? "block-hidden" : "block-visible"}>
      <SpritesPlayer data={packResult} start={playerVisible} {textureBack} />
    </div>
  </div>

  <div class="results-view-footer">
    {#each textureBackColors as name (name)}
      <button
        type="button"
        class={"swatch " + name + (textureBack === name ? " selected" : "")}
        aria-label={"Background " + textureBackLabels[name]}
        onclick={setBack}
      ></button>
    {/each}
    <label class="footer-label" for="result-view-outline">Outlines</label>
    <input type="checkbox" id="result-view-outline" class="footer-checkbox" onchange={changeOutlines} />
    <label class="footer-label" for="result-view-scale">Scale</label>
    <input bind:this={rangeRef} type="range" id="result-view-scale" class="footer-range" min="0.1" max="2" step="0.1" value="1" oninput={changeScale} />
    <div class="footer-spacer"></div>
    <button type="button" class="footer-button" onclick={toggleSpritesPlayer}>Animations</button>
  </div>
</div>

<style>
  .results-view {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--pane-bg);
  }

  .results-view-container {
    flex: 1;
    min-height: 0;
    overflow: auto;
    background: var(--pane-bg);
    padding: var(--space-2);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-content: flex-start;
  }

  .block-hidden {
    display: none;
  }

  /* Let the wrapped views become direct flex items of the container so the
     container gap applies between them. */
  .block-visible {
    display: contents;
  }

  .empty-state {
    width: 100%;
    padding: var(--space-4) var(--space-2);
    text-align: center;
    color: var(--text-muted);
  }

  .results-view-footer {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
    height: var(--toolbar-height);
    padding: 0 var(--space-2);
    background: var(--toolbar-bg);
    border-top: var(--border-hairline) solid var(--toolbar-border);
  }

  .swatch {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    padding: 0;
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    cursor: pointer;
  }

  .swatch.selected {
    border: 2px solid var(--input-focus-border);
  }

  .grid-back {
    background-image: url("static/images/grid.png");
  }

  .white-back {
    background: #ffffff;
  }

  .pink-back {
    background: #ff00ff;
  }

  .black-back {
    background: #000000;
  }

  .footer-label {
    color: var(--text-label);
    font-size: var(--font-size-body);
    white-space: nowrap;
  }

  .footer-checkbox {
    accent-color: var(--input-focus-border);
  }

  .footer-range {
    accent-color: var(--input-focus-border);
    width: 80px;
  }

  .footer-spacer {
    flex: 1;
  }

  .footer-button {
    height: var(--button-height-mini);
    padding: 2px 8px;
    background: var(--button-bg);
    color: var(--button-text);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    white-space: nowrap;
    cursor: pointer;
  }

  .footer-button:hover {
    background: var(--button-hover);
  }
</style>
