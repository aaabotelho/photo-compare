# Photo Compare

Compare photos of anything over time: a plant growing, teeth moving, a stain on the ceiling.

**[Open the app](https://aaabotelho.github.io/photo-compare/)** · free for personal use, with public code

![A topic with its photos, two dates compared, and the camera with a ghost of the first photo](docs/screenshots.png)

- **Topics.** One for each thing you follow, with how often to take a photo. Group them in folders, such as Plants or Hair.
- **Camera with a ghost.** See your first or your last photo faintly on top, to take the new one from the same place. Or turn it off.
- **Import** photos you already have, with the date they were taken, and line them up with your first or last photo.
- **Compare** any two dates, with a slider or side by side. Zoom and move each photo to line them up, and share the result as one picture.
- **Play** all photos of a topic, from the first to the last.
- **Reminders** as a notification, or as a repeating event in Google Calendar.
- **9 languages:** English, Catalan, Dutch, French, German, Italian, Portuguese (Portugal and Brazil) and Spanish. It follows your phone, or choose one in Settings.
- **Private.** No account and no tracking. Photos, names and notes stay on your device. If you turn on notifications, a small server keeps only an address for sending them and a list of times.
- **Works offline** after the first time you open it.
- **Backup** in one .zip file, with your photos as normal .jpg files.

## Put it on your phone

Open [the app](https://aaabotelho.github.io/photo-compare/) on your phone, then:

- **iPhone:** in Safari, Share → Add to Home Screen.
- **Android:** in Chrome, menu → Add to Home screen → Install.

Always open it from the Home Screen. On iPhone, the installed app and Safari keep separate photos.

Your photos are only on that device. Deleting the app deletes them, so save a backup now and then.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev      # open the app
npm test         # run the tests
npm run build    # make the final version, in dist/
```

The camera only works on `localhost` or an `https://` address.

## Publish your own copy

Fork this repository, then in **Settings → Pages** choose **GitHub Actions** as the source. Every change on `main` is tested and published (`.github/workflows/publish.yml`). For notifications, set up [your own server](server/README.md); without one, empty the address in `src/config.ts`.

## Use it in your own website or app

[AGENTS.md](AGENTS.md) explains how, for people and for AI tools. For anything commercial, ask first.

## Add or correct a language

All texts are in `src/lib/messages.ts`. For a new language, copy the English list there, translate it, and add the language to `src/lib/i18n.ts`. `npm run build` tells you if a text is missing.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/screens` | One file per screen |
| `src/lib` | Saving, dates, reminders, photos and backup |
| `server` | The small server that sends notifications ([how it works](server/README.md)) |
| `public` | Icons, app details and offline support |
| `tests` | Tests for `src/lib` |

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md). In short:

- **Free** for personal and other non-commercial use: use it, copy it, change it and share it, with the licence and copyright notice.
- **Not for making money** without permission. To use it commercially, open an issue to ask for a paid licence.

The licence text is what counts, not this summary. The code is public, but because of the commercial limit this is "source-available" and not "open source" in the strict sense.

Libraries inside the app have their own licences: see [public/third-party-licences.txt](public/third-party-licences.txt).
