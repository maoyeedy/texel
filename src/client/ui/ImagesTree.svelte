<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import TreeView from "./TreeView.svelte";
  import type { IImagesTreeItem } from "./types.ts";

  interface Props {
    data: IImagesTreeItem;
  }

  let { data }: Props = $props();

  function handleItemSelect(e: MouseEvent, item: IImagesTreeItem): void {
    Observer.emit(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, {
      isFolder: false,
      path: item.path,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
    });

    e.preventDefault();
    e.stopPropagation();
  }
</script>

{#snippet treeItem(item: IImagesTreeItem)}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div
    class="image-row{item.img?.selected ? ' selected' : ''}{item.img?.current ? ' current' : ''}"
    onclick={(e) => handleItemSelect(e, item)}
  >
    <img src={item.img?.src} class="image-thumb" alt="" />
    <span class="image-name">{item.name}</span>
  </div>
{/snippet}

{#snippet treePart(node: IImagesTreeItem)}
  {#if node.items && node.items.length}
    <div>
      {#each node.items as item (item.isFolder ? "tree-folder-" + item.path : "tree-item-" + item.path)}
        {#if item.isFolder}
          <TreeView data={item}>
            {@render treePart(item)}
          </TreeView>
        {:else}
          {@render treeItem(item)}
        {/if}
      {/each}
    </div>
  {:else}
    <span>&nbsp;</span>
  {/if}
{/snippet}

{@render treePart(data)}

<style>
  .image-row {
    display: flex;
    align-items: center;
    height: var(--tree-row-height);
    padding: 0 var(--space-1);
    cursor: pointer;
    color: var(--text-default);
  }

  .image-row:hover {
    background: var(--row-hover);
  }

  .image-row.selected {
    background: var(--selected-row);
    color: var(--selected-row-text);
  }

  .image-row.current {
    outline: var(--border-hairline) dotted var(--text-default);
    outline-offset: -1px;
  }

  .image-thumb {
    width: var(--tree-row-height);
    height: var(--tree-row-height);
    border: var(--border-hairline) solid var(--window-border);
    margin-right: var(--space-1);
    object-fit: contain;
    image-rendering: pixelated;
    flex-shrink: 0;
  }

  .image-name {
    font-size: var(--font-size-body);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
