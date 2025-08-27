// Wait for DOM to be fully loaded
document.addEventListener('DOMContentLoaded', function() {
  // DOM Elements
  const form = document.getElementById('dict-form');
  const input = document.getElementById('word');
  const result = document.getElementById('result');

  // Tab functionality
  const tabs = document.querySelectorAll('.tab');
  const tabPanels = document.querySelectorAll('.tab-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = tab.dataset.tab;
      
      // Remove active class from all tabs and panels
      tabs.forEach(t => t.classList.remove('active'));
      tabPanels.forEach(panel => panel.classList.remove('active'));
      
      // Add active class to clicked tab and corresponding panel
      tab.classList.add('active');
      const targetPanel = document.getElementById(targetTab);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }
    });
  });

  // Dictionary functionality
  function showResult({ word, definition, pronunciation, source }) {
    result.classList.remove('hidden');
    const simple = pronunciation?.simple ? `<span class="pill">Say it like: ${escapeHtml(pronunciation.simple)}</span>` : '';
    result.innerHTML = `
      <div class="caption">Word</div>
      <h3 style="margin: 4px 0 12px 0;">${escapeHtml(word)}</h3>

      <div class="caption">Definition</div>
      <p class="def">${escapeHtml(definition)}</p>

      <div class="caption">Pronunciation</div>
      <div class="pron">
        ${simple}
        <button class="listen" type="button" aria-label="Listen to pronunciation">Listen</button>
      </div>
    `;

    const listenBtn = result.querySelector('.listen');
    listenBtn?.addEventListener('click', () => speakWord(word));
  }

  function showError(msg) {
    result.classList.remove('hidden');
    result.innerHTML = `<p class="error">${escapeHtml(msg)}</p>`;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const word = input.value.trim();
    if (!word) return;

    setLoading(true);
    try {
      const url = `/api/define?word=${encodeURIComponent(word)}`;
      const res = await fetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Failed with ${res.status}`);
      }
      const data = await res.json();
      showResult(data);
    } catch (err) {
      showError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  });

  function setLoading(isLoading) {
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = isLoading;
    btn.textContent = isLoading ? 'Looking…' : 'Define';
  }

  function speakWord(word) {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = 'en-US';
      synth.cancel();
      synth.speak(utter);
    } catch {}
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  // Spelling Game functionality
  class SpellingGame {
    constructor() {
      this.words = [];
      this.currentWordIndex = 0;
      this.score = 0;
      this.currentScrambledWord = '';
      this.currentCorrectWord = '';
      
      this.initializeElements();
      this.bindEvents();
      this.updateUI();
    }
    
    initializeElements() {
      this.wordListForm = document.getElementById('word-list-form');
      this.wordListInput = document.getElementById('word-list');
      this.currentWordsDiv = document.getElementById('current-words');
      this.wordTagsDiv = document.querySelector('.word-tags');
      this.clearWordsBtn = document.getElementById('clear-words');
      this.gameArea = document.getElementById('game-area');
      this.noWordsMessage = document.getElementById('no-words-message');
      this.scrambledLettersDiv = document.getElementById('scrambled-letters');
      this.unscrambleForm = document.getElementById('unscramble-form');
      this.guessInput = document.getElementById('guess');
      this.gameFeedback = document.getElementById('game-feedback');
      this.nextWordBtn = document.getElementById('next-word');
      this.restartGameBtn = document.getElementById('restart-game');
      this.scoreSpan = document.getElementById('score');
      this.currentWordNumSpan = document.getElementById('current-word-num');
      this.totalWordsSpan = document.getElementById('total-words');
    }
    
    bindEvents() {
      this.wordListForm.addEventListener('submit', (e) => this.handleAddWords(e));
      this.clearWordsBtn.addEventListener('click', () => this.clearWords());
      this.unscrambleForm.addEventListener('submit', (e) => this.handleGuess(e));
      this.nextWordBtn.addEventListener('click', () => this.nextWord());
      this.restartGameBtn.addEventListener('click', () => this.restartGame());
    }
    
    handleAddWords(e) {
      e.preventDefault();
      const input = this.wordListInput.value.trim();
      if (!input) return;
      
      const newWords = input.split(',')
        .map(word => word.trim().toLowerCase())
        .filter(word => word && /^[a-zA-Z]+$/.test(word));
      
      // Add unique words only
      newWords.forEach(word => {
        if (!this.words.includes(word)) {
          this.words.push(word);
        }
      });
      
      this.wordListInput.value = '';
      this.updateUI();
      
      if (this.words.length > 0 && this.currentWordIndex === 0) {
        this.startNewGame();
      }
    }
    
    clearWords() {
      this.words = [];
      this.updateUI();
      this.hideGame();
    }
    
    removeWord(word) {
      this.words = this.words.filter(w => w !== word);
      this.updateUI();
      
      if (this.words.length === 0) {
        this.hideGame();
      } else if (this.currentWordIndex >= this.words.length) {
        this.restartGame();
      }
    }
    
    updateUI() {
      // Update word tags
      if (this.words.length > 0) {
        this.currentWordsDiv.classList.remove('hidden');
        this.wordTagsDiv.innerHTML = this.words.map(word => `
          <div class="word-tag">
            ${escapeHtml(word)}
            <button class="remove" onclick="spellingGame.removeWord('${word}')" aria-label="Remove ${word}">×</button>
          </div>
        `).join('');
      } else {
        this.currentWordsDiv.classList.add('hidden');
      }
      
      // Update game visibility
      if (this.words.length > 0) {
        this.gameArea.classList.remove('hidden');
        this.noWordsMessage.classList.add('hidden');
      } else {
        this.gameArea.classList.add('hidden');
        this.noWordsMessage.classList.remove('hidden');
      }
      
      // Update stats
      this.scoreSpan.textContent = this.score;
      this.currentWordNumSpan.textContent = this.currentWordIndex + 1;
      this.totalWordsSpan.textContent = this.words.length;
    }
    
    hideGame() {
      this.gameArea.classList.add('hidden');
      this.noWordsMessage.classList.remove('hidden');
      this.currentWordIndex = 0;
      this.score = 0;
    }
    
    startNewGame() {
      this.currentWordIndex = 0;
      this.score = 0;
      this.showNextWord();
      this.updateUI();
    }
    
    restartGame() {
      if (this.words.length > 0) {
        this.startNewGame();
      }
    }
    
    showNextWord() {
      if (this.currentWordIndex >= this.words.length) {
        this.showGameComplete();
        return;
      }
      
      this.currentCorrectWord = this.words[this.currentWordIndex];
      this.currentScrambledWord = this.scrambleWord(this.currentCorrectWord);
      this.scrambledLettersDiv.textContent = this.currentScrambledWord.toUpperCase();
      
      this.guessInput.value = '';
      this.guessInput.disabled = false;
      this.gameFeedback.classList.add('hidden');
      this.nextWordBtn.classList.add('hidden');
      
      this.updateUI();
    }
    
    scrambleWord(word) {
      const letters = word.split('');
      
      // Fisher-Yates shuffle
      for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
      }
      
      // Make sure it's actually scrambled (not the same as original)
      let scrambled = letters.join('');
      let attempts = 0;
      while (scrambled === word && attempts < 10) {
        for (let i = letters.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [letters[i], letters[j]] = [letters[j], letters[i]];
        }
        scrambled = letters.join('');
        attempts++;
      }
      
      return scrambled;
    }
    
    handleGuess(e) {
      e.preventDefault();
      const guess = this.guessInput.value.trim().toLowerCase();
      
      if (!guess) return;
      
      if (guess === this.currentCorrectWord) {
        this.showCorrect();
        this.score++;
      } else {
        this.showIncorrect();
      }
      
      this.guessInput.disabled = true;
      this.updateUI();
    }
    
    showCorrect() {
      this.gameFeedback.className = 'game-feedback correct';
      this.gameFeedback.textContent = '🎉 Correct! Well done!';
      this.gameFeedback.classList.remove('hidden');
      this.nextWordBtn.classList.remove('hidden');
    }
    
    showIncorrect() {
      this.gameFeedback.className = 'game-feedback incorrect';
      this.gameFeedback.textContent = `❌ Not quite. The correct spelling is "${this.currentCorrectWord}".`;
      this.gameFeedback.classList.remove('hidden');
      this.nextWordBtn.classList.remove('hidden');
    }
    
    nextWord() {
      this.currentWordIndex++;
      this.showNextWord();
    }
    
    showGameComplete() {
      const percentage = Math.round((this.score / this.words.length) * 100);
      this.scrambledLettersDiv.textContent = '🏆 GAME COMPLETE! 🏆';
      this.gameFeedback.className = 'game-feedback correct';
      this.gameFeedback.textContent = `You scored ${this.score} out of ${this.words.length} (${percentage}%)!`;
      this.gameFeedback.classList.remove('hidden');
      this.guessInput.disabled = true;
      this.nextWordBtn.classList.add('hidden');
    }
  }

  // Initialize spelling game
  window.spellingGame = new SpellingGame();

  // Reading Comprehension functionality
  class ReadingComprehension {
    constructor() {
      this.currentPassage = null;
      this.currentQuestions = [];
      this.userAnswers = {};
      
      this.initializeElements();
      this.bindEvents();
    }
    
    initializeElements() {
      this.readingForm = document.getElementById('reading-form');
      this.difficultyLevelSelect = document.getElementById('difficulty-level');
      this.readingContent = document.getElementById('reading-content');
      this.passageDiv = document.getElementById('passage');
      this.questionsDiv = document.getElementById('questions');
      this.questionsForm = document.getElementById('questions-form');
      this.readingResults = document.getElementById('reading-results');
      this.finalScoreSpan = document.getElementById('final-score');
      this.answerFeedbackDiv = document.getElementById('answer-feedback');
      this.newPassageBtn = document.getElementById('new-passage');
    }
    
    bindEvents() {
      this.readingForm.addEventListener('submit', (e) => this.handleGeneratePassage(e));
      this.questionsForm.addEventListener('submit', (e) => this.handleSubmitAnswers(e));
      this.newPassageBtn.addEventListener('click', () => this.generateNewPassage());
    }
    
    async handleGeneratePassage(e) {
      e.preventDefault();
      const difficultyLevel = this.difficultyLevelSelect.value;
      if (!difficultyLevel) return;
      
      await this.generatePassage(difficultyLevel);
    }
    
    async generatePassage(difficultyLevel) {
      this.setLoading(true);
      
      try {
        const url = `/api/reading?grade=${encodeURIComponent(difficultyLevel)}`;
        const res = await fetch(url);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Failed with ${res.status}`);
        }
        const data = await res.json();
        
        this.currentPassage = data.passage;
        this.currentQuestions = data.questions;
        this.userAnswers = {};
        
        this.displayPassageAndQuestions();
        this.readingContent.classList.remove('hidden');
        this.readingResults.classList.add('hidden');
        
      } catch (err) {
        alert(err.message || 'Something went wrong generating the passage.');
      } finally {
        this.setLoading(false);
      }
    }
    
    displayPassageAndQuestions() {
      // Display passage
      this.passageDiv.textContent = this.currentPassage;
      
      // Display questions
      this.questionsDiv.innerHTML = this.currentQuestions.map((q, index) => `
        <div class="question">
          <div class="question-text">Question ${index + 1}: ${escapeHtml(q.question)}</div>
          <div class="question-options">
            ${q.options.map((option, optionIndex) => `
              <div class="option">
                <input type="radio" 
                       id="q${index}_${optionIndex}" 
                       name="question_${index}" 
                       value="${optionIndex}">
                <label for="q${index}_${optionIndex}">${String.fromCharCode(65 + optionIndex)}. ${escapeHtml(option)}</label>
              </div>
            `).join('')}
          </div>
        </div>
      `).join('');
    }
    
    handleSubmitAnswers(e) {
      e.preventDefault();
      
      // Collect user answers
      this.userAnswers = {};
      this.currentQuestions.forEach((_, index) => {
        const selected = document.querySelector(`input[name="question_${index}"]:checked`);
        if (selected) {
          this.userAnswers[index] = parseInt(selected.value);
        }
      });
      
      // Check if all questions are answered
      const unansweredCount = this.currentQuestions.length - Object.keys(this.userAnswers).length;
      if (unansweredCount > 0) {
        alert(`Please answer all questions. ${unansweredCount} question(s) remaining.`);
        return;
      }
      
      this.showResults();
    }
    
    showResults() {
      let correctCount = 0;
      const feedback = this.currentQuestions.map((q, index) => {
        const userAnswer = this.userAnswers[index];
        const isCorrect = userAnswer === q.correctAnswer;
        if (isCorrect) correctCount++;
        
        return {
          question: q.question,
          isCorrect,
          userAnswer: q.options[userAnswer],
          correctAnswer: q.options[q.correctAnswer],
          explanation: q.explanation
        };
      });
      
      // Update score
      this.finalScoreSpan.textContent = `${correctCount}/${this.currentQuestions.length}`;
      
      // Display feedback
      this.answerFeedbackDiv.innerHTML = feedback.map((item, index) => `
        <div class="feedback-item ${item.isCorrect ? 'correct' : 'incorrect'}">
          <div class="feedback-question">Question ${index + 1}: ${escapeHtml(item.question)}</div>
          <div class="feedback-answer">
            ${item.isCorrect ? '✅' : '❌'} Your answer: ${escapeHtml(item.userAnswer)}
            ${!item.isCorrect ? `<br>Correct answer: ${escapeHtml(item.correctAnswer)}` : ''}
            ${item.explanation ? `<br><em>${escapeHtml(item.explanation)}</em>` : ''}
          </div>
        </div>
      `).join('');
      
      this.readingResults.classList.remove('hidden');
      this.readingResults.scrollIntoView({ behavior: 'smooth' });
    }
    
    generateNewPassage() {
      const difficultyLevel = this.difficultyLevelSelect.value;
      if (difficultyLevel) {
        this.generatePassage(difficultyLevel);
      }
    }
    
    setLoading(isLoading) {
      const btn = this.readingForm.querySelector('button[type="submit"]');
      btn.disabled = isLoading;
      btn.textContent = isLoading ? 'Generating...' : 'Generate Passage';
    }
  }

  // Initialize reading comprehension
  window.readingComprehension = new ReadingComprehension();
});

