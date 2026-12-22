const PREFIX = "t-packer-";

class Storage {
  static save(key: string, value: unknown): void {
    key = PREFIX + key;

    // JSON.stringify returns undefined for non-serializable values; the
    // original setItem(key, undefined) call stored the string "undefined".
    const text: string = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");

    localStorage.setItem(key, text);
  }

  static load(key: string, isJson: boolean = true): unknown {
    key = PREFIX + key;

    const raw = localStorage.getItem(key);

    if (raw && isJson) {
      try {
        const parsed: unknown = JSON.parse(raw);
        return parsed;
      } catch (e) {
        return null;
      }
    }

    return raw;
  }
}

export default Storage;
