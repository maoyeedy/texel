<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import TextureView from "./TextureView.svelte";
  import SpritesPlayer from "./SpritesPlayer.svelte";
  import type { IPackedSheetData } from "./types.ts";

  const textureBackColors: string[] = ["grid-back", "white-back", "pink-back", "black-back"];
  const step = 0.1;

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

<div class="results-view border-color-gray">
  <div class="results-view-wrapper">
    <div bind:this={wheelRef} class="results-view-container back-white" onclick={clearSelection}>
      <div class={playerVisible ? "block-hidden" : "block-visible"}>
        {#if packResult}
          {#each packResult as item, ix (ix)}
            <TextureView data={item} {scale} {textureBack} {selectedImages} {displayOutline} />
          {/each}
        {/if}
      </div>
      <div class={!playerVisible ? "block-hidden" : "block-visible"}>
        <SpritesPlayer data={packResult} start={playerVisible} {textureBack} />
      </div>
    </div>

    <div class="results-view-footer back-white border-color-gray">
      <hr />

      <table>
        <tbody>
          <tr>
            {#each textureBackColors as name (name)}
              <td>
                <div class={"btn-back-color " + name + (textureBack === name ? " selected" : "")} onclick={setBack}>&nbsp;</div>
              </td>
            {/each}
            <td>Outlines:</td>
            <td><input type="checkbox" id="result-view-outline" onchange={changeOutlines} /></td>
            <td>Scale:</td>
            <td><input bind:this={rangeRef} type="range" min="0.1" max="2" step="0.1" value="1" oninput={changeScale} /></td>
            <td><div class="btn back-800 border-color-gray color-white" onclick={toggleSpritesPlayer}>Animations</div></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
