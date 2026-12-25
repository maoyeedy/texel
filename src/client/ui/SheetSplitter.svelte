<script lang="ts">
  import { onMount } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import splitters, { getDefaultSplitter, getSplitterByData, getSplitterByType } from "../splitters/index.ts";
  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import { Downloader } from "../platform/index.ts";
  import type { IExportFile, ISplitItem } from "../types.ts";

  import InspectorField from "./InspectorField.svelte";
  import Swatches from "./Swatches.svelte";
  import { textureBacks } from "./textureBacks.ts";
  import Dialog from "./kit/Dialog.svelte";
  import Select from "./kit/Select.svelte";

  const step = 0.1;

  let splitter = $state(getDefaultSplitter());
  let textureBack = $state(textureBacks[0].id);
  let scale = $state(1);

  // Imperative-only fields ported from React instance fields; never read by the template.
  let texture: HTMLImageElement | null = null;
  let data: string | null = null;
  let frames: ISplitItem[] | null = null;
  let textureName = "";
  let dataName = $state("");
  let shownTextureName = $state("");
  let frameCount = $state(0);
  let holdTrim = false;

  const buffer: HTMLCanvasElement = document.createElement("canvas");

  // DOM refs, assigned by bind:this at mount (definite assignment).
  let rangeEl!: HTMLInputElement;
  let wheelEl!: HTMLDivElement;
  let textureInput!: HTMLInputElement;
  let dataInput!: HTMLInputElement;
  let viewEl!: HTMLCanvasElement;
  let widthEl!: HTMLInputElement;
  let heightEl!: HTMLInputElement;
  let paddingEl!: HTMLInputElement;

  function handleWheel(event: WheelEvent): boolean | undefined {
    if (!event.ctrlKey) return;

    let value = scale;
    if (event.deltaY >= 0) {
      if (scale > 0.1) {
        value = Number((scale - step).toPrecision(2));
        scale = value;
        updateTextureScale(value);
      }
    } else {
      if (scale < 2.0) {
        value = Number((scale + step).toPrecision(2));
        scale = value;
        updateTextureScale(value);
      }
    }

    // update range component
    rangeEl.value = String(value);

    event.preventDefault();
    event.stopPropagation();
    return false;
  }

  function doSplit(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

    if (!frames || !frames.length) {
      Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Sprites not found. Probably, atlas format is incorrect.");

      return;
    }

    const ctx = buffer.getContext("2d")!;
    const files: IExportFile[] = [];

    for (const item of frames) {
      const trimmed = item.trimmed ? holdTrim : false;

      buffer.width = holdTrim && trimmed ? item.spriteSourceSize.w : item.sourceSize.w;
      buffer.height = holdTrim && trimmed ? item.spriteSourceSize.h : item.sourceSize.h;

      ctx.clearRect(0, 0, buffer.width, buffer.height);

      if (item.rotated) {
        ctx.save();

        ctx.translate(item.spriteSourceSize.x + item.spriteSourceSize.w / 2, item.spriteSourceSize.y + item.spriteSourceSize.h / 2);
        ctx.rotate(splitter.inverseRotation ? Math.PI / 2 : -Math.PI / 2);

        const dx = trimmed ? item.spriteSourceSize.y - item.spriteSourceSize.h / 2 : -item.spriteSourceSize.h / 2;
        const dy = trimmed ? -(item.spriteSourceSize.x + item.spriteSourceSize.w / 2) : -item.spriteSourceSize.w / 2;

        ctx.drawImage(texture!, item.frame.x, item.frame.y, item.frame.h, item.frame.w, dx, dy, item.spriteSourceSize.h, item.spriteSourceSize.w);

        ctx.restore();
      } else {
        const dx = trimmed ? 0 : item.spriteSourceSize.x;
        const dy = trimmed ? 0 : item.spriteSourceSize.y;

        ctx.drawImage(texture!, item.frame.x, item.frame.y, item.frame.w, item.frame.h, dx, dy, item.spriteSourceSize.w, item.spriteSourceSize.h);
      }

      let ext = item.name.split(".").pop()!.toLowerCase();
      if (!ext) {
        ext = "png";
        item.name += "." + ext;
      }

      let base64 = buffer.toDataURL(ext === "png" ? "image/png" : "image/jpeg");
      base64 = base64.split(",").pop()!;

      files.push({
        name: item.name,
        content: base64,
        // The original passes the base64 string itself as the flag;
        // Downloader coerces it with !!.
        base64: base64 as unknown as boolean,
      });
    }

    Downloader.run(files, `${textureName.replace(/\.[^.]+$/, "")}.zip`);

    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }

  function selectTexture(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files!.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new LocalImagesLoader();
      loader.load(input.files!, null, (loaded) => {
        const keys = Object.keys(loaded);
        if (!keys.length) {
          Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
          return;
        }

        textureName = keys[0];

        texture = loaded[textureName];
        shownTextureName = textureName;

        updateView();

        Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
      });
    }
  }

  function updateTexture(): void {
    const canvas = viewEl;

    if (texture) {
      canvas.width = texture.width;
      canvas.height = texture.height;
      canvas.style.display = "";

      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(texture, 0, 0);

      updateTextureScale();
    } else {
      canvas.style.display = "none";
    }
  }

  function selectDataFile(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files!.length) {
      const item = input.files![0];

      const reader = new FileReader();
      reader.onload = () => {
        // The original reuses one variable across string/array types;
        // atob coerces the leftover array via String(array) == join(",").
        const result = reader.result as string;
        const parts = result.split(",");
        parts.shift();
        const content = atob(parts.join(","));

        data = content;

        dataName = item.name;
        getSplitterByData(data!, (sniffed) => {
          splitter = sniffed;
          updateView();
        });
      };

      reader.readAsDataURL(item);
    }
  }

  function updateFrames(): void {
    if (!texture) return;

    splitter.split(
      data!,
      {
        textureWidth: texture.width,
        textureHeight: texture.height,
        width: Number(widthEl.value) * 1 || 32,
        height: Number(heightEl.value) * 1 || 32,
        padding: Number(paddingEl.value) * 1 || 0,
      },
      (result) => {
        if (result) {
          frames = result;
          frameCount = result.length;

          const canvas = viewEl;
          const ctx = canvas.getContext("2d")!;

          for (const item of frames) {
            const frame = item.frame;

            let w = frame.w,
              h = frame.h;
            if (item.rotated) {
              w = frame.h;
              h = frame.w;
            }

            ctx.strokeStyle = "#00F";
            ctx.fillStyle = "rgba(0,0,255,0.25)";
            ctx.lineWidth = 1;

            ctx.beginPath();
            ctx.fillRect(frame.x, frame.y, w, h);
            ctx.rect(frame.x, frame.y, w, h);
            ctx.moveTo(frame.x, frame.y);
            ctx.lineTo(frame.x + w, frame.y + h);
            ctx.stroke();
          }
        }
      },
    );
  }

  function updateView(): void {
    updateTexture();
    updateFrames();
  }

  function changeSplitter(type: string): void {
    splitter = getSplitterByType(type)!;
    updateView();
  }

  function updateTextureScale(val: number = scale): void {
    if (texture) {
      const w = Math.floor(texture.width * val);
      const h = Math.floor(texture.height * val);

      const canvas = viewEl;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
  }

  function changeScale(e: Event): void {
    const input = e.target as HTMLInputElement;
    const val = Number(input.value);
    scale = val;
    updateTextureScale(val);
  }

  function close(): void {
    Observer.emit(GLOBAL_EVENT.HIDE_SHEET_SPLITTER);
  }

  onMount(() => {
    updateTexture();
    wheelEl.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      wheelEl.removeEventListener("wheel", handleWheel);
    };
  });
</script>

<Dialog open title="Split Sheet" class="u-split-dialog" cancelLabel="Close" onclose={close}>
  <div class="u-files">
    <button type="button" class="k-btn" onclick={() => textureInput.click()}>Texture...</button>
    <span class="k-note u-name" title={shownTextureName}>{shownTextureName}</span>
    <button type="button" class="k-btn" onclick={() => dataInput.click()}>Data File...</button>
    <span class="k-note u-name" title={dataName}>{dataName}</span>
  </div>

  <div class="u-main">
    <div bind:this={wheelEl} class="k-scroll u-view">
      <canvas bind:this={viewEl} class={textureBack}></canvas>
    </div>
    <div class="u-side">
      <InspectorField label="Format" title="Atlas data format">
        <Select label="Format" options={splitters.map((node) => ({ value: node.type, label: node.type }))} value={splitter.type} onchange={changeSplitter} />
      </InspectorField>
      <InspectorField label="Hold Trim" title="Keep trimmed sprite size" id="split-hold-trim">
        <input id="split-hold-trim" type="checkbox" class="k-check" onchange={(e) => (holdTrim = e.currentTarget.checked)} />
      </InspectorField>
      <div class="u-grid" hidden={splitter.type !== "Grid"}>
        <InspectorField label="Cell Width" title="Grid cell width" id="split-width">
          <input id="split-width" type="number" class="k-input" value="64" bind:this={widthEl} oninput={updateView} />
        </InspectorField>
        <InspectorField label="Cell Height" title="Grid cell height" id="split-height">
          <input id="split-height" type="number" class="k-input" value="64" bind:this={heightEl} oninput={updateView} />
        </InspectorField>
        <InspectorField label="Padding" title="Grid cell padding" id="split-padding">
          <input id="split-padding" type="number" class="k-input" value="0" bind:this={paddingEl} oninput={updateView} />
        </InspectorField>
      </div>
    </div>
  </div>

  {#snippet actions()}
    <input type="file" hidden bind:this={textureInput} accept="image/png,image/jpg,image/jpeg,image/gif" onchange={selectTexture} />
    <input type="file" hidden bind:this={dataInput} onchange={selectDataFile} />
    <Swatches value={textureBack} onchange={(value) => (textureBack = value)} />
    <label class="k-note" for="split-scale">Scale</label>
    <input type="range" id="split-scale" class="u-range" min="0.1" max="2" step="0.1" value="1" bind:this={rangeEl} oninput={changeScale} />
    <span class="k-spacer"></span>
    <button type="button" class="k-btn is-primary u-save" title="Save the frames as separate images in a ZIP" onclick={doSplit}>{frameCount ? `Save ${frameCount} PNGs` : "Save PNGs"}</button>
  {/snippet}
</Dialog>

<style>
  :global(dialog.u-split-dialog) {
    width: min(820px, 96vw);
    height: min(690px, 90vh);
  }

  :global(dialog.u-split-dialog > .k-dialog-body) {
    flex: 1 1 0;
  }

  /* Room for four digits, so that the frame count moves nothing. */
  .u-save {
    width: 128px;
  }

  .u-files {
    display: flex;
    align-items: center;
    gap: var(--space-md);
  }

  .u-name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .u-main {
    display: flex;
    flex: 1 0 280px;
    gap: var(--space-lg);
    min-height: 0;
  }

  .u-view {
    flex: 1 1 0;
    min-width: 0;
    padding: var(--space-md);
    background: var(--surface-sunken);
  }

  .u-view canvas {
    display: block;
    border: 1px solid var(--divider-strong);
    image-rendering: pixelated;
  }

  .u-side,
  .u-grid {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .u-side {
    flex: none;
    width: 260px;
  }
</style>
