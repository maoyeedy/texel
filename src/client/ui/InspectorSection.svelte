<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    collapsed?: boolean;
    children: Snippet;
  }

  let { title, collapsed = $bindable(false), children }: Props = $props();

  function toggle(): void {
    collapsed = !collapsed;
  }

  function onHeaderKeydown(e: KeyboardEvent): void {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  }
</script>

<div class="inspector-section">
  <div
    class="section-header"
    role="button"
    tabindex="0"
    onclick={toggle}
    onkeydown={onHeaderKeydown}
  >
    <span class={collapsed ? "foldout-arrow collapsed" : "foldout-arrow"}></span>
    <span class="section-title">{title}</span>
  </div>
  {#if !collapsed}
    <div class="section-content">
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .inspector-section {
    display: block;
  }

  .section-header {
    display: flex;
    align-items: center;
    background: var(--inspector-titlebar);
    border-top: var(--border-hairline) solid var(--inspector-titlebar-border);
    border-bottom: var(--border-hairline) solid var(--inspector-titlebar-border);
    height: var(--line-height-titlebar);
    padding-left: var(--inspector-padding-left);
    padding-right: var(--inspector-padding-right);
    cursor: pointer;
    user-select: none;
  }

  .section-header:hover {
    background: var(--inspector-titlebar-hover);
  }

  .foldout-arrow {
    width: 0;
    height: 0;
    border-top: 5px solid var(--foldout-arrow);
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    margin-right: var(--space-1);
    flex-shrink: 0;
    transition: transform var(--motion-fast) var(--ease-out);
  }

  .foldout-arrow.collapsed {
    transform: rotate(-90deg);
  }

  .section-title {
    font-weight: var(--font-weight-semibold);
    color: var(--text-default);
    font-size: var(--font-size-body);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .section-content {
    padding-left: var(--inspector-padding-left);
    padding-right: var(--inspector-padding-right);
    padding-top: var(--inspector-padding-top);
    padding-bottom: var(--inspector-padding-top);
  }
</style>
