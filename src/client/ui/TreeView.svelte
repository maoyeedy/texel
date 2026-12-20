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
  <div class="tree-view-item{data.selected ? ' back-400' : ''}">
    <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
    <div class="tree-view-arrow{collapsed ? ' tree-view-arrow-collapsed' : ''}" onclick={handleCollapse}></div>
    <div class="tree-view-folder"></div>
    {data.name}
  </div>
  <div class="tree-view-children{collapsed ? ' tree-view-children-collapsed' : ''}">
    {@render children()}
  </div>
</div>
