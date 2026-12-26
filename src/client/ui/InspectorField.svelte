<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    title?: string;
    /** Id of the control the label names. */
    id?: string;
    children: Snippet;
  }

  let { label, title, id, children }: Props = $props();
</script>

<div class="k-prop" {title}>
  {#if id}
    <label class="k-prop-label" for={id}>{label}</label>
  {:else}
    <span class="k-prop-label">{label}</span>
  {/if}
  <div class="k-prop-field">{@render children()}</div>
</div>
