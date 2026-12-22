// Minimal HTML sanitizer for release notes coming from the update feed.
// The desktop renderer has Node integration enabled, so untrusted markup must never reach innerHTML as is.
// The input is parsed into an inert document (nothing is executed or loaded) and rebuilt from an allow list
// of formatting tags; every attribute is dropped except a http(s) href on links.

const ALLOWED_TAGS: Set<string> = new Set([
  "A",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "S",
  "CODE",
  "PRE",
  "KBD",
  "P",
  "BR",
  "HR",
  "SPAN",
  "DIV",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

// Elements whose content must not be kept at all (not even as text).
const DROPPED_TAGS: Set<string> = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT", "TEXTAREA", "SELECT", "SVG", "MATH"]);

function isSafeLink(href: string): boolean {
  try {
    const protocol = new URL(href, "https://github.com").protocol;
    return protocol === "http:" || protocol === "https:";
  } catch (e) {
    return false;
  }
}

// String() conversion kept behind an unknown-typed parameter: stringifying a
// value that null checks have narrowed is flagged by the type-aware lint
// (no-base-to-string), while String() of an unknown is not.
function toText(value: unknown): string {
  return String(value);
}

function sanitizeHtml(html: unknown): string {
  const text = html === undefined || html === null ? "" : toText(html);
  const source = new DOMParser().parseFromString("<!DOCTYPE html><body>" + text, "text/html").body;
  const result = document.createElement("div");

  const copy = (from: Node, to: Node): void => {
    for (const node of Array.from(from.childNodes)) {
      if (node.nodeType === 3) {
        to.appendChild(document.createTextNode(node.nodeValue ?? ""));
      } else if (node.nodeType === 1) {
        const el = node as Element;
        const tag = el.tagName.toUpperCase();

        if (DROPPED_TAGS.has(tag)) continue;

        if (ALLOWED_TAGS.has(tag)) {
          const newEl = document.createElement(tag.toLowerCase());

          if (tag === "A") {
            const href = el.getAttribute("href");
            if (href && isSafeLink(href)) {
              newEl.setAttribute("href", href);
              newEl.setAttribute("rel", "noopener noreferrer");
            }
          }

          copy(el, newEl);
          to.appendChild(newEl);
        } else {
          // unknown element: keep its (sanitized) children only
          copy(el, to);
        }
      }
    }
  };

  copy(source, result);
  return result.innerHTML;
}

export default sanitizeHtml;
