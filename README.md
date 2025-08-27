# Ilham Homeschooling — Educational Platform

A minima## How it works

### Dictionary Functionality
- Frontend lives in `public/` and calls `GET /api/define?word=...`.
- Server (`server.js`) tries OpenAI first (if key present) to generate:
  - `definition`: two short sentences.
  - `pronunciation`: `{ ipa, simple }`.
- If OpenAI is not available or fails, it falls back to `dictionaryapi.dev`.
- The "Listen" button uses the browser's SpeechSynthesis to pronounce the word.

### Spelling Game Functionality  
- **Tab Navigation**: JavaScript handles switching between Dictionary and Spelling tabs.
- **Word Management**: Words are stored in browser memory and displayed as removable tags.
- **Scrambling Algorithm**: Uses Fisher-Yates shuffle to randomize letters, ensuring the result differs from the original.
- **Game State**: Tracks current word index, score, and manages game progression.
- **Input Validation**: Only accepts alphabetic characters for spelling words.

## Usage

### Dictionary Tab
1. Type any word in the search box
2. Click "Define" to get a kid-friendly definition
3. Use the "Listen" button to hear pronunciation

### Spelling Game Tab  
1. Enter spelling words separated by commas (e.g., "cat, dog, house")
2. Click "Add Words" to add them to your word list
3. The game automatically starts with scrambled letters
4. Type the correct spelling and click "Check"
5. Use "Next Word" to continue or "Restart Game" to start over
6. Remove individual words by clicking the × on word tagser‑free educational platform designed for kids with multiple learning tools. Features a tab-based interface with dictionary lookups and interactive spelling games.

## Features

### Dictionary Tab
- Simple text box and results card — no clutter.
- AI definitions (if `OPENAI_API_KEY` is set) tuned for an 8‑year‑old.
- Fallback to public dictionary data when AI isn't configured.
- Pronunciation shows IPA and a simple, kid‑friendly phonetic hint.
- "Listen" button powered by the browser's speech synthesis.

### Spelling Game Tab
- **Word List Management**: Add custom spelling words via comma-separated input.
- **Interactive Word Tags**: Visual display of current words with individual remove buttons.
- **Unscramble Game**: Letters are randomly scrambled for each word.
- **Progress Tracking**: Shows current word number and total score.
- **Immediate Feedback**: Visual confirmation for correct/incorrect answers.
- **Game Controls**: Restart game or proceed to next word.
- **Completion Summary**: Final score with percentage calculation.meschooling — Dictionary Tab

A minimal, clutter‑free site with a kid‑friendly dictionary tab. It returns a short, two‑sentence definition and a pronunciation guide. Includes a "Listen" button powered by the browser's speech synthesis.

## Features

- Simple text box and results card — no clutter.
- AI definitions (if `OPENAI_API_KEY` is set) tuned for an 8‑year‑old.
- Fallback to public dictionary data when AI isn’t configured.
- Pronunciation shows IPA and a simple, kid‑friendly phonetic hint.

## Requirements

- Node.js 18+ (for built‑in `fetch`).

## Setup

```
npm install
```

Optionally set your OpenAI key to enable AI‑generated definitions:

```
export OPENAI_API_KEY=your_openai_api_key_here
```

## Run

```
npm run start
# then open http://localhost:3000
```

## How it works

- Frontend lives in `public/` and calls `GET /api/define?word=...`.
- Server (`server.js`) tries OpenAI first (if key present) to generate:
  - `definition`: two short sentences.
  - `pronunciation`: `{ ipa, simple }`.
- If OpenAI is not available or fails, it falls back to `dictionaryapi.dev`.
- The “Listen” button uses the browser’s SpeechSynthesis to pronounce the word.

## Notes

- Input is lightly validated (letters, hyphens, apostrophes for dictionary; letters only for spelling words) to keep things clean.
- Spelling words are stored in browser memory and will reset when the page is refreshed.
- Tab state is preserved during the session but resets to Dictionary on page reload.
- The scrambling algorithm ensures words are actually scrambled (different from original spelling).
- If you prefer no network usage at all, keep the site offline and it will still load, but dictionary definitions require one of the backends.

## File Structure

```
├── public/
│   ├── index.html      # Main HTML with tab structure
│   ├── script.js       # Tab navigation, dictionary, and spelling game logic  
│   └── styles.css      # Styling for both tabs and game interface
├── server.js           # Express server with dictionary API
├── package.json        # Dependencies and scripts
└── README.md          # This file
```

