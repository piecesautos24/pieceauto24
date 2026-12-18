import { CategoryIcon } from "@/components/brand/category-icon";
import { cn } from "@/lib/utils";

/** Product photo, or a clean branded placeholder based on the category icon (demo products have no photos). */
export function ProductImage({ src, alt, icon, className, iconClassName }: { src: string | null; alt: string; icon: string | null; className?: string; iconClassName?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" className={cn("h-full w-full object-contain", className)} />;
  }
  return (
    <div className={cn("flex h-full w-full items-center justify-center bg-gradient-to-br from-subtle to-bg", className)} role="img" aria-label={alt}>
      <CategoryIcon icon={icon} className={cn("h-14 w-14 text-fg/25", iconClassName)} />
    </div>
  );
}
