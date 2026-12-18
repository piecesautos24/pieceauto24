"use client";
import { useState } from "react";
import { ProductImage } from "./product-image";
import { cn } from "@/lib/utils";

export function Gallery({ images, alt, icon }: { images: { url: string; alt: string | null }[]; alt: string; icon: string | null }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-lg border border-border bg-card">
        <ProductImage src={images[i]?.url ?? null} alt={images[i]?.alt ?? alt} icon={icon} iconClassName="h-28 w-28" />
      </div>
      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {images.map((img, k) => (
            <button key={img.url} type="button" onClick={() => setI(k)} className={cn("aspect-square overflow-hidden rounded-md border", k === i ? "border-brand" : "border-border")}>
              <ProductImage src={img.url} alt={img.alt ?? alt} icon={icon} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
