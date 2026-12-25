<script module lang="ts">
  // Defined at build time (vite.config.ts defines PLATFORM as "web").
  declare const PLATFORM: string;
</script>

<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";

  import LocalImagesLoader from "../utils/LocalImagesLoader.ts";
  import ZipLoader from "../utils/ZipLoader.ts";
  import { addKeepingBoth, findNameClashes, mergeImages, removeSelected } from "../utils/mergeImages.ts";
  import { droppedFiles, sortSources, type ISource } from "../utils/addSources.ts";
  import { isDeleteKey } from "./deleteKey.ts";

  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import Icon from "./Icon.svelte";
  import List from "./kit/List.svelte";
  import Menu from "./kit/Menu.svelte";
  import { cutText } from "./kit/cutText.ts";

  import { smartSortImages } from "../utils/common.ts";

  import type { IImageItem, IImagesMap, IMessageBoxButton } from "./types.ts";

  /** A row of the tree. Ids are prefixed, so a folder and a file never share one. */
  interface ITreeNode {
    id: string;
    name: string;
    path: string;
    src?: string;
    children?: ITreeNode[];
  }

  /** Payload of the IMAGE_ITEM_SELECTED event. */
  interface IImageItemSelectedEvent {
    isFolder: boolean;
    path: string;
    ctrlKey: boolean;
    shiftKey: boolean;
  }

  // The images map is mutated in place: the selection flags live on the image
  // objects themselves, which the packer and renderer read by identity.
  // `version` is bumped after every mutation to trigger a re-render,
  // mirroring the setState calls of the React original.
  let images: IImagesMap = {};
  let version = $state(0);

  let imagesTreeEl: HTMLDivElement;
  let dragOver = $state(false);
  let closed = $state.raw(new Set<string>());
  /** The folder selected last, highlighted even when it holds only folders. */
  let pickedFolder = "";
  // How the list's next selection was made: its callback does not say.
  let input = { keyboard: false, ctrlKey: false, shiftKey: false };
  let addImagesInput: HTMLInputElement;
  let addZipInput: HTMLInputElement;
  let addFolderInput: HTMLInputElement;
  /** The Add button whose menu is open: the toolbar's or the empty list's. */
  let addMenu = $state.raw<HTMLElement | null>(null);

  const ADD_ITEMS = [
    { value: "images", label: "Images..." },
    { value: "folder", label: "Folder..." },
    { value: "zip", label: "ZIP..." },
  ];

  function toggleAddMenu(e: MouseEvent): void {
    addMenu = addMenu ? null : (e.currentTarget as HTMLElement);
  }

  function onAddPicked(value: string): void {
    (value === "folder" ? addFolderInput : value === "zip" ? addZipInput : addImagesInput).click();
  }

  function rerender(): void {
    version++;
  }

  let tree = $derived.by(() => {
    void version;
    return getImagesTree();
  });

  let isEmpty = $derived.by(() => {
    void version;
    return Object.keys(images).length === 0;
  });

  let selection = $derived.by(() => {
    void version;
    return getSelectedRows();
  });

  let hasSelection = $derived.by(() => {
    void version;
    return Object.values(images).some((image) => image.selected);
  });

  let imageCount = $derived.by(() => {
    void version;
    return Object.keys(images).length;
  });

  // In a text field and in a dialog Ctrl+A selects their own text.
  const OWN_KEYS = "input:not([type=checkbox], [type=radio], [type=range]), textarea, dialog";

  const handleKeys = (e: KeyboardEvent): void => {
    if (e.ctrlKey && e.key.toLowerCase() === "a" && !(e.target as Element).closest?.(OWN_KEYS)) {
      e.preventDefault();
      selectAllImages();
      return;
    }

    const target = e.target as Element;
    const onSprites = target === document.body || target.matches("[data-delete-keys], [data-delete-keys] .k-list");
    if (isDeleteKey(e, onSprites, !!document.querySelector("dialog[open], .k-scrim"))) {
      e.preventDefault();
      deleteSelectedImages();
    }
  };

  // From the preview's notice: select sprites that may sit in closed folders.
  function onSelectImages(paths: string[]): void {
    removeImagesSelect();
    clearCurrentImage();
    pickedFolder = "";
    const open = new Set(closed);
    for (const path of paths) {
      const image = images[path];
      if (!image) continue;
      image.selected = true;
      for (let slash = path.indexOf("/"); slash >= 0; slash = path.indexOf("/", slash + 1)) open.delete(`d:${path.slice(0, slash)}`);
    }
    closed = open;
    const first = images[paths[0]!];
    if (first) first.current = true;
    rerender();
    emitSelectedChanges();
    void focusList();
  }

  /** After the list changed under the focus: to the list, or with none left to its Add button. */
  async function focusList(): Promise<void> {
    await tick();
    imagesTreeEl.querySelector<HTMLElement>(".k-list, .k-empty .k-btn")?.focus();
  }

  window.addEventListener("keydown", handleKeys, false);
  Observer.on(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, handleImageItemSelected);
  Observer.on(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, handleImageClearSelection);
  Observer.on(GLOBAL_EVENT.SELECT_IMAGES, onSelectImages);

  onDestroy(() => {
    window.removeEventListener("keydown", handleKeys, false);
    Observer.off(GLOBAL_EVENT.IMAGE_ITEM_SELECTED, handleImageItemSelected);
    Observer.off(GLOBAL_EVENT.IMAGE_CLEAR_SELECTION, handleImageClearSelection);
    Observer.off(GLOBAL_EVENT.SELECT_IMAGES, onSelectImages);
  });

  onMount(() => {
    const dropZone = imagesTreeEl;

    dropZone.ondrop = onFilesDrop;
    dropZone.ondragover = () => {
      dragOver = true;
      return false;
    };
    dropZone.ondragleave = () => {
      dragOver = false;
      return false;
    };

    return () => {
      dropZone.ondrop = null;
      dropZone.ondragover = null;
      dropZone.ondragleave = null;
    };
  });

  function setImages(newImages: IImagesMap): void {
    images = newImages;
    rerender();
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
  }

  function onFilesDrop(e: DragEvent): boolean {
    e.preventDefault();
    dragOver = false;

    if (e.dataTransfer) void droppedFiles(e.dataTransfer.items).then(addSources);

    return false;
  }

  function addPicked(e: Event): void {
    const picker = e.target as HTMLInputElement;
    const sources = [...(picker.files ?? [])].map((file) => ({ file, path: file.webkitRelativePath || file.name }));
    // Picking the same files again has to fire again.
    picker.value = "";
    void addSources(sources);
  }

  async function addSources(sources: ISource[]): Promise<void> {
    const { images: picked, zips, skipped } = sortSources(sources);
    if (skipped.length) {
      Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text: `Skipped, not an image or ZIP: ${skipped.join(", ")}`, kind: "warn" });
    }
    if (!picked.length && !zips.length) return;

    Observer.emit(GLOBAL_EVENT.SHOW_SHADER);

    const files = picked.map(({ file, path }) => Object.assign(file, { relativePath: path }));
    const data = await new Promise<Record<string, IImageItem>>((resolve) => new LocalImagesLoader().load(files, null, resolve));
    for (const zip of zips) {
      const unpacked = await new Promise<Record<string, IImageItem>>((resolve) => new ZipLoader().load(zip, null, resolve));
      for (const [name, image] of Object.entries(unpacked)) addKeepingBoth(data, name, image, unpacked);
    }

    Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
    addAsking(data);
  }

  /** Adds, or asks first when a name is taken by a different image. */
  function addAsking(data: IImagesMap): void {
    if (!Object.keys(data).length) return;

    const clashes = findNameClashes(images, data);
    if (!clashes.length) {
      addLoadedImages(data, false);
      return;
    }

    const buttons = {
      keep: { caption: "Keep Both", callback: () => addLoadedImages(data, true) },
      replace: { caption: "Replace", callback: () => addLoadedImages(data, false) },
    };
    ask(`Already in the list with different content: ${clashes.join(", ")}`, buttons, "Add Sprites");
  }

  function addLoadedImages(data: IImagesMap, keepBoth: boolean): void {
    images = sortImages(mergeImages(images, data, keepBoth));

    rerender();
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    emitSelectedChanges();
  }

  /** The one Undo of every way to remove sprites. */
  function offerUndo(removed: IImagesMap): void {
    const count = Object.keys(removed).length;
    const undo = (): void => {
      addAsking(removed);
      void focusList();
    };
    Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text: `Removed ${count} ${count === 1 ? "sprite" : "sprites"}`, undo });
  }

  function sortImages(source: IImagesMap): IImagesMap {
    const names = Object.keys(source);
    names.sort(smartSortImages);

    const sorted: IImagesMap = {};

    for (const name of names) {
      sorted[name] = source[name];
    }

    return sorted;
  }

  function ask(text: string, buttons: Record<string, IMessageBoxButton>, title: string): void {
    Observer.emit(GLOBAL_EVENT.SHOW_MESSAGE, text, buttons, title);
  }

  function clear(): void {
    const keys = Object.keys(images);
    if (keys.length) {
      ask("Remove all sprites? The files on disk stay.", { removeAll: { caption: "Remove All", callback: doClear } }, "Remove All Sprites");
    }
  }

  function doClear(): void {
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, {});
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, []);
    const removed = images;
    images = {};
    rerender();
    offerUndo(removed);
    // The dialog gives its focus back to Remove All, which is now disabled.
    setTimeout(() => void focusList());
  }

  function selectAllImages(): void {
    for (const key in images) {
      images[key].selected = true;
    }

    rerender();
    emitSelectedChanges();
  }

  function removeImagesSelect(): void {
    for (const key in images) {
      images[key].selected = false;
    }
  }

  function getCurrentImage(): IImageItem | null {
    for (const key in images) {
      if (images[key].current) return images[key];
    }

    return null;
  }

  function getImageIx(image: IImageItem): number {
    let ix = 0;

    for (const key in images) {
      if (images[key] === image) return ix;
      ix++;
    }

    return -1;
  }

  function bulkSelectImages(to: IImageItem): void {
    const current = getCurrentImage();
    if (!current) {
      to.selected = true;
      return;
    }

    const fromIx = getImageIx(current);
    const toIx = getImageIx(to);

    let ix = 0;
    for (const key in images) {
      if (fromIx < toIx && ix >= fromIx && ix <= toIx) images[key].selected = true;
      if (fromIx > toIx && ix <= fromIx && ix >= toIx) images[key].selected = true;
      ix++;
    }
  }

  function selectImagesFolder(path: string, selected: boolean): void {
    let first = false;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") {
        if (!first) {
          first = true;
          clearCurrentImage();
          images[key].current = true;
        }
        images[key].selected = selected;
      }
    }
  }

  function clearCurrentImage(): void {
    for (const key in images) {
      images[key].current = false;
    }
  }

  function getFirstImageInFolder(path: string): IImageItem | null {
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") return images[key];
    }

    return null;
  }

  function getLastImageInFolder(path: string): IImageItem | null {
    let ret: IImageItem | null = null;
    for (const key in images) {
      if (key.substr(0, path.length + 1) === path + "/") ret = images[key];
    }

    return ret;
  }

  function handleImageItemSelected(e: IImageItemSelectedEvent): void {
    const path = e.path;
    pickedFolder = e.isFolder ? path : "";

    if (e.isFolder) {
      if (e.ctrlKey) {
        selectImagesFolder(path, true);
      } else if (e.shiftKey) {
        let to = getLastImageInFolder(path);
        if (to) bulkSelectImages(to);

        to = getFirstImageInFolder(path);
        if (to) {
          bulkSelectImages(to);
          clearCurrentImage();
          to.current = true;
        }
      } else {
        removeImagesSelect();
        selectImagesFolder(path, true);
      }
    } else {
      const image = images[path];
      if (image) {
        if (e.ctrlKey) {
          image.selected = !image.selected;
        } else if (e.shiftKey) {
          bulkSelectImages(image);
        } else {
          removeImagesSelect();
          image.selected = true;
        }

        clearCurrentImage();
        image.current = true;
      }
    }

    rerender();

    emitSelectedChanges();
  }

  function handleImageClearSelection(): void {
    removeImagesSelect();
    clearCurrentImage();
    rerender();
    emitSelectedChanges();
  }

  function emitSelectedChanges(): void {
    const selected: string[] = [];

    for (const key in images) {
      if (images[key].selected) selected.push(key);
    }

    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_SELECTED_CHANGED, selected);
  }

  function getImagesTree(): ITreeNode[] {
    const root: ITreeNode[] = [];

    for (const key of Object.keys(images)) {
      const parts = key.split("/");
      const name = parts.pop()!;
      let level = root;
      let path = "";

      for (const part of parts) {
        path = path ? `${path}/${part}` : part;
        const id = `d:${path}`;
        let folder = level.find((node) => node.id === id);
        if (!folder) {
          folder = { id, name: part, path, children: [] };
          level.push(folder);
        }
        level = folder.children!;
      }

      level.push({ id: `f:${key}`, name, path: key, src: images[key].src });
    }

    return root;
  }

  // A folder is highlighted when a sprite directly in it is selected.
  function getSelectedRows(): string[] {
    const rows = new Set<string>();

    for (const key in images) {
      if (!images[key].selected) continue;
      rows.add(`f:${key}`);
      const slash = key.lastIndexOf("/");
      if (slash >= 0) rows.add(`d:${key.slice(0, slash)}`);
      if (pickedFolder && key.startsWith(`${pickedFolder}/`)) rows.add(`d:${pickedFolder}`);
    }

    return [...rows];
  }

  // The mouse keeps the list's own rules (a range adds, a folder takes what is inside);
  // the keyboard selects the rows the list moved over.
  function onListSelect(ids: string[], cursor: string): void {
    if (!input.keyboard) {
      handleImageItemSelected({ isFolder: cursor.startsWith("d:"), path: cursor.slice(2), ctrlKey: input.ctrlKey, shiftKey: input.shiftKey });
      return;
    }

    removeImagesSelect();
    pickedFolder = cursor.startsWith("d:") ? cursor.slice(2) : "";
    for (const id of ids) {
      if (id.startsWith("d:")) selectImagesFolder(id.slice(2), true);
      else if (images[id.slice(2)]) images[id.slice(2)].selected = true;
    }
    const at = cursor.startsWith("d:") ? getFirstImageInFolder(cursor.slice(2)) : images[cursor.slice(2)];
    clearCurrentImage();
    if (at) at.current = true;

    rerender();
    emitSelectedChanges();
  }

  function toggleFolder(id: string): void {
    const next = new Set(closed);
    if (!next.delete(id)) next.add(id);
    closed = next;
  }

  function noteInput(e: MouseEvent | KeyboardEvent): void {
    input = { keyboard: e.type === "keydown", ctrlKey: e.ctrlKey || e.metaKey, shiftKey: e.shiftKey };
  }

  function deleteSelectedImages(): void {
    const { kept, removed } = removeSelected(images);
    if (!Object.keys(removed).length) return;

    images = sortImages(kept);

    rerender();
    Observer.emit(GLOBAL_EVENT.IMAGES_LIST_CHANGED, images);
    emitSelectedChanges();
    offerUndo(removed);
    void focusList();
  }
</script>

<div class="k-panebar">
  <h2 class="k-title">Sprites</h2>
  <span class="k-count">{imageCount}</span>
</div>

<div class="k-toolbar u-commands" role="toolbar" aria-label="Sprite list actions">
  <button type="button" class="k-btn is-ghost" title="Add images, a folder or a ZIP" aria-label="Add" aria-haspopup="menu" aria-expanded={!!addMenu} onclick={toggleAddMenu}
    ><Icon name="plus" /><span class="u-add">Add</span><span class="k-caret" aria-hidden="true"></span></button
  >
  <input type="file" hidden bind:this={addImagesInput} multiple accept="image/png,image/jpg,image/jpeg,image/gif" onchange={addPicked} />
  <input type="file" hidden bind:this={addFolderInput} webkitdirectory onchange={addPicked} />
  <input type="file" hidden bind:this={addZipInput} accept=".zip,application/zip,application/x-zip-compressed" onchange={addPicked} />
  <span class="k-spacer"></span>
  <button type="button" class="k-btn is-ghost is-icon" title="Remove selected sprites" aria-label="Remove selected sprites" disabled={!hasSelection} onclick={deleteSelectedImages}><Icon name="trash" /></button>
  <button type="button" class="k-btn is-ghost is-icon" title="Remove All" aria-label="Remove All" disabled={isEmpty} onclick={clear}><Icon name="eraser" /></button>
</div>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={imagesTreeEl} data-delete-keys class={["k-scroll", dragOver && "u-dragover"]} onclickcapture={noteInput} onkeydowncapture={noteInput}>
  {#if isEmpty}
    <div class="k-empty">
      <Icon name="images" />
      <h3 class="k-title">No sprites loaded</h3>
      <p class="k-note">Drop images, a folder or a ZIP here</p>
      <button type="button" class="k-btn is-primary" aria-haspopup="menu" aria-expanded={!!addMenu} onclick={toggleAddMenu}>Add</button>
    </div>
  {:else}
    <List label="Sprites" nodes={tree} tree multi selected={selection} onselect={onListSelect} {closed} ontoggle={toggleFolder}>
      {#snippet row(node)}
        {#if node.children}
          <Icon name="folder-fill" />
        {:else}
          <img src={node.src} class="u-thumb" alt="" />
        {/if}
        <span class="k-row-name" {@attach cutText(node.name)}>{node.name}</span>
      {/snippet}
    </List>
  {/if}
</div>

<Menu open={!!addMenu} anchor={addMenu} label="Add" items={ADD_ITEMS} onpick={onAddPicked} onclose={() => (addMenu = null)} />

<style>
  /* Room for three digits, so that a new count moves nothing. */
  .k-count {
    min-width: 32px;
  }

  /* The pane can be dragged narrow: the word goes, the buttons stay. */
  .u-commands {
    container-type: inline-size;
  }

  @container (max-width: 170px) {
    .u-add {
      display: none;
    }
  }

  .u-dragover {
    outline: 2px dashed var(--accent-primary);
    outline-offset: -4px;
    background: var(--sel-bg-inactive);
  }

  .u-thumb {
    flex: none;
    width: 16px;
    height: 16px;
    border: 1px solid var(--divider);
    object-fit: contain;
    image-rendering: pixelated;
  }
</style>
