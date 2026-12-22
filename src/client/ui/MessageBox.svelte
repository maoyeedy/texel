<script lang="ts">
  import type { IMessageBoxButton } from "./types.ts";

  interface Props {
    content: unknown;
    buttons?: Record<string, IMessageBoxButton> | null;
    closeCallback: () => void;
  }

  let { content, buttons = null, closeCallback }: Props = $props();

  const buttonsMap = $derived(buttons ?? { ok: { caption: "OK" } });

  function close(): void {
    closeCallback();
  }

  function onButtonClick(button: IMessageBoxButton): void {
    if (button.callback) button.callback();
    close();
  }
</script>

<div class="message-backdrop">
  <div class="message-dialog" role="dialog" aria-modal="true">
    <div class="message-content">
      {String(content)}
    </div>
    <div class="message-buttons">
      {#each Object.keys(buttonsMap) as key, i (key)}
        <button type="button" class={i === 0 ? "dialog-button primary" : "dialog-button"} onclick={() => onButtonClick(buttonsMap[key])}>{buttonsMap[key].caption}</button>
      {/each}
    </div>
  </div>
</div>

<style>
  .message-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .message-dialog {
    background: var(--window-bg);
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    min-width: 320px;
    max-width: 480px;
  }

  .message-content {
    padding: var(--space-4);
    color: var(--text-default);
    font-size: var(--font-size-body);
    line-height: 1.5;
    max-height: 200px;
    overflow-y: auto;
  }

  .message-buttons {
    padding: var(--space-2) var(--space-3);
    border-top: var(--border-hairline) solid var(--window-border);
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .dialog-button {
    height: var(--button-height-default);
    padding: var(--space-1) var(--space-4);
    background: var(--button-bg);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    color: var(--button-text);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    cursor: pointer;
  }

  .dialog-button:hover {
    background: var(--button-hover);
  }

  .dialog-button:active {
    background: var(--button-pressed);
  }

  .dialog-button.primary {
    font-weight: var(--font-weight-semibold);
  }
</style>
