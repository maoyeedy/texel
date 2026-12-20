<script lang="ts">
  import { onDestroy } from "svelte";
  import { GLOBAL_EVENT, Observer } from "../Observer.ts";
  import { smartSortImages } from "../utils/common.ts";
  import type { IPackedRect } from "../types.ts";
  import type { IPackedSheetData } from "./types.ts";

  interface ISpritesPlayerProps {
    data: IPackedSheetData[] | null;
    start: boolean;
    textureBack: string;
  }

  /** A sprite config paired with the sheet canvas it is drawn from. */
  interface IPlayerTexture {
    config: IPackedRect;
    baseTexture: HTMLCanvasElement;
  }

  let { data, start, textureBack }: ISpritesPlayerProps = $props();

  let textures: IPlayerTexture[] = [];

  let currentTextures: IPlayerTexture[] = [];
  let currentFrame: number = 0;

  let width: number = 0;
  let height: number = 0;

  let updateTimer: ReturnType<typeof setTimeout> | null = null;

  let selectedImages: string[] = [];

  let playerContainerRef: HTMLDivElement;
  let viewRef: HTMLCanvasElement;
  let bufferRef: HTMLCanvasElement;
  let speedRef: HTMLInputElement;
  let fpsRef: HTMLDivElement;

  function onImagesSelected(list: string[] = []): void {
    selectedImages = list;
    updateCurrentTextures();
    // Mirrors componentDidUpdate -> stop() when the player is hidden: the
    // React original clears the timer started by updateCurrentTextures on the
    // parent re-render triggered by the same selection change.
    if (!start) stop();
  }

  function setup(): void {
    playerContainerRef.className = "player-view-container " + textureBack;

    textures = [];

    if (!data) return;

    width = 0;
    height = 0;

    for (const part of data) {
      const baseTexture = part.buffer;

      for (const config of part.data) {
        if (width < config.sourceSize.w) width = config.sourceSize.w;
        if (height < config.sourceSize.h) height = config.sourceSize.h;

        textures.push({
          config: config,
          baseTexture: baseTexture,
        });
      }
    }

    if (width < 256) width = 256;
    if (height < 200) height = 200;

    const canvas = viewRef;
    canvas.width = width;
    canvas.height = height;

    updateCurrentTextures();
  }

  // Note: shadows React.Component.forceUpdate, kept from the original code.
  // Never wired to an element in the current source; preserved as-is.
  function forceUpdate(e?: KeyboardEvent): void {
    const key = e?.keyCode || e?.which;
    if (key === 13) updateCurrentTextures();
  }

  function onSpeedChange(e: Event): void {
    fpsRef.innerHTML = (e.target as HTMLInputElement).value + " fps";
  }

  function updateCurrentTextures(): void {
    let filtered: IPlayerTexture[] = [];

    for (const tex of textures) {
      if (!tex.config.cloned && selectedImages.indexOf(tex.config.file as string) >= 0) {
        filtered.push(tex);
      }

      if (tex.config.cloned && selectedImages.indexOf(tex.config.originalFile as string) >= 0) {
        filtered.push(tex);
      }
    }

    filtered = filtered.sort((a, b) => {
      return smartSortImages(a.config.name, b.config.name);
    });

    currentTextures = filtered;
    currentFrame = 0;
    update(true);
  }

  function update(skipFrameUpdate?: boolean): void {
    if (updateTimer !== null) clearTimeout(updateTimer);

    if (!skipFrameUpdate) {
      currentFrame++;
      if (currentFrame >= currentTextures.length) {
        currentFrame = 0;
      }
    }
    renderTexture();

    updateTimer = setTimeout(update, 1000 / Number(speedRef.value));
  }

  function renderTexture(): void {
    const ctx = viewRef.getContext("2d")!;

    ctx.clearRect(0, 0, width, height);

    const texture = currentTextures[currentFrame];
    if (!texture) return;

    const buffer = bufferRef;
    buffer.width = texture.config.sourceSize.w;
    buffer.height = texture.config.sourceSize.h;

    const bufferCtx = buffer.getContext("2d")!;
    bufferCtx.clearRect(0, 0, texture.config.sourceSize.w, texture.config.sourceSize.h);

    const x = width / 2,
      y = height / 2;

    if (texture.config.rotated) {
      bufferCtx.save();

      bufferCtx.translate(texture.config.spriteSourceSize.x + texture.config.spriteSourceSize.w / 2, texture.config.spriteSourceSize.y + texture.config.spriteSourceSize.h / 2);
      bufferCtx.rotate(-Math.PI / 2);

      bufferCtx.drawImage(
        texture.baseTexture,
        texture.config.frame.x,
        texture.config.frame.y,
        texture.config.frame.h,
        texture.config.frame.w,
        -texture.config.spriteSourceSize.h / 2,
        -texture.config.spriteSourceSize.w / 2,
        texture.config.spriteSourceSize.h,
        texture.config.spriteSourceSize.w,
      );

      bufferCtx.restore();
    } else {
      bufferCtx.drawImage(
        texture.baseTexture,
        texture.config.frame.x,
        texture.config.frame.y,
        texture.config.frame.w,
        texture.config.frame.h,
        texture.config.spriteSourceSize.x,
        texture.config.spriteSourceSize.y,
        texture.config.spriteSourceSize.w,
        texture.config.spriteSourceSize.h,
      );
    }

    ctx.drawImage(
      buffer,
      0,
      0,
      texture.config.sourceSize.w,
      texture.config.sourceSize.h,
      x - texture.config.sourceSize.w / 2,
      y - texture.config.sourceSize.h / 2,
      texture.config.sourceSize.w,
      texture.config.sourceSize.h,
    );
  }

  function stop(): void {
    if (updateTimer !== null) clearTimeout(updateTimer);
  }

  // Mirrors componentDidMount + componentDidUpdate: setup() while started,
  // stop() otherwise. Re-runs when start, data or textureBack change.
  $effect(() => {
    if (start) setup();
    else stop();
  });

  Observer.on(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);

  onDestroy(() => {
    Observer.off(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, onImagesSelected);
    if (updateTimer !== null) clearTimeout(updateTimer);
  });
</script>

<div class="player-container">
  <div class="player-window">
    <div class="player-back {textureBack}">
      <div bind:this={playerContainerRef}>
        <canvas bind:this={viewRef} class="player-canvas">{" "}</canvas>
        <canvas bind:this={bufferRef} class="player-buffer">{" "}</canvas>
      </div>
    </div>
    <div class="player-controls">
      <label class="player-label" for="player-speed">Animation speed:</label>
      <input type="range" bind:this={speedRef} id="player-speed" class="player-speed" max="60" min="1" value="10" oninput={onSpeedChange} />
      <div bind:this={fpsRef} class="player-fps">10 fps</div>
    </div>
  </div>
</div>

<style>
  .player-container {
    width: 100%;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .player-window {
    background: var(--pane-bg);
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    padding: var(--space-3);
  }

  .player-canvas {
    image-rendering: pixelated;
    display: block;
    border: var(--border-hairline) solid var(--window-border);
  }

  .player-buffer {
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .player-controls {
    margin-top: var(--space-2);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .player-label {
    color: var(--text-label);
    font-size: var(--font-size-body);
  }

  .player-speed {
    accent-color: var(--input-focus-border);
    width: 120px;
  }

  .player-fps {
    color: var(--text-muted);
    font-size: var(--font-size-small);
    min-width: 40px;
    text-align: right;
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
</style>
