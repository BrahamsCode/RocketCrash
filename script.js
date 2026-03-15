
  // ========== GAME STATE ==========
  let balance = 1000;
  let currentBet = 0;
  let multiplier = 1.00;
  let isPlaying = false;
  let gameInterval = null;
  let crashPoint = 1.00;
  let startTime = 0;
  let graphPoints = [];
  let history = [];
  let stats = { wins: 0, totalProfit: 0, bestCashout: 0 };
  let autoEnabled = false;
  let autoCashout = 2.0;

  const canvas = document.getElementById('graphCanvas');
  const ctx = canvas.getContext('2d');

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // ========== CRASH POINT GENERATOR ==========
  function generateCrashPoint() {
    // House edge ~4%
    const e = 0.04;
    const r = Math.random();
    if (r < e) return 1.00; // instant crash ~4% of time
    return Math.max(1.00, (1 / (1 - r)) * (1 - e));
  }

  // ========== GRAPH DRAWING ==========
  function drawGraph() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (graphPoints.length < 2) return;

    const padding = 30;
    const w = canvas.width - padding * 2;
    const h = canvas.height - padding * 2;

    const maxMult = Math.max(2, multiplier * 1.2);
    const maxTime = graphPoints.length;

    ctx.beginPath();
    ctx.strokeStyle = isPlaying ? 
      (multiplier > 3 ? '#FF3366' : multiplier > 1.8 ? '#FFD700' : '#00F0FF') 
      : '#00F0FF';
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 10;

    graphPoints.forEach((p, i) => {
      const x = padding + (i / maxTime) * w;
      const y = canvas.height - padding - ((p - 1) / (maxMult - 1)) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Gradient fill under line
    const lastX = padding + ((graphPoints.length - 1) / maxTime) * w;
    const lastY = canvas.height - padding - ((graphPoints[graphPoints.length - 1] - 1) / (maxMult - 1)) * h;
    ctx.lineTo(lastX, canvas.height - padding);
    ctx.lineTo(padding, canvas.height - padding);
    ctx.closePath();
    
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, multiplier > 3 ? 'rgba(255,51,102,0.15)' : 
      multiplier > 1.8 ? 'rgba(255,215,0,0.15)' : 'rgba(0,240,255,0.15)');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;
  }

  // ========== GAME LOGIC ==========
  function startGame() {
    const betInput = document.getElementById('betInput');
    const bet = parseInt(betInput.value) || 0;

    if (bet < 10) return showStatus('Apuesta mínima: 10 🪙', 'lose');
    if (bet > balance) return showStatus('Monedas insuficientes 😅', 'lose');

    balance -= bet;
    currentBet = bet;
    updateBalance();

    crashPoint = generateCrashPoint();
    multiplier = 1.00;
    isPlaying = true;
    graphPoints = [1.00];
    startTime = Date.now();

    const rocket = document.getElementById('rocket');
    rocket.classList.remove('crashed-rocket');
    rocket.classList.add('flying');
    rocket.textContent = '🚀';

    const btn = document.getElementById('actionBtn');
    btn.className = 'action-btn cashout';
    btn.textContent = '💰 RETIRAR';

    document.getElementById('multLabel').textContent = 'MULTIPLICADOR';
    showStatus('¡El cohete está volando! 🚀', 'waiting');

    if (autoEnabled) {
      autoCashout = parseFloat(document.getElementById('autoInput').value) || 2.0;
    }

    gameInterval = setInterval(gameTick, 50);
  }

  function gameTick() {
    const elapsed = (Date.now() - startTime) / 1000;
    // Exponential growth: slower at start, faster later
    multiplier = Math.pow(Math.E, 0.08 * elapsed);
    multiplier = Math.round(multiplier * 100) / 100;

    graphPoints.push(multiplier);
    
    const multEl = document.getElementById('multiplier');
    multEl.textContent = multiplier.toFixed(2) + 'x';
    multEl.className = 'multiplier' + (multiplier > 3 ? ' danger' : multiplier > 1.8 ? ' hot' : '');

    drawGraph();

    // Auto cashout
    if (autoEnabled && multiplier >= autoCashout) {
      cashOut();
      return;
    }

    // CRASH!
    if (multiplier >= crashPoint) {
      crash();
    }
  }

  function cashOut() {
    if (!isPlaying) return;
    clearInterval(gameInterval);
    isPlaying = false;

    const winnings = Math.floor(currentBet * multiplier);
    balance += winnings;
    const profit = winnings - currentBet;
    updateBalance();

    stats.wins++;
    stats.totalProfit += profit;
    if (multiplier > stats.bestCashout) stats.bestCashout = multiplier;
    updateStats();

    const multEl = document.getElementById('multiplier');
    multEl.className = 'multiplier won';
    multEl.textContent = multiplier.toFixed(2) + 'x';

    document.getElementById('multLabel').textContent = `+${profit} 🪙`;
    
    const rocket = document.getElementById('rocket');
    rocket.classList.remove('flying');
    rocket.textContent = '🎉';

    showStatus(`¡Retiraste ${winnings} monedas! (+${profit})`, 'win');
    addHistory(multiplier, false);
    resetButton();
  }

  function crash() {
    clearInterval(gameInterval);
    isPlaying = false;

    stats.totalProfit -= currentBet;
    updateStats();

    const multEl = document.getElementById('multiplier');
    multEl.className = 'multiplier crashed';
    multEl.textContent = crashPoint.toFixed(2) + 'x';

    document.getElementById('multLabel').textContent = '¡EXPLOTÓ!';

    const rocket = document.getElementById('rocket');
    rocket.classList.remove('flying');
    rocket.classList.add('crashed-rocket');
    rocket.textContent = '💥';

    showStatus(`El cohete explotó en ${crashPoint.toFixed(2)}x — Perdiste ${currentBet} 🪙`, 'lose');
    addHistory(crashPoint, true);
    resetButton();

    // Shake the game area
    const gameArea = document.getElementById('gameArea');
    gameArea.style.animation = 'crash-shake 0.5s';
    setTimeout(() => gameArea.style.animation = '', 500);
  }

  // ========== UI HELPERS ==========
  function handleAction() {
    if (isPlaying) cashOut();
    else startGame();
  }

  function resetButton() {
    const btn = document.getElementById('actionBtn');
    btn.className = 'action-btn bet';
    btn.textContent = '🚀 LANZAR';
  }

  function updateBalance() {
    document.getElementById('balance').textContent = balance.toLocaleString();
  }

  function showStatus(msg, type) {
    const el = document.getElementById('statusMsg');
    el.textContent = msg;
    el.className = 'status-msg ' + type;
  }

  function updateStats() {
    document.getElementById('stat-wins').textContent = stats.wins;
    const profitEl = document.getElementById('stat-profit');
    profitEl.textContent = (stats.totalProfit >= 0 ? '+' : '') + stats.totalProfit;
    profitEl.style.color = stats.totalProfit >= 0 ? 'var(--green)' : 'var(--hot)';
    document.getElementById('stat-best').textContent = stats.bestCashout.toFixed(2) + 'x';
  }

  function addHistory(val, wasCrash) {
    history.unshift(val);
    if (history.length > 20) history.pop();

    const container = document.getElementById('history');
    container.innerHTML = history.map(v => {
      const cls = v < 1.5 ? 'low' : v < 2.5 ? 'mid' : v < 5 ? 'high' : 'mega';
      return `<div class="history-item ${cls}">${v.toFixed(2)}x</div>`;
    }).join('');
  }

  function setBet(val) {
    document.getElementById('betInput').value = val;
  }

  function multBet(factor) {
    const input = document.getElementById('betInput');
    input.value = Math.max(10, Math.floor(parseInt(input.value || 100) * factor));
  }

  function toggleAuto() {
    autoEnabled = !autoEnabled;
    const toggle = document.getElementById('autoToggle');
    const input = document.getElementById('autoInput');
    toggle.className = 'auto-toggle' + (autoEnabled ? ' on' : '');
    input.disabled = !autoEnabled;
  }

  // ========== SHOP ==========
  function openShop() {
    document.getElementById('shopModal').classList.add('open');
  }
  function closeShop() {
    document.getElementById('shopModal').classList.remove('open');
  }
  function buyCoins(amount, price) {
    // DEMO: In production, integrate with Stripe / MercadoPago / PayPal
    balance += amount;
    updateBalance();
    showStatus(`+${amount.toLocaleString()} monedas añadidas 🎉`, 'win');
    closeShop();

    // Flash the balance
    const balBox = document.querySelector('.balance-box');
    balBox.style.boxShadow = '0 0 30px var(--gold-glow)';
    setTimeout(() => balBox.style.boxShadow = '', 1000);
  }

  // ========== KEYBOARD ==========
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      handleAction();
    }
  });

  // Init
  addHistory(2.34, false);
  addHistory(1.12, true);
  addHistory(4.87, false);
  addHistory(1.00, true);
  addHistory(3.21, false);
  addHistory(7.65, false);
  addHistory(1.45, true);
  addHistory(2.01, false);
