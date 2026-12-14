// Playwright global setup: make the tree servable before the web server starts.
//
// Runs once per `npm run test:e2e`. Two jobs, both about making the suite
// self-sufficient on a clean checkout:
//  1. build portal/dist when it is missing (or was built for another audio
//     origin);
//  2. write the audio stand-ins the player specs need (see support.ts).
// Anything that cannot be provided throws, so the run stops here instead of
// letting the player specs quietly pass against a 404 mp3.
import { ensureAudioFixtures, ensureDist } from './support.ts';

export default function globalSetup(): void {
  ensureDist();
  const written = ensureAudioFixtures();
  if (written.length > 0) console.log(`e2e: wrote ${written.length} audio fixture(s) into portal/dist/audio/`);
}
