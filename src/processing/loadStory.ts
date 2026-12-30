// `?raw` imports the file as text, so the source is only ever read.
import filingsText from '../data/filings.json?raw';
import { buildBusinessStory } from './buildBusinessStory';
import { buildStory } from './buildStory';

export const loadStory = () => buildStory(filingsText);

/** `loadStory()` plus the Phase 2 analysis. */
export const loadBusinessStory = () => buildBusinessStory(filingsText);
