<script lang="ts">
  import { Observer, GLOBAL_EVENT } from "../Observer.ts";
  import appInfo from "../../../package.json";

  const THEME_STORAGE_KEY = "texel-theme";

  // Initialize from localStorage or default to dark
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  const initialLight = stored === "light";
  let isLight = $state(initialLight);

  // Apply the initial theme
  document.documentElement.setAttribute("data-theme", initialLight ? "light" : "dark");

  function showSplitter(): void {
    Observer.emit(GLOBAL_EVENT.SHOW_SHEET_SPLITTER);
  }

  function toggleTheme(): void {
    isLight = !isLight;
    const theme = isLight ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }
</script>

<div class="toolbar">
  <div class="toolbar-left">
    <svg class="toolbar-logo" viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="1"/>
        <rect x="4" y="4" width="7" height="7" rx="0.5"/>
        <rect x="13" y="4" width="7" height="4" rx="0.5"/>
        <rect x="13" y="10" width="7" height="10" rx="0.5"/>
        <rect x="4" y="13" width="7" height="7" rx="0.5"/>
      </g>
    </svg>
    <span class="toolbar-title">{appInfo.displayName}</span>
    <span class="toolbar-version">{appInfo.version}</span>
  </div>

  <div class="toolbar-actions">
    <button type="button" class="toolbar-btn" onclick={showSplitter}>Split Sheet</button>
  </div>

  <div class="toolbar-right">
    <button
      type="button"
      class="toolbar-btn icon-btn"
      onclick={toggleTheme}
      title={isLight ? "Switch to dark theme" : "Switch to light theme"}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
    >
      {#if isLight}
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      {:else}
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      {/if}
    </button>

    <a
      class="toolbar-btn icon-btn"
      href={appInfo.url}
      target="_blank"
      rel="noopener noreferrer"
      title="GitHub repository"
      aria-label="GitHub repository"
    >
      <svg class="icon icon-fill" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.66 1.653.24 2.873.118 3.176.77.84 1.235 1.91 1.235 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
        />
      </svg>
    </a>
  </div>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--toolbar-height);
    padding: 0 var(--space-2);
    background: var(--toolbar-bg);
    border-bottom: var(--border-hairline) solid var(--toolbar-border);
    flex-shrink: 0;
  }

  .toolbar-left {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .toolbar-logo {
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    color: var(--text-default);
    flex-shrink: 0;
  }

  .toolbar-title {
    font-weight: var(--font-weight-semibold);
    color: var(--text-default);
  }

  .toolbar-version {
    font-size: var(--font-size-small);
    color: var(--text-muted);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-left: var(--space-3);
  }

  .toolbar-right {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-left: auto;
  }

  .toolbar-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--button-height-mini);
    padding: 0 var(--space-2);
    background: var(--button-bg);
    color: var(--button-text);
    border: var(--border-hairline) solid var(--button-border);
    border-radius: var(--radius-small);
    font-family: var(--font-family);
    font-size: var(--font-size-body);
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
  }

  .toolbar-btn:hover {
    background: var(--toolbar-btn-hover);
  }

  .icon-btn {
    padding: 0 var(--space-1);
  }

  .icon {
    width: var(--checkbox-size);
    height: var(--checkbox-size);
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .icon-fill {
    fill: currentColor;
    stroke: none;
  }
</style>
