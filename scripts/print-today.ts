import { readFileSync } from 'node:fs';
import path from 'node:path';
import { phrasesFileSchema } from '../src/content/phraseSchema';
import { getDailyPhrase } from '../src/domain/dailyPick';
import { addDays, toDateKey } from '../src/domain/date';

const DAYS_AHEAD = 7;
const PHRASES_PATH = path.resolve(import.meta.dirname, '../src/content/phrases.json');

function main(): void {
  const raw: unknown = JSON.parse(readFileSync(PHRASES_PATH, 'utf8'));
  const parsed = phrasesFileSchema.safeParse(raw);

  if (!parsed.success) {
    console.error('Cannot print daily schedule: phrases.json is invalid.');
    process.exit(1);
  }

  const todayKey = toDateKey(new Date());
  for (let offset = 0; offset <= DAYS_AHEAD; offset += 1) {
    const dateKey = addDays(todayKey, offset);
    const phrase = getDailyPhrase(parsed.data.phrases, dateKey);
    if (!phrase) {
      console.log(`${dateKey}  <none>`);
    } else {
      console.log(`${dateKey}  ${phrase.id}  "${phrase.text}"`);
    }
  }
}

main();
