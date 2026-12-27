<script module lang="ts">
  // Defined at build time (vite define sets PLATFORM to "web").
  // Declared in a module script so it stays a top-level ambient declaration.
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onMount } from "svelte";

  import Storage from "../utils/Storage.ts";

  import exporters, { getExporterByType } from "../exporters/index.ts";
  import { FORMAT_LABELS } from "../exporters/labels.ts";
  import packers, { getPackerByType } from "../packers/index.ts";
  import filters from "../filters/index.ts";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";

  import { Folder } from "../platform/index.ts";

  import type { IExporterDef, IPackOptions } from "../types.ts";

  import InspectorSection from "./InspectorSection.svelte";
  import InspectorField from "./InspectorField.svelte";
  import { shownChoice, storedChoice } from "./exporterChoices.ts";
  import { applyOptionsDefaults, isDefaultOptions, prependsFolder, removesExtension, resetOptions, type IPackOptionsForm, type IPackOptionsFull } from "./packOptions.ts";
  import { offerResetUndo } from "./resetUndo.ts";
  import Icon from "./Icon.svelte";
  import Select from "./kit/Select.svelte";
  import { cutText } from "./kit/cutText.ts";
  import { exportFileNames, fileLine } from "../exporters/fileNames.ts";
  import { FILTER_MODES, UNITY } from "../exporters/unity.ts";
  import { MAX_SIDE, sizeLimit } from "../maxSize.ts";
  import type { IPackFailure } from "../APP.ts";
  import type { IPackedSheetData } from "./types.ts";

  const STORAGE_OPTIONS_KEY = "pack-options";
  const STORAGE_CUSTOM_EXPORTER_KEY = "custom-exporter";

  // DOM refs (React createRef -> bind:this). Assigned at mount, read in handlers.
  let textureNameRef: HTMLInputElement;
  let removeFileExtensionRef: HTMLInputElement;
  let prependFolderNameRef: HTMLInputElement;
  let base64ExportRef: HTMLInputElement;
  let tinifyRef: HTMLInputElement;
  let tinifyKeyRef: HTMLInputElement;
  let scaleRef: HTMLInputElement;
  let fileNameRef: HTMLInputElement;
  let widthRef: HTMLInputElement;
  let heightRef: HTMLInputElement;
  let fixedSizeRef: HTMLInputElement;
  let powerOfTwoRef: HTMLInputElement;
  let paddingRef: HTMLInputElement;
  let extrudeRef: HTMLInputElement;
  let allowRotationRef: HTMLInputElement;
  let allowTrimRef: HTMLInputElement;
  let alphaThresholdRef: HTMLInputElement;
  let detectIdenticalRef: HTMLInputElement;
  let pixelsPerUnitRef: HTMLInputElement;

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
  const initialAllowRotation = shownChoice(initialOptions.allowRotation, initialExporter.allowRotation);
  const initialAllowTrim = shownChoice(initialOptions.allowTrim, initialExporter.allowTrim);

  // The dropdowns, which hold their own value; the other fields are read through their refs.
  let textureFormat = $state(packOptions.textureFormat);
  let filter = $state(packOptions.filter);
  let exporterType = $state(packOptions.exporter);
  let trimMode = $state(packOptions.trimMode);
  let packer = $state(packOptions.packer);
  let packerMethod = $state(packOptions.packerMethod);
  let filterMode = $state(packOptions.filterMode);

  // These render-time values re-evaluate when the dropdowns change and when the pack
  // cycle runs (SHOW_SHADER/HIDE_SHADER), always reading the current packOptions.
  let renderTick = $state(0);
  let view = $derived.by(() => computeView(packer, renderTick));

  function loadCustomExporter(): void {
    const data = Storage.load(STORAGE_CUSTOM_EXPORTER_KEY) as IExporterDef | null;
    if (data) {
      const exporter = getExporterByType("custom")!;
      exporter.allowTrim = data.allowTrim;
      exporter.allowRotation = data.allowRotation;
      exporter.fileExt = data.fileExt;
      exporter.content = data.content;
    }
  }

  function loadOptions(): IPackOptionsFull {
    return applyOptionsDefaults(Storage.load(STORAGE_OPTIONS_KEY) as IPackOptionsForm | null);
  }

  function saveOptions(force: boolean = false): void {
    if (PLATFORM === "web" || force) {
      Storage.save(STORAGE_OPTIONS_KEY, packOptions);
    }
  }

  function updatePackOptions(): void {
    const data: IPackOptionsForm = {};

    data.textureName = textureNameRef.value;
    data.textureFormat = textureFormat;
    // The two naming boxes show the Unity format's own choices while that format is picked.
    const unity = exporterType === UNITY;
    data.removeFileExtension = unity ? packOptions.removeFileExtension : removeFileExtensionRef.checked;
    data.unityRemoveFileExtension = unity ? removeFileExtensionRef.checked : packOptions.unityRemoveFileExtension;
    const pixelsPerUnit = Number(pixelsPerUnitRef.value);
    data.pixelsPerUnit = pixelsPerUnit > 0 && Number.isFinite(pixelsPerUnit) ? pixelsPerUnit : packOptions.pixelsPerUnit;
    data.filterMode = filterMode;
    data.prependFolderName = unity ? packOptions.prependFolderName : prependFolderNameRef.checked;
    data.unityPrependFolderName = unity ? prependFolderNameRef.checked : packOptions.unityPrependFolderName;
    data.base64Export = base64ExportRef.checked;
    data.tinify = tinifyRef.checked;
    data.tinifyKey = tinifyKeyRef.value;
    data.scale = Number(scaleRef.value);
    data.filter = filter;
    data.exporter = exporterType;
    data.fileName = fileNameRef.value;
    data.width = Number(widthRef.value) || 0;
    data.height = Number(heightRef.value) || 0;
    data.fixedSize = fixedSizeRef.checked;
    data.powerOfTwo = powerOfTwoRef.checked;
    data.padding = Number(paddingRef.value) || 0;
    data.extrude = Number(extrudeRef.value) || 0;
    const exporter = getExporterByType(exporterType)!;
    data.allowRotation = storedChoice(allowRotationRef.checked, packOptions.allowRotation, exporter.allowRotation);
    data.allowTrim = storedChoice(allowTrimRef.checked, packOptions.allowTrim, exporter.allowTrim);
    data.trimMode = trimMode;
    data.alphaThreshold = alphaThresholdRef.value;
    data.detectIdentical = detectIdenticalRef.checked;
    data.packer = packer;
    data.packerMethod = packerMethod;

    packOptions = applyOptionsDefaults(data);
    // A size beyond the limit shows as what it became.
    if (Number(widthRef.value) !== packOptions.width) widthRef.value = String(packOptions.width);
    if (Number(heightRef.value) !== packOptions.height) heightRef.value = String(packOptions.height);
    if (Number(pixelsPerUnitRef.value) !== packOptions.pixelsPerUnit) pixelsPerUnitRef.value = String(packOptions.pixelsPerUnit);
    // A packer without the chosen method gets its first one.
    packerMethod = packOptions.packerMethod;
    // The disabled state of the boxes follows the exporter, with or without a repack.
    renderTick++;
    settingsChanged?.(packOptions);
  }

  function refreshPackOptions(): void {
    textureNameRef.value = packOptions.textureName;
    textureFormat = packOptions.textureFormat;
    base64ExportRef.checked = packOptions.base64Export;
    tinifyRef.checked = packOptions.tinify;
    tinifyKeyRef.value = packOptions.tinifyKey;
    scaleRef.value = String(Number(packOptions.scale));
    filter = packOptions.filter;
    exporterType = packOptions.exporter;
    fileNameRef.value = packOptions.fileName;
    widthRef.value = String(Number(packOptions.width) || 0);
    heightRef.value = String(Number(packOptions.height) || 0);
    fixedSizeRef.checked = packOptions.fixedSize;
    powerOfTwoRef.checked = packOptions.powerOfTwo;
    paddingRef.value = String(Number(packOptions.padding) || 0);
    extrudeRef.value = String(Number(packOptions.extrude) || 0);
    showChoices();
    trimMode = packOptions.trimMode;
    alphaThresholdRef.value = String(packOptions.alphaThreshold || 0);
    detectIdenticalRef.checked = packOptions.detectIdentical;
    packer = packOptions.packer;
    packerMethod = packOptions.packerMethod;
    pixelsPerUnitRef.value = String(packOptions.pixelsPerUnit);
    filterMode = packOptions.filterMode;
  }

  /** Ticks the trim and rotation boxes for the selected exporter; true if that changed one. */
  function showChoices(): boolean {
    const exporter = getExporterByType(exporterType)!;
    const trim = shownChoice(packOptions.allowTrim, exporter.allowTrim);
    const rotation = shownChoice(packOptions.allowRotation, exporter.allowRotation);
    const changed = allowTrimRef.checked !== trim || allowRotationRef.checked !== rotation;

    allowTrimRef.checked = trim;
    allowRotationRef.checked = rotation;
    removeFileExtensionRef.checked = removesExtension(packOptions, exporterType);
    prependFolderNameRef.checked = prependsFolder(packOptions, exporterType);

    return changed;
  }

  function getPackOptions(): IPackOptions {
    const data = Object.assign({}, packOptions) as unknown as IPackOptions;
    data.exporter = getExporterByType(packOptions.exporter)!;
    data.packer = getPackerByType(packOptions.packer)!;
    data.removeFileExtension = removesExtension(packOptions, packOptions.exporter);
    data.prependFolderName = prependsFolder(packOptions, packOptions.exporter);
    return data;
  }

  function emitChanges(): void {
    Observer.emit(GLOBAL_EVENT.PACK_OPTIONS_CHANGED, getPackOptions());
  }

  function onPropChanged(): void {
    updatePackOptions();
    saveOptions();

    emitChanges();
  }

  function onExporterChanged(): void {
    const doRefresh = showChoices();

    onExporterPropChanged();
    if (doRefresh) onPropChanged();
  }

  // Saving can change the template and what it supports, so the sheet may no longer match.
  function onCustomExporterSaved(): void {
    showChoices();
    onPropChanged();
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

  const canSave = Folder.isSupported();

  function startSave(): void {
    Observer.emit(GLOBAL_EVENT.START_SAVE);
  }

  function editCustomExporter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_EDIT_CUSTOM_EXPORTER);
  }

  const unityTitle = (title: string): string => (exporterType === UNITY ? title : "Only for the Unity format");

  const FILTER_LABELS: Record<string, string> = { mask: "mask (silhouette)", grayscale: "grayscale (Rec.709)" };
  const formatOptions = exporters.map((node) => ({ value: node.type, label: FORMAT_LABELS[node.type] ?? node.type, meta: node.fileExt ? `.${node.fileExt}` : undefined }));
  const imageOptions = [
    { value: "png", label: "PNG (RGBA)" },
    { value: "jpg", label: "JPG (RGB)" },
  ];
  const trimOptions = [
    { value: "trim", label: "trim (keep offset)" },
    { value: "crop", label: "crop (discard offset)" },
  ];
  const filterOptions = filters.map((node) => ({ value: node.type, label: FILTER_LABELS[node.type] ?? node.type }));
  const packerOptions = packers.map((node) => ({ value: node.type, label: node.type }));

  // How the latest pack went: its sheet count, or why it failed.
  let sheets = $state(0);
  let failure = $state.raw<IPackFailure | null>(null);

  let sizeNote = $derived.by(() => {
    void renderTick;
    const { width, height, powerOfTwo } = packOptions;
    const limitWidth = sizeLimit(width, powerOfTwo);
    const limitHeight = sizeLimit(height, powerOfTwo);
    if (!limitWidth && !limitHeight) return "No limit";
    const rounds = limitWidth !== (width || 0) || limitHeight !== (height || 0);
    return `${rounds ? "Rounds to" : "At most"} ${limitWidth || "any"}x${limitHeight || "any"}`;
  });

  // What the export will hold.
  let files = $derived.by(() => {
    void renderTick;
    if (!sheets || failure) return null;
    const { fileExt } = getExporterByType(packOptions.exporter)!;
    return exportFileNames(packOptions.textureName, packOptions.textureFormat, fileExt, sheets);
  });

  let exportBlocked = $derived(failure ? "A sprite does not fit, see the preview" : sheets ? "" : "Add sprites first");

  function onPackComplete(result: IPackedSheetData[]): void {
    sheets = result.length;
    failure = null;
  }

  function onPackFailed(next: IPackFailure): void {
    failure = next;
  }

  // A fix from the preview's notice goes through the fields, as if typed.
  function onSetOptions(options: { width?: number; height?: number; powerOfTwo?: boolean; prependFolderName?: boolean; removeFileExtension?: boolean }): void {
    if (options.removeFileExtension !== undefined) removeFileExtensionRef.checked = options.removeFileExtension;
    if (options.prependFolderName !== undefined) prependFolderNameRef.checked = options.prependFolderName;
    if (options.width !== undefined) widthRef.value = String(options.width);
    if (options.height !== undefined) heightRef.value = String(options.height);
    if (options.powerOfTwo !== undefined) powerOfTwoRef.checked = options.powerOfTwo;
    onPropChanged();
  }

  // Subscribed at init: the first pack may finish before anything is mounted.
  Observer.on(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
  Observer.on(GLOBAL_EVENT.PACK_FAILED, onPackFailed);

  // Method names of the given packer.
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
    const bumpRenderTick = (): void => {
      renderTick++;
    };
    Observer.on(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
    Observer.on(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);
    Observer.on(GLOBAL_EVENT.CUSTOM_EXPORTER_SAVED, onCustomExporterSaved);
    Observer.on(GLOBAL_EVENT.SET_PACK_OPTIONS, onSetOptions);

    emitChanges();

    return () => {
      Observer.off(GLOBAL_EVENT.SHOW_SHADER, bumpRenderTick);
      Observer.off(GLOBAL_EVENT.HIDE_SHADER, bumpRenderTick);
      Observer.off(GLOBAL_EVENT.CUSTOM_EXPORTER_SAVED, onCustomExporterSaved);
      Observer.off(GLOBAL_EVENT.SET_PACK_OPTIONS, onSetOptions);
      Observer.off(GLOBAL_EVENT.PACK_COMPLETE, onPackComplete);
      Observer.off(GLOBAL_EVENT.PACK_FAILED, onPackFailed);
    };
  });

  function setOptions(data: IPackOptionsForm): void {
    packOptions = applyOptionsDefaults({ ...data });
    saveOptions();
    refreshPackOptions();
    renderTick++;
    emitChanges();
  }

  let atDefaults = $derived.by(() => {
    void renderTick;
    return isDefaultOptions(packOptions);
  });

  let settingsEl: HTMLDivElement;
  /** Told of every edit, so that the Undo of a Reset ends with the first change. */
  let settingsChanged: ((current: IPackOptionsFull) => void) | undefined;

  /**
   * Reset disables itself, and the focus would fall to the page. It goes to the first section head in view:
   * a button, so that no key typed next changes a setting.
   */
  function focusSetting(): void {
    const { top } = settingsEl.getBoundingClientRect();
    const heads = [...settingsEl.querySelectorAll<HTMLElement>(".k-section-toggle")];
    (heads.find((head) => head.getBoundingClientRect().top >= top) ?? heads[0])?.focus({ preventScroll: true });
  }

  function reset(): void {
    const before = packOptions;
    focusSetting();
    setOptions(resetOptions(before));
    settingsChanged = offerResetUndo(packOptions, () => {
      setOptions(before);
      // The Undo button is gone with its message, and Delete from the page would remove sprites.
      if (document.activeElement?.closest(".k-statusbar")) focusSetting();
    });
  }
</script>

<div class="k-panebar">
  <h2 class="k-title">Inspector</h2>
  <span class="k-spacer"></span>
  <button type="button" class="k-btn is-ghost" title="Set every setting back to its default" disabled={atDefaults} onclick={reset}>Reset</button>
</div>

<div class="k-scroll" bind:this={settingsEl}>
  <div class="k-stack">
    <InspectorSection title="Export">
      <InspectorField label="Texture Name" title="Texture name for export" id="opt-textureName">
        <input id="opt-textureName" bind:this={textureNameRef} type="text" class="k-input" defaultValue={initialOptions.textureName} onblur={onExporterPropChanged} />
      </InspectorField>
      <InspectorField label="Image Format" title="Texture format for export">
        <Select
          label="Image Format"
          title="Texture format for export"
          options={imageOptions}
          value={textureFormat}
          onchange={(picked) => {
            textureFormat = picked;
            onExporterChanged();
          }}
        />
      </InspectorField>
      <div class="u-rows" hidden={PLATFORM !== "web"}>
      <InspectorField label="ZIP Filename" title="Result file name" id="opt-fileName">
        <input id="opt-fileName" bind:this={fileNameRef} type="text" class="k-input" defaultValue={initialOptions.fileName} onblur={onExporterPropChanged} />
      </InspectorField>
      </div>
      <InspectorField label="Data Format" title="Export format">
        <Select
          label="Data Format"
          options={formatOptions}
          value={exporterType}
          filter="Filter formats"
          onchange={(picked) => {
            exporterType = picked;
            onExporterChanged();
          }}
        />
        {#if exporterType === "custom"}
          <button type="button" class="k-btn is-icon" title="Edit Custom Exporter" aria-label="Edit Custom Exporter" onclick={editCustomExporter}><Icon name="pencil-simple" /></button>
        {/if}
      </InspectorField>
      <!-- Desktop-only settings, kept for the form they are read through. -->
      <div class="u-rows" hidden={PLATFORM === "web"}>
      <InspectorField label="Tinify" title="Tinify using https://tinypng.com" id="opt-tinify">
        <input id="opt-tinify" bind:this={tinifyRef} type="checkbox" class="k-check" defaultChecked={initialOptions.tinify} onchange={onExporterPropChanged} />
      </InspectorField>
      <InspectorField label="TinyPNG Key" title="TinyPNG key https://tinypng.com/developers" id="opt-tinifyKey">
        <input id="opt-tinifyKey" bind:this={tinifyKeyRef} type="text" class="k-input" defaultValue={initialOptions.tinifyKey} onblur={onExporterPropChanged} />
      </InspectorField>
      </div>
      <!-- Unity only. Disabled for the other formats, not hidden: picking a format moves nothing. -->
      <InspectorField label="Pixels Per Unit" title={unityTitle("Sprite pixels in one Unity unit, at Export Scale 1")} id="opt-pixelsPerUnit">
        <input id="opt-pixelsPerUnit" bind:this={pixelsPerUnitRef} type="number" class="k-input u-number" defaultValue={String(initialOptions.pixelsPerUnit)} min="0" disabled={exporterType !== UNITY} onblur={onExporterPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <InspectorField label="Filter Mode" title={unityTitle("How Unity samples the texture")}>
        <Select
          label="Filter Mode"
          title={unityTitle("How Unity samples the texture")}
          disabled={exporterType !== UNITY}
          options={FILTER_MODES.map((mode) => ({ value: mode, label: mode }))}
          value={filterMode}
          onchange={(picked) => {
            filterMode = picked;
            onExporterPropChanged();
          }}
        />
      </InspectorField>
    </InspectorSection>

    <InspectorSection title="Size">
      <InspectorField label="Max Width" title="Max texture width" id="opt-width">
        <input id="opt-width" bind:this={widthRef} type="number" class="k-input u-number" aria-invalid={failure?.size?.wide || undefined} aria-describedby="size-note" defaultValue={String(initialOptions.width)} min="0" max={MAX_SIDE} onblur={onPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <InspectorField label="Max Height" title="Max texture height" id="opt-height">
        <input id="opt-height" bind:this={heightRef} type="number" class="k-input u-number" aria-invalid={failure?.size?.high || undefined} aria-describedby="size-note" defaultValue={String(initialOptions.height)} min="0" max={MAX_SIDE} onblur={onPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <p id="size-note" class={["k-note k-num u-size-note", failure?.size && "is-err"]} title="Limit for one sheet. Sprites that do not fit go to another sheet. 0 = no limit.">{sizeNote}</p>
      <InspectorField label="Fixed Size" title="Fixed texture size" id="opt-fixedSize">
        <input id="opt-fixedSize" bind:this={fixedSizeRef} type="checkbox" class="k-check" defaultChecked={initialOptions.fixedSize} onchange={onPropChanged} />
      </InspectorField>
      <InspectorField label="Power of Two" title="Power of two texture size" id="opt-powerOfTwo">
        <input id="opt-powerOfTwo" bind:this={powerOfTwoRef} type="checkbox" class="k-check" defaultChecked={initialOptions.powerOfTwo} onchange={onPropChanged} />
      </InspectorField>
    </InspectorSection>

    <InspectorSection title="Sprites">
      <InspectorField label="Padding" title="Sprites padding" id="opt-padding">
        <input id="opt-padding" bind:this={paddingRef} type="number" class="k-input u-number" defaultValue={String(initialOptions.padding)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <InspectorField label="Extrude" title="Sprites border pixels extrude size" id="opt-extrude">
        <input id="opt-extrude" bind:this={extrudeRef} type="number" class="k-input u-number" defaultValue={String(initialOptions.extrude)} min="0" oninput={onPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <InspectorField label="Allow Rotation" title="Allow sprites rotation" id="opt-allowRotation">
        <input id="opt-allowRotation" bind:this={allowRotationRef} type="checkbox" class="k-check" defaultChecked={initialAllowRotation} onchange={onPropChanged} disabled={view.exporterRotationDisabled} />
      </InspectorField>
      <InspectorField label="Allow Trim" title="Allow sprites trim" id="opt-allowTrim">
        <input id="opt-allowTrim" bind:this={allowTrimRef} type="checkbox" class="k-check" defaultChecked={initialAllowTrim} onchange={onPropChanged} disabled={view.exporterTrimDisabled} />
      </InspectorField>
      <InspectorField label="Trim Mode" title="Trim mode variants">
        <Select
          label="Trim Mode"
          title="Trim mode variants"
          options={trimOptions}
          value={trimMode}
          disabled={view.trimModeDisabled}
          onchange={(picked) => {
            trimMode = picked;
            onPropChanged();
          }}
        />
      </InspectorField>
      <InspectorField label="Alpha Threshold" title="Alpha threshold value" id="opt-alphaThreshold">
        <input id="opt-alphaThreshold" bind:this={alphaThresholdRef} type="number" class="k-input u-number" defaultValue={String(initialOptions.alphaThreshold)} min="0" max="255" onblur={onPropChanged} onkeydown={handleEnterKey} />
      </InspectorField>
      <InspectorField label="Detect Identical" title="Detect identical sprites" id="opt-detectIdentical">
        <input id="opt-detectIdentical" bind:this={detectIdenticalRef} type="checkbox" class="k-check" defaultChecked={initialOptions.detectIdentical} onchange={onPropChanged} />
      </InspectorField>
    </InspectorSection>

    <InspectorSection title="Processing">
      <InspectorField label="Export Scale" title="Base texture scale" id="opt-scale">
        <input id="opt-scale" bind:this={scaleRef} type="number" class="k-input u-number" defaultValue={String(initialOptions.scale)} min="0" onblur={onPropChanged} />
      </InspectorField>
      <InspectorField label="Filter" title="Filter for result texture">
        <Select
          label="Filter"
          title="Filter for result texture"
          options={filterOptions}
          value={filter}
          onchange={(picked) => {
            filter = picked;
            onExporterChanged();
          }}
        />
      </InspectorField>
      <InspectorField label="Packer" title="Packer">
        <Select
          label="Packer"
          title="Packer"
          options={packerOptions}
          value={packer}
          onchange={(picked) => {
            packer = picked;
            onPropChanged();
          }}
        />
      </InspectorField>
      <InspectorField label="Method" title="Packer method">
        <Select
          label="Method"
          options={getMethods(packer).map((item) => ({ value: item, label: item }))}
          value={packerMethod}
          onchange={(picked) => {
            packerMethod = picked;
            onPropChanged();
          }}
        />
      </InspectorField>
    </InspectorSection>

    <InspectorSection title="Naming">
      <InspectorField label="Remove File Ext" title="Remove file ext in sprites name" id="opt-removeFileExtension">
        <input id="opt-removeFileExtension" bind:this={removeFileExtensionRef} type="checkbox" class="k-check" defaultChecked={removesExtension(initialOptions, initialOptions.exporter)} onchange={onExporterPropChanged} />
      </InspectorField>
      <InspectorField label="Prepend Folder" title="Prepend folder name to file name" id="opt-prependFolderName">
        <input id="opt-prependFolderName" bind:this={prependFolderNameRef} type="checkbox" class="k-check" defaultChecked={prependsFolder(initialOptions, initialOptions.exporter)} onchange={onExporterPropChanged} />
      </InspectorField>
      <InspectorField label="Export Base64" title="Export to base64 format (if possible)" id="opt-base64Export">
        <input id="opt-base64Export" bind:this={base64ExportRef} type="checkbox" class="k-check" defaultChecked={initialOptions.base64Export} onchange={onExporterPropChanged} />
      </InspectorField>
    </InspectorSection>
  </div>
</div>

<div class="k-actionbar is-stacked">
  <div class="k-well k-num u-files" title={files ? [...files.images, ...files.data].join("\n") : exportBlocked}>
    {#if files}
      {#each [files.images, files.data] as names (names)}
        <div class="u-file">
          {#key fileLine(names)}<span class="u-name" {@attach cutText(fileLine(names))}>{fileLine(names)}</span>{/key}
          {#if names.length > 1}<span class="k-note">{names.length} files</span>{/if}
        </div>
      {/each}
    {:else}
      <!-- As many lines as the file list, so that the bar keeps its height. -->
      <div class="u-file">{sheets || failure ? "Nothing to export" : "Nothing to export yet"}</div>
      <div class="u-file"></div>
    {/if}
  </div>
  <div class="u-exports">
    {#if canSave}
      <button type="button" class="k-btn is-primary" title={exportBlocked || undefined} disabled={!!exportBlocked} onclick={startSave}><Icon name="folder-fill" />Save to Folder...</button>
    {/if}
    <button type="button" class={["k-btn", !canSave && "is-primary"]} title={exportBlocked || undefined} aria-describedby={exporterType === UNITY ? "zip-note" : undefined} disabled={!!exportBlocked} onclick={startExport}><Icon name="download-simple" />Export ZIP</button>
  </div>
  <!-- Hidden for the other formats but still in its place, so that the bar keeps its height at every width. -->
  <p id="zip-note" class={["k-note u-zip-note", exporterType !== UNITY && "is-off"]}>Unpacking the ZIP over an earlier sheet resets the import settings made in Unity{canSave ? "" : ". Save to Folder keeps them, but only works in Chrome and Edge"}</p>
</div>

<style>
  .u-rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }

  .u-number {
    width: 72px;
  }

  /* A line under its two fields, in the field column. */
  .u-size-note {
    min-height: 16px;
    margin: 0;
    padding-left: calc(var(--w-label) + var(--space-md));
  }

  .u-size-note.is-err {
    color: var(--sev-err);
  }

  .u-exports {
    display: flex;
    gap: var(--space-md);
  }

  .u-exports .is-primary {
    flex: 1 1 auto;
  }

  .u-zip-note {
    margin: 0;
  }

  .u-zip-note.is-off {
    visibility: hidden;
  }

  .u-file {
    display: flex;
    align-items: center;
    gap: var(--space-md);
    height: 18px;
    white-space: nowrap;
  }

  .u-name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }
</style>
