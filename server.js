import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenerativeAI } from '@google/generative-ai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html']
}));

// Helper function to clean JSON response from Gemini
function cleanJsonResponse(text) {
  console.log('=== CLEANING JSON RESPONSE ===');
  console.log('Original text length:', text.length);
  console.log('First 100 chars:', text.substring(0, 100));
  
  // Remove markdown code blocks
  let cleaned = text.replace(/```json/g, '').replace(/```/g, '');
  console.log('After removing markdown:', cleaned.substring(0, 100));
  
  // Find the first { and last } to extract just the JSON
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  
  console.log('First brace at:', firstBrace);
  console.log('Last brace at:', lastBrace);
  
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }
  
  const result = cleaned.trim();
  console.log('Final cleaned length:', result.length);
  console.log('Final cleaned first 100 chars:', result.substring(0, 100));
  console.log('=== END CLEANING ===');
  
  return result;
}

// Simple input sanitizer: letters, hyphens, apostrophes only
function sanitizeWord(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!/^[a-zA-Z\-']+$/.test(trimmed)) return '';
  return trimmed;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

async function defineWithGemini(word) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null; // signal not configured

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

    const prompt = `You are a friendly kids dictionary for an 8-year-old. Always respond with strict JSON. Keep the definition to two short sentences. Provide a simple, kid-friendly pronunciation hint (e.g., heh-LOH).

Word: "${word}"

Return JSON with keys: definition (string), pronunciation (string with simple phonetic guide). No extra text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Debug logging
    console.log('=== RAW GEMINI RESPONSE (DEFINITION) ===');
    console.log(text);
    console.log('=== END RAW RESPONSE ===');
    
    // Clean the response by removing markdown code blocks if present
    const cleanedText = cleanJsonResponse(text);
    
    console.log('=== CLEANED TEXT (DEFINITION) ===');
    console.log(cleanedText);
    console.log('=== END CLEANED TEXT ===');
    
    const parsed = JSON.parse(cleanedText);
    if (!parsed?.definition || !parsed?.pronunciation) throw new Error('Unexpected AI response');
    
    return {
      word,
      definition: String(parsed.definition).trim(),
      pronunciation: {
        simple: String(parsed.pronunciation).trim()
      },
      source: 'gemini'
    };
  } catch (err) {
    console.error('Gemini error:', err.message);
    console.error('Full error:', err);
    return null;
  }
}

async function defineWithDictionaryAPI(word) {
  try {
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
    const json = await fetchJson(url);
    const entry = Array.isArray(json) ? json[0] : null;
    if (!entry) throw new Error('No entries');

    const meanings = entry.meanings || [];
    const defs = [];
    for (const m of meanings) {
      for (const d of m.definitions || []) {
        if (d.definition) defs.push(d.definition);
        if (defs.length >= 3) break;
      }
      if (defs.length >= 3) break;
    }
    const baseDef = defs[0] || `Definition for "${word}" not found.`;
    // Trim to at most two short sentences
    const sentences = baseDef.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');

    // A super-simple, kid-friendly fallback: split syllables heuristically by vowels
    const simple = word
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .split(/(?<=[aeiouy])(?=[^aeiouy])/)
      .join('-');

    return {
      word,
      definition: sentences,
      pronunciation: { simple },
      source: 'dictionaryapi'
    };
  } catch (err) {
    console.error('Dictionary API error:', err.message);
    return null;
  }
}

app.get('/api/define', async (req, res) => {
  const word = sanitizeWord(req.query.word);
  if (!word) {
    return res.status(400).json({ error: 'Please provide a valid word (letters, hyphens, apostrophes).' });
  }

  // Try Gemini first if configured
  let result = await defineWithGemini(word);
  if (!result) {
    result = await defineWithDictionaryAPI(word);
  }
  if (!result) {
    return res.status(502).json({ error: 'Unable to fetch definition right now. Please try again later.' });
  }
  return res.json(result);
});

async function generateReadingPassage(difficultyLevel) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const levelInfo = getDifficultyInfo(difficultyLevel);

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

    const prompt = `You are an educational content generator for students. Create challenging and engaging reading passages with comprehension questions. Always respond with strict JSON format.

Generate a reading passage for difficulty level ${difficultyLevel} (${levelInfo.description}). 

The passage should be:
- ${levelInfo.wordCount} words
- Written at a ${levelInfo.gradeEquivalent} reading level
- Engaging and educational
- About topics like science, history, literature, current events, nature, technology, or social studies. Can also be a short story on those topics. 
- Include more complex vocabulary and sentence structures appropriate for this level
- Present information that requires critical thinking and analysis

Reading level characteristics for Level ${difficultyLevel}:
${levelInfo.characteristics}

Then create 4 multiple choice questions about the passage. Each question should:
- Test reading comprehension, inference, analysis, and critical thinking
- Be challenging and require careful reading
- Have 4 answer options (just the text, no A/B/C/D labels)
- Include the correct answer index (0-3)
- Have a brief explanation for the correct answer
- Test different skills: main idea, details, inference, vocabulary in context, author's purpose, etc.

Return JSON with this structure:
{
  "passage": "the reading passage text...",
  "questions": [
    {
      "question": "question text?",
      "options": ["option text 1", "option text 2", "option text 3", "option text 4"],
      "correctAnswer": 0,
      "explanation": "brief explanation"
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Clean the response by removing markdown code blocks if present
    const cleanedText = cleanJsonResponse(text);
    const parsed = JSON.parse(cleanedText);
    
    if (!parsed?.passage || !parsed?.questions || !Array.isArray(parsed.questions)) {
      throw new Error('Unexpected AI response format');
    }
    
    return parsed;
  } catch (err) {
    console.error('Gemini reading passage error:', err.message);
    console.error('Full error:', err);
    return null;
  }
}

function getDifficultyInfo(level) {
  const levels = {
    'A': {
      description: '2nd-3rd Grade Level',
      gradeEquivalent: '2nd-3rd grade',
      wordCount: '80-120',
      characteristics: 'Simple sentences, basic sight words, familiar topics, clear picture-text connection'
    },
    'B': {
      description: '4th Grade Level',
      gradeEquivalent: '4th grade',
      wordCount: '150-200',
      characteristics: 'Simple compound sentences, basic vocabulary, concrete concepts, clear sequence of events'
    },
    'C': {
      description: '5th Grade Level', 
      gradeEquivalent: '5th grade',
      wordCount: '200-280',
      characteristics: 'More complex sentences, introduction of abstract concepts, descriptive language, cause and effect relationships'
    },
    'D': {
      description: '6th Grade Level',
      gradeEquivalent: '6th grade', 
      wordCount: '280-350',
      characteristics: 'Complex sentence structures, advanced vocabulary, multiple themes, inferential thinking required'
    },
    'E': {
      description: '7th Grade Level',
      gradeEquivalent: '7th grade',
      wordCount: '350-450', 
      characteristics: 'Sophisticated vocabulary, complex ideas, analysis and synthesis, multiple perspectives'
    },
    'F': {
      description: '8th Grade Level',
      gradeEquivalent: '8th grade',
      wordCount: '450-550',
      characteristics: 'Advanced academic vocabulary, abstract thinking, critical analysis, nuanced arguments'
    },
    'G': {
      description: '9th Grade Level',
      gradeEquivalent: '9th grade',
      wordCount: '550-650',
      characteristics: 'College-prep vocabulary, complex analytical thinking, sophisticated themes, advanced comprehension skills'
    }
  };
  
  return levels[level] || levels['A'];
}

app.get('/api/reading', async (req, res) => {
  const difficultyLevel = req.query.grade;
  if (!difficultyLevel || !/^[A-D]$/.test(difficultyLevel)) {
    return res.status(400).json({ error: 'Please provide a valid difficulty level (A-D).' });
  }

  const result = await generateReadingPassage(difficultyLevel);
  if (!result) {
    return res.status(502).json({ error: 'Unable to generate reading passage right now. Please try again later.' });
  }
  
  return res.json(result);
});

// Debug endpoint to check if Gemini API key is configured
app.get('/api/debug/env', (req, res) => {
  const hasGeminiKey = !!process.env.GEMINI_API_KEY;
  res.json({
    gemini_configured: hasGeminiKey,
    key_length: process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.length : 0,
    environment: process.env.NODE_ENV || 'development'
  });
});

app.listen(PORT, () => {
  console.log(`Ilham Homeschooling server running on http://localhost:${PORT}`);
});

