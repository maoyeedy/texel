<script lang="ts">
  import { onMount } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import splitters, { getDefaultSplitter, getSplitterByData, getSplitterByType } from "../splitters/index.ts";
  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import { Downloader } from "../platform/index.ts";
  import type { IExportFile, ISplitItem } from "../types.ts";

  import InspectorField from "./InspectorField.svelte";

  const textureBackColors: string[] = ["grid-back", "white-back", "pink-back", "black-back"];
  const step = 0.1;

  let splitter = $state(getDefaultSplitter());
  let textureBack = $state(textureBackColors[0]);
  let scale = $state(1);

  // Imperative-only fields ported from React instance fields; never read by the template.
  let texture: HTMLImageElement | null = null;
  let data: string | null = null;
  let frames: ISplitItem[] | null = null;
  let textureName = "";
  let dataName = "";

  const buffer: HTMLCanvasElement = document.createElement("canvas");

  // DOM refs, assigned by bind:this at mount (definite assignment).
  let rangeEl!: HTMLInputElement;
  let wheelEl!: HTMLDivElement;
  let textureNameEl!: HTMLDivElement;
  let dataFileNameEl!: HTMLDivElement;
  let viewEl!: HTMLCanvasElement;
  let holdTrimEl!: HTMLInputElement;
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

    const holdTrim = holdTrimEl.checked;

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

    Downloader.run(files, textureName + ".zip");

    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  }

  function selectTexture(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files!.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

      const loader = new LocalImagesLoader();
      loader.load(input.files!, null, (loaded) => {
        const keys = Object.keys(loaded);

        textureName = keys[0];

        texture = loaded[textureName];
        textureNameEl.innerHTML = textureName;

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

      canvas.className = textureBack;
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
        dataFileNameEl.innerHTML = dataName;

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

  function changeSplitter(e: Event): void {
    const select = e.target as HTMLSelectElement;
    const next = getSplitterByType(select.value)!;

    splitter = next;
    updateView();
  }

  function setBack(e: MouseEvent): void {
    const classNames = (e.target as HTMLElement).className.split(" ");
    for (const name of classNames) {
      if (textureBackColors.indexOf(name) >= 0) {
        textureBack = name;

        const canvas = viewEl;
        canvas.className = name;

        return;
      }
    }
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

<div class="splitter-backdrop">
  <div class="splitter-dialog" role="dialog" aria-modal="true">
    <div class="dialog-titlebar">
      <span class="dialog-title">Sheet Splitter</span>
      <button type="button" class="titlebar-close" onclick={close} aria-label="Close">X</button>
    </div>

    <div class="splitter-toolbar">
      <div class="file-button">Texture<input type="file" accept="image/png,image/jpg,image/jpeg,image/gif" onchange={selectTexture} /></div>
      <div class="file-name" bind:this={textureNameEl}>&nbsp;</div>
      <div class="file-button">Data File<input type="file" onchange={selectDataFile} /></div>
      <div class="file-name" bind:this={dataFileNameEl}>&nbsp;</div>
    </div>

    <div class="splitter-main">
      <div bind:this={wheelEl} class="canvas-view">
        <canvas bind:this={viewEl}></canvas>
      </div>
      <div class="controls-panel">
        <InspectorField label="Format" title="Atlas data format">
          <select value={splitter.type} onchange={changeSplitter}>
            {#each splitters as node (node.type)}
              <option>{node.type}</option>
            {/each}
          </select>
        </InspectorField>
        <InspectorField label="Hold Trim" title="Keep trimmed sprite size">
          <input type="checkbox" bind:this={holdTrimEl} />
        </InspectorField>
        <div class={splitter.type === "Grid" ? "" : "hidden"}>
          <InspectorField label="Width" title="Grid cell width">
            <input type="number" value="64" bind:this={widthEl} oninput={updateView} />
          </InspectorField>
        </div>
        <div class={splitter.type === "Grid" ? "" : "hidden"}>
          <InspectorField label="Height" title="Grid cell height">
            <input type="number" value="64" bind:this={heightEl} oninput={updateView} />
          </InspectorField>
        </div>
        <div class={splitter.type === "Grid" ? "" : "hidden"}>
          <InspectorField label="Padding" title="Grid cell padding">
            <input type="number" value="0" bind:this={paddingEl} oninput={updateView} />
          </InspectorField>
        </div>
      </div>
    </div>

    <div class="splitter-bottom">
      {#each textureBackColors as name (name)}
        <button type="button" class="btn-back-color {name}{textureBack === name ? ' selected' : ''}" aria-label={name} onclick={setBack}>&nbsp;</button>
      {/each}
      <span class="scale-label">Scale</span>
      <input type="range" class="scale-range" min="0.1" max="2" step="0.1" value="1" bind:this={rangeEl} oninput={changeScale} />
      <div class="bottom-spacer"></div>
      <button type="button" class="dialog-button primary" onclick={doSplit}>Split</button>
      <button type="button" class="dialog-button" onclick={close}>Close</button>
    </div>
  </div>
</div>

<style>
  .splitter-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .splitter-dialog {
    background: var(--window-bg);
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    width: 720px;
    max-width: 95vw;
    height: 530px;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
  }

  .dialog-titlebar {
    background: var(--inspector-titlebar);
    padding: var(--space-2) var(--space-3);
    border-bottom: var(--border-hairline) solid var(--inspector-titlebar-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .dialog-title {
    font-weight: var(--font-weight-semibold);
    font-size: var(--font-size-body);
    color: var(--text-default);
  }

  .titlebar-close {
    background: none;
    border: none;
    padding: 0 var(--space-1);
    color: var(--text-muted);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    line-height: 1;
    cursor: pointer;
  }

  .titlebar-close:hover {
    color: var(--text-default);
  }

  .splitter-toolbar {
    padding: var(--space-2);
    border-bottom: var(--border-hairline) solid var(--window-border);
    display: flex;
    gap: var(--space-2);
    align-items: center;
    flex-shrink: 0;
  }

  .file-button {
    position: relative;
    overflow: hidden;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    height: var(--button-height-default);
    padding: var(--space-1) var(--space-4);
    background: var(--button-bg);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    color: var(--button-text);
    font-size: var(--font-size-body);
    white-space: nowrap;
    cursor: pointer;
  }

  .file-button:hover {
    background: var(--button-hover);
  }

  .file-button input[type="file"] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .file-name {
    flex: 1;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--font-size-small);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .splitter-main {
    flex: 1;
    display: flex;
    overflow: hidden;
    min-height: 0;
  }

  .canvas-view {
    flex: 1;
    min-width: 0;
    overflow: auto;
    background: var(--pane-bg);
    border-right: var(--border-hairline) solid var(--window-border);
    padding: var(--space-2);
  }

  /* The canvas className is assigned imperatively (textureBack), which wipes
     the Svelte scope class, so canvas styles must go through :global(). */
  .canvas-view :global(canvas) {
    display: block;
    image-rendering: pixelated;
    border: var(--border-hairline) solid var(--window-border);
  }

  .controls-panel {
    width: 200px;
    flex-shrink: 0;
    padding: var(--space-2);
    overflow-y: auto;
    background: var(--pane-bg);
  }

  .hidden {
    display: none;
  }

  /* Controls rendered inside the InspectorField child component do not carry
     this component's scope class, so they are styled through :global(). */
  .controls-panel :global(input[type="number"]) {
    width: 100%;
    height: var(--input-height);
    background: var(--input-bg);
    border: var(--border-hairline) solid var(--input-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    padding: var(--field-row-gap) var(--space-1);
  }

  .controls-panel :global(input[type="number"]:hover) {
    border-color: var(--input-hover-border);
  }

  .controls-panel :global(input[type="number"]:focus) {
    border-color: var(--input-focus-border);
    outline: none;
  }

  .controls-panel :global(select) {
    width: 100%;
    height: var(--input-height);
    background: var(--dropdown-bg);
    border: var(--border-hairline) solid var(--dropdown-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    padding: 0 var(--space-1);
    cursor: pointer;
  }

  .controls-panel :global(select:hover) {
    border-color: var(--input-hover-border);
  }

  .controls-panel :global(select:focus) {
    border-color: var(--input-focus-border);
    outline: none;
  }

  .controls-panel :global(input[type="checkbox"]) {
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    margin: 0;
    accent-color: var(--input-focus-border);
    cursor: pointer;
  }

  .splitter-bottom {
    padding: var(--space-2);
    border-top: var(--border-hairline) solid var(--window-border);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  /* 20px swatches, matching the original btn-back-color size. */
  .btn-back-color {
    width: var(--tree-row-height);
    height: var(--tree-row-height);
    flex-shrink: 0;
    padding: 0;
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    cursor: pointer;
  }

  .btn-back-color.selected {
    outline: var(--border-hairline) dotted var(--text-muted);
    outline-offset: 1px;
  }

  /* Background classes are assigned to the canvas and the swatches
     imperatively, so they are styled through :global() anchored under the
     dialog. Named colors match the original app (#fff, #f0f, #000); theme.css
     has no tokens for the swatch colors yet. */
  .splitter-dialog :global(.grid-back) {
    background-color: var(--pane-bg);
    background-image: repeating-conic-gradient(var(--pane-bg-alt) 0% 25%, var(--pane-bg) 0% 50%);
    background-size: var(--space-3) var(--space-3);
  }

  .splitter-dialog :global(.white-back) {
    background: white;
  }

  .splitter-dialog :global(.pink-back) {
    background: fuchsia;
  }

  .splitter-dialog :global(.black-back) {
    background: black;
  }

  .scale-label {
    color: var(--text-label);
    font-size: var(--font-size-body);
  }

  .scale-range {
    accent-color: var(--input-focus-border);
  }

  .bottom-spacer {
    flex: 1;
  }

  .dialog-button {
    height: var(--button-height-default);
    padding: var(--space-1) var(--space-4);
    background: var(--button-bg);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    color: var(--button-text);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    cursor: pointer;
  }

  .dialog-button:hover {
    background: var(--button-hover);
  }

  .dialog-button:active {
    background: var(--button-pressed);
  }

  .dialog-button.primary {
    font-weight: var(--font-weight-semibold);
  }
</style>
