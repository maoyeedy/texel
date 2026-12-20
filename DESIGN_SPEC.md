# Texel UI/UX Design Specification

## 1. Product Definition

### What Texel Is

Texel is a **free online texture packer** (sprite sheet packer) for game developers and web designers. It takes multiple image files and packs them into optimized sprite sheets (texture atlases), then exports them in formats compatible with major game engines and frameworks.

### Core User Flow

```
Add Images -> Configure Pack Options -> Preview Result -> Export
     |              |                     |              |
  (drag/drop,    (size, padding,      (canvas view,   (download ZIP
   ZIP, file      rotation, trim,      outlines,       with texture
   picker)        packer algo,         scale, bg)       + data files)
                  exporter)
```

### Secondary Flow: Sheet Splitter

```
Load Texture + Data File -> Auto-detect Format -> Preview Frames -> Split & Download
```

### Target Audience

- **Primary**: Indie game developers using engines like Godot, Phaser, pixi.js, Unity, cocos2d
- **Secondary**: Web developers needing CSS sprite sheets
- **Tertiary**: Developers converting between atlas formats (splitter tool)

### Artifact Type

**App / Tool** -- compact density, shell plus panes, state visible, micro motion only (100-200ms), state colors with accent for primary action.

---

## 2. Design Direction: Unity Editor Preset

The brief asks for a Unity Editor-inspired workspace. Per `preset-unity.md`, this replaces house baseline values for ground, accent, radius, and type. Floors and gates still apply.

### Core Aesthetic Principles (from Unity Editor)

- **No shadows, no gradients, no glows** -- depth from 1px borders and three background layers
- **Blue is reserved** for focus, pressed, and selected states only
- **Square corners** on panels/windows; 2-3px radius on buttons/fields only
- **Dark theme default** (Unity Dark), Light theme as secondary
- **Dense, information-first layout** -- every pixel serves the workflow
- **Inspector-style property panels** -- label left, control right

### Signature Move

The **central canvas preview** dominates the workspace, flanked by a **project/assets tree** (left) and an **inspector-style options panel** (right), with a **toolbar** across the top and a **status bar** at the bottom. This mirrors the Unity Editor's proven layout for asset workflows.

---

## 3. Token Plan

### Color Roles (Dark Theme -- default)

| Role                       | Hex                      | Use                                   |
| -------------------------- | ------------------------ | ------------------------------------- |
| `window-bg`                | `#383838`                | Main window background                |
| `window-border`            | `#242424`                | Window/panel borders                  |
| `pane-bg`                  | `#282828`                | Panel content areas (tree, inspector) |
| `toolbar-bg`               | `#3C3C3C`                | Top toolbar, tab strips               |
| `toolbar-border`           | `#232323`                | Toolbar bottom border                 |
| `toolbar-btn-hover`        | `#464646`                | Toolbar button hover                  |
| `toolbar-btn-checked`      | `#505050`                | Toolbar button active/checked         |
| `inspector-titlebar`       | `#3E3E3E`                | Section header backgrounds            |
| `inspector-titlebar-hover` | `#474747`                | Section header hover                  |
| `button-bg`                | `#585858`                | Default button background             |
| `button-hover`             | `#676767`                | Button hover                          |
| `button-pressed`           | `#46607C`                | Button pressed (blue-tinted)          |
| `button-border`            | `#303030`                | Button border                         |
| `input-bg`                 | `#2A2A2A`                | Text/number input background          |
| `input-border`             | `#212121`                | Input border                          |
| `input-hover-border`       | `#656565`                | Input hover border                    |
| `input-focus-border`       | `#3A79BB`                | Input focus border (blue)             |
| `dropdown-bg`              | `#515151`                | Dropdown background                   |
| `selected-row`             | `#2C5D87`                | Selected list row (blue)              |
| `selected-row-unfocused`   | `#4D4D4D`                | Selected row when pane unfocused      |
| `row-hover`                | `rgba(255,255,255,.063)` | List row hover                        |
| `text-default`             | `#D2D2D2`                | Primary text                          |
| `text-label`               | `#C4C4C4`                | Form labels                           |
| `text-muted`               | `#B0B0B0`                | Status bar, secondary text            |
| `text-error`               | `#FF8F88`                | Error text (lifted for 4.5:1)         |
| `text-warning`             | `#F4BC02`                | Warning text                          |
| `text-ok`                  | `#14D368`                | Success text                          |
| `icon-default`             | `#C4C4C4`                | Default icon color                    |
| `icon-error`               | `#FF534A`                | Error icon                            |
| `icon-warning`             | `#FFC107`                | Warning icon                          |
| `icon-ok`                  | `#14D368`                | Success icon                          |
| `helpbox-bg`               | `rgba(96,96,96,.204)`    | Help/info box background              |
| `helpbox-border`           | `#808080`                | Help box border (lifted for 3:1)      |
| `tooltip-bg`               | `#373737`                | Tooltip background                    |
| `tooltip-border`           | `#191919`                | Tooltip border                        |
| `scrollbar-thumb`          | `#5F5F5F`                | Scrollbar thumb                       |
| `foldout-arrow`            | `#7A7A7A`                | Tree expand/collapse arrow            |

### Color Roles (Light Theme -- secondary)

| Role                 | Hex       | Use                    |
| -------------------- | --------- | ---------------------- |
| `window-bg`          | `#C8C8C8` | Main window background |
| `window-border`      | `#939393` | Window/panel borders   |
| `pane-bg`            | `#A5A5A5` | Panel content areas    |
| `toolbar-bg`         | `#CBCBCB` | Top toolbar            |
| `toolbar-border`     | `#999999` | Toolbar bottom border  |
| `button-bg`          | `#E4E4E4` | Default button         |
| `button-hover`       | `#ECECEC` | Button hover           |
| `button-pressed`     | `#96C3FB` | Button pressed         |
| `input-bg`           | `#F0F0F0` | Input background       |
| `input-border`       | `#B7B7B7` | Input border           |
| `input-focus-border` | `#1D5087` | Input focus (blue)     |
| `selected-row`       | `#3A72B0` | Selected row           |
| `text-default`       | `#090909` | Primary text           |
| `text-label`         | `#090909` | Form labels            |
| `text-muted`         | `#2E2E2E` | Status bar text        |
| `text-error`         | `#5A0000` | Error text             |

### Typography

- **Family**: Inter (fallback: Verdana, system-ui)
- **Sizes**: 12px body/labels, 11px toolbar search, 14px list labels (sparingly), 19px window titles only
- **Line heights**: 18px single-line fields, 16px mini rows, 20px inspector title bar
- **Weights**: 400 regular, 600 semibold for section headers and selected items
- **Copy rules**: Title Case for buttons/labels/menus; sentence case for tooltips/help; max 3 words per label; no trailing punctuation; no ALL CAPS

### Spacing

- **Base unit**: 4px
- **Scale**: 4, 8, 12, 16, 24, 32
- **Inspector padding**: 18px left, 4px right, 8px top
- **Field rows**: 18px tall, 2px apart; groups 8px apart
- **Tree indent**: 15px per level
- **Toolbar height**: 24px (lifted from Unity's 20px for web tap targets)

### Shape

- **Panels/windows**: 0 radius (square)
- **Buttons/fields/toolbar buttons**: 2-3px radius
- **Borders**: 1px hairline everywhere
- **Shadows**: None. Depth from borders and background layering only.

### Motion

- **Duration**: 120-200ms ease-out for UI micro-interactions
- **No orchestrated load animations** -- this is a tool, not a landing page
- **Hover**: background lightens (no transform, no shadow)
- **Focus**: 1px blue outline
- **Reduced motion**: honor `prefers-reduced-motion`

---

## 4. Information Architecture

### Layout: Unity Editor Workspace Model

```
+------------------------------------------------------------------+
| TOOLBAR: [Logo] Texel 0.1.0    [Add Images] [Add ZIP] [Split Sheet] [Theme] |
+------------------+---------------------------+-------------------+
|                  |                           |                   |
|  ASSETS PANEL    |     CENTRAL PREVIEW       |   INSPECTOR       |
|  (Images Tree)   |     (Texture Canvas)      |   (Pack Options)  |
|                  |                           |                   |
|  + Add Images    |  +---------------------+  |  Texture Name:    |
|  + Add ZIP       |  |                     |  |  [___________]    |
|  - Delete        |  |   Packed Texture    |  |  Format: [png v]  |
|  - Clear All     |  |   (canvas view)     |  |  Width:  [2048]   |
|                  |  |                     |  |  Height: [2048]   |
|  [folder] img1   |  +---------------------+  |  Padding: [0   ]  |
|  [folder] img2   |                           |  Extrude: [0   ]  |
|    img3          |  Background: [grid][white] |  Rotation: [x]   |
|    img4          |  Outlines: [ ] Scale: [--] |  Trim:     [x]   |
|                  |  [Animations]             |  Packer: [MaxRects]|
|                  |                           |  Exporter: [JSON  ]|
|                  |                           |  [Export Button]  |
+------------------+---------------------------+-------------------+
| STATUS BAR: 12 images | 2048x2048 | 85% fill | Ready              |
+------------------------------------------------------------------+
```

### Panel Definitions

#### Toolbar (Top, 24px height)

- **Left**: App logo + name + version
- **Center-left**: Primary actions -- Add Images, Add ZIP, Split Sheet
- **Right**: Theme toggle (Dark/Light), GitHub link
- **Overflow**: At 390px, secondary actions collapse into a hamburger menu

#### Assets Panel (Left, resizable 200-400px)

- **Header**: "Images" title + count badge
- **Toolbar**: Add Images, Add ZIP, Delete Selected, Clear All
- **Tree view**: Folder/image hierarchy with thumbnails
  - Folder rows: expand/collapse arrow, folder icon, name, item count
  - Image rows: 25x25px thumbnail, filename
  - Selection: blue fill when focused, grey when unfocused
  - Current item: dotted border indicator
- **Empty state**: "Drag and drop images here, or click Add Images"
- **Drag-and-drop**: Visual feedback on dragover (highlight border)

#### Central Preview (Center, flexible)

- **Tab strip**: "Preview" | "Animation Player" (when images selected)
- **Canvas area**: Scrollable, zoomable texture preview
  - Checkerboard/white/pink/black background options
  - Sprite outline overlay (toggle)
  - Click-to-select sprites (syncs with Assets panel)
  - Ctrl+scroll to zoom (0.1x to 2.0x)
- **Footer toolbar**: Background swatches, Outlines toggle, Scale slider, Animations button
- **Empty state**: "Add images to see the packed result"

#### Inspector Panel (Right, resizable 280-360px)

- **Section: Export**
  - Texture Name (text input)
  - Texture Format (dropdown: png, jpg)
  - File Name (text input, web only)
  - Exporter (dropdown with edit button for custom)
  - [Export] button (primary action, full width)

- **Section: Size**
  - Width (number input)
  - Height (number input)
  - Fixed Size (checkbox)
  - Power of Two (checkbox)

- **Section: Sprites**
  - Padding (number input)
  - Extrude (number input)
  - Allow Rotation (checkbox, disabled if exporter disallows)
  - Allow Trim (checkbox, disabled if exporter disallows)
  - Trim Mode (dropdown: trim, crop)
  - Alpha Threshold (number input, 0-255)
  - Detect Identical (checkbox)

- **Section: Processing**
  - Scale (number input)
  - Filter (dropdown: none, mask, grayscale)
  - Packer (dropdown: MaxRectsBin, MaxRectsPacker, OptimalPacker)
  - Method (dropdown, depends on packer)

- **Section: Naming**
  - Remove File Extension (checkbox)
  - Prepend Folder Name (checkbox)
  - Export to Base64 (checkbox)

#### Status Bar (Bottom, 20px height)

- **Left**: Image count | Sheet dimensions | Fill percentage
- **Right**: Pack status (Ready / Packing... / Error: message)
- **Message area**: Transient messages fade after 4s

### Modal Dialogs

#### Sheet Splitter (Modal)

- **Header**: "Sheet Splitter" title + close button
- **Top row**: [Texture file input] [filename display] [Data file input] [filename display]
- **Center**: Canvas preview with frame outlines
- **Right panel**: Format dropdown, Hold Trim checkbox, Grid options (width/height/padding)
- **Bottom**: Background swatches, Scale slider, [Split] [Close] buttons

#### Edit Custom Exporter (Modal)

- **Header**: "Custom Exporter" title + documentation link
- **Body**: Large textarea for mustache template
- **Options row**: Allow Trim, Allow Rotation, File Extension
- **Footer**: [Save] [Cancel] buttons

#### Message Box (Modal)

- **Body**: Message text
- **Footer**: Button row (OK, or Yes/No for confirmations)

#### Processing Overlay (Full-screen)

- **Content**: Spinner + "Please wait..." text
- **Behavior**: 100ms delay before showing (avoid flash for fast operations)

---

## 5. Component Specifications

### Button

- **Heights**: mini 18px, default 24px (lifted from 20px for web), large 28px
- **Padding**: 4px 12px (default), 2px 8px (mini)
- **States**:
  - Rest: `button-bg` background, `button-border` border
  - Hover: `button-hover` background
  - Pressed: `button-pressed` background (blue-tinted)
  - Disabled: 40% opacity, visible but non-interactive, tooltip explains why
- **Primary action**: No accent fill. Weight and placement carry hierarchy. Primary buttons are full-width in their section.
- **Destructive**: Left-aligned, separated from primary actions

### Input Field

- **Height**: 18px (single-line)
- **Background**: `input-bg`
- **Border**: 1px `input-border`
- **Hover**: `input-hover-border`
- **Focus**: `input-focus-border` (blue)
- **Invalid**: Reverts to last valid value on blur; Esc reverts
- **Numeric**: Dragging the label scrubs the value (Unity-style)

### Checkbox (Toggle)

- **Size**: 14x14px box
- **Position**: Left of label in toolbars, value column in inspector
- **States**: Checked (fill + checkmark), Unchecked (empty), Mixed (dash)
- **Disabled**: 40% opacity

### Dropdown (Select)

- **Height**: 18px
- **Arrow**: Single down arrow on the right
- **Opens**: Below with 1px overlap
- **Interaction**: Click only (no hover-open)

### Tree View Row

- **Height**: 20px fixed
- **Indent**: 15px per level
- **Arrow**: Foldout arrow (`foldout-arrow` color), rotates -90deg when collapsed
- **Selected**: `selected-row` fill (blue) with white text when focused; `selected-row-unfocused` (grey) when not
- **Hover**: `row-hover` overlay
- **Current**: 1px dotted border indicator

### Inspector Field Row

- **Layout**: Label column left (~40% width, min 120px), control right
- **Height**: 18px per row, 2px gap between rows
- **Group spacing**: 8px between field groups
- **Section header**: `inspector-titlebar` background, bold title, 1px border top/bottom
- **Mobile (<768px)**: Collapse to single vertical column (label above control)

### Toolbar Button

- **Height**: 24px
- **Padding**: 4px 8px
- **States**: Rest, Hover (`toolbar-btn-hover`), Checked (`toolbar-btn-checked`)
- **Groups**: Separated by space, not dividers

### Help Box

- **Background**: `helpbox-bg`
- **Border**: 1px `helpbox-border`
- **Content**: Icon + text (max 200 chars) + optional fix button
- **Position**: Directly below the affected control
- **Copy**: Problem, cause, fix. Never starts with "Error" or "Warning"

### Tooltip

- **Max width**: 300px
- **Border**: 1px `tooltip-border`
- **Delay**: 0.4s hover delay
- **Position**: 10px below the element
- **Trigger**: Hover + focus (not focusable itself)

### Tab Strip

- **Height**: 24px
- **Tabs**: 1-2 word labels, max 4 per strip
- **Active tab**: `toolbar-btn-checked` background
- **Keyboard**: Roving tabindex, Left/Right cycle with wrap, Home/End jump to ends

### Scrollbar

- **Width**: 8px (thin)
- **Thumb**: `scrollbar-thumb` color
- **Behavior**: Auto-hide when not needed

---

## 6. Interaction Patterns

### Selection Model

- **Click**: Select single item, clear others
- **Ctrl+Click**: Toggle item selection
- **Shift+Click**: Range select from current item
- **Click on canvas sprite**: Select corresponding image in tree
- **Click on empty canvas**: Clear selection

### Keyboard Shortcuts

- **Ctrl+A**: Select all images
- **Tab/Shift+Tab**: Move focus in reading order
- **Arrow keys**: Navigate tree (Right expands, Left collapses)
- **Space**: Toggle checkboxes, open dropdowns
- **Enter**: Activate buttons, commit field values
- **Esc**: Revert field value, close menus/dialogs
- **F2**: Rename (future)
- **Ctrl+F**: Focus search (future)

### Drag and Drop

- **Files onto Assets panel**: Load images
- **Visual feedback**: Border highlight on dragover
- **ZIP files**: Auto-extract and load

### Zoom and Pan (Canvas)

- **Ctrl+Scroll**: Zoom in/out (0.1x to 2.0x, 0.1 steps)
- **Scrollbars**: Pan when zoomed
- **Scale slider**: Alternative zoom control in footer

### Pack Cycle

1. User changes option -> 150ms debounce -> SHOW_SHADER -> pack -> PACK_COMPLETE -> HIDE_SHADER
2. User adds/removes images -> immediate pack (no debounce)
3. Status bar shows "Packing..." during operation

### Export Flow

1. User clicks Export -> START_EXPORT
2. If no images: Show message "Please add images first"
3. If images exist: SHOW_SHADER -> generate files -> Downloader.run() -> HIDE_SHADER
4. Status bar shows "Exported N files"

---

## 7. Behavioral Contracts (Must Survive)

These are non-negotiable; the redesign must preserve them exactly:

1. **APP.ts singleton** (`APP.i`) -- packing/export orchestration
2. **Observer.ts event bus** -- all GLOBAL_EVENT types and their payloads
3. **Pack debounce**: 150ms on option changes, immediate on image list changes
4. **Uncontrolled input commit timing**: ref/defaultValue flows, NOT bind:value
5. **Image selection model**: `selected` and `current` flags on image objects
6. **Exporter template loading**: On-demand via GET(), cached on exporter definition
7. **Platform abstraction**: `PLATFORM` build-time define ("web")
8. **PackProcessor, TextureRenderer, Trimmer**: Unmodified -- CLI depends on them
9. **Downloader.run()**: File download mechanism
10. **Storage.save/load**: Options persistence via localStorage

---

## 8. Implementation Phases

### Phase 1: Design Token Foundation

- Create `src/client/ui/theme.css` with CSS custom properties for all color tokens
- Create `src/client/ui/tokens.ts` exporting token values for canvas contexts
- Update `index.html` to load Inter font (self-hosted woff2)
- Replace `color-gray.css` and `index.css` with new token-based styles
- **Deliverable**: App renders with new colors/typography, zero behavior change

### Phase 2: Shell and Layout

- Rebuild `MainLayout.svelte` as CSS Grid: toolbar / assets | preview | inspector / statusbar
- Rebuild `MainHeader.svelte` as Unity-style toolbar
- Create new `StatusBar.svelte` component
- Add panel resize handles (draggable splitters)
- **Deliverable**: New layout structure, existing components still functional inside

### Phase 3: Assets Panel (Left)

- Rebuild `ImagesList.svelte` with Unity tree view styling
- Rebuild `ImagesTree.svelte` and `TreeView.svelte` with foldout arrows, selection states
- Add panel header with count badge
- Improve empty state and drag-and-drop feedback
- **Deliverable**: Modern assets browser, same selection behavior

### Phase 4: Inspector Panel (Right)

- Rebuild `PackProperties.svelte` as grouped inspector sections
- Create reusable `InspectorSection.svelte`, `InspectorField.svelte` components
- Implement Unity-style field rows (label left, control right)
- Add numeric label drag-to-scrub
- **Deliverable**: Clean inspector UI, same options and commit timing

### Phase 5: Central Preview

- Rebuild `PackResults.svelte` with tab strip (Preview / Animations)
- Rebuild `TextureView.svelte` canvas styling
- Improve footer toolbar with Unity-style controls
- Rebuild `SpritesPlayer.svelte` to match
- **Deliverable**: Polished preview area, same canvas interactions

### Phase 6: Modals and Overlays

- Rebuild `SheetSplitter.svelte` as Unity-style dialog
- Rebuild `EditCustomExporter.svelte` as Unity-style dialog
- Rebuild `MessageBox.svelte` as Unity-style dialog
- Rebuild `ProcessingShader.svelte` with Unity-style spinner
- **Deliverable**: Consistent modal experience

### Phase 7: Responsive and Polish

- Mobile layout (<768px): Stack panels vertically, collapse inspector fields
- Tablet layout (768-1024px): Narrower panels, collapsible sections
- Keyboard navigation audit
- Screen reader labels
- **Deliverable**: Fully responsive, accessible app

### Phase 8: Light Theme

- Implement light theme token overrides
- Theme toggle in toolbar
- Persist theme preference
- **Deliverable**: Both themes shipping

---

## 9. Gates and Evidence

### Purpose Tests

- **Dark theme + dense layout**: Does it serve the tool workflow? Yes -- game developers expect dark IDEs, density maximizes visible options.
- **Blue reserved for selection**: Does it clarify state? Yes -- selection is the primary state in a packing tool.
- **No shadows, 1px borders**: Does it reduce visual noise? Yes -- tool UIs benefit from flat, clear boundaries.
- **Inspector-style fields**: Does it match user mental model? Yes -- game developers know Unity/Godot inspectors.

### Hard Gates Checklist

- [ ] Direction: Unity Editor preset, documented in this spec
- [ ] Plan before code: Token plan above, tells reviewed
- [ ] Floors: Contrast 4.5:1 text, 3:1 graphics; 12px minimum; keyboard accessible; 390px mobile
- [ ] Interaction: Tooltips, dropdowns, modals follow interaction.md patterns
- [ ] No unchosen default: Every value traces to Unity Editor reference

### Evidence Required

- [ ] Render at 1440x900 and 390x844
- [ ] Full-page screenshots, not just viewport
- [ ] Contrast checked in both themes
- [ ] Tab through every control
- [ ] Click every primary action
- [ ] Test at 390px: no horizontal scroll, 24px tap targets
- [ ] Compare selected/rest/disabled states side by side

---

## 10. Tells Review

Reviewed against `tells.md`:

| Tell                                | Present?  | Verdict                                                |
| ----------------------------------- | --------- | ------------------------------------------------------ |
| Cream + serif + terracotta          | No        | N/A -- Unity preset                                    |
| Near-black + acid green             | No        | N/A -- Unity dark is `#383838`, not near-black         |
| SaaS card kit                       | No        | Panels are square, border-separated, no shadows        |
| ALL-CAPS eyebrows                   | No        | Unity uses Title Case, not all caps                    |
| Mono for labels                     | No        | Inter for all UI text                                  |
| Fade-up on sections                 | No        | No load animations in a tool                           |
| Purple-blue gradient                | No        | Flat colors only                                       |
| Glassmorphism                       | No        | Explicitly banned by Unity preset                      |
| 16px radius on everything           | No        | 0 radius panels, 2-3px controls                        |
| Three equal feature cards           | No        | N/A -- this is a tool, not a landing page              |
| Toolbar of equal-weight buttons     | Addressed | Primary actions left, secondary right, clear hierarchy |
| Selected tab with grey fill         | Addressed | Selected uses blue fill, not grey                      |
| Transient state wears selected fill | Addressed | Packing state uses status bar text, not selection blue |

---

## Appendix A: File Mapping

### Files to Create

- `src/client/ui/theme.css` -- CSS custom properties for both themes
- `src/client/ui/tokens.ts` -- Token values for canvas/Javascript use
- `src/client/ui/StatusBar.svelte` -- Bottom status bar
- `src/client/ui/InspectorSection.svelte` -- Collapsible inspector section
- `src/client/ui/InspectorField.svelte` -- Label + control row
- `src/client/ui/Toolbar.svelte` -- Top toolbar (replaces MainHeader)
- `src/client/ui/PanelSplitter.svelte` -- Draggable panel resize handle
- `src/client/ui/TabStrip.svelte` -- Tab navigation

### Files to Modify

- `src/client/ui/MainLayout.svelte` -- Grid layout shell
- `src/client/ui/ImagesList.svelte` -- Assets panel
- `src/client/ui/ImagesTree.svelte` -- Tree rendering
- `src/client/ui/TreeView.svelte` -- Folder tree nodes
- `src/client/ui/PackProperties.svelte` -- Inspector panel
- `src/client/ui/PackResults.svelte` -- Central preview
- `src/client/ui/TextureView.svelte` -- Canvas styling
- `src/client/ui/SpritesPlayer.svelte` -- Animation player
- `src/client/ui/SheetSplitter.svelte` -- Splitter modal
- `src/client/ui/EditCustomExporter.svelte` -- Exporter editor modal
- `src/client/ui/MessageBox.svelte` -- Message dialog
- `src/client/ui/ProcessingShader.svelte` -- Loading overlay
- `src/client/resources/index.html` -- Font loading, theme script
- `src/client/resources/static/css/index.css` -- Replace with token imports

### Files to Delete

- `src/client/resources/static/css/color-gray.css` -- Replaced by theme.css
- `src/client/resources/static/css/color-teal.css` -- Unused, remove
- `src/client/ui/MainHeader.svelte` -- Replaced by Toolbar.svelte

### Files to NOT Touch

- `src/client/APP.ts` -- Packing orchestration
- `src/client/Observer.ts` -- Event bus
- `src/client/PackProcessor.ts` -- Packing logic
- `src/client/packers/` -- Packing algorithms
- `src/client/exporters/` -- Export templates
- `src/client/filters/` -- Image filters
- `src/client/splitters/` -- Sheet splitters
- `src/client/utils/` -- Utilities (Trimmer, TextureRenderer, etc.)
- `src/client/platform/` -- Platform abstraction
- `src/cli/` -- CLI code
