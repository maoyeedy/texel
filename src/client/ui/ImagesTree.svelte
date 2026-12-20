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
  <div class="image-list-item{item.img?.selected ? ' back-400' : ''}{item.img?.current ? ' image-list-item-current' : ''}" onclick={(e) => handleItemSelect(e, item)}>
    <div class="image-list-image-container">
      <!-- svelte-ignore a11y_missing_attribute -->
      <img src={item.img?.src} class="image-list-image" />
    </div>
    <div class="image-list-name-container">{item.name}</div>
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
