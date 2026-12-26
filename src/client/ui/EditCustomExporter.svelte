<script lang="ts">
  import { onMount } from "svelte";

  import Storage from "../utils/Storage.ts";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { getExporterByType, loadMustache } from "../exporters/index.ts";
  import appInfoJson from "../../../package.json";
  import Dialog from "./kit/Dialog.svelte";

  const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

  /** App metadata consumed by this component (read from the root package.json). */
  interface IAppInfo {
    homepage: string;
  }

  const appInfo = appInfoJson as unknown as IAppInfo;

  const DOCS_LINK = { href: `${appInfo.homepage}/blob/main/docs/custom-format.md`, target: "_blank" };

  const exporter = getExporterByType("custom")!;

  let contentRef: HTMLTextAreaElement;
  let allowTrimRef: HTMLInputElement;
  let allowRotationRef: HTMLInputElement;
  let fileExtRef: HTMLInputElement;

  // Seed the uncontrolled inputs with the exporter values, mirroring the React
  // defaultValue/defaultChecked props (which reflect to DOM attributes).
  onMount(() => {
    contentRef.defaultValue = exporter.content ?? "";
    allowTrimRef.defaultChecked = exporter.allowTrim;
    allowRotationRef.defaultChecked = exporter.allowRotation;
    fileExtRef.defaultValue = exporter.fileExt;
  });

  function hide(): void {
    Observer.emit(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER);
  }

  function changed(): boolean {
    return (
      contentRef.value !== (exporter.content ?? "") ||
      allowTrimRef.checked !== exporter.allowTrim ||
      allowRotationRef.checked !== exporter.allowRotation ||
      fileExtRef.value !== exporter.fileExt
    );
  }

  // Closing never drops typed text without asking.
  function close(): void {
    // The dialog also reports its own close while it is being removed.
    if (!contentRef) return;
    if (!changed()) return hide();
    Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, "Discard the changes to the template?", { discard: { caption: "Discard Changes", callback: () => setTimeout(hide) } }, "Unsaved Changes");
  }

  async function save(): Promise<void> {
    const content = contentRef.value;
    const allowTrim = allowTrimRef.checked;
    const allowRotation = allowRotationRef.checked;
    const fileExt = fileExtRef.value;

    try {
      const mustache = await loadMustache();
      mustache.parse(content);

      exporter.content = content;
      exporter.allowTrim = allowTrim;
      exporter.allowRotation = allowRotation;
      exporter.fileExt = fileExt;

      Storage.save(STORAGE_CUSTOM_EXPORTER_KEY, exporter);
      Observer.emit(GLOBAL_EVENT.CUSTOM_EXPORTER_SAVED);

      hide();
    } catch (e) {
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Export error: ${e instanceof Error ? e.message : String(e)}`, null, "Could Not Save Template");
    }
  }
</script>

<Dialog open title="Custom Exporter" wide onclose={close}>
  <a class="k-link" href={DOCS_LINK.href} target={DOCS_LINK.target}>Documentation</a>
  <textarea bind:this={contentRef} class="k-input u-code" spellcheck="false" aria-label="Mustache exporter template"></textarea>
  <div class="u-options">
    <label class="k-option"><input bind:this={allowTrimRef} type="checkbox" class="k-check" />Allow Trim</label>
    <label class="k-option"><input bind:this={allowRotationRef} type="checkbox" class="k-check" />Allow Rotation</label>
    <label class="u-extension">File Extension<input bind:this={fileExtRef} class="k-input" type="text" /></label>
  </div>
  {#snippet actions()}
    <button type="button" class="k-btn is-primary" onclick={save}>Save</button>
  {/snippet}
</Dialog>

<style>
  .k-link {
    align-self: flex-end;
  }

  .u-code {
    flex: none;
    height: min(300px, 45vh);
  }

  .u-options {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-lg);
  }

  .u-extension {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin-left: auto;
    color: var(--text-secondary);
  }

  .u-extension input {
    width: 96px;
  }
</style>
