"use client";

import { useState } from "react";

export function ProductGallery({
  images,
  name,
}: {
  images: string[];
  name: string;
}) {
  const [active, setActive] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/5] items-center justify-center rounded-lg bg-cream-deep text-sm text-mist">
        No images yet
      </div>
    );
  }

  const shown = Math.min(active, images.length - 1);

  return (
    <div>
      <div className="aspect-[4/5] overflow-hidden rounded-lg bg-cream-deep">
        <img
          src={images[shown]}
          alt={`${name} — view ${shown + 1}`}
          className="h-full w-full object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              className={[
                "h-16 w-16 overflow-hidden rounded-md border-2 transition-colors",
                i === shown
                  ? "border-terracotta"
                  : "border-sand hover:border-mist",
              ].join(" ")}
              aria-label={`Show view ${i + 1}`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
