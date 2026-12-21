/**
 * Roboto, by The Roboto Project Authors, under the SIL Open Font License 1.1 (the notice is inside
 * the font files, and the license is published at `licenses/Roboto-OFL.txt`). It covers Latin, Greek and Cyrillic. Vite turns the files into text (`?inline`),
 * so they travel in this module and nothing is fetched.
 */
import boldUrl from 'pdfmake/build/fonts/Roboto/Roboto-Medium.ttf?inline';
import regularUrl from 'pdfmake/build/fonts/Roboto/Roboto-Regular.ttf?inline';

/** "data:font/ttf;base64,AAEA…" → "AAEA…" */
const base64Of = (url: string) => url.slice(url.indexOf(',') + 1);

export const regular = base64Of(regularUrl);
export const bold = base64Of(boldUrl);
