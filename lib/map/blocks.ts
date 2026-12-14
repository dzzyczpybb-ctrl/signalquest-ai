import data from "./irvine-blocks.json";
import { fillFromLeft } from "./fill";
import { irvine, type MapZone } from "./irvine";

type Point = readonly [x: number, y: number];

const { width, height, roads } = data;
/** The drawing's size, with the empty edges trimmed off. */
export const VIEW = { x: 24, y: 24, width: width - 34, height: height - 34 };
export { roads };

const rings = data.zones as unknown as Record<string, Point[][]>;

/** Taller means more homes. Every block has some height, so none looks missing. */
export const blockHeight = (homes: number) => 3 + homes * 0.003;

export interface Block {
  zone: MapZone;
  /** Walls facing left and right, shaded differently so the shape reads as solid. */
  leftWalls: string;
  rightWalls: string;
  top: string;
  /** Middle of the top face. */
  peak: Point;
}

const at = ([x, y]: Point, lift: number) => `${x} ${(y - lift).toFixed(1)}`;

function middle(points: readonly Point[]): Point {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ];
}

/**
 * Builds one area as a solid block. `growth` runs from 0 (flat) to 1 (full
 * height), and `share` is how much of the area to draw, from the left.
 */
export function buildBlock(zone: MapZone, growth = 1, share = 1): Block {
  const shapes = fillFromLeft(
    rings[zone.id].map((ring) => [ring]),
    share,
  ).map(([ring]) => ring) as unknown as Point[][];
  const lift = blockHeight(zone.homes) * growth;
  let leftWalls = "";
  let rightWalls = "";
  let top = "";
  for (const ring of shapes) {
    ring.forEach((from, index) => {
      const to = ring[(index + 1) % ring.length];
      // Outlines run clockwise on screen, so only edges heading left face us.
      if (to[0] >= from[0]) return;
      const wall = `M${at(from, 0)}L${at(to, 0)}L${at(to, lift)}L${at(from, lift)}Z`;
      if (to[1] > from[1]) rightWalls += wall;
      else leftWalls += wall;
    });
    top += `M${ring.map((point) => at(point, lift)).join("L")}Z`;
  }
  const largest = shapes.reduce((a, b) => (b.length > a.length ? b : a));
  const [x, y] = middle(largest);
  return { zone, leftWalls, rightWalls, top, peak: [x, y - lift] };
}

/** Farthest first, so nearer blocks are drawn over the ones behind them. */
export const zonesBackToFront: MapZone[] = [...irvine.zones].sort(
  (a, b) => middle(rings[a.id].flat())[1] - middle(rings[b.id].flat())[1],
);
