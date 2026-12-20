<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    title?: string;
    children: Snippet;
  }

  let { label, title, children }: Props = $props();
</script>

<div class="field-row" title={title}>
  <span class="field-label">{label}</span>
  <div class="field-control">
    {@render children()}
  </div>
</div>

<style>
  .field-row {
    display: flex;
    flex-direction: row;
    align-items: center;
    height: var(--field-row-height);
    margin-bottom: var(--field-row-gap);
  }

  .field-label {
    flex: 0 0 40%;
    min-width: 120px;
    color: var(--text-label);
    font-size: var(--font-size-body);
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .field-control {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }

  @media (max-width: 768px) {
    .field-row {
      flex-direction: column;
      align-items: stretch;
      height: auto;
    }

    .field-label {
      flex: none;
      min-width: 0;
      width: 100%;
      margin-bottom: var(--field-row-gap);
    }
  }
</style>
