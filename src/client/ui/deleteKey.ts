/** The parts of a keydown that decide whether it removes the selected sprites. */
type IKeyPress = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "repeat" | "defaultPrevented">;

/** `onSprites`: the focus is on the sprite list, on the preview or on nothing; anywhere else Delete belongs to that control. */
export function isDeleteKey(e: IKeyPress, onSprites: boolean, dialogOpen: boolean): boolean {
  if (e.key !== "Delete" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  return onSprites && !dialogOpen && !e.repeat && !e.defaultPrevented;
}
