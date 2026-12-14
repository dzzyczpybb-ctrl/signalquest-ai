type Point = readonly number[];
type Ring = Point[];
/** An outline, then any holes in it. */
type Polygon = Ring[];

function areaOf(ring: Ring): number {
  let sum = 0;
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    sum += x * nextY - nextX * y;
  });
  return Math.abs(sum) / 2;
}

const totalArea = (shape: Polygon[]) =>
  shape.reduce(
    (sum, [outline, ...holes]) =>
      sum +
      areaOf(outline) -
      holes.reduce((all, hole) => all + areaOf(hole), 0),
    0,
  );

/** The part of a ring left of `edge`. */
function leftOf(ring: Ring, edge: number): Ring {
  const kept: Ring = [];
  ring.forEach((from, index) => {
    const to = ring[(index + 1) % ring.length];
    if (from[0] <= edge) kept.push(from);
    if (from[0] <= edge !== to[0] <= edge) {
      const along = (edge - from[0]) / (to[0] - from[0]);
      kept.push([edge, from[1] + (to[1] - from[1]) * along]);
    }
  });
  return kept;
}

const cut = (shape: Polygon[], edge: number): Polygon[] =>
  shape
    .map((rings) =>
      rings
        .map((ring) => leftOf(ring, edge))
        .filter(({ length }) => length > 2),
    )
    .filter(({ length }) => length > 0);

/**
 * The left part of a shape that holds `share` of its area, from 0 to 1. This is
 * how far along an area is, not where in it the covered streets are.
 */
export function fillFromLeft(shape: Polygon[], share: number): Polygon[] {
  if (share <= 0) return [];
  if (share >= 1) return shape;
  const xs = shape.flat(2).map(([x]) => x);
  const goal = totalArea(shape) * share;
  let low = Math.min(...xs);
  let high = Math.max(...xs);
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2;
    if (totalArea(cut(shape, middle)) < goal) low = middle;
    else high = middle;
  }
  return cut(shape, high);
}
