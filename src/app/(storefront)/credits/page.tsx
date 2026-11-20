import type { Metadata } from "next";
import credits from "@/content/image-credits.json";

export const metadata: Metadata = { title: "Image credits" };

type Credit = { file: string; page: string; author: string; license: string; licenseUrl: string | null };

const GROUPS: Array<{ title: string; note: string; prefix: string }> = [
  { title: "Storefront photography", note: "Home page and category pictures.", prefix: "site/" },
  {
    title: "Sample product photos",
    note: "Used only in the demonstration catalogue. Pictures show the type of product and may not be the exact model listed.",
    prefix: "products/",
  },
];

export default function CreditsPage() {
  const entries = Object.entries(credits as Record<string, Credit>);
  return (
    <div className="container-page max-w-4xl space-y-10 py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Image credits</h1>
        <p className="text-muted-foreground">
          These photographs come from Wikimedia Commons and are used under the licences shown. Thank you to the photographers who
          share their work. Product photos uploaded by sellers belong to those sellers.
        </p>
      </div>
      {GROUPS.map((group) => {
        const rows = entries.filter(([key]) => key.startsWith(group.prefix));
        if (rows.length === 0) return null;
        return (
          <section key={group.prefix} className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold">{group.title}</h2>
              <p className="text-muted-foreground text-sm">{group.note}</p>
            </div>
            <ul className="divide-y rounded-lg border text-sm">
              {rows.map(([key, c]) => (
                <li key={key} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:gap-4">
                  <div className="min-w-0">
                    <a href={c.page} className="font-medium break-words hover:underline" rel="noopener noreferrer" target="_blank">
                      {c.file}
                    </a>
                    <p className="text-muted-foreground">by {c.author}</p>
                  </div>
                  <p className="text-muted-foreground sm:text-right">
                    {c.licenseUrl ? (
                      <a href={c.licenseUrl} className="hover:underline" rel="noopener noreferrer license" target="_blank">
                        {c.license}
                      </a>
                    ) : (
                      c.license
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
