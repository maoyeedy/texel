// Allow Trim and Allow Rotation are the user's choices. An exporter that cannot do one
// shows its box unticked and leaves the choice alone for the next exporter that can.

export function shownChoice(choice: boolean, supported: boolean): boolean {
  return choice && supported;
}

/** The choice to store, read from a box that only says something while it is enabled. */
export function storedChoice(ticked: boolean, previous: boolean, supported: boolean): boolean {
  return supported ? ticked : previous;
}
