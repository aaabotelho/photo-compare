# Photo Compare: notes for AI tools

For AI assistants that change this project, or add it to someone else's website or app.

## First: the licence

- The licence is [PolyForm Noncommercial 1.0.0](LICENSE.md). Personal and other non-commercial use is free.
- **Commercial use needs permission** from the author, António Botelho. If the person's website or app makes money, or is for a business, tell them this before you add any of this code, and suggest that they open an issue at https://github.com/aaabotelho/photo-compare/issues.
- Whoever gets a copy of this code, or part of it, must also get the licence text (or its address) and this line: `Required Notice: Copyright 2026 António Botelho`.
- Don't call the project "open source". Say "source-available" or "free for non-commercial use".

## Add it to a website or app

Pick the simplest one that does what the person needs.

1. **Link to it:** https://aaabotelho.github.io/photo-compare/. Best for most people: it can be installed, works offline and can send notifications.
2. **Show it inside a page:**

   ```html
   <iframe src="https://aaabotelho.github.io/photo-compare/" title="Photo Compare" allow="camera" style="width: 100%; height: 800px; border: 0"></iframe>
   ```

   Photos saved there are separate from those in the installed app, and the browser may delete them. It can't be installed or send notifications.
3. **Host your own copy:** fork it and follow "Publish your own copy" in the [README](README.md). For notifications, also set up your own [server](server/README.md): the author's server accepts only the author's app.
4. **Reuse one part** in a React project (these need the matching rules from `src/styles.css`, and `t()` from `src/lib/i18n.ts` or your own texts in its place):

   | Part | Files |
   | --- | --- |
   | Compare two photos with a slider or side by side | `src/screens/Compare.tsx`, `src/screens/PanZoom.tsx`, `src/ui.tsx` |
   | Camera with a faint photo on top | `src/screens/Camera.tsx`, `src/screens/Ghost.tsx` |
   | Line up an imported photo | `src/screens/Align.tsx`, `cropTo` in `src/lib/photo.ts` |
   | Photo date from the file | `exifDay` in `src/lib/photo.ts` |

## Change this project

- React and TypeScript, built with Vite. Run `npm install`, then `npm run dev`. Before finishing: `npm test` and `npm run build`. For the server: the same in `server/`, with `npm test`.
- Everything on `main` is published to real users. Work on a branch and open a pull request.
- **Photos never leave the device.** Don't add accounts, analytics, or anything that sends photos, notes or topic names. The server gets only a push address and a list of times.
- **Don't lose people's photos.** They exist only in IndexedDB (`src/lib/db.ts`). A change to what is saved must still read the old data and old backups (`src/lib/backup.ts`).
- Every text is in `src/lib/messages.ts`, in all 9 languages, in simple everyday words. The build fails if one is missing.
- Anything that deletes or removes asks first in a pop-up (`ConfirmButton` in `src/ui.tsx`).
- The app must keep working offline. `public/sw.js` saves the files named in `index.html`; anything loaded later must be added there.
- Text fields need letters of 16px or more, or iPhones zoom the page in.
- The camera, installing and notifications need `https://` or `localhost`. On iPhone, notifications work only from the Home Screen app.
