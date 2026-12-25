<script lang="ts">
  import Icon from "./Icon.svelte";

  let shaderEl: HTMLDivElement;

  $effect(() => {
    const shader = shaderEl;
    // The top layer keeps it above an open dialog.
    shader.showPopover();
    shader.style.visibility = "hidden";

    const showTimer = setTimeout(() => {
      shader.style.visibility = "visible";
    }, 100);

    return () => clearTimeout(showTimer);
  });
</script>

<div bind:this={shaderEl} class="processing-shader" popover="manual" role="status">
  <Icon name="arrows-clockwise" class="is-busy" />
  <div>Please wait...</div>
</div>

<style>
  .processing-shader {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--scrim);
    color: var(--text-primary);
    display: flex;
    flex-direction: column;
    gap: var(--space-lg);
    align-items: center;
    justify-content: center;
  }
</style>
