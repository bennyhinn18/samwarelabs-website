# Samware Labs Website

Official website for **Samware Labs**, an independent sole proprietorship software studio based in Tamil Nadu, India.

## Stack & Standards
- **Build:** Vite (multi-page static output in `dist/`)
- **Styling:** Layered modern CSS (`@layer`, `light-dark()`, `:has()`, logical properties, `interpolate-size`) with self-hosted `@fontsource-variable/inter`
- **Accessibility & UX:** Native Popover responsive navigation, `prefers-color-scheme` + 2-state theme toggle with FOUC prevention, Invoker Commands with progressive fallbacks, WCAG AA contrast, and Forced Colors support
- **SEO & Hosting:** Canonical & OpenGraph metadata, JSON-LD structured data, `robots.txt`, `sitemap.xml`, `site.webmanifest`, security `_headers`, and dedicated `/privacy` page deployed on Cloudflare Pages

## Local Development
```bash
pnpm install
pnpm dev
pnpm build
```
