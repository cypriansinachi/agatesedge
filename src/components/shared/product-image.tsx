import { ImageOff } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** next/image wrapper: SVG seed art is served unoptimised. */
export function ProductImage({
  src,
  alt,
  className,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn("bg-muted relative aspect-square overflow-hidden rounded-lg", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={src.endsWith(".svg")}
          className="object-cover"
        />
      ) : (
        <div className="text-muted-foreground grid h-full place-items-center">
          <ImageOff className="size-8" />
        </div>
      )}
    </div>
  );
}
