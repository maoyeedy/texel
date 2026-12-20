<script lang="ts">
  import { onMount } from "svelte";

  import Storage from "../utils/Storage.ts";
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import { getExporterByType, loadMustache } from "../exporters/index.ts";
  import appInfoJson from "../../../package.json";

  const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

  /** App metadata consumed by this component (read from the root package.json). */
  interface IAppInfo {
    homepage: string;
  }

  const appInfo = appInfoJson as unknown as IAppInfo;

  const DOCS_LINK = { href: appInfo.homepage, target: "_blank" };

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

  function close(): void {
    Observer.emit(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER);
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

      Observer.emit(GLOBAL_EVENT.HIDE_EDIT_CUSTOM_EXPORTER);
    } catch (e) {
      Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, `Export error: ${(e as Error).message}`);
    }
  }
</script>

<div class="exporter-backdrop">
  <div class="exporter-dialog" role="dialog" aria-modal="true">
    <div class="dialog-titlebar">
      <span class="dialog-title">Custom Exporter</span>
      <a class="docs-link" href={DOCS_LINK.href} target={DOCS_LINK.target}>documentation</a>
    </div>
    <div class="dialog-content">
      <textarea bind:this={contentRef} class="template-input"></textarea>
      <div class="options-row">
        <label class="check-label"><input bind:this={allowTrimRef} type="checkbox" />Allow Trim</label>
        <label class="check-label"><input bind:this={allowRotationRef} type="checkbox" />Allow Rotation</label>
        <span class="field-label">File Extension</span>
        <input bind:this={fileExtRef} class="ext-input" type="text" />
      </div>
    </div>
    <div class="dialog-buttons">
      <button type="button" class="dialog-button primary" onclick={save}>Save</button>
      <button type="button" class="dialog-button" onclick={close}>Cancel</button>
    </div>
  </div>
</div>

<style>
  .exporter-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .exporter-dialog {
    background: var(--window-bg);
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    width: 640px;
    max-width: 90vw;
    max-height: 80vh;
    display: flex;
    flex-direction: column;
  }

  .dialog-titlebar {
    background: var(--inspector-titlebar);
    padding: var(--space-2) var(--space-3);
    border-bottom: var(--border-hairline) solid var(--inspector-titlebar-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .dialog-title {
    font-weight: var(--font-weight-semibold);
    font-size: var(--font-size-body);
    color: var(--text-default);
  }

  .docs-link {
    color: var(--text-link);
    font-size: var(--font-size-body);
  }

  .dialog-content {
    flex: 1;
    min-height: 0;
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow-y: auto;
  }

  .template-input {
    flex: 1;
    min-height: 300px;
    background: var(--input-bg);
    border: var(--border-hairline) solid var(--input-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    font-family: monospace;
    font-size: var(--font-size-body);
    padding: var(--space-2);
    resize: none;
  }

  .template-input:focus {
    border-color: var(--input-focus-border);
  }

  .options-row {
    display: flex;
    gap: var(--space-4);
    align-items: center;
    padding: var(--space-2) 0;
    flex-shrink: 0;
  }

  .check-label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-label);
    font-size: var(--font-size-body);
    cursor: pointer;
  }

  .check-label input[type="checkbox"] {
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    margin: 0;
    accent-color: var(--input-focus-border);
    cursor: pointer;
  }

  .field-label {
    color: var(--text-label);
    font-size: var(--font-size-body);
  }

  .ext-input {
    width: 80px;
    height: var(--input-height);
    background: var(--input-bg);
    border: var(--border-hairline) solid var(--input-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    padding: var(--field-row-gap) var(--space-1);
  }

  .ext-input:focus {
    border-color: var(--input-focus-border);
  }

  .dialog-buttons {
    padding: var(--space-2) var(--space-3);
    border-top: var(--border-hairline) solid var(--window-border);
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    flex-shrink: 0;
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
