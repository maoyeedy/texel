/**
 * Design tokens for JavaScript and canvas contexts.
 * CSS cannot read CSS variables in canvas, so these are resolved once.
 * Values mirror theme.css and must be kept in sync.
 */

export interface IThemeTokens {
  windowBg: string;
  windowBorder: string;
  paneBg: string;
  paneBgAlt: string;
  toolbarBg: string;
  toolbarBorder: string;
  toolbarBtnHover: string;
  toolbarBtnChecked: string;
  inspectorTitlebar: string;
  inspectorTitlebarHover: string;
  inspectorTitlebarBorder: string;
  buttonBg: string;
  buttonHover: string;
  buttonPressed: string;
  buttonBorder: string;
  buttonText: string;
  inputBg: string;
  inputBorder: string;
  inputHoverBorder: string;
  inputFocusBorder: string;
  inputText: string;
  dropdownBg: string;
  dropdownBorder: string;
  selectedRow: string;
  selectedRowUnfocused: string;
  selectedRowText: string;
  rowHover: string;
  rowAlt: string;
  textDefault: string;
  textLabel: string;
  textMuted: string;
  textError: string;
  textWarning: string;
  textOk: string;
  textLink: string;
  iconDefault: string;
  iconError: string;
  iconWarning: string;
  iconOk: string;
  foldoutArrow: string;
  helpboxBg: string;
  helpboxBorder: string;
  helpboxText: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  scrollbarThumb: string;
  objectFieldBg: string;
  objectFieldButton: string;
  tabBg: string;
  tabChecked: string;
  focusOutline: string;
  overrideBar: string;
}

export const darkTokens: IThemeTokens = {
  windowBg: "#383838",
  windowBorder: "#242424",
  paneBg: "#282828",
  paneBgAlt: "#3F3F3F",
  toolbarBg: "#3C3C3C",
  toolbarBorder: "#232323",
  toolbarBtnHover: "#464646",
  toolbarBtnChecked: "#505050",
  inspectorTitlebar: "#3E3E3E",
  inspectorTitlebarHover: "#474747",
  inspectorTitlebarBorder: "#1A1A1A",
  buttonBg: "#585858",
  buttonHover: "#676767",
  buttonPressed: "#46607C",
  buttonBorder: "#303030",
  buttonText: "#EEEEEE",
  inputBg: "#2A2A2A",
  inputBorder: "#212121",
  inputHoverBorder: "#656565",
  inputFocusBorder: "#3A79BB",
  inputText: "#D2D2D2",
  dropdownBg: "#515151",
  dropdownBorder: "#212121",
  selectedRow: "#2C5D87",
  selectedRowUnfocused: "#4D4D4D",
  selectedRowText: "#FFFFFF",
  rowHover: "rgba(255, 255, 255, 0.063)",
  rowAlt: "#3F3F3F",
  textDefault: "#D2D2D2",
  textLabel: "#C4C4C4",
  textMuted: "#B0B0B0",
  textError: "#FF8F88",
  textWarning: "#F4BC02",
  textOk: "#14D368",
  textLink: "#81B4FF",
  iconDefault: "#C4C4C4",
  iconError: "#FF534A",
  iconWarning: "#FFC107",
  iconOk: "#14D368",
  foldoutArrow: "#7A7A7A",
  helpboxBg: "rgba(96, 96, 96, 0.204)",
  helpboxBorder: "#808080",
  helpboxText: "#BDBDBD",
  tooltipBg: "#373737",
  tooltipBorder: "#191919",
  tooltipText: "#D2D2D2",
  scrollbarThumb: "#5F5F5F",
  objectFieldBg: "#282828",
  objectFieldButton: "#373737",
  tabBg: "#353535",
  tabChecked: "#3C3C3C",
  focusOutline: "#3A79BB",
  overrideBar: "rgb(5, 147, 224)",
};

export const lightTokens: IThemeTokens = {
  windowBg: "#C8C8C8",
  windowBorder: "#939393",
  paneBg: "#A5A5A5",
  paneBgAlt: "#CACACA",
  toolbarBg: "#CBCBCB",
  toolbarBorder: "#999999",
  toolbarBtnHover: "#C1C1C1",
  toolbarBtnChecked: "#EFEFEF",
  inspectorTitlebar: "#CBCBCB",
  inspectorTitlebarHover: "#D6D6D6",
  inspectorTitlebarBorder: "#7F7F7F",
  buttonBg: "#E4E4E4",
  buttonHover: "#ECECEC",
  buttonPressed: "#96C3FB",
  buttonBorder: "#B2B2B2",
  buttonText: "#090909",
  inputBg: "#F0F0F0",
  inputBorder: "#B7B7B7",
  inputHoverBorder: "#6C6C6C",
  inputFocusBorder: "#1D5087",
  inputText: "#090909",
  dropdownBg: "#DFDFDF",
  dropdownBorder: "#B7B7B7",
  selectedRow: "#3A72B0",
  selectedRowUnfocused: "#AEAEAE",
  selectedRowText: "#FFFFFF",
  rowHover: "rgba(0, 0, 0, 0.063)",
  rowAlt: "#CACACA",
  textDefault: "#090909",
  textLabel: "#090909",
  textMuted: "#2E2E2E",
  textError: "#5A0000",
  textWarning: "#333308",
  textOk: "#004D17",
  textLink: "#1D5087",
  iconDefault: "#555555",
  iconError: "#B10C0C",
  iconWarning: "#C99700",
  iconOk: "#008126",
  foldoutArrow: "#686868",
  helpboxBg: "rgba(235, 235, 235, 0.204)",
  helpboxBorder: "#595959",
  helpboxText: "#161616",
  tooltipBg: "#DEDEDE",
  tooltipBorder: "#8A8A8A",
  tooltipText: "#090909",
  scrollbarThumb: "#9A9A9A",
  objectFieldBg: "#EDEDED",
  objectFieldButton: "#DEDEDE",
  tabBg: "#B6B6B6",
  tabChecked: "#CBCBCB",
  focusOutline: "#1D5087",
  overrideBar: "rgb(50, 163, 225)",
};

/** Canvas-friendly color strings for sprite outline drawing. */
export const canvasColors = {
  outlineStroke: "#3A79BB",
  outlineFill: "rgba(58, 121, 187, 0.25)",
  selectedStroke: "#FFFFFF",
  selectedDash: [4, 2] as [number, number],
  gridLine: "rgba(255, 255, 255, 0.1)",
};

/** Get the active theme tokens based on the current data-theme attribute. */
export function getActiveTokens(): IThemeTokens {
  if (typeof document === "undefined") return darkTokens;
  const theme = document.documentElement.getAttribute("data-theme");
  return theme === "light" ? lightTokens : darkTokens;
}

/** Read a CSS custom property value from the computed style. */
export function getCssVar(name: string): string {
  if (typeof document === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
