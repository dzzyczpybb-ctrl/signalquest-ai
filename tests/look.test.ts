import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blockHeight, buildBlock, zonesBackToFront } from "@/lib/map/blocks";
import { irvine } from "@/lib/map/irvine";

const css = readFileSync("app/globals.css", "utf8");
const [light, dark] = css.split('data-look="dark"] {');
const colorsIn = (text: string) =>
  Object.fromEntries(
    [...text.matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g)].map(
      ([, name, hex]) => [name, hex],
    ),
  );

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

describe.each([
  ["light", colorsIn(light)],
  ["dark", colorsIn(dark)],
])("%s colors", (_, colors) => {
  it("has every color", () => {
    expect(Object.keys(colors).sort()).toEqual(Object.keys(colorsIn(light)).sort());
  });

  it.each(["ink", "muted", "signal", "gain", "covered", "warning-text", "danger-text"])(
    "%s can be read on the page and on cards",
    (name) => {
      expect(contrast(colors[name], colors.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors[name], colors.surface)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps scan codes dark on white, so phones can read them", () => {
    expect(colors["code-paper"]).toBe("#ffffff");
    expect(contrast(colors["code-ink"], colors["code-paper"])).toBeGreaterThanOrEqual(15);
  });

  it("can be read on highlighted rows", () => {
    for (const name of ["ink", "muted", "signal"])
      expect(contrast(colors[name], colors["signal-soft"])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the 3D picture of Irvine", () => {
  it("draws every area on the map once", () => {
    expect(zonesBackToFront.map(({ id }) => id).sort()).toEqual(
      irvine.zones.map(({ id }) => id).sort(),
    );
    for (const zone of irvine.zones)
      expect(buildBlock(zone).top, zone.name).toMatch(/^M.+Z$/);
  });

  it("makes areas with more homes taller", () => {
    const [small, big] = [...irvine.zones].sort((a, b) => a.homes - b.homes);
    expect(blockHeight(big.homes)).toBeGreaterThan(blockHeight(small.homes));
    expect(buildBlock(big, 0).peak[1]).toBeGreaterThan(buildBlock(big).peak[1]);
  });

  it("has the same areas in both files for the street map", () => {
    const idsIn = (name: string) =>
      JSON.parse(readFileSync(`public/map/${name}.geojson`, "utf8")).features.map(
        ({ properties }: { properties: { id: string } }) => properties.id,
      );
    expect(idsIn("irvine-blocks")).toEqual(idsIn("irvine-zones"));
  });
});
