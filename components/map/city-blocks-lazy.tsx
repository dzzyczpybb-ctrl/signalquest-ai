"use client";

import dynamic from "next/dynamic";

/** The 3D picture, fetched after the page itself so it never slows it down. */
export const CityBlocksLazy = dynamic(
  () => import("./city-blocks").then((file) => file.CityBlocks),
  { ssr: false, loading: () => <div className="aspect-[566/416] w-full" /> },
);
