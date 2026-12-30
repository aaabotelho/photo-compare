export type Unit = 'day' | 'week' | 'month';
export type Ghost = 'off' | 'first' | 'last';

export interface Topic {
  id: string;
  name: string;
  /** Name of the folder it is in, if any */
  folder?: string;
  /** How often to take a photo: every `every` `unit`s */
  every: number;
  unit: Unit;
  /** Time of the calendar reminder, HH:MM */
  time: string;
  /** Which photo the camera shows faintly on top of the live picture */
  ghost: Ghost;
  /** Send a notification when a photo is due. Belongs to this device, so it is left out of backups. */
  remind?: boolean;
  /** Done: kept with its photos, without due dates or notifications */
  finished?: boolean;
  createdAt: number;
}

export interface Photo {
  id: string;
  topicId: string;
  /** Day the photo was taken, YYYY-MM-DD */
  takenOn: string;
  addedAt: number;
  note: string;
  blob: Blob;
}
