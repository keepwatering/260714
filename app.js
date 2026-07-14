const picker = document.querySelector('.game-picker');
const results = document.querySelector('#results');
const drawButton = document.querySelector('#drawButton');
const sortButton = document.querySelector('#sortButton');
const historyList = document.querySelector('#historyList');
const clearButton = document.querySelector('#clearButton');

let gameCount = 1;
let currentGames = [];
let ascending = true;
let history = JSON.parse(localStorage.getItem('lucky-draw-history') || '[]');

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
      <time class="history-time">${item.time}</time>
    </div>
  `).join('');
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
  currentGames = Array.from({ length: gameCount }, drawGame);
  ascending = true;
  sortButton.textContent = '오름차순';
  sortButton.disabled = false;
  renderGames();

  const time = formatTime(new Date());
  history.unshift({ games: currentGames, time });
  history = history.slice(0, 8);
  localStorage.setItem('lucky-draw-history', JSON.stringify(history));
  renderHistory();
});

sortButton.addEventListener('click', () => {
  ascending = !ascending;
  sortButton.textContent = ascending ? '오름차순' : '추첨순';
  renderGames();
});

clearButton.addEventListener('click', () => {
  history = [];
  localStorage.removeItem('lucky-draw-history');
  renderHistory();
});

renderHistory();
