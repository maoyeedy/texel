import type { IPackOptions } from "../../types.ts";

const TINIFY_API_URL = "https://api.tinify.com/shrink";

class Tinifyer {
  static async start(imageData: string, packOptions: IPackOptions): Promise<string> {
    if (!packOptions.tinify || !packOptions.tinifyKey) {
      return imageData;
    }

    const key = packOptions.tinifyKey;
    const bytes = Tinifyer.base64ToBytes(imageData);

    let response: Response;
    try {
      response = await fetch(TINIFY_API_URL, {
        method: "POST",
        headers: {
          Authorization: "Basic " + btoa("api:" + key),
          "Content-Type": "application/octet-stream",
        },
        body: bytes,
      });
    } catch {
      throw new Error("TinyPNG: network request failed");
    }

    if (response.status !== 201) {
      throw new Error(Tinifyer.errorMessage(response.status));
    }

    let outputUrl: unknown;
    try {
      const json: unknown = await response.json();
      if (typeof json === "object" && json !== null && "output" in json) {
        const output: unknown = json.output;
        if (typeof output === "object" && output !== null && "url" in output) {
          outputUrl = output.url;
        }
      }
    } catch {
      throw new Error("TinyPNG: invalid response from server");
    }
    if (typeof outputUrl !== "string" || outputUrl.length === 0) {
      throw new Error("TinyPNG: invalid response from server");
    }

    let download: Response;
    try {
      download = await fetch(outputUrl);
    } catch {
      throw new Error("TinyPNG: network request failed");
    }
    if (!download.ok) {
      throw new Error(`TinyPNG: failed to download compressed image (status ${download.status})`);
    }

    const compressed = new Uint8Array(await download.arrayBuffer());
    return Tinifyer.bytesToBase64(compressed);
  }

  static async getCompressionCount(apiKey: string): Promise<number> {
    let response: Response;
    try {
      response = await fetch(TINIFY_API_URL, {
        method: "GET",
        headers: {
          Authorization: "Basic " + btoa("api:" + apiKey),
        },
      });
    } catch {
      throw new Error("TinyPNG: network request failed");
    }

    if (!response.ok) {
      throw new Error(Tinifyer.errorMessage(response.status));
    }

    const countHeader = response.headers.get("Compression-Count");
    const count = countHeader === null ? NaN : parseInt(countHeader, 10);
    if (Number.isNaN(count)) {
      throw new Error("TinyPNG: invalid response from server");
    }
    return count;
  }

  private static errorMessage(status: number): string {
    switch (status) {
      case 400:
        return "TinyPNG: invalid image data";
      case 401:
        return "TinyPNG: invalid API key";
      case 429:
        return "TinyPNG: compression limit reached";
      default:
        return `TinyPNG: unexpected response (status ${status})`;
    }
  }

  private static base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
    const binary = atob(base64);
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }

  private static bytesToBase64(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}

export default Tinifyer;
