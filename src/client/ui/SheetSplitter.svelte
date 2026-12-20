<script lang="ts">
  import { onMount } from "svelte";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import splitters, { getDefaultSplitter, getSplitterByData, getSplitterByType } from "../splitters/index.ts";
  import type { SplitterClass } from "../splitters/Splitter.ts";
  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import { Downloader } from "../platform/index.ts";
  import type { IExportFile, ISplitItem } from "../types.ts";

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

<div class="sheet-splitter-shader">
  <div class="sheet-splitter-content"><div class="sheet-splitter-top">
    <table>
      <tbody>
        <tr>
          <td>
            <div class="btn back-800 border-color-gray color-white file-upload">Texture<input type="file" accept="image/png,image/jpg,image/jpeg,image/gif" onchange={selectTexture} /></div>
          </td>
          <td>
            <div class="back-400 border-color-gray color-black sheet-splitter-info-text" bind:this={textureNameEl}>
              &nbsp;
            </div>
          </td>
          <td>
            <div class="btn back-800 border-color-gray color-white file-upload">Data file<input type="file" onchange={selectDataFile} /></div>
          </td>
          <td>
            <div class="back-400 border-color-gray color-black sheet-splitter-info-text" bind:this={dataFileNameEl}>
              &nbsp;
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div><div bind:this={wheelEl} class="sheet-splitter-view">
    <canvas bind:this={viewEl}></canvas>
  </div><div class="sheet-splitter-controls">
    <table>
      <tbody>
        <tr>
          <td>Format:</td>
          <td><select class="border-color-gray" value={splitter.type} onchange={changeSplitter}>{#each splitters as node (node.type)}<option>{node.type}</option>{/each}</select></td>
        </tr>
        <tr>
          <td>Hold trim:</td>
          <td><input type="checkbox" class="border-color-gray" bind:this={holdTrimEl} /></td>
        </tr>
        <tr style:display={splitter.type === "Grid" ? null : "none"}>
          <td>Width:</td>
          <td><input type="number" value="64" bind:this={widthEl} oninput={updateView} /></td>
        </tr>
        <tr style:display={splitter.type === "Grid" ? null : "none"}>
          <td>Height:</td>
          <td><input type="number" value="64" bind:this={heightEl} oninput={updateView} /></td>
        </tr>
        <tr style:display={splitter.type === "Grid" ? null : "none"}>
          <td>Padding:</td>
          <td><input type="number" value="0" bind:this={paddingEl} oninput={updateView} /></td>
        </tr>
      </tbody>
    </table>
  </div><div class="sheet-splitter-bottom">
    <table>
      <tbody>
        <tr>
          {#each textureBackColors as name (name)}
            <td>
              <div class="btn-back-color {name}{textureBack === name ? ' selected' : ''}" onclick={setBack}>
                &nbsp;
              </div>
            </td>
          {/each}
          <td>Scale:</td>
          <td><input type="range" min="0.1" max="2" step="0.1" value="1" bind:this={rangeEl} oninput={changeScale} /></td>
        </tr>
      </tbody>
    </table><div><div class="btn back-800 border-color-gray color-white" onclick={doSplit}>Split</div><div class="btn back-800 border-color-gray color-white" onclick={close}>Close</div></div>
  </div></div>
</div>
