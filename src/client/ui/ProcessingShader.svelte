<script lang="ts">
  let shaderEl: HTMLDivElement;

  $effect(() => {
    const shader = shaderEl;
    shader.style.visibility = "hidden";

    const showTimer = setTimeout(() => {
      shader.style.visibility = "visible";
    }, 100);

    return () => clearTimeout(showTimer);
  });
</script>

<div bind:this={shaderEl} class="processing-shader">
  <div class="spinner"></div>
  <div class="processing-text">Please, wait...</div>
</div>

<style>
  .processing-shader {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .spinner {
    width: 32px;
    height: 32px;
    border: 3px solid var(--row-hover);
    border-top-color: var(--input-focus-border);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  .processing-text {
    margin-top: var(--space-3);
    color: var(--text-default);
    font-size: var(--font-size-body);
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
