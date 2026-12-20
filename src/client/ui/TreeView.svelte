<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import type { IImagesTreeItem } from "./types.ts";
  import type { Snippet } from "svelte";

  interface Props {
    data: IImagesTreeItem;
    defaultCollapsed?: boolean;
    children: Snippet;
  }

  let { data, defaultCollapsed = false, children }: Props = $props();

  // Collapse state is initialized once from the prop, matching the React
  // useState initializer (defaultCollapsed is never passed -> expanded).
  // svelte-ignore state_referenced_locally
  let collapsed = $state(defaultCollapsed);

  // Top-level folders are direct children of the invisible root, so their
  // path has no separator. Only those render semibold, per the design brief.
  let isTopLevel = $derived(!data.path.includes("/"));

  function handleCollapse(e: MouseEvent): void {
    collapsed = !collapsed;

    e.preventDefault();
    e.stopPropagation();
  }

  function handleClick(e: MouseEvent): void {
    Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
      isFolder: true,
      path: data.path,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
    });

    e.preventDefault();
    e.stopPropagation();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="tree-view" onclick={handleClick}>
  <div class="folder-row{data.selected ? ' selected' : ''}">
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="foldout-arrow{collapsed ? ' collapsed' : ''}" onclick={handleCollapse}></div>
    <div class="folder-icon"></div>
    <span class="folder-name{isTopLevel ? ' top-level' : ''}">{data.name}</span>
  </div>
  <div class="tree-children{collapsed ? ' tree-children-collapsed' : ''}">
    <div class="tree-children-inner">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .folder-row {
    display: flex;
    align-items: center;
    height: var(--tree-row-height);
    padding: 0 var(--space-1);
    cursor: pointer;
    color: var(--text-default);
  }

  .folder-row:hover {
    background: var(--row-hover);
  }

  .folder-row.selected {
    background: var(--selected-row);
    color: var(--selected-row-text);
  }

  /* CSS triangle foldout arrow; rotates -90deg when collapsed. The 4px/5px
     border widths are structural drawing values, same as InspectorSection. */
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

  .folder-icon {
    width: var(--space-4);
    height: var(--space-4);
    margin-right: var(--space-1);
    flex-shrink: 0;
    /* Public root path: src/client/resources is served as static/. */
    background-image: url("/static/images/folder.png");
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
  }

  .folder-name {
    font-size: var(--font-size-body);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .folder-name.top-level {
    font-weight: var(--font-weight-semibold);
  }

  /* Collapse animation via grid track sizing: animating max-height would
     need a hardcoded sentinel value that either clips tall subtrees or
     makes the transition imperceptible. 0fr/1fr animates smoothly at any
     content height without magic numbers. */
  .tree-children {
    display: grid;
    grid-template-rows: 1fr;
    margin-left: var(--tree-indent);
    transition: grid-template-rows var(--motion-normal) var(--ease-out);
  }

  .tree-children-inner {
    overflow: hidden;
    min-height: 0;
  }

  .tree-children-collapsed {
    grid-template-rows: 0fr;
  }
</style>
