# Freelog

Freelog is a free monthly timesheet for freelancers: log your hours, check them against your activities, and export a PDF or Excel file.

Live at https://freelog.dbf-nexus.com

## Stack

React 19, Vite 8, TypeScript, Tailwind 4, vite-plugin-pwa, xlsx-js-style.

## Where your data lives

Everything is stored in your browser's `localStorage`. There is no backend and no account.

Freelog counts anonymous visits with Umami Cloud, with no cookies. No name, company, activity or hour value is ever sent.

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: type-check and build for production
- `npm run lint`: run ESLint
- `npm test`: run the unit tests (Vitest)
- `npm run preview`: serve the production build locally

Built and maintained by DBF Nexus, https://dbf-nexus.com
