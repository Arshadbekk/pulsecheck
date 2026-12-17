import { en } from './en';
import { ml } from './ml';
export type Lang = 'en' | 'ml';
export type Key = keyof typeof en;
export const translator = (lang: Lang) => (key: Key) => (lang === 'ml' ? ml : en)[key];
export type Translator = ReturnType<typeof translator>;
