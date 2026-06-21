(() => {
  'use strict';

  const DIFFICULTY = { easy: 38, medium: 48, hard: 55 };
  const MAX_MISTAKES = 3;

  const boardEl = document.getElementById('board');
  const timerEl = document.getElementById('timer');
  const mistakesEl = document.getElementById('mistakes');
  const statusText = document.getElementById('statusText');
  const winModal = document.getElementById('winModal');
  const winStats = document.getElementById('winStats');

  let solution = [];
  let puzzle = [];
  let userGrid = [];
  let notes = [];
  let fixed = [];
  let selected = null;
  let difficulty = 'easy';
  let notesMode = false;
  let mistakes = 0;
  let hintsUsed = 0;
  let timerInterval = null;
  let seconds = 0;
  let history = [];
  let gameOver = false;

  function createEmptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(0));
  }

  function createEmptyNotes() {
    return Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set())
    );
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function isValidPlacement(grid, row, col, num) {
    for (let i = 0; i < 9; i++) {
      if (grid[row][i] === num || grid[i][col] === num) return false;
    }
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r++) {
      for (let c = bc; c < bc + 3; c++) {
        if (grid[r][c] === num) return false;
      }
    }
    return true;
  }

  function solveGrid(grid) {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (grid[row][col] !== 0) continue;
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (isValidPlacement(grid, row, col, num)) {
            grid[row][col] = num;
            if (solveGrid(grid)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
    return true;
  }

  function countSolutions(grid, limit = 2) {
    let count = 0;

    function backtrack() {
      if (count >= limit) return;
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
          if (grid[row][col] !== 0) continue;
          for (let num = 1; num <= 9; num++) {
            if (isValidPlacement(grid, row, col, num)) {
              grid[row][col] = num;
              backtrack();
              grid[row][col] = 0;
            }
          }
          return;
        }
      }
      count++;
    }

    backtrack();
    return count;
  }

  function generateSolution() {
    const grid = createEmptyGrid();
    const firstRow = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    grid[0] = firstRow;
    solveGrid(grid);
    return grid;
  }

  function generatePuzzle(diff) {
    solution = generateSolution();
    puzzle = solution.map(row => [...row]);
    fixed = createEmptyGrid().map(row => row.map(() => false));

    const positions = shuffle(
      Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9])
    );
    const target = DIFFICULTY[diff];

    let removed = 0;
    for (const [row, col] of positions) {
      if (removed >= target) break;
      const backup = puzzle[row][col];
      puzzle[row][col] = 0;

      const testGrid = puzzle.map(r => [...r]);
      if (countSolutions(testGrid, 2) === 1) {
        removed++;
      } else {
        puzzle[row][col] = backup;
      }
    }

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        fixed[r][c] = puzzle[r][c] !== 0;
      }
    }
  }

  function formatTime(s) {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  }

  function startTimer() {
    stopTimer();
    seconds = 0;
    timerEl.textContent = '00:00';
    timerInterval = setInterval(() => {
      seconds++;
      timerEl.textContent = formatTime(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function pushHistory() {
    history.push({
      grid: userGrid.map(r => [...r]),
      notes: notes.map(row => row.map(set => new Set(set))),
    });
    if (history.length > 50) history.shift();
  }

  function undo() {
    if (!history.length || gameOver) return;
    const prev = history.pop();
    userGrid = prev.grid;
    notes = prev.notes;
    renderBoard();
    checkConflicts();
  }

  function getCellClasses(row, col) {
    const classes = ['cell'];
    if (fixed[row][col]) classes.push('cell--fixed');
    if (selected && selected[0] === row && selected[1] === col) {
      classes.push('cell--selected');
    }
    if (selected) {
      const [sr, sc] = selected;
      const sameBox =
        Math.floor(sr / 3) === Math.floor(row / 3) &&
        Math.floor(sc / 3) === Math.floor(col / 3);
      if (row === sr || col === sc || sameBox) {
        classes.push('cell--highlight');
      }
      const selVal = userGrid[sr][sc] || puzzle[sr][sc];
      if (selVal && userGrid[row][col] === selVal) {
        classes.push('cell--same-num');
      }
    }
    if (col === 2 || col === 5) classes.push('cell--box-right');
    if (row === 2 || row === 5) classes.push('cell--box-bottom');
    return classes.join(' ');
  }

  function renderBoard() {
    boardEl.innerHTML = '';
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cell = document.createElement('div');
        cell.className = getCellClasses(row, col);
        cell.dataset.row = row;
        cell.dataset.col = col;
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('tabindex', fixed[row][col] ? -1 : 0);

        const val = userGrid[row][col] || (fixed[row][col] ? puzzle[row][col] : 0);

        if (val) {
          const span = document.createElement('span');
          span.className = 'cell__value';
          span.textContent = val;
          cell.appendChild(span);
        } else if (notes[row][col].size) {
          const notesEl = document.createElement('div');
          notesEl.className = 'cell__notes';
          for (let n = 1; n <= 9; n++) {
            const note = document.createElement('span');
            note.className = 'cell__note';
            note.textContent = notes[row][col].has(n) ? n : '';
            notesEl.appendChild(note);
          }
          cell.appendChild(notesEl);
        }

        cell.addEventListener('click', () => selectCell(row, col));
        boardEl.appendChild(cell);
      }
    }
    updateNumberPad();
  }

  function selectCell(row, col) {
    if (gameOver) return;
    selected = [row, col];
    renderBoard();
    if (fixed[row][col]) {
      statusText.textContent = 'این خانه ثابت است و قابل تغییر نیست.';
    } else {
      statusText.textContent = notesMode
        ? 'حالت یادداشت فعال — عدد را برای یادداشت بزنید.'
        : 'عدد را وارد کنید یا از صفحه کلید استفاده کنید.';
    }
  }

  function updateNumberPad() {
    const counts = Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = userGrid[r][c] || (fixed[r][c] ? puzzle[r][c] : 0);
        if (v) counts[v]++;
      }
    }
    document.querySelectorAll('.num-btn').forEach(btn => {
      const num = +btn.dataset.num;
      btn.classList.toggle('num-btn--complete', counts[num] >= 9);
    });
  }

  function checkConflicts() {
    document.querySelectorAll('.cell--error').forEach(el => {
      el.classList.remove('cell--error');
    });

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const val = userGrid[row][col];
        if (!val || fixed[row][col]) continue;
        if (val !== solution[row][col]) {
          const idx = row * 9 + col;
          boardEl.children[idx]?.classList.add('cell--error');
        }
      }
    }
  }

  function inputNumber(num) {
    if (!selected || gameOver) return;
    const [row, col] = selected;
    if (fixed[row][col]) return;

    if (notesMode) {
      pushHistory();
      if (notes[row][col].has(num)) {
        notes[row][col].delete(num);
      } else {
        notes[row][col].add(num);
      }
      renderBoard();
      return;
    }

    if (userGrid[row][col] === num) return;

    pushHistory();
    userGrid[row][col] = num;
    notes[row][col].clear();

    if (num !== solution[row][col]) {
      mistakes++;
      mistakesEl.textContent = mistakes;
      statusText.textContent = `اشتباه! (${mistakes}/${MAX_MISTAKES})`;
      if (mistakes >= MAX_MISTAKES) {
        gameOver = true;
        stopTimer();
        statusText.textContent = 'بازی تمام شد — تعداد اشتباهات بیش از حد مجاز.';
      }
    }

    renderBoard();
    checkConflicts();

    if (!gameOver && isComplete()) {
      winGame();
    }
  }

  function eraseCell() {
    if (!selected || gameOver) return;
    const [row, col] = selected;
    if (fixed[row][col]) return;
    if (!userGrid[row][col] && !notes[row][col].size) return;

    pushHistory();
    userGrid[row][col] = 0;
    notes[row][col].clear();
    renderBoard();
    checkConflicts();
  }

  function giveHint() {
    if (gameOver) return;
    const empty = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (!fixed[r][c] && userGrid[r][c] !== solution[r][c]) {
          empty.push([r, c]);
        }
      }
    }
    if (!empty.length) return;

    pushHistory();
    const [row, col] = shuffle(empty)[0];
    userGrid[row][col] = solution[row][col];
    notes[row][col].clear();
    hintsUsed++;
    selected = [row, col];
    renderBoard();

    const idx = row * 9 + col;
    boardEl.children[idx]?.classList.add('cell--hint');
    statusText.textContent = `راهنما استفاده شد — عدد ${solution[row][col]} در خانه انتخاب‌شده.`;

    if (isComplete()) winGame();
  }

  function isComplete() {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (userGrid[r][c] !== solution[r][c]) return false;
      }
    }
    return true;
  }

  function winGame() {
    gameOver = true;
    stopTimer();
    winStats.textContent = `زمان: ${formatTime(seconds)} | اشتباه: ${mistakes} | راهنما: ${hintsUsed}`;
    winModal.hidden = false;
    statusText.textContent = 'آفرین! جدول را کامل حل کردید.';
  }

  function checkBoard() {
    if (gameOver) return;
    let errors = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (!fixed[r][c] && userGrid[r][c] && userGrid[r][c] !== solution[r][c]) {
          errors++;
        }
      }
    }
    if (errors === 0 && isComplete()) {
      winGame();
    } else if (errors === 0) {
      statusText.textContent = 'تا اینجا درست است — ادامه دهید!';
    } else {
      statusText.textContent = `${errors} خانه اشتباه دارد.`;
    }
    checkConflicts();
  }

  function revealSolution() {
    if (gameOver) return;
    if (!confirm('آیا مطمئنید که می‌خواهید جواب کامل را ببینید؟')) return;
    pushHistory();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (!fixed[r][c]) {
          userGrid[r][c] = solution[r][c];
          notes[r][c].clear();
        }
      }
    }
    gameOver = true;
    stopTimer();
    renderBoard();
    statusText.textContent = 'جواب کامل نمایش داده شد.';
  }

  function newGame() {
    winModal.hidden = true;
    gameOver = false;
    mistakes = 0;
    hintsUsed = 0;
    history = [];
    selected = null;
    mistakesEl.textContent = '0';
    userGrid = createEmptyGrid();
    notes = createEmptyNotes();

    generatePuzzle(difficulty);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (fixed[r][c]) userGrid[r][c] = puzzle[r][c];
      }
    }

    renderBoard();
    startTimer();
    statusText.textContent = 'بازی جدید شروع شد — موفق باشید!';
  }

  function initEvents() {
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        difficulty = btn.dataset.diff;
        newGame();
      });
    });

    document.querySelectorAll('.num-btn').forEach(btn => {
      btn.addEventListener('click', () => inputNumber(+btn.dataset.num));
    });

    document.getElementById('btnNotes').addEventListener('click', () => {
      notesMode = !notesMode;
      document.getElementById('btnNotes').classList.toggle('active', notesMode);
      statusText.textContent = notesMode
        ? 'حالت یادداشت فعال شد.'
        : 'حالت یادداشت غیرفعال شد.';
    });

    document.getElementById('btnErase').addEventListener('click', eraseCell);
    document.getElementById('btnHint').addEventListener('click', giveHint);
    document.getElementById('btnUndo').addEventListener('click', undo);
    document.getElementById('btnNewGame').addEventListener('click', newGame);
    document.getElementById('btnCheck').addEventListener('click', checkBoard);
    document.getElementById('btnSolve').addEventListener('click', revealSolution);
    document.getElementById('btnPlayAgain').addEventListener('click', newGame);

    document.addEventListener('keydown', e => {
      if (e.key >= '1' && e.key <= '9') {
        inputNumber(+e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        eraseCell();
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undo();
      } else if (e.key === 'n') {
        notesMode = !notesMode;
        document.getElementById('btnNotes').classList.toggle('active', notesMode);
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        if (!selected) {
          selectCell(0, 0);
          return;
        }
        let [r, c] = selected;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.min(8, c + 1);
        if (e.key === 'ArrowRight') c = Math.max(0, c - 1);
        selectCell(r, c);
      }
    });
  }

  initEvents();
  newGame();
})();
