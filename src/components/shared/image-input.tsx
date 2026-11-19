"use client";

import { compressInputFiles } from "@/lib/client-image";
import { Input } from "@/components/ui/input";

/** Single-image file input that shrinks the photo in the browser before upload. */
export function CompressedImageInput(props: Omit<React.ComponentProps<typeof Input>, "type" | "onChange">) {
  return (
    <Input
      {...props}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={(e) => {
        void compressInputFiles(e.currentTarget, 1);
      }}
    />
  );
}
