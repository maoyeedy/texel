/**
 * Design tokens for JavaScript and canvas contexts.
 * CSS cannot read CSS variables in canvas, so these are resolved once.
 */

/** Canvas-friendly color strings for sprite outline drawing. */
export const canvasColors = {
  outlineStroke: "#3A79BB",
  outlineFill: "rgba(58, 121, 187, 0.25)",
  selectedStroke: "#FFFFFF",
  selectedDash: [4, 2] as [number, number],
  gridLine: "rgba(255, 255, 255, 0.1)",
};
