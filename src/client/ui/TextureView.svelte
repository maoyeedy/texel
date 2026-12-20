<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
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
  let backRef: HTMLDivElement;

  function updateView(): void {
    const view = viewRef;
    if (view) {
      view.width = data.buffer.width;
      view.height = data.buffer.height;

      view.style.width = Math.floor(view.width * scale) + "px";
      view.style.height = Math.floor(view.height * scale) + "px";

      const ctx = view.getContext("2d")!;

      ctx.clearRect(0, 0, view.width, view.height);

      if (selectedImages.length) {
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
        if (selectedImages.indexOf(item.file as string) >= 0 || selectedImages.indexOf(item.originalFile as string) >= 0) {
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

          if (ctx.setLineDash) ctx.setLineDash([4, 2]);
          ctx.strokeStyle = "#000";
          ctx.lineWidth = 1;
          ctx.rect(frame.x, frame.y, w, h);

          ctx.stroke();
        }
      }

      const back = backRef;
      back.className = "texture-view " + textureBack;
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

  // Redraw on mount and whenever any prop changes (componentDidMount + componentDidUpdate).
  $effect(() => {
    updateView();
  });
</script>

<div bind:this={backRef} class="texture-view">
  <canvas bind:this={viewRef} onclick={onViewClick}>{" "}</canvas>
</div>
