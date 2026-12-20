<script module lang="ts">
  // Defined at build time (vite define sets PLATFORM to "web").
  // Declared in a module script so it stays a top-level ambient declaration.
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onMount } from "svelte";

  import Storage from "../utils/Storage.ts";

  import exporters from "../exporters/index.ts";
  import { getExporterByType } from "../exporters/index.ts";
  import packers from "../packers/index.ts";
  import { getPackerByType } from "../packers/index.ts";
  import filters from "../filters/index.ts";
  import { getFilterByType } from "../filters/index.ts";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import { FileSystem } from "../platform/index.ts";

  import type { IPackOptions } from "../types.ts";

  import InspectorSection from "./InspectorSection.svelte";
  import InspectorField from "./InspectorField.svelte";

  const STORAGE_OPTIONS_KEY = "pack-options";
  const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

  /**
   * Pack options as edited in the properties form.
   * exporter/packer/filter hold type names here; getPackOptions() resolves
   * exporter and packer to their definitions before emitting changes.
   */
  interface IPackOptionsForm {
    textureName?: string;
    textureFormat?: string;
    removeFileExtension?: boolean;
    prependFolderName?: boolean;
    base64Export?: boolean;
    tinify?: boolean;
    tinifyKey?: string;
    scale?: number;
    filter?: string;
    exporter?: string;
    fileName?: string;
    savePath?: string;
    width?: number;
    height?: number;
    fixedSize?: boolean;
    powerOfTwo?: boolean;
    padding?: number;
    extrude?: number;
    allowRotation?: boolean;
    allowTrim?: boolean;
    trimMode?: string;
    alphaThreshold?: number | string;
    detectIdentical?: boolean;
    packer?: string;
    packerMethod?: string;
  }

  /** Form options after applyOptionsDefaults has filled in every field. */
  type IPackOptionsFull = Required<IPackOptionsForm>;

  // DOM refs (React createRef -> bind:this). Assigned at mount, read in handlers.
  let textureNameRef: HTMLInputElement;
  let textureFormatRef: HTMLSelectElement;
  let removeFileExtensionRef: HTMLInputElement;
  let prependFolderNameRef: HTMLInputElement;
  let base64ExportRef: HTMLInputElement;
  let tinifyRef: HTMLInputElement;
  let tinifyKeyRef: HTMLInputElement;
  let scaleRef: HTMLInputElement;
  let filterRef: HTMLSelectElement;
  let exporterRef: HTMLSelectElement;
  let editCustomFormatRef: HTMLDivElement;
  let fileNameRef: HTMLInputElement;
  let savePathRef: HTMLInputElement;
  let widthRef: HTMLInputElement;
  let heightRef: HTMLInputElement;
  let fixedSizeRef: HTMLInputElement;
  let powerOfTwoRef: HTMLInputElement;
  let paddingRef: HTMLInputElement;
  let extrudeRef: HTMLInputElement;
  let allowRotationRef: HTMLInputElement;
  let allowTrimRef: HTMLInputElement;
  let trimModeRef: HTMLSelectElement;
  let alphaThresholdRef: HTMLInputElement;
  let detectIdenticalRef: HTMLInputElement;
  let packerRef: HTMLSelectElement;
  let methodSelect: HTMLSelectElement;

  // Constructor equivalents: load persisted options, then the custom exporter
  // definition (which mutates the shared "custom" exporter entry).
  // Deliberately not $state: the original mutates packOptions without
  // re-rendering (React only re-renders on packer setState and parent renders).
  // svelte-ignore non_reactive_update
  let packOptions: IPackOptionsFull = loadOptions();
  loadCustomExporter();

  // Mount-time snapshot. packOptions is only ever replaced, never mutated in
  // place, so this reference keeps the first-render values forever. React
  // applies defaultValue/defaultChecked only when an element is created; these
  // constants keep the template expressions at the mount values so the compiled
  // attribute effects re-run as exact no-ops.
  const initialOptions = packOptions;
  const initialExporter = getExporterByType(initialOptions.exporter)!;
  const initialAllowRotation = initialOptions.allowRotation && initialExporter.allowRotation;
  const initialAllowTrim = initialOptions.allowTrim && initialExporter.allowTrim;

  // React state.packer: the only setState in the original component.
  let packer = $state(packOptions.packer);

  // React re-renders PackProperties when the packer select changes (setState)
  // and whenever MainLayout re-renders, which the pack cycle drives through
  // SHOW_SHADER/HIDE_SHADER (subscribed in onMount below). These render-time
  // values re-evaluate at exactly those moments and always read the current
  // packOptions, exactly like React's render().
  let renderTick = $state(0);
  let view = $derived.by(() => computeView(packer, renderTick));

  function loadCustomExporter(): void {
    const data = Storage.load(STORAGE_CUSTOM_EXPORTER_KEY);
    if (data) {
      const exporter = getExporterByType("custom")!;
      exporter.allowTrim = data.allowTrim;
      exporter.allowRotation = data.allowRotation;
      exporter.fileExt = data.fileExt;
      exporter.content = data.content;
    }
  }

  function loadOptions(): IPackOptionsFull {
    return applyOptionsDefaults(Storage.load(STORAGE_OPTIONS_KEY));
  }

  function applyOptionsDefaults(data: IPackOptionsForm | null): IPackOptionsFull {
    if (!data) data = {};

    data.textureName = data.textureName || "texture";
    data.textureFormat = data.textureFormat || "png";
    data.removeFileExtension = data.removeFileExtension === undefined ? false : data.removeFileExtension;
    data.prependFolderName = data.prependFolderName === undefined ? true : data.prependFolderName;
    data.scale = data.scale || 1;
    data.filter = getFilterByType(data.filter!) ? data.filter : filters[0].type;
    data.exporter = getExporterByType(data.exporter!) ? data.exporter : exporters[0].type;
    data.base64Export = data.base64Export === undefined ? false : data.base64Export;
    data.tinify = data.tinify === undefined ? false : data.tinify;
    data.tinifyKey = data.tinifyKey === undefined ? "" : data.tinifyKey;
    data.fileName = data.fileName || "pack-result";
    data.savePath = data.savePath || "";
    data.width = data.width === undefined ? 2048 : data.width;
    data.height = data.height === undefined ? 2048 : data.height;
    data.fixedSize = data.fixedSize === undefined ? false : data.fixedSize;
    data.powerOfTwo = data.powerOfTwo === undefined ? false : data.powerOfTwo;
    data.padding = data.padding === undefined ? 0 : data.padding;
    data.extrude = data.extrude === undefined ? 0 : data.extrude;
    data.allowRotation = data.allowRotation === undefined ? true : data.allowRotation;
    data.allowTrim = data.allowTrim === undefined ? true : data.allowTrim;
    data.trimMode = data.trimMode === undefined ? "trim" : data.trimMode;
    data.alphaThreshold = data.alphaThreshold || 0;
    data.detectIdentical = data.detectIdentical === undefined ? true : data.detectIdentical;
    data.packer = getPackerByType(data.packer!) ? data.packer : packers[0].type;

    let methodValid = false;
    const packerDef = getPackerByType(data.packer!)!;
    const packerMethods = Object.keys(packerDef.methods);
    for (const method of packerMethods) {
      if (method == data.packerMethod) {
        methodValid = true;
        break;
      }
    }

    if (!methodValid) data.packerMethod = packerMethods[0];

    return data as IPackOptionsFull;
  }

  function saveOptions(force: boolean = false): void {
    if (PLATFORM === "web" || force) {
      Storage.save(STORAGE_OPTIONS_KEY, packOptions);
    }
  }

  function updatePackOptions(): void {
    const data: IPackOptionsForm = {};

    data.textureName = textureNameRef.value;
    data.textureFormat = textureFormatRef.value;
    data.removeFileExtension = removeFileExtensionRef.checked;
    data.prependFolderName = prependFolderNameRef.checked;
    data.base64Export = base64ExportRef.checked;
    data.tinify = tinifyRef.checked;
    data.tinifyKey = tinifyKeyRef.value;
    data.scale = Number(scaleRef.value);
    data.filter = filterRef.value;
    data.exporter = exporterRef.value;
    data.fileName = fileNameRef.value;
    data.savePath = savePathRef.value;
    data.width = Number(widthRef.value) || 0;
    data.height = Number(heightRef.value) || 0;
    data.fixedSize = fixedSizeRef.checked;
    data.powerOfTwo = powerOfTwoRef.checked;
    data.padding = Number(paddingRef.value) || 0;
    data.extrude = Number(extrudeRef.value) || 0;
    data.allowRotation = allowRotationRef.checked;
    data.allowTrim = allowTrimRef.checked;
    data.trimMode = trimModeRef.value;
    data.alphaThreshold = alphaThresholdRef.value;
    data.detectIdentical = detectIdenticalRef.checked;
    data.packer = packerRef.value;
    data.packerMethod = methodSelect.value;

    packOptions = applyOptionsDefaults(data);
  }

  function refreshPackOptions(): void {
    textureNameRef.value = packOptions.textureName;
    textureFormatRef.value = packOptions.textureFormat;
    removeFileExtensionRef.checked = packOptions.removeFileExtension;
    prependFolderNameRef.checked = packOptions.prependFolderName;
    base64ExportRef.checked = packOptions.base64Export;
    tinifyRef.checked = packOptions.tinify;
    tinifyKeyRef.value = packOptions.tinifyKey;
    scaleRef.value = String(Number(packOptions.scale));
    filterRef.value = packOptions.filter;
    exporterRef.value = packOptions.exporter;
    fileNameRef.value = packOptions.fileName;
    savePathRef.value = packOptions.savePath;
    widthRef.value = String(Number(packOptions.width) || 0);
    heightRef.value = String(Number(packOptions.height) || 0);
    fixedSizeRef.checked = packOptions.fixedSize;
    powerOfTwoRef.checked = packOptions.powerOfTwo;
    paddingRef.value = String(Number(packOptions.padding) || 0);
    extrudeRef.value = String(Number(packOptions.extrude) || 0);
    allowRotationRef.checked = packOptions.allowRotation;
    allowTrimRef.checked = packOptions.allowTrim;
    trimModeRef.value = packOptions.trimMode;
    alphaThresholdRef.value = String(packOptions.alphaThreshold || 0);
    detectIdenticalRef.checked = packOptions.detectIdentical;
    packerRef.value = packOptions.packer;
    methodSelect.value = packOptions.packerMethod;
  }

  function getPackOptions(): IPackOptions {
    const data = Object.assign({}, packOptions) as unknown as IPackOptions;
    data.exporter = getExporterByType(packOptions.exporter)!;
    data.packer = getPackerByType(packOptions.packer)!;
    return data;
  }

  function emitChanges(): void {
    Observer.emit(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, getPackOptions());
  }

  function onPackerChange(e: Event): void {
    packer = (e.target as HTMLSelectElement).value;
    onPropChanged();
  }

  function onPropChanged(): void {
    updatePackOptions();
    saveOptions();

    emitChanges();
  }

  function onExporterChanged(): void {
    const exporter = getExporterByType(exporterRef.value)!;
    const allowTrimInput = allowTrimRef;
    const allowRotationInput = allowRotationRef;

    const doRefresh = allowTrimInput.checked !== exporter.allowTrim || allowRotationInput.checked !== exporter.allowRotation;

    allowTrimInput.checked = exporter.allowTrim;
    allowRotationInput.checked = exporter.allowRotation;

    updateEditCustomTemplateButton();

    onExporterPropChanged();
    if (doRefresh) onPropChanged();
  }

  function updateEditCustomTemplateButton(): void {
    const exporter = getExporterByType(exporterRef.value)!;
    editCustomFormatRef.style.visibility = exporter.type === "custom" ? "visible" : "hidden";
  }

  function onExporterPropChanged(): void {
    updatePackOptions();
    saveOptions();

    Observer.emit(GLOBAL_EVENT.PACK_EXPORTER_CHANGED, getPackOptions());
  }

  // Enter-key commit. The original shadows React.Component.forceUpdate with
  // this handler (keyCode 13); it is an ordinary keydown handler here.
  function handleEnterKey(e: KeyboardEvent): void {
    const key = e.keyCode || e.which;
    if (key === 13) onPropChanged();
  }

  function startExport(): void {
    Observer.emit(GLOBAL_EVENT.START_EXPORT);
  }

  function editCustomExporter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER);
  }

  function selectSavePath(): void {
    const dir = FileSystem.selectFolder();
    if (dir) {
      savePathRef.value = dir;
      onExporterPropChanged();
    }
  }

  // PackerMethods.render equivalent: method names of the given packer.
  function getMethods(packerType: string): string[] {
    const packerDef = getPackerByType(packerType);
    if (!packerDef) {
      throw new Error("Unknown packer " + packerType);
    }
    return Object.keys(packerDef.methods);
  }

  // Render-time values; see the renderTick comment above. The parameters make
  // the derived re-evaluate exactly when React would re-render.
  function computeView(_packer: string, _renderTick: number): { exporterRotationDisabled: boolean; exporterTrimDisabled: boolean; trimModeDisabled: boolean } {
    const exporter = getExporterByType(packOptions.exporter)!;
    return {
      exporterRotationDisabled: !exporter.allowRotation,
      exporterTrimDisabled: !exporter.allowTrim,
      trimModeDisabled: !exporter.allowTrim || !packOptions.allowTrim,
    };
  }

  onMount(() => {
    // React re-renders PackProperties whenever MainLayout re-renders; the pack
    // cycle drives that through SHOW_SHADER/HIDE_SHADER. Bump the render tick on
    // those events so the render-time values update at the same points.
    const bumpRenderTick = (): void => {
      renderTick++;
    };
    Observer.on(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
    Observer.on(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);

    // React applies defaultValue on the method select once at mount
    // (PackerMethods postMountWrapper -> updateOptions with setDefaultSelected)
    // and leaves later option changes to the browser fallback. Mirror that with
    // a one-time imperative set; no value attribute is rendered on the select.
    const initialMethod = initialOptions.packerMethod;
    const options = methodSelect.options;
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      if (option.value === initialMethod) {
        option.selected = true;
        option.defaultSelected = true;
        break;
      }
    }

    // componentDidMount equivalents, in the original order.
    updateEditCustomTemplateButton();
    emitChanges();

    return () => {
      Observer.off(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
      Observer.off(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);
    };
  });

  // Imperative API of the original class component (no current callers).
  export function setOptions(data: IPackOptionsForm | null): void {
    packOptions = applyOptionsDefaults(data);
    saveOptions();
    refreshPackOptions();
    emitChanges();
  }
</script>

<div class="props-list">
  <InspectorSection title="Export">
    <InspectorField label="Texture Name" title="Texture name for export">
      <input bind:this={textureNameRef} type="text" defaultValue={initialOptions.textureName} onblur={onExporterPropChanged} />
    </InspectorField>
    <InspectorField label="Texture Format" title="Texture format for export">
      <select bind:this={textureFormatRef} defaultValue={initialOptions.textureFormat} onchange={onExporterChanged}>
        <option value="png">png</option>
        <option value="jpg">jpg</option>
      </select>
    </InspectorField>
    <div class={PLATFORM !== "web" ? "hidden" : ""}>
      <InspectorField label="File Name" title="Result file name">
        <input bind:this={fileNameRef} type="text" defaultValue={initialOptions.fileName} onblur={onExporterPropChanged} />
      </InspectorField>
    </div>
    <InspectorField label="Exporter" title="Export format">
      <select bind:this={exporterRef} onchange={onExporterChanged} defaultValue={initialOptions.exporter}>
        {#each exporters as node (node.type)}
          <option>{node.type}</option>
        {/each}
      </select>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div bind:this={editCustomFormatRef} class="edit-button" onclick={editCustomExporter}></div>
    </InspectorField>
    <div class={PLATFORM === "web" ? "hidden" : ""}>
      <InspectorField label="Save Path" title="Path to save pack results">
        <input bind:this={savePathRef} type="text" defaultValue={initialOptions.savePath} onblur={onExporterPropChanged} />
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="folder-button" onclick={selectSavePath}></div>
      </InspectorField>
    </div>
    <div class={PLATFORM === "web" ? "hidden" : ""}>
      <InspectorField label="Tinify" title="Tinify using https://tinypng.com">
        <input bind:this={tinifyRef} type="checkbox" defaultChecked={initialOptions.tinify} onchange={onExporterPropChanged} />
      </InspectorField>
    </div>
    <div class={PLATFORM === "web" ? "hidden" : ""}>
      <InspectorField label="TinyPNG Key" title="TinyPNG key https://tinypng.com/developers ">
        <input bind:this={tinifyKeyRef} type="text" defaultValue={initialOptions.tinifyKey} onblur={onExporterPropChanged} />
      </InspectorField>
    </div>
    <button class="export-button" onclick={startExport}>Export</button>
  </InspectorSection>

  <InspectorSection title="Size">
    <InspectorField label="Width" title="Max texture width">
      <input bind:this={widthRef} type="number" min="0" defaultValue={String(initialOptions.width)} onblur={onPropChanged} onkeydown={handleEnterKey} />
    </InspectorField>
    <InspectorField label="Height" title="Max texture height">
      <input bind:this={heightRef} type="number" min="0" defaultValue={String(initialOptions.height)} onblur={onPropChanged} onkeydown={handleEnterKey} />
    </InspectorField>
    <InspectorField label="Fixed Size" title="Fixed texture size">
      <input bind:this={fixedSizeRef} type="checkbox" onchange={onPropChanged} defaultChecked={initialOptions.fixedSize} />
    </InspectorField>
    <InspectorField label="Power of Two" title="Power of two texture size ">
      <input bind:this={powerOfTwoRef} type="checkbox" onchange={onPropChanged} defaultChecked={initialOptions.powerOfTwo} />
    </InspectorField>
  </InspectorSection>

  <InspectorSection title="Sprites">
    <InspectorField label="Padding" title="Sprites padding">
      <input bind:this={paddingRef} type="number" defaultValue={String(initialOptions.padding)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
    </InspectorField>
    <InspectorField label="Extrude" title="Sprites border pixels extrude size">
      <input bind:this={extrudeRef} type="number" defaultValue={String(initialOptions.extrude)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
    </InspectorField>
    <InspectorField label="Allow Rotation" title="Allow sprites rotation">
      <input bind:this={allowRotationRef} type="checkbox" onchange={onPropChanged} defaultChecked={initialAllowRotation} disabled={view.exporterRotationDisabled} />
    </InspectorField>
    <InspectorField label="Allow Trim" title="Allow sprites trim">
      <input bind:this={allowTrimRef} type="checkbox" onchange={onPropChanged} defaultChecked={initialAllowTrim} disabled={view.exporterTrimDisabled} />
    </InspectorField>
    <InspectorField label="Trim Mode" title="Trim mode variants">
      <select bind:this={trimModeRef} onchange={onPropChanged} defaultValue={initialOptions.trimMode} disabled={view.trimModeDisabled}>
        <option value="trim">trim</option>
        <option value="crop">crop</option>
      </select>
    </InspectorField>
    <InspectorField label="Alpha Threshold" title="Alpha threshold value">
      <input
        bind:this={alphaThresholdRef}
        type="number"
        defaultValue={String(initialOptions.alphaThreshold)}
        min="0"
        max="255"
        onblur={onPropChanged}
        onkeydown={handleEnterKey}
      />
    </InspectorField>
    <InspectorField label="Detect Identical" title="Detect identical sprites">
      <input bind:this={detectIdenticalRef} type="checkbox" onchange={onPropChanged} defaultChecked={initialOptions.detectIdentical} />
    </InspectorField>
  </InspectorSection>

  <InspectorSection title="Processing">
    <InspectorField label="Scale" title="Base texture scale">
      <input bind:this={scaleRef} type="number" min="0" defaultValue={String(initialOptions.scale)} onblur={onPropChanged} />
    </InspectorField>
    <InspectorField label="Filter" title="Filter for result texture">
      <select bind:this={filterRef} onchange={onExporterChanged} defaultValue={initialOptions.filter}>
        {#each filters as node (node.type)}
          <option>{node.type}</option>
        {/each}
      </select>
    </InspectorField>
    <InspectorField label="Packer" title="Packer">
      <select bind:this={packerRef} onchange={onPackerChange} defaultValue={initialOptions.packer}>
        {#each packers as node (node.type)}
          <option>{node.type}</option>
        {/each}
      </select>
    </InspectorField>
    <InspectorField label="Method" title="Packer method">
      <select bind:this={methodSelect} onchange={onPropChanged}>
        {#each getMethods(packer) as item (item)}
          <option value={item}>{item}</option>
        {/each}
      </select>
    </InspectorField>
  </InspectorSection>

  <InspectorSection title="Naming">
    <InspectorField label="Remove File Extension" title="Remove file ext in sprites name">
      <input bind:this={removeFileExtensionRef} type="checkbox" defaultChecked={initialOptions.removeFileExtension} onchange={onExporterPropChanged} />
    </InspectorField>
    <InspectorField label="Prepend Folder Name" title="Prepend folder name to file name">
      <input bind:this={prependFolderNameRef} type="checkbox" defaultChecked={initialOptions.prependFolderName} onchange={onExporterPropChanged} />
    </InspectorField>
    <InspectorField label="Export to Base64" title="Export to base64 format (if possible)">
      <input bind:this={base64ExportRef} type="checkbox" defaultChecked={initialOptions.base64Export} onchange={onExporterPropChanged} />
    </InspectorField>
  </InspectorSection>
</div>

<style>
  .props-list {
    display: block;
    background: var(--pane-bg);
    color: var(--text-default);
    font-size: var(--font-size-body);
    font-family: var(--font-family);
  }

  .hidden {
    display: none;
  }

  input[type="text"],
  input[type="number"] {
    background: var(--input-bg);
    border: var(--border-hairline) solid var(--input-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    height: var(--input-height);
    padding: var(--field-row-gap) var(--space-1);
    font-size: var(--font-size-body);
    font-family: var(--font-family);
    box-sizing: border-box;
  }

  input[type="text"]:hover,
  input[type="number"]:hover {
    border-color: var(--input-hover-border);
  }

  input[type="text"]:focus,
  input[type="number"]:focus {
    border-color: var(--input-focus-border);
    outline: none;
  }

  input[type="number"] {
    width: 60px;
  }

  input[type="checkbox"] {
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    accent-color: var(--input-focus-border);
    margin: 0;
    cursor: pointer;
  }

  input[type="checkbox"]:disabled {
    opacity: var(--button-disabled-opacity);
    cursor: default;
  }

  select {
    background: var(--dropdown-bg);
    border: var(--border-hairline) solid var(--input-border);
    border-radius: var(--radius-small);
    color: var(--input-text);
    height: var(--input-height);
    font-size: var(--font-size-body);
    font-family: var(--font-family);
    padding: 0 var(--space-1);
    box-sizing: border-box;
    cursor: pointer;
  }

  select:hover {
    border-color: var(--input-hover-border);
  }

  select:focus {
    border-color: var(--input-focus-border);
    outline: none;
  }

  select:disabled {
    opacity: var(--button-disabled-opacity);
    cursor: default;
  }

  .export-button {
    display: block;
    width: 100%;
    height: var(--button-height-default);
    background: var(--button-bg);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    color: var(--button-text);
    font-weight: var(--font-weight-semibold);
    font-size: var(--font-size-body);
    font-family: var(--font-family);
    cursor: pointer;
    margin-top: var(--space-1);
    padding: 0 var(--space-2);
  }

  .export-button:hover {
    background: var(--button-hover);
  }

  .export-button:active {
    background: var(--button-pressed);
  }

  .edit-button {
    width: var(--space-4);
    height: var(--space-4);
    background-image: url("/static/images/edit_icon.png");
    background-size: contain;
    background-repeat: no-repeat;
    background-position: center;
    cursor: pointer;
    flex-shrink: 0;
  }

  .folder-button {
    width: var(--space-4);
    height: var(--space-4);
    background-image: url("/static/images/folder_icon.png");
    background-size: contain;
    background-repeat: no-repeat;
    background-position: center;
    cursor: pointer;
    flex-shrink: 0;
  }
</style>
