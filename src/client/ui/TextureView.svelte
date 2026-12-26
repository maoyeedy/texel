<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { canvasColors } from "./tokens.ts";
  import type { IPackedRect } from "../types.ts";
  import type { IPackedSheetData } from "./types.ts";

  interface ITextureViewProps {
    data: IPackedSheetData;
    scale: number;
    textureBack: string;
    selectedImages: string[];
    displayOutline: boolean;
    /** Outlines go around the extruded edge pixels too. */
    extrude: number;
  }

  let { data, scale, textureBack, selectedImages, displayOutline, extrude }: ITextureViewProps = $props();

  let viewRef: HTMLCanvasElement;
  let hovered = $state.raw<IPackedRect | null>(null);

  function updateView(): void {
    const view = viewRef;
    if (view) {
      // Assigning width/height resets the bitmap and the whole context state,
      // so only do it when the buffer dimensions actually change.
      if (view.width !== data.buffer.width) {
        view.width = data.buffer.width;
      }
      if (view.height !== data.buffer.height) {
        view.height = data.buffer.height;
      }

      const ctx = view.getContext("2d")!;

      // The context keeps its state between redraws now; restore the defaults
      // the drawing code below relies on (a fresh context has these).
      ctx.globalAlpha = 1;
      if (ctx.setLineDash) ctx.setLineDash([]);

      ctx.clearRect(0, 0, view.width, view.height);

      const selected = new Set(selectedImages);

      if (selected.size) {
        ctx.globalAlpha = 0.35;
      }

      ctx.drawImage(data.buffer, 0, 0, view.width, view.height, 0, 0, view.width, view.height);

      if (displayOutline) {
        for (const item of data.data) {
          if (!item.cloned && item !== hovered) drawOutline(ctx, item);
        }
      }

      ctx.globalAlpha = 1;

      for (const item of data.data) {
        if (selected.has(item.file as string) || selected.has(item.originalFile as string)) {
          const { x, y, w, h } = bounds(item);

          ctx.clearRect(x, y, w, h);
          ctx.drawImage(data.buffer, x, y, w, h, x, y, w, h);

          ctx.beginPath();

          if (ctx.setLineDash) ctx.setLineDash(canvasColors.selectedDash);
          ctx.strokeStyle = canvasColors.selectedStroke;
          ctx.lineWidth = 1;
          ctx.rect(x + 0.5, y + 0.5, w - 1, h - 1);

          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (displayOutline && hovered) drawHover(ctx, hovered);
    }
  }

  /** The area of a sprite on the sheet, its extruded edges included. */
  function bounds(item: IPackedRect): { x: number; y: number; w: number; h: number } {
    const { x, y, w, h } = item.frame;
    return { x: x - extrude, y: y - extrude, w: (item.rotated ? h : w) + extrude * 2, h: (item.rotated ? w : h) + extrude * 2 };
  }

  function drawOutline(ctx: CanvasRenderingContext2D, item: IPackedRect): void {
    const { x, y, w, h } = bounds(item);
    ctx.strokeStyle = canvasColors.outlineStroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawHover(ctx: CanvasRenderingContext2D, item: IPackedRect): void {
    const { x, y, w, h } = bounds(item);
    ctx.fillStyle = canvasColors.outlineFill;
    ctx.fillRect(x, y, w, h);
    drawOutline(ctx, item);
    ctx.beginPath();
    ctx.moveTo(x + 0.5, y + 0.5);
    ctx.lineTo(x + w - 0.5, y + h - 0.5);
    ctx.stroke();
  }

  function itemAt(e: MouseEvent): IPackedRect | null {
    const rect = viewRef.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;

    for (const item of data.data) {
      const w = item.rotated ? item.frame.h : item.frame.w;
      const h = item.rotated ? item.frame.w : item.frame.h;
      if (!item.cloned && x >= item.frame.x && x < item.frame.x + w && y >= item.frame.y && y < item.frame.y + h) return item;
    }

    return null;
  }

  function onViewClick(e: MouseEvent): void {
    const selectedItem = itemAt(e);

    if (selectedItem) {
      Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
        isFolder: false,
        path: selectedItem.file,
        ctrlKey: e.ctrlKey || e.shiftKey,
        shiftKey: false,
      });

      selectCloned(selectedItem);
    }

    e.preventDefault();
    e.stopPropagation();
  }

  function selectCloned(selectedItem: IPackedRect): void {
    for (const item of data.data) {
      if (item.cloned && item.file === selectedItem.file) {
        Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
          isFolder: false,
          path: item.originalFile,
          ctrlKey: true,
          shiftKey: false,
        });
      }
    }
  }

  // Redraw the canvas on mount and when the packed data, selection, or outline
  // flag changes. Scale and background only affect CSS, not canvas pixels.
  $effect(() => {
    updateView();
  });

  // The bitmap is drawn at buffer resolution; scale only changes the CSS size.
  $effect(() => {
    const view = viewRef;
    if (view) {
      view.style.width = Math.floor(data.buffer.width * scale) + "px";
      view.style.height = Math.floor(data.buffer.height * scale) + "px";
    }
  });
</script>

<div class="texture-view {textureBack}">
  <canvas bind:this={viewRef} onclick={onViewClick} onmousemove={(e) => (hovered = displayOutline ? itemAt(e) : null)} onmouseleave={() => (hovered = null)}>{" "}</canvas>
</div>

<style>
  .texture-view {
    display: inline-block;
    border: 1px solid var(--divider-strong);
  }

  .texture-view canvas {
    display: block;
    image-rendering: pixelated;
  }
</style>
