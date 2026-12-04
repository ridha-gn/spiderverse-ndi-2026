// The web labels its two biggest incidents. When both labels sit on the same side and would overlap
// (two incidents that started minutes apart), the later one is moved just clear of the earlier one.

/** Height of one two-line label (name + « N × · hh:mm ») plus a small gap, in SVG units. */
export const LABEL_HEIGHT = 36;

/** Label baselines (y) in order; each label only moves to clear the ones before it on its side. */
export function stackLabels(labels: { y: number; right: boolean }[]): number[] {
  const out: number[] = [];
  labels.forEach(({ y, right }, i) => {
    let ny = y;
    for (let j = 0; j < i; j += 1) {
      if (labels[j].right !== right || Math.abs(ny - out[j]) >= LABEL_HEIGHT) continue;
      ny = ny >= out[j] ? out[j] + LABEL_HEIGHT : out[j] - LABEL_HEIGHT;
    }
    out.push(ny);
  });
  return out;
}
