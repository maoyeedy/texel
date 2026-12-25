<script lang="ts">
  import { textureBacks } from "./textureBacks.ts";

  interface Props {
    value: string;
    onchange: (value: string) => void;
  }

  let { value, onchange }: Props = $props();
</script>

<div class="u-swatches" role="group" aria-label="Background">
  {#each textureBacks as back (back.id)}
    <button
      type="button"
      class={["u-swatch", back.id]}
      title="{back.label} background"
      aria-label="{back.label} background"
      aria-pressed={value === back.id}
      onclick={() => onchange(back.id)}
    ></button>
  {/each}
</div>
