export const BRAND_NAME = "QNA";

export const DEFAULT_SITE_URL = "https://qna-rho-azure.vercel.app";

/** Replace with your real complaints & support email before public launch. */
export const CONTACT_EMAIL = "safety@example.com";

export const DEFAULT_PROMPT = "Send me something honest, funny, or random.";

export const SAMPLE_PREVIEW_NOTES = [
  "Honestly, your playlists carry every road trip we take.",
  "What's a small habit that genuinely improved your year?",
  "Still thinking about that coffee spot you recommended.",
] as const;

export const COLOR_SWATCHES = [
  {
    name: "Violet",
    hex: "#7C3AED",
    role: "Gradient top, brand accents",
    pair: "white text · 5.7:1",
  },
  {
    name: "Violet Deep",
    hex: "#6D28D9",
    role: "Labels and links on white",
    pair: "white text · 7.1:1",
  },
  {
    name: "Coral",
    hex: "#FF5E7E",
    role: "Gradient midtone",
    pair: "ink text · 6.2:1",
  },
  {
    name: "Amber",
    hex: "#FFB443",
    role: "Gradient base, spark accent",
    pair: "ink text · 10.3:1",
  },
  {
    name: "Card White",
    hex: "#FFFFFF",
    role: "Primary card surfaces",
    pair: "ink text · 18.3:1",
  },
  {
    name: "Ink",
    hex: "#181126",
    role: "Headings, primary CTA, amber footer",
    pair: "on white · 18.3:1",
  },
  {
    name: "Ink Secondary",
    hex: "#4A3F5C",
    role: "Body copy and descriptions",
    pair: "on white · 9.7:1",
  },
  {
    name: "Ink Muted",
    hex: "#5D5172",
    role: "Helper text and timestamps",
    pair: "on white · 7.3:1",
  },
  {
    name: "Control Border",
    hex: "#8B7DA6",
    role: "Inputs and secondary buttons",
    pair: "on soft · 3.5:1",
  },
] as const;
