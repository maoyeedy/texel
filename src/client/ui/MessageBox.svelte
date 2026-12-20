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

<div class="message-box-wrapper">
  <div class="message-box-window">
    <div class="message-box-content">
      {String(content)}
    </div><div class="message-box-buttons">
      {#each Object.keys(buttonsMap) as key (key)}
        <div class="btn back-600 border-color-gray color-white" onclick={() => onButtonClick(buttonsMap[key])}>{buttonsMap[key].caption}</div>
      {/each}
    </div>
  </div>
</div>
