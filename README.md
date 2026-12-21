<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1Vqdix8EZJpP7SKjCsSSP23nANhKKamRA

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## SEO
- `index.html`: etiquetas Open Graph/Twitter, canonical e datos estruturados (JSON-LD `Restaurant`). Os `__ORIGIN__` substitúeos nginx polo dominio real (usa `X-Forwarded-Proto` se hai un proxy HTTPS diante). En desenvolvemento quedan sen substituír.
- `services/seo.ts` + `i18n/seo.ts`: título, descrición, canonical, Open Graph e `robots` por sección e idioma; un `h1` por páxina; `/crm` e os detalles de reserva van con `noindex`.
- `nginx.conf` serve `/robots.txt` e `/sitemap.xml` co dominio co que se accede. Imaxe para compartir: `public/og-image.png`.
- Analítica: `services/analytics.ts` (ver README do backend). Na pestana Estatísticas do CRM pódese desactivar o conteo das túas propias visitas.
