<script lang="ts">
  interface Props {
    /** Called with the horizontal drag delta in px on every pointer move. */
    onResize: (deltaX: number) => void;
  }

  let { onResize }: Props = $props();

  let splitterEl: HTMLDivElement;
  let dragging = $state(false);
  let lastX = 0;

  function onPointerDown(e: PointerEvent): void {
    dragging = true;
    lastX = e.clientX;

    // Capture the pointer so moves outside the splitter still track.
    splitterEl.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  function onPointerMove(e: PointerEvent): void {
    if (!dragging) return;

    const deltaX = e.clientX - lastX;
    lastX = e.clientX;

    if (deltaX !== 0) {
      onResize(deltaX);
    }
  }

  function onPointerEnd(e: PointerEvent): void {
    dragging = false;

    if (splitterEl.hasPointerCapture(e.pointerId)) {
      splitterEl.releasePointerCapture(e.pointerId);
    }
  }
</script>

<div
  bind:this={splitterEl}
  class="panel-splitter"
  role="separator"
  aria-orientation="vertical"
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerEnd}
  onpointercancel={onPointerEnd}
></div>

<style>
  .panel-splitter {
    position: relative;
    flex-shrink: 0;
    width: var(--space-1);
    cursor: col-resize;
    background: transparent;
    touch-action: none;
  }

  .panel-splitter:hover {
    background: var(--row-hover);
  }

  .panel-splitter::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: var(--border-hairline);
    background: var(--window-border);
    transform: translateX(-50%);
  }
</style>
