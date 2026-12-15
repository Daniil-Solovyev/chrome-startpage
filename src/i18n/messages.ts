import { en } from './en';
import { ru } from './ru';

export const messages = { ru, en };

type TextKey = { [K in keyof typeof ru]: typeof ru[K] extends string ? K : never }[keyof typeof ru];

// Keep errors independent of the UI language until they are displayed.
export class LocalizedError extends Error {
  constructor(readonly key: TextKey) {
    super(ru[key]);
  }
}
