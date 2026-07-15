const picker = document.querySelector('.game-picker');
const results = document.querySelector('#results');
const drawButton = document.querySelector('#drawButton');
const sortButton = document.querySelector('#sortButton');
const historyList = document.querySelector('#historyList');
const clearButton = document.querySelector('#clearButton');
const drawButtonLabel = drawButton.querySelector('span');

const HISTORY_CACHE_KEY = 'lucky-draw-history-cache';
const API_ENDPOINT = '/api/draws';

let gameCount = 1;
let currentGames = [];
let ascending = true;
let history = JSON.parse(localStorage.getItem(HISTORY_CACHE_KEY) || '[]');
let isSaving = false;

function trackDrawClick() {
  if (typeof window.gtag !== 'function') return;

  window.gtag('event', 'lotto_draw_click', {
    event_category: 'engagement',
    event_label: 'draw_button',
    game_count: gameCount,
    sort_mode: ascending ? 'ascending' : 'draw_order',
  });
}

function secureRandom(max) {
  if (window.crypto?.getRandomValues) {
    const range = 0x100000000;
    const limit = range - (range % max);
    const buffer = new Uint32Array(1);
    do {
      window.crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % max;
  }

  return Math.floor(Math.random() * max);
}

function drawGame() {
  const pool = Array.from({ length: 45 }, (_, index) => index + 1);

  for (let index = pool.length - 1; index > 0; index -= 1) {
    const target = secureRandom(index + 1);
    [pool[index], pool[target]] = [pool[target], pool[index]];
  }

  return pool.slice(0, 6);
}

function colorFor(number) {
  if (number <= 10) return 'yellow';
  if (number <= 20) return 'blue';
  if (number <= 30) return 'red';
  if (number <= 40) return 'gray';
  return 'green';
}

function formatTime(date) {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function normalizeHistoryItem(item) {
  return {
    id: item.id ?? (globalThis.crypto?.randomUUID?.() ?? String(Date.now())),
    games: item.games,
    time: item.created_at || item.time,
  };
}

function renderGames() {
  results.innerHTML = currentGames.map((game, gameIndex) => {
    const numbers = ascending ? [...game].sort((a, b) => a - b) : [...game];
    const balls = numbers.map((number, numberIndex) => (
      `<span class="ball ${colorFor(number)}" style="animation-delay:${gameIndex * 70 + numberIndex * 45}ms">${number}</span>`
    )).join('');

    return `
      <div class="game-row" style="animation-delay:${gameIndex * 70}ms">
        <span class="game-label">GAME ${String(gameIndex + 1).padStart(2, '0')}</span>
        <div class="balls">${balls}</div>
      </div>
    `;
  }).join('');
}

function renderHistory() {
  clearButton.hidden = history.length === 0;

  if (!history.length) {
    historyList.innerHTML = '<p class="history-empty">저장된 추첨 기록이 없습니다.</p>';
    return;
  }

  historyList.innerHTML = history.map((item, index) => `
    <div class="history-item">
      <span class="history-index">#${String(history.length - index).padStart(2, '0')}</span>
      <span class="history-numbers">${item.games.map((game) => game.join(' · ')).join(' / ')}</span>
      <time class="history-time">${formatTime(new Date(item.time))}</time>
    </div>
  `).join('');
}

function persistHistoryCache() {
  localStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(history));
}

async function loadHistory() {
  try {
    const response = await fetch(API_ENDPOINT);
    if (!response.ok) throw new Error('Failed to load draws');
    const data = await response.json();
    history = data.map(normalizeHistoryItem);
    persistHistoryCache();
  } catch (error) {
    history = JSON.parse(localStorage.getItem(HISTORY_CACHE_KEY) || '[]');
  }

  renderHistory();
}

async function saveHistory(games) {
  const response = await fetch(API_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ games }),
  });

  if (!response.ok) {
    throw new Error('Failed to save draw');
  }

  const saved = normalizeHistoryItem(await response.json());
  history = [saved, ...history].slice(0, 8);
  persistHistoryCache();
  renderHistory();
}

async function clearHistoryOnServer() {
  const response = await fetch(API_ENDPOINT, {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error('Failed to clear draws');
  }
}

picker.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  gameCount = Number(button.dataset.count);
  picker.querySelectorAll('button').forEach((item) => {
    item.classList.toggle('active', item === button);
  });
});

drawButton.addEventListener('click', () => {
  if (isSaving) return;

  trackDrawClick();
  currentGames = Array.from({ length: gameCount }, drawGame);
  ascending = true;
  sortButton.textContent = '오름차순';
  sortButton.disabled = false;
  renderGames();

  isSaving = true;
  drawButton.disabled = true;
  drawButtonLabel.textContent = '저장 중...';

  saveHistory(currentGames)
    .catch(() => {
      const fallback = {
        id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
        games: currentGames,
        time: new Date().toISOString(),
      };

      history = [fallback, ...history].slice(0, 8);
      persistHistoryCache();
      renderHistory();
    })
    .finally(() => {
      isSaving = false;
      drawButton.disabled = false;
      drawButtonLabel.textContent = '행운 번호 뽑기';
    });
});

sortButton.addEventListener('click', () => {
  ascending = !ascending;
  sortButton.textContent = ascending ? '오름차순' : '추첨순';
  renderGames();
});

clearButton.addEventListener('click', async () => {
  try {
    await clearHistoryOnServer();
  } catch (error) {
    // If the API is unavailable, fall back to clearing the local cache so the UI still behaves.
  }

  history = [];
  localStorage.removeItem(HISTORY_CACHE_KEY);
  renderHistory();
});

loadHistory();
