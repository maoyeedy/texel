<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import APP, { type IPackFailure } from "../APP.ts";
  import Icon from "./Icon.svelte";

  interface Props {
    failure: IPackFailure;
    /** An earlier atlas is still shown under the notice. */
    stale: boolean;
    /** The notice goes away with the fix, so focus needs a new place. */
    onfixed: () => void;
  }

  let { failure, stale, onfixed }: Props = $props();

  const area = (width: number, height: number): string => `${width || "any"}x${height || "any"}`;

  // Each sentence has its own line, so that a longer number moves nothing beside or above it.
  let name = $derived(failure.size?.worst.file.split("/").pop() ?? "");
  let lines = $derived.by(() => {
    const size = failure.size;
    if (!size) return [failure.description];
    const extruded = (APP.i?.packOptions.extrude ?? 0) > 0 ? " and extrude" : "";
    const limit = area(size.limitWidth, size.limitHeight);
    const reason = size.rounded
      ? `Power of Two rounds ${area(Number(APP.i?.packOptions.width), Number(APP.i?.packOptions.height))} down to ${limit}.`
      : `Max Size allows ${limit}.`;
    return [`needs ${size.worst.w}x${size.worst.h} with padding${extruded}.`, reason];
  });

  function show(files: string[]): void {
    Observer.emit(GLOBAL_EVENT.SELECT_IMAGES, files);
  }

  function fix(options: Record<string, number | boolean>): void {
    onfixed();
    Observer.emit(GLOBAL_EVENT.SET_PACK_OPTIONS, options);
  }
</script>

<div class="u-notice" role="status">
  <div class="k-callout is-err">
    <Icon name="x-circle" />
    <div class="u-main">
      <div class="k-num">
        {#each lines as line, ix (ix)}
          <div class="u-line">
            {#if failure.size && ix === 0}<span class="u-name" title={name}>{name}</span>{/if}
            {line}
          </div>
        {/each}
        {#if failure.size}
          <button type="button" class="k-link" title={failure.size.files.join("\n")} onclick={() => show(failure.size!.files)}
            >{failure.size.files.length === 1 ? "Show it" : `Show all ${failure.size.files.length} too large`}</button
          >
        {/if}
      </div>
      {#if failure.size || stale}
        <div class="u-actions">
          {#if failure.size}
            {const size = $derived(failure.size!)}
            {#if size.sheets > 0}
              <button type="button" class="k-btn" onclick={() => fix({ width: size.useWidth, height: size.useHeight })}
                >Use {area(size.useWidth, size.useHeight)} ({size.sheets}
                {size.sheets === 1 ? "sheet" : "sheets, more draw calls"})</button
              >
            {/if}
            {#if size.powerOfTwoOff}
              <button type="button" class="k-btn" onclick={() => fix({ powerOfTwo: false })}>Turn Off Power of Two</button>
            {/if}
          {/if}
          {#if stale}<span class="k-note">Showing the last valid pack</span>{/if}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  /* It floats over the preview, so the atlas never moves. */
  .u-notice {
    position: absolute;
    z-index: 3;
    top: calc(var(--h-panebar) + var(--space-md));
    left: var(--space-md);
    right: var(--space-md);
    /* One width for every message: a centred box would shift with its text. */
    max-width: 480px;
    margin: 0 auto;
  }

  .u-main {
    flex: 1;
    min-width: 0;
    container-type: inline-size;
  }

  .u-name {
    display: inline-block;
    max-width: 12em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }

  .u-line {
    min-height: 1lh;
  }

  .u-actions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-sm);
    margin-top: var(--space-sm);
  }

  /* kit-allow: the label is a sentence and wraps in a narrow preview */
  .u-actions .k-btn {
    width: min(340px, 100%);
    height: auto;
    min-height: var(--h-ctrl);
    padding-block: var(--space-2xs);
    white-space: normal;
    text-align: left;
  }

  /* In a narrow preview a sentence or a label can take two lines: both are reserved, so that
     nothing below them moves when a number changes. */
  @container (max-width: 360px) {
    .u-line {
      min-height: 2lh;
    }

    /* kit-allow: room for a label of two lines */
    .u-actions .k-btn {
      min-height: calc(2lh + 2 * var(--space-2xs) + 2px);
    }
  }
</style>
