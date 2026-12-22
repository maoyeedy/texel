<script lang="ts">
  let ok = $state(true);

  // check local storage
  if (!window.localStorage) ok = false;

  // check file reader
  if (!window.FileReader) ok = false;

  // check canvas
  const canvas = document.createElement("canvas");
  if (!canvas.getContext) ok = false;

  // check ajax
  if (!window.XMLHttpRequest) ok = false;
</script>

{#if !ok}
  <div class="old-browser-shader">
    <div class="old-browser-content">
      <div class="old-browser-title">Browser Not Supported</div>
      <div class="old-browser-message">
        Your browser is too old for this application.<br />
        Please use a modern browser:
      </div>
      <div class="old-browser-links">
        <a href="https://www.google.ru/chrome/browser/" target="_blank" title="Google Chrome"><img src="static/images/browser/chrome.png" alt="Chrome" /></a>
        <a href="https://www.mozilla.org/firefox/" target="_blank" title="Firefox"><img src="static/images/browser/firefox.png" alt="Firefox" /></a>
        <a href="https://www.opera.com/download" target="_blank" title="Opera"><img src="static/images/browser/opera.png" alt="Opera" /></a>
        <a href="https://www.microsoft.com/windows/microsoft-edge" target="_blank" title="Microsoft Edge"><img src="static/images/browser/edge.png" alt="Edge" /></a>
      </div>
    </div>
  </div>
{:else}
  <span>{ " " }</span>
{/if}

<style>
  .old-browser-shader {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
  }

  .old-browser-content {
    background: var(--window-bg);
    border: var(--border-hairline) solid var(--window-border);
    border-radius: var(--radius-small);
    padding: var(--space-5);
    max-width: 400px;
    text-align: center;
  }

  .old-browser-title {
    font-size: var(--font-size-title);
    font-weight: var(--font-weight-semibold);
    color: var(--text-default);
    margin-bottom: var(--space-3);
  }

  .old-browser-message {
    color: var(--text-muted);
    font-size: var(--font-size-body);
    line-height: 1.6;
    margin-bottom: var(--space-4);
  }

  .old-browser-links {
    display: flex;
    justify-content: center;
    gap: var(--space-3);
  }

  .old-browser-links a {
    display: inline-block;
    padding: var(--space-1);
    border-radius: var(--radius-small);
    transition: background var(--motion-fast) var(--ease-out);
  }

  .old-browser-links a:hover {
    background: var(--row-hover);
  }

  .old-browser-links img {
    width: 32px;
    height: 32px;
    display: block;
  }
</style>
