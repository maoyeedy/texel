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
  }

  let { data, scale, textureBack, selectedImages, displayOutline }: ITextureViewProps = $props();

  let viewRef: HTMLCanvasElement;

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
          if (!item.cloned) {
            drawOutline(ctx, item);
          }
        }
      }

      ctx.globalAlpha = 1;

      for (const item of data.data) {
        if (selected.has(item.file as string) || selected.has(item.originalFile as string)) {
          const frame = item.frame;

          let w = frame.w,
            h = frame.h;
          if (item.rotated) {
            w = frame.h;
            h = frame.w;
          }

          ctx.clearRect(frame.x, frame.y, w, h);
          ctx.drawImage(data.buffer, frame.x, frame.y, w, h, frame.x, frame.y, w, h);

          if (displayOutline) drawOutline(ctx, item);

          ctx.beginPath();

          if (ctx.setLineDash) ctx.setLineDash(canvasColors.selectedDash);
          ctx.strokeStyle = canvasColors.selectedStroke;
          ctx.lineWidth = 1;
          ctx.rect(frame.x, frame.y, w, h);

          ctx.stroke();
        }
      }
    }
  }

  function drawOutline(ctx: CanvasRenderingContext2D, item: IPackedRect): void {
    const frame = item.frame;
    let w = frame.w,
      h = frame.h;
    if (item.rotated) {
      w = frame.h;
      h = frame.w;
    }

    ctx.strokeStyle = canvasColors.outlineStroke;
    ctx.fillStyle = canvasColors.outlineFill;
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.fillRect(frame.x, frame.y, w, h);
    ctx.rect(frame.x, frame.y, w, h);
    ctx.moveTo(frame.x, frame.y);
    ctx.lineTo(frame.x + w, frame.y + h);
    ctx.stroke();
  }

  function onViewClick(e: MouseEvent): void {
    let selectedItem: IPackedRect | null = null;

    const canvas = viewRef;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;

    for (const item of data.data) {
      let w = item.frame.w;
      let h = item.frame.h;
      if (item.rotated) {
        w = item.frame.h;
        h = item.frame.w;
      }

      if (x >= item.frame.x && x < item.frame.x + w && y >= item.frame.y && y < item.frame.y + h) {
        selectedItem = item;
        break;
      }
    }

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
  <canvas bind:this={viewRef} onclick={onViewClick}>{" "}</canvas>
</div>

<style>
  .texture-view {
    display: inline-block;
    border: var(--border-hairline) solid var(--window-border);
  }

  .texture-view canvas {
    image-rendering: pixelated;
    display: block;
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
