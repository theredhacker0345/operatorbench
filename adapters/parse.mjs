/**
 * Snapshot-line parser for redhand's rendered element list.
 * Line shape: `1 <button [role=button]> "text" rect=(x,y,w,h) (frame)`.
 */

const SNAPSHOT_LINE =
  /^(\d+) <([a-z0-9]+)(?: \[role=([^\]]+)\])?>\s*(?:"((?:[^"\\]|\\.)*)"|(\(placeholder: [^)]*\)))?\s*rect=\(([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\)/;

/** Parse redhand's rendered snapshot lines into element records. */
export function parseSnapshotLines(rendered) {
  const elements = [];
  for (const line of rendered.split("\n")) {
    const m = SNAPSHOT_LINE.exec(line);
    if (!m) continue;
    const placeholderText = m[5] ? m[5].replace(/^\(placeholder: |\)$/g, "") : "";
    elements.push({
      index: Number(m[1]),
      tag: m[2],
      role: m[3] ?? "",
      text: m[4] ?? placeholderText,
      x: Number(m[6]),
      y: Number(m[7]),
      width: Number(m[8]),
      height: Number(m[9]),
    });
  }
  return elements;
}
