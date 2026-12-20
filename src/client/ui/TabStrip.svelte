<script lang="ts">
  interface TabItem {
    id: string;
    label: string;
  }

  interface Props {
    tabs: TabItem[];
    activeId: string;
    onTabChange: (id: string) => void;
  }

  let { tabs, activeId, onTabChange }: Props = $props();

  let stripEl: HTMLDivElement;

  let activeIndex = $derived(tabs.findIndex((tab) => tab.id === activeId));
  // Roving tabindex: the active tab (or the first tab when activeId does
  // not match any tab) is the only tab reachable via the Tab key.
  let rovingIndex = $derived(activeIndex >= 0 ? activeIndex : 0);

  function focusTab(index: number): void {
    const els = stripEl.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    const el = els.item(index);

    if (el) el.focus();
  }

  function onKeydown(e: KeyboardEvent, index: number): void {
    if (!tabs.length) return;

    let next = -1;

    switch (e.key) {
      case "ArrowLeft":
        next = (index - 1 + tabs.length) % tabs.length;
        break;
      case "ArrowRight":
        next = (index + 1) % tabs.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = tabs.length - 1;
        break;
      default:
        return;
    }

    e.preventDefault();
    focusTab(next);

    // Automatic activation: moving focus also selects the tab.
    const tab = tabs[next];
    if (tab) onTabChange(tab.id);
  }
</script>

<div bind:this={stripEl} class="tab-strip" role="tablist">
  {#each tabs as tab, index (tab.id)}
    <button
      type="button"
      role="tab"
      class={["tab", tab.id === activeId ? "active" : ""]}
      tabindex={index === rovingIndex ? 0 : -1}
      aria-selected={tab.id === activeId}
      onclick={() => onTabChange(tab.id)}
      onkeydown={(e) => onKeydown(e, index)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<style>
  .tab-strip {
    display: flex;
    align-items: stretch;
    height: var(--toolbar-height);
    background: var(--tab-bg);
    border-bottom: var(--border-hairline) solid var(--toolbar-border);
    flex-shrink: 0;
  }

  .tab {
    display: inline-flex;
    align-items: center;
    padding: 0 var(--space-3);
    background: transparent;
    border: none;
    color: var(--text-muted);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    cursor: pointer;
  }

  .tab:hover {
    background: var(--toolbar-btn-hover);
  }

  .tab.active {
    background: var(--tab-checked);
    color: var(--text-default);
    font-weight: var(--font-weight-bold);
  }
</style>
