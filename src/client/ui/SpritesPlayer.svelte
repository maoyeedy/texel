<script lang="ts">
  import { smartSortImages } from "../utils/common.ts";
  import { fitZoom } from "./zoom.ts";
  import { panelProps } from "./kit/tabs.ts";
  import Icon from "./Icon.svelte";
  import type { IPackedRect } from "../types.ts";
  import type { IPackedSheetData } from "./types.ts";

  interface ISpritesPlayerProps {
    stage?: HTMLDivElement | undefined;
    tab: string;
    data: IPackedSheetData[] | null;
    /** The latest pack failed: the frames are those of an earlier one. */
    stale: boolean;
    selected: string[];
    textureBack: string;
    /** Room for the frame at Fit. */
    box: { width: number; height: number };
    zoom: { fit: boolean; value: number; shown: number };
    /** The frame's zoom, and whether that is the one Fit would choose. */
    onshown: (value: number, fitted: boolean) => void;
  }

  /** A sprite config paired with the sheet canvas it is drawn from. */
  interface IFrame {
    config: IPackedRect;
    file: string;
    sheet: HTMLCanvasElement;
  }

  /** Room around the frames in source pixels, so the background shows their edges. */
  const EDGE = 4;

  let { stage = $bindable(), tab, data, stale, selected, textureBack, box, zoom, onshown }: ISpritesPlayerProps = $props();

  let visible = $derived(tab === "animations");
  let playing = $state(true);
  let fps = $state(10);
  let index = $state(0);

  let viewRef = $state<HTMLCanvasElement>();
  let noteRef = $state<HTMLParagraphElement>();
  const buffer = document.createElement("canvas");

  let frames = $derived.by(() => {
    const wanted = new Set(selected);
    const found: IFrame[] = [];
    for (const sheet of data ?? []) {
      for (const config of sheet.data) {
        const file = (config.cloned ? config.originalFile : config.file) as string;
        if (wanted.has(file)) found.push({ config, file, sheet: sheet.buffer });
      }
    }
    return found.sort((a, b) => smartSortImages(a.file, b.file));
  });

  let size = $derived({
    width: Math.max(0, ...frames.map((frame) => frame.config.sourceSize.w)) + EDGE * 2,
    height: Math.max(0, ...frames.map((frame) => frame.config.sourceSize.h)) + EDGE * 2,
  });

  let current = $derived(frames[index % frames.length]);
  // A duplicate is packed once; its rect still names the sprite it shares the pixels with.
  let sameAs = $derived(current?.config.cloned ? (current.config.file as string) : "");
  let info = $derived.by(() => {
    if (!current) return "Frame 0 / 0";
    const shared = sameAs ? ` (same as ${sameAs.split("/").pop()})` : "";
    return `Frame ${(index % frames.length) + 1} / ${frames.length}: ${current.file.split("/").pop()}${shared}`;
  });

  // Another selection or atlas starts from the first frame.
  $effect.pre(() => {
    void frames;
    index = 0;
  });

  $effect(() => {
    if (!visible || !playing || frames.length < 2) return;
    const timer = setInterval(() => (index = (index + 1) % frames.length), 1000 / fps);
    return () => clearInterval(timer);
  });

  $effect(() => {
    if (!visible) return;
    let best: number | null = null;
    if (noteRef && box.width > 0) {
      const above = noteRef.offsetHeight + parseFloat(getComputedStyle(noteRef.parentElement!).rowGap);
      best = fitZoom([size], { width: box.width, height: box.height - above }, { gap: 0, caption: 0, max: 16 });
    }
    if (!zoom.fit) onshown(zoom.value, zoom.value === best);
    else if (best !== null) onshown(best, true);
  });

  $effect(() => {
    const view = viewRef;
    if (!view || !current) return;
    view.width = size.width;
    view.height = size.height;
    draw(view.getContext("2d")!, current);
  });

  function draw(ctx: CanvasRenderingContext2D, { config, sheet }: IFrame): void {
    const { frame, spriteSourceSize: source, sourceSize } = config;
    buffer.width = sourceSize.w;
    buffer.height = sourceSize.h;

    const bufferCtx = buffer.getContext("2d")!;

    if (config.rotated) {
      bufferCtx.save();
      bufferCtx.translate(source.x + source.w / 2, source.y + source.h / 2);
      bufferCtx.rotate(-Math.PI / 2);
      bufferCtx.drawImage(sheet, frame.x, frame.y, frame.h, frame.w, -source.h / 2, -source.w / 2, source.h, source.w);
      bufferCtx.restore();
    } else {
      bufferCtx.drawImage(sheet, frame.x, frame.y, frame.w, frame.h, source.x, source.y, source.w, source.h);
    }

    ctx.drawImage(buffer, Math.floor((size.width - sourceSize.w) / 2), Math.floor((size.height - sourceSize.h) / 2));
  }

  function step(delta: number): void {
    playing = false;
    index = (index + delta + frames.length) % frames.length;
  }
</script>

<div bind:this={stage} class="k-scroll u-stage" tabindex="-1" {...panelProps("preview", "animations", tab)}>
  <div class="u-anim">
    {#if frames.length}
      <div class={["u-frame", textureBack, stale && "is-stale"]}>
        <canvas bind:this={viewRef} style:width="{Math.floor(size.width * zoom.shown)}px" style:height="{Math.floor(size.height * zoom.shown)}px"></canvas>
      </div>
      <!-- Below the frame: a pack error's notice covers the top. -->
      <div bind:this={noteRef} class="u-notes">
        <p class="k-note">Preview only. Nothing on this tab is exported.</p>
        <p class="k-note k-num u-info-below">{info}</p>
      </div>
    {:else}
      <div class="k-empty">
        <h3 class="k-title">Select sprites to preview frame animation</h3>
        <p class="k-note">Click a folder or multi-select frames in the Sprites tree.</p>
      </div>
    {/if}
  </div>
</div>

{#if visible}
  <div class="k-toolbar is-bottom u-controls" role="toolbar" aria-label="Animation playback">
    <button type="button" class="k-btn is-ghost u-play" title="Play or pause animation" aria-pressed={playing} disabled={!frames.length} onclick={() => (playing = !playing)}
      ><Icon name={playing ? "pause" : "play"} /><span class="u-words"><span class={[!playing && "is-unused"]}>Pause</span><span class={[playing && "is-unused"]}>Play</span></span></button
    >
    <button type="button" class="k-btn is-ghost is-icon u-flipped" title="Previous frame" aria-label="Previous frame" disabled={frames.length < 2} onclick={() => step(-1)}
      ><Icon name="caret-right" /></button
    >
    <button type="button" class="k-btn is-ghost is-icon" title="Next frame" aria-label="Next frame" disabled={frames.length < 2} onclick={() => step(1)}><Icon name="caret-right" /></button>
    <span class="k-note k-num u-info" title={current?.file}>{info}</span>
    <label class="k-note u-speed" for="player-speed">Preview Speed</label>
    <input type="range" id="player-speed" class="u-range" min="1" max="60" aria-label="Preview speed in frames per second" disabled={!frames.length} bind:value={fps} />
    <span class="k-note k-num u-fps">{fps} fps</span>
  </div>
{/if}

<style>
  .u-stage {
    background: var(--surface-sunken);
  }

  .u-anim {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-md);
    width: fit-content;
    min-width: 100%;
    min-height: 100%;
    padding: var(--space-xl);
  }

  /* At the bottom and left: neither the frame's size nor its name moves them. */
  .u-notes {
    align-self: stretch;
    width: 0;
    min-width: 100%;
  }

  .u-notes p {
    margin: 0;
  }

  /* A narrow pane has no room for the frame's name beside the buttons. */
  .u-info-below {
    display: none;
  }

  .u-stage {
    container-type: inline-size;
  }

  @container (max-width: 460px) {
    .u-info-below {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .u-frame {
    margin-block: auto;
    border: 1px solid var(--divider-strong);
    line-height: 0;
  }

  .u-frame.is-stale {
    opacity: 0.35;
    filter: grayscale(0.7);
  }

  .u-frame canvas {
    display: block;
    image-rendering: pixelated;
  }

  .u-controls {
    container-type: inline-size;
  }

  .u-flipped {
    transform: scaleX(-1);
  }

  /* Both words take the same place, so the button and its icon keep theirs. */
  .u-words {
    display: inline-grid;
    text-align: left;
  }

  .u-words > span {
    grid-area: 1 / 1;
  }

  .u-words > .is-unused {
    visibility: hidden;
  }

  .u-controls > .u-info {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .u-fps {
    width: 42px;
    text-align: right;
  }

  @container (max-width: 460px) {
    .u-speed,
    .u-controls > .u-info {
      visibility: hidden;
    }

    .u-speed {
      display: none;
    }

    .u-controls input[type="range"] {
      width: 48px;
    }
  }
</style>
