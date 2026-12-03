// Default shots: the story is described in story.json (story folder) and built by story.js.
// A story that needs hand-written shots puts its own shots.js in its web/ folder (it replaces this one).
import { loadStory } from './story.js';
export const SHOTS = await loadStory('story.json');
