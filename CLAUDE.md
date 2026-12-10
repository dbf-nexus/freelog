# Freelog

Freelog is a free monthly timesheet app for freelancers (https://freelog.dbf-nexus.com). There is no account and no backend. All data lives in the browser's `localStorage` under `freelog_settings`, `freelog_data`, `freelog_data_years` and `freelog_favourites` (plus `freelog_backup_date`, `freelog_auto_backup_enabled`, `freelog_counted_day` and `freelog_seen_version`).

`settings.year` is the base year and is never changed. `freelog_data` holds the base year; `freelog_data_years` holds every other year. All reads and writes of timesheet data go through `src/utils/yearStore.ts`.

## Rules

- Work only from numbered HQ briefs (F01, F02, ...). A correction is a lettered brief. Briefs live in `bashirfakih/dbf-nexus-hq` under `briefs/freelog/`.
- A change to the stored data shape ships with a migration of existing data and unit tests, and old backup files must still restore.
- Every value from user data that goes into HTML is escaped with `escapeHtml` (`src/utils/escapeHtml.ts`).
- `npm run lint`, `npm test` and `npm run build` pass before a pull request is opened. CI must be green.
- Pull requests open as drafts. HQ marks them ready after its audit of the head commit. Never merge, tag or deploy: a merge to `main` deploys to production on Vercel.
- Every pull request body has the template sections and a valid Customer note.
- The footer credit "Developed by DBF Nexus" linking to https://dbf-nexus.com and the JSON-LD credit in `index.html` stay.
- No em dashes in any file (`package-lock.json` excepted).
- The version in `package.json` is the one shown in the footer. A brief that changes what users see raises the version: minor for a new feature, patch for a fix or an improvement. An internal-only change does not.
- Usage counting goes through `src/utils/usage.ts`. An Umami event never carries data: no names, companies, activities, hours, dates of entries or query strings.
- A brief that raises the minor version adds its note at the top of RELEASE_NOTES in src/utils/releaseNotes.ts, in the words HQ gives.
