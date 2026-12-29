/** The folder the site lives under. Only the GitHub Pages copy has one. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** The copy is plain files, so its reports and downloads go to the main site. */
export const MAIN = BASE ? "https://blackspot-atlas.vercel.app" : "";
