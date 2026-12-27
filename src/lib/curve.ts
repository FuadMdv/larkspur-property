export type Point = [x: number, y: number];

/** A smooth SVG path through the points. Each bend turns level at its points, so the line never overshoots a value. */
export function smoothLine(points: Point[]) {
  const [[startX, startY], ...rest] = points;
  let path = `M${startX},${startY}`;
  let [lastX, lastY] = points[0];
  for (const [x, y] of rest) {
    const middle = (lastX + x) / 2;
    path += ` C${middle},${lastY} ${middle},${y} ${x},${y}`;
    [lastX, lastY] = [x, y];
  }
  return path;
}
