# Reminder server

Sends the notifications of Photo Compare. It is optional: without it, the app offers only Google Calendar.

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/) and is made to fit the free plan.

**What it keeps** for each device: the address its browser gives for notifications, and a list of times. No names, topics, notes or photos. It forgets the device when notifications are turned off or the app is removed.

## Set up your own

1. In `wrangler.jsonc`, change `APP_URL` to the address of your copy of the app. Other websites are refused.
2. In this folder, run `npm install`, then `npx wrangler deploy`. It asks you to sign in to Cloudflare, and then shows the server's address.
3. Put that address in `src/config.ts` of the app.

There are no keys to make or copy: the server makes its own the first time it is used.

`npm test` runs the real server on your computer with a pretend push service.
