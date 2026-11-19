/**
 * Generates simple, consistent SVG product illustrations so the demo works
 * offline without third-party images. One colour theme per top-level category.
 */

const THEMES: Record<string, { from: string; to: string; accent: string }> = {
  "phones-tablets": { from: "#1e3a8a", to: "#3b82f6", accent: "#bfdbfe" },
  "laptops-computers": { from: "#0f172a", to: "#475569", accent: "#cbd5e1" },
  audio: { from: "#7c2d12", to: "#f97316", accent: "#fed7aa" },
  "tvs-displays": { from: "#312e81", to: "#8b5cf6", accent: "#ddd6fe" },
  gaming: { from: "#14532d", to: "#22c55e", accent: "#bbf7d0" },
  "cameras-drones": { from: "#3f3f46", to: "#a1a1aa", accent: "#f4f4f5" },
  "smart-home": { from: "#134e4a", to: "#14b8a6", accent: "#99f6e4" },
  "power-energy": { from: "#713f12", to: "#eab308", accent: "#fef08a" },
  electrical: { from: "#3e4093", to: "#da353c", accent: "#ffe4e6" },
  "computer-networking": { from: "#1e1b4b", to: "#0ea5e9", accent: "#bae6fd" },
  accessories: { from: "#3b0764", to: "#a855f7", accent: "#e9d5ff" },
  "electronic-components": { from: "#064e3b", to: "#10b981", accent: "#a7f3d0" },
};

const ICONS: Record<string, string> = {
  "phones-tablets": `<rect x="310" y="170" width="180" height="340" rx="28" fill="none" stroke="currentColor" stroke-width="16"/><rect x="335" y="205" width="130" height="250" rx="8" fill="currentColor" opacity=".25"/><circle cx="400" cy="482" r="10" fill="currentColor"/>`,
  "laptops-computers": `<rect x="250" y="200" width="300" height="200" rx="14" fill="none" stroke="currentColor" stroke-width="16"/><rect x="272" y="222" width="256" height="156" rx="4" fill="currentColor" opacity=".25"/><path d="M210 430h380l-30 50H240z" fill="currentColor"/>`,
  audio: `<path d="M270 400v-70a130 130 0 0 1 260 0v70" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round"/><rect x="240" y="380" width="70" height="120" rx="22" fill="currentColor"/><rect x="490" y="380" width="70" height="120" rx="22" fill="currentColor"/>`,
  "tvs-displays": `<rect x="220" y="190" width="360" height="230" rx="14" fill="none" stroke="currentColor" stroke-width="16"/><rect x="242" y="212" width="316" height="186" rx="4" fill="currentColor" opacity=".25"/><path d="M360 470h80M400 420v50" stroke="currentColor" stroke-width="16" stroke-linecap="round"/>`,
  gaming: `<path d="M290 280h220a80 80 0 0 1 78 98l-22 92a40 40 0 0 1-70 14l-36-44H340l-36 44a40 40 0 0 1-70-14l-22-92a80 80 0 0 1 78-98z" fill="none" stroke="currentColor" stroke-width="16"/><path d="M320 350h60M350 320v60" stroke="currentColor" stroke-width="14" stroke-linecap="round"/><circle cx="460" cy="335" r="12" fill="currentColor"/><circle cx="495" cy="370" r="12" fill="currentColor"/>`,
  "cameras-drones": `<rect x="230" y="260" width="340" height="220" rx="24" fill="none" stroke="currentColor" stroke-width="16"/><path d="M320 260l25-45h110l25 45" fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round"/><circle cx="400" cy="370" r="65" fill="none" stroke="currentColor" stroke-width="16"/><circle cx="400" cy="370" r="28" fill="currentColor" opacity=".4"/>`,
  "smart-home": `<path d="M240 360l160-140 160 140" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><path d="M280 330v160h240V330" fill="none" stroke="currentColor" stroke-width="16"/><path d="M360 420a56 56 0 0 1 80 0M335 395a92 92 0 0 1 130 0" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/><circle cx="400" cy="450" r="10" fill="currentColor"/>`,
  electrical: `<path d="M330 200v70M470 200v70" stroke="currentColor" stroke-width="18" stroke-linecap="round"/><path d="M290 270h220v60a110 110 0 0 1-220 0z" fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round"/><path d="M410 300l-45 65h40l-15 55 55-75h-40z" fill="currentColor"/><path d="M400 440v50" stroke="currentColor" stroke-width="16" stroke-linecap="round"/>`,
  "computer-networking": `<rect x="240" y="330" width="320" height="110" rx="20" fill="none" stroke="currentColor" stroke-width="16"/><path d="M300 330v-110M500 330v-110" stroke="currentColor" stroke-width="14" stroke-linecap="round"/><circle cx="300" cy="385" r="12" fill="currentColor"/><circle cx="345" cy="385" r="12" fill="currentColor"/><path d="M420 385h100" stroke="currentColor" stroke-width="12" stroke-linecap="round"/><path d="M345 250a80 80 0 0 1 110 0M370 280a40 40 0 0 1 60 0" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/>`,
  accessories: `<rect x="250" y="270" width="140" height="210" rx="22" fill="none" stroke="currentColor" stroke-width="16"/><rect x="430" y="230" width="120" height="120" rx="18" fill="none" stroke="currentColor" stroke-width="16"/><path d="M490 350v40a60 60 0 0 1-60 60h-40" fill="none" stroke="currentColor" stroke-width="14" stroke-linecap="round"/><path d="M290 300h60" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><path d="M470 270v20M510 270v20" stroke="currentColor" stroke-width="12" stroke-linecap="round"/>`,
  "power-energy": `<rect x="260" y="250" width="260" height="170" rx="22" fill="none" stroke="currentColor" stroke-width="16"/><rect x="520" y="300" width="26" height="70" rx="8" fill="currentColor"/><path d="M405 275l-55 75h50l-15 60 60-85h-50z" fill="currentColor"/>`,
  "electronic-components": `<rect x="300" y="240" width="200" height="200" rx="16" fill="none" stroke="currentColor" stroke-width="16"/><rect x="350" y="290" width="100" height="100" rx="6" fill="currentColor" opacity=".35"/><path d="M340 240v-40M400 240v-40M460 240v-40M340 480v-40M400 480v-40M460 480v-40M300 290h-40M300 340h-40M300 390h-40M540 290h-40M540 340h-40M540 390h-40" stroke="currentColor" stroke-width="12" stroke-linecap="round"/>`,
};

function escapeXml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function wrap(text: string, max = 26): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) {
      lines.push(line.trim());
      line = w;
    } else line += " " + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.slice(0, 2);
}

export function productSvg(name: string, topCategorySlug: string, variant = 0): string {
  const theme = THEMES[topCategorySlug] ?? THEMES["phones-tablets"];
  const icon = ICONS[topCategorySlug] ?? ICONS["phones-tablets"];
  const lines = wrap(name);
  const angle = variant * 35;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${45 + angle} .5 .5)">
      <stop offset="0" stop-color="${theme.from}"/><stop offset="1" stop-color="${theme.to}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#g)"/>
  <circle cx="${620 - variant * 60}" cy="${140 + variant * 40}" r="180" fill="#fff" opacity=".06"/>
  <circle cx="120" cy="700" r="220" fill="#fff" opacity=".05"/>
  <g color="${theme.accent}" transform="translate(0 -20)">${icon}</g>
  ${lines
    .map(
      (l, i) =>
        `<text x="400" y="${640 + i * 52}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="700" fill="#fff">${escapeXml(l)}</text>`,
    )
    .join("\n  ")}
</svg>`;
}
