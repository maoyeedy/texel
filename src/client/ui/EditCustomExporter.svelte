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

  // One object derived from the imported metadata so all link attributes are
  // set in template order (href, class, target), matching the attribute order
  // of the React original.
  const DOCS_LINK = { href: appInfo.homepage, class: "color-800", target: "_blank" };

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

<div class="edit-custom-exporter-shader">
  <div class="edit-custom-exporter-content">
    <div>
      <a href={DOCS_LINK.href} class={DOCS_LINK.class} target={DOCS_LINK.target}>documentation</a>
    </div><div>
      <textarea bind:this={contentRef} class="edit-custom-exporter-data"></textarea>
    </div><div>
      <b>Allow trim:</b><input bind:this={allowTrimRef} class="border-color-gray" type="checkbox" /><b>Allow rotation:</b><input bind:this={allowRotationRef} class="border-color-gray" type="checkbox" /><b>File extension:</b><input bind:this={fileExtRef} class="border-color-gray" type="text" />
    </div><div class="edit-custom-exporter-controls">
      <div class="btn back-800 border-color-gray color-white" onclick={save}>SAVE</div>&nbsp;&nbsp;&nbsp;<div class="btn back-black border-color-gray color-white" onclick={close}>CANCEL</div>
    </div>
  </div>
</div>
