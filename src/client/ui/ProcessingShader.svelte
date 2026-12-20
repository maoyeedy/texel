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

<div bind:this={shaderEl} class="processing-shader color-white">
  <div class="processing-content">Please, wait...</div>
</div>
