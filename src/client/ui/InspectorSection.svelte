<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    children: Snippet;
  }

  let { title, children }: Props = $props();

  let open = $state(true);
</script>

<div class="k-section">
  <div class="k-section-head">
    <button type="button" class="k-section-toggle" aria-expanded={open} onclick={() => (open = !open)}><span class="k-caret" aria-hidden="true"></span>{title}</button>
  </div>
  <!-- Always rendered: the fields are read through their refs. -->
  <div class="k-section-body">{@render children()}</div>
</div>
