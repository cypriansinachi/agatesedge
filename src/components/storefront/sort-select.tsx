"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/shared/form-field";

const OPTIONS: Record<string, string> = {
  relevance: "Best match",
  popular: "Best selling",
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Top rated",
};

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <NativeSelect
      aria-label="Sort products"
      className="w-auto"
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        next.set("sort", e.target.value);
        next.delete("page");
        router.push(`${pathname}?${next.toString()}`);
      }}
    >
      {Object.entries(OPTIONS).map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </NativeSelect>
  );
}
