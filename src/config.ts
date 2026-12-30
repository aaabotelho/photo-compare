/**
 * Address of the server that sends the notifications (see server/README.md), without a / at the end.
 * Empty: the app has no notifications, and offers only Google Calendar.
 */
export const REMINDER_SERVER: string = import.meta.env.VITE_REMINDER_SERVER ?? 'https://photo-compare-reminders.aaabotelho.workers.dev';
