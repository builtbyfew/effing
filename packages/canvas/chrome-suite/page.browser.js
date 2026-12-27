/* Runs in the page, once. */

/** tsx wraps named functions in this, also in the code sent to the page. */
window.__name = (f) => f;

/** Where Chrome puts each element and line of text. */
window.__measure = () => {
  const round = (n) => Math.round(n * 100) / 100;
  const boxOf = ({ left, top, right, bottom }) => ({
    x: round(left),
    y: round(top),
    width: round(right - left),
    height: round(bottom - top),
  });
  const boxes = [];
  const lines = [];

  /** The lines of one text, from where each of its characters is. */
  const addLines = (node) => {
    const range = document.createRange();
    let line;
    let offset = 0;
    for (const character of node.data) {
      range.setStart(node, offset);
      range.setEnd(node, (offset += character.length));
      // After a break, the first is at the end of the line before.
      const rect = [...range.getClientRects()].at(-1);
      // White space that is dropped, or hangs off the end of a line.
      if (!rect || (rect.width === 0 && /\s/.test(character))) continue;
      if (!line || Math.abs(rect.top - line.top) > 1) {
        lines.push((line = { text: "", ...rect.toJSON() }));
      }
      line.text += character;
      line.left = Math.min(line.left, rect.left);
      line.right = Math.max(line.right, rect.right);
    }
  };

  /** Not for text that is turned, or cut off where only Chrome knows. */
  const visit = (parent, withLines) => {
    for (const node of parent.childNodes) {
      if (node instanceof Text) {
        if (withLines) addLines(node);
      } else if (node instanceof Element) {
        const style = getComputedStyle(node);
        const { display } = style;
        if (display === "none") continue;
        if (
          (display !== "inline" || /^(img|svg)$/.test(node.localName)) &&
          display !== "contents" &&
          node.localName !== "br"
        ) {
          const count = boxes.length + 1;
          boxes.push({
            name: `<${node.localName}> ${count}`,
            ...boxOf(node.getBoundingClientRect()),
          });
        }
        if (node instanceof HTMLElement) {
          visit(
            node,
            withLines &&
              style.transform === "none" &&
              style.writingMode === "horizontal-tb" &&
              style.textOverflow === "clip" &&
              style.webkitLineClamp === "none",
          );
        }
      }
    }
  };
  visit(document.body, true);
  return {
    boxes,
    lines: lines.map((line) => ({ text: line.text, ...boxOf(line) })),
  };
};

/** The text of drawings, each in a span of its font, until it is shown. */
let drawnText = [];
for (const method of ["fillText", "strokeText", "measureText"]) {
  const own = CanvasRenderingContext2D.prototype[method];
  CanvasRenderingContext2D.prototype[method] = function (text, ...rest) {
    const span = document.createElement("span");
    span.style.font = this.font;
    span.textContent = text;
    drawnText.push(span);
    return own.call(this, text, ...rest);
  };
}
window.__showDrawnText = () => {
  document.body.append(...drawnText);
  drawnText = [];
};
