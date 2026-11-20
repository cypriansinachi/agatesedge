/**
 * Photography used by the storefront design itself (not product images).
 * Files live in public/images and are credited on /credits; see public/images/CREDITS.md.
 */
export const HOME_IMAGES = {
  hero: "/images/home/hero.webp",
  solar: "/images/home/solar.webp",
  networking: "/images/home/networking.webp",
} as const;

/** Photo per top-level category slug. Categories without one fall back to their icon. */
export const CATEGORY_IMAGES: Record<string, string> = {
  electrical: "/images/categories/electrical.webp",
  "computer-networking": "/images/categories/computer-networking.webp",
  "phones-tablets": "/images/categories/phones-tablets.webp",
  "laptops-computers": "/images/categories/laptops-computers.webp",
  audio: "/images/categories/audio.webp",
  "tvs-displays": "/images/categories/tvs-displays.webp",
  gaming: "/images/categories/gaming.webp",
  "cameras-drones": "/images/categories/cameras-drones.webp",
  "smart-home": "/images/categories/smart-home.webp",
  "power-energy": "/images/categories/power-energy.webp",
  accessories: "/images/categories/accessories.webp",
  "electronic-components": "/images/categories/electronic-components.webp",
};
