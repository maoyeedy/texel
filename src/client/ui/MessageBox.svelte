<script lang="ts">
  import Dialog from "./kit/Dialog.svelte";
  import type { IMessageBoxButton, IMessageBoxDescriptor } from "./types.ts";

  interface Props {
    message: IMessageBoxDescriptor | null;
    closeCallback: () => void;
  }

  let { message, closeCallback }: Props = $props();

  /** Buttons that lose something: focus starts on Cancel beside them. */
  const CAUTION = new Set(["removeAll", "discard", "replace"]);

  let buttons = $derived(Object.entries(message?.buttons ?? {}));
  // Each queued message moves the focus to its own start.
  let step = 0;
  let key = $derived(message ? String(++step) : "");

  function onButtonClick(button: IMessageBoxButton): void {
    if (button.callback) button.callback();
    closeCallback();
  }
</script>

<Dialog
  open={message !== null}
  title={message?.title ?? "Notice"}
  onclose={closeCallback}
  cancelLabel={buttons.length ? "Cancel" : "Close"}
  caution={buttons.some(([name]) => CAUTION.has(name))}
  step={key}
>
  {#each String(message?.content ?? "").split("\n") as line}<p>{line}</p>{/each}
  {#snippet actions()}
    {#each buttons as [name, button], index (name)}
      <button type="button" class={["k-btn", CAUTION.has(name) ? "is-caution" : index === 0 && "is-primary"]} onclick={() => onButtonClick(button)}>{button.caption}</button>
    {/each}
  {/snippet}
</Dialog>
