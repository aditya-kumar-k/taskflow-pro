/**
 * TaskFlow Pro — Application Logic & State Engine
 * Features: Kanban Drag & Drop, List View, Live Analytics, LocalStorage Sync,
 * Web Audio Chime, Canvas Confetti Celebration, JSON Backup/Restore.
 */

(function () {
  'use strict';

  // --- Constants & Storage Keys ---
  const STORAGE_KEY_TASKS = 'taskflow_pro_tasks';
  const STORAGE_KEY_THEME = 'taskflow_pro_theme';
  const STORAGE_KEY_SOUND = 'taskflow_pro_sound';
  const STORAGE_KEY_CARDCOLORS = 'taskflow_pro_cardcolors';
  const CARD_COLOR_VARS = { desc: '--cc-desc', checklist: '--cc-checklist', subtask: '--cc-subtask' };
  const CARD_COLOR_DEFAULT_TOKEN = { desc: '--text-muted', checklist: '--text-dim', subtask: '--text-muted' };
  let cardColors = { light: {}, dark: {} };
  const STORAGE_KEY_CATS = 'taskflow_pro_categories';
  const DEFAULT_CATEGORIES = ['Work', 'Personal', 'Design', 'Dev', 'Urgent'];

  // --- Seed / Demo Tasks ---
  const INITIAL_DEMO_TASKS = [
    {
      id: 'task-1',
      title: 'Design Dark-Mode System & Glass Components',
      description: 'Establish unified CSS custom property tokens for glow accents, backdrop blur, and modern typography.',
      status: 'inprogress',
      priority: 'urgent',
      category: 'Design',
      dueDate: getRelativeDate(1),
      subtasks: [
        { id: 'sub-1-1', text: 'Define HSL color scale', completed: true },
        { id: 'sub-1-2', text: 'Build interactive card components', completed: true },
        { id: 'sub-1-3', text: 'Export typography scale for headings', completed: false }
      ],
      createdAt: Date.now() - 86400000 * 2
    },
    {
      id: 'task-2',
      title: 'Implement OAuth 2.0 Auth Service & Token Refresh',
      description: 'Setup secure JWT token rotation and session refresh middleware with resilient retry fallback.',
      status: 'todo',
      priority: 'high',
      category: 'Dev',
      dueDate: getRelativeDate(3),
      subtasks: [
        { id: 'sub-2-1', text: 'Configure OAuth provider credentials', completed: false },
        { id: 'sub-2-2', text: 'Write automated unit tests for expired tokens', completed: false }
      ],
      createdAt: Date.now() - 86400000 * 1
    },
    {
      id: 'task-3',
      title: 'Q4 Product Roadmap & Executive Review Presentation',
      description: 'Synthesize quarterly customer feedback metrics and prepare slide deck for stakeholder alignment.',
      status: 'review',
      priority: 'high',
      category: 'Work',
      dueDate: getRelativeDate(2),
      subtasks: [
        { id: 'sub-3-1', text: 'Compile user churn data', completed: true },
        { id: 'sub-3-2', text: 'Draft slide deck narrative', completed: true },
        { id: 'sub-3-3', text: 'Review key highlights with engineering lead', completed: false }
      ],
      createdAt: Date.now() - 86400000 * 3
    },
    {
      id: 'task-4',
      title: 'Brand Refresh: App Iconography & Social Assets',
      description: 'Produce high-resolution vector assets for app landing page, favicons, and social preview cards.',
      status: 'done',
      priority: 'medium',
      category: 'Design',
      dueDate: getRelativeDate(-1),
      subtasks: [
        { id: 'sub-4-1', text: 'Generate primary SVG vector icons', completed: true },
        { id: 'sub-4-2', text: 'Create animated social media teaser', completed: true }
      ],
      createdAt: Date.now() - 86400000 * 4
    },
    {
      id: 'task-5',
      title: 'Weekly 5K Run & Mobility Recovery Routine',
      description: 'Maintain cardio baseline and schedule foam rolling recovery session for optimal physical health.',
      status: 'todo',
      priority: 'low',
      category: 'Personal',
      dueDate: getRelativeDate(4),
      subtasks: [
        { id: 'sub-5-1', text: 'Stretch & warmup routine', completed: false }
      ],
      createdAt: Date.now() - 86400000 * 1
    },
    {
      id: 'task-6',
      title: 'Optimize Database Query Cache & Indexes',
      description: 'Audit slow query log, introduce composite index on status and due dates to bring latency below 15ms.',
      status: 'done',
      priority: 'urgent',
      category: 'Dev',
      dueDate: getRelativeDate(-2),
      subtasks: [
        { id: 'sub-6-1', text: 'Run EXPLAIN ANALYZE on slow queries', completed: true },
        { id: 'sub-6-2', text: 'Benchmark read operations after indexing', completed: true }
      ],
      createdAt: Date.now() - 86400000 * 5
    }
  ];

  function getRelativeDate(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  }

  // --- State ---
  let tasks = [];
  let currentView = 'kanban';
  let activeTagFilter = 'all';
  let activePriorityFilter = 'all';
  let searchQuery = '';
  let sortBy = 'createdAt-desc';
  let soundEnabled = true;
  let activeTheme = 'dark';
  let categories = [...DEFAULT_CATEGORIES];
  let catSignature = '';
  let todayOnly = false;
  const STORAGE_KEY_BOARDS = 'taskflow_pro_boards';
  const STORAGE_KEY_ACTIVE_BOARD = 'taskflow_pro_active_board';
  const STORAGE_KEY_BACKUP = 'taskflow_pro_backup_meta';
  let boards = [];
  let activeBoardId = null;
  let backupMeta = { last: 0, kind: '', auto: true, since: 0 };
  let draggedTaskId = null;

  // --- Audio Synth Engine (Web Audio API) ---
  let audioCtx = null;
  function playCompletionChime() {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;

      // Chord notes: C5 (523.25 Hz) then G5 (783.99 Hz)
      const freqs = [523.25, 659.25, 783.99];
      freqs.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0.001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.15, now + idx * 0.08 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.45);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.5);
      });
    } catch (e) {
      console.warn('Audio chime unavailable', e);
    }
  }

  // --- Confetti Celebration Particle Engine ---
  const confettiCanvas = document.getElementById('confetti-canvas');
  let confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;
  let confettiParticles = [];
  let confettiAnimationId = null;

  function resizeConfettiCanvas() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeConfettiCanvas);
  resizeConfettiCanvas();

  function triggerConfetti() {
    if (!confettiCtx) return;
    resizeConfettiCanvas();

    const colors = ['#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#06b6d4'];
    const particleCount = 80;

    for (let i = 0; i < particleCount; i++) {
      confettiParticles.push({
        x: window.innerWidth * (0.3 + Math.random() * 0.4),
        y: window.innerHeight * 0.4 + (Math.random() * 50 - 25),
        vx: (Math.random() - 0.5) * 16,
        vy: -Math.random() * 14 - 4,
        size: Math.random() * 8 + 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 12,
        opacity: 1,
        life: 0,
        maxLife: Math.random() * 50 + 60
      });
    }

    if (!confettiAnimationId) {
      animateConfetti();
    }
  }

  function animateConfetti() {
    if (!confettiCtx) return;
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const p = confettiParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.4; // gravity
      p.vx *= 0.98; // air drag
      p.rotation += p.rotationSpeed;
      p.life++;

      const progress = p.life / p.maxLife;
      p.opacity = Math.max(0, 1 - progress);

      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate((p.rotation * Math.PI) / 180);
      confettiCtx.globalAlpha = p.opacity;
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      confettiCtx.restore();

      if (p.life >= p.maxLife || p.y > window.innerHeight) {
        confettiParticles.splice(i, 1);
      }
    }

    if (confettiParticles.length > 0) {
      confettiAnimationId = requestAnimationFrame(animateConfetti);
    } else {
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      confettiAnimationId = null;
    }
  }

  // --- Toast Notifications ---
  function showToast(message, type = 'info', opts = {}) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'toast-success' : type === 'danger' ? 'toast-danger' : ''}`;
    toast.innerHTML = `
      <span class="toast-icon">${type === 'success' ? '✅' : type === 'danger' ? '⚠️' : 'ℹ️'}</span>
      <span class="toast-msg">${escapeHtml(message)}</span>
    `;
    if (opts.action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = opts.action.label;
      btn.addEventListener('click', () => { opts.action.fn(); toast.remove(); });
      toast.appendChild(btn);
    }

    stack.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-fadeout');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, opts.duration || (opts.action ? 6000 : 2800));
  }

  // --- LocalStorage Synchronization ---
  function loadInitialState() {
    // Theme
    const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
    if (savedTheme) {
      activeTheme = savedTheme;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      activeTheme = 'light';
    }
    applyTheme(activeTheme);

    // Sound
    const savedSound = localStorage.getItem(STORAGE_KEY_SOUND);
    if (savedSound !== null) {
      soundEnabled = savedSound === 'true';
    }
    updateSoundUI();

    // Card colors
    try {
      const rawCC = JSON.parse(localStorage.getItem(STORAGE_KEY_CARDCOLORS));
      if (rawCC && typeof rawCC === 'object') cardColors = { light: rawCC.light || {}, dark: rawCC.dark || {} };
    } catch (e) { /* defaults */ }

    // Categories
    try {
      const rawCats = JSON.parse(localStorage.getItem(STORAGE_KEY_CATS));
      if (Array.isArray(rawCats)) categories = rawCats;
    } catch (e) { /* use defaults */ }

    // Tasks
    try {
      const rawTasks = localStorage.getItem(STORAGE_KEY_TASKS);
      if (rawTasks) {
        tasks = JSON.parse(rawTasks);
      } else {
        tasks = [...INITIAL_DEMO_TASKS];
        saveTasks();
      }
    } catch (e) {
      console.error('Failed to load tasks from local storage:', e);
      tasks = [...INITIAL_DEMO_TASKS];
    }

    // Boards
    try {
      const rawBoards = JSON.parse(localStorage.getItem(STORAGE_KEY_BOARDS));
      if (Array.isArray(rawBoards)) boards = rawBoards.filter(b => b && b.id && b.name);
    } catch (e) { /* defaults */ }
    activeBoardId = localStorage.getItem(STORAGE_KEY_ACTIVE_BOARD);
    normalizeBoards();
  }

  function saveTasks() {
    const nowTs = Date.now();
    tasks.forEach(t => {
      if (t.status === 'done') { if (!t.doneAt) t.doneAt = nowTs; }
      else if (t.doneAt) delete t.doneAt;
    });
    try {
      localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks));
    } catch (e) {
      console.error('Failed to save tasks to local storage:', e);
    }
    updateMetrics();
  }

  // --- Theme Toggle ---
  function applyTheme(theme) {
    activeTheme = theme;
    const root = document.documentElement;
    root.classList.add('theme-fading');
    clearTimeout(applyTheme._t);
    applyTheme._t = setTimeout(() => root.classList.remove('theme-fading'), 400);
    root.setAttribute('data-theme', theme);
    applyCardColors();
    localStorage.setItem(STORAGE_KEY_THEME, theme);

    const sunIcon = document.getElementById('theme-sun-icon');
    const moonIcon = document.getElementById('theme-moon-icon');
    if (sunIcon && moonIcon) {
      if (theme === 'dark') {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
      } else {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
      }
    }
  }

  function toggleTheme() {
    applyTheme(activeTheme === 'dark' ? 'light' : 'dark');
    showToast(`Switched to ${activeTheme} theme`, 'info');
  }

  // --- Sound Toggle ---
  function updateSoundUI() {
    const soundOn = document.getElementById('sound-icon-on');
    const soundOff = document.getElementById('sound-icon-off');
    if (soundOn && soundOff) {
      if (soundEnabled) {
        soundOn.classList.remove('hidden');
        soundOff.classList.add('hidden');
      } else {
        soundOn.classList.add('hidden');
        soundOff.classList.remove('hidden');
      }
    }
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    localStorage.setItem(STORAGE_KEY_SOUND, soundEnabled.toString());
    updateSoundUI();
    showToast(soundEnabled ? 'Completion chime enabled' : 'Chime muted', 'info');
    if (soundEnabled) playCompletionChime();
  }

  // --- Helper Utilities ---
  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDueDate(dateStr) {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return null;
    const due = new Date(parts[0], parts[1] - 1, parts[2]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffMs = due - today;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    let label = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    let isOverdue = false;
    let isToday = false;

    if (diffDays < 0) {
      isOverdue = true;
      label = `Overdue (${Math.abs(diffDays)}d)`;
    } else if (diffDays === 0) {
      isToday = true;
      label = 'Today';
    } else if (diffDays === 1) {
      label = 'Tomorrow';
    }

    return { label, isOverdue, isToday };
  }

  function getPrioritySortWeight(priority) {
    switch (priority) {
      case 'urgent': return 4;
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 0;
    }
  }

  // --- Filtering & Sorting ---
  function getFilteredTasks() {
    return boardTasks().filter(task => {
      // Tag filter
      if (activeTagFilter !== 'all') {
        if (!task.category || task.category.toLowerCase() !== activeTagFilter.toLowerCase()) {
          return false;
        }
      }

      if (todayOnly && !task.today) return false;

      // Priority filter
      if (activePriorityFilter !== 'all') {
        if (!task.priority || task.priority.toLowerCase() !== activePriorityFilter.toLowerCase()) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim() !== '' && !taskMatchesQuery(task, searchQuery)) return false;

      return true;
    }).sort((a, b) => {
      if (sortBy === 'manual') return 0;
      if (sortBy === 'createdAt-desc') return (b.createdAt || 0) - (a.createdAt || 0);
      if (sortBy === 'createdAt-asc') return (a.createdAt || 0) - (b.createdAt || 0);
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title);
      if (sortBy === 'priority-desc') return getPrioritySortWeight(b.priority) - getPrioritySortWeight(a.priority);
      if (sortBy === 'dueDate-asc') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      return 0;
    });
  }

  // --- Metrics & Analytics Calculation ---
  function updateMetrics() {
    const total = boardTasks().length;
    const inProgress = boardTasks().filter(t => t.status === 'inprogress').length;
    const review = boardTasks().filter(t => t.status === 'review').length;
    const completed = boardTasks().filter(t => t.status === 'done').length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Banner elements
    const totalEl = document.getElementById('stat-total-count');
    const inProgEl = document.getElementById('stat-in-progress-count');
    const compEl = document.getElementById('stat-completed-count');
    const rateTextEl = document.getElementById('stat-rate-text');
    const rateFillEl = document.getElementById('stat-progress-bar-fill');

    if (totalEl) totalEl.textContent = total;
    if (inProgEl) inProgEl.textContent = inProgress;
    if (compEl) compEl.textContent = completed;
    if (rateTextEl) rateTextEl.textContent = `${rate}%`;
    if (rateFillEl) rateFillEl.style.width = `${rate}%`;

    // Column count badges
    boardColumns().forEach(c => {
      const n = colCount(c.id);
      const el = document.getElementById('count-' + c.id);
      if (!el) return;
      el.textContent = c.limit ? `${n}/${c.limit}` : n;
      el.classList.toggle('wip-over', !!c.limit && n > c.limit);
      el.title = c.limit ? `WIP limit: ${c.limit}${n > c.limit ? ' (over!)' : ''}` : '';
    });

    // Active filters bar visibility
    const activeFiltersBar = document.getElementById('active-filters-bar');
    const activeFilterLabel = document.getElementById('active-filter-label');
    const hasFilters = todayOnly || activeTagFilter !== 'all' || activePriorityFilter !== 'all' || searchQuery.trim() !== '';

    if (activeFiltersBar && activeFilterLabel) {
      if (hasFilters) {
        activeFiltersBar.classList.remove('hidden');
        const filterParts = [];
        if (todayOnly) filterParts.push('Today');
        if (activeTagFilter !== 'all') filterParts.push(`Tag: ${activeTagFilter}`);
        if (activePriorityFilter !== 'all') filterParts.push(`Priority: ${activePriorityFilter.toUpperCase()}`);
        if (searchQuery.trim() !== '') filterParts.push(`"${searchQuery}"`);
        activeFilterLabel.textContent = filterParts.join(' • ');
      } else {
        activeFiltersBar.classList.add('hidden');
      }
    }

    // Update Analytics Tab contents
    updateAnalyticsTab(total, inProgress, review, completed, rate);
    renderFocusReport();
  }

  function updateBadge(id, count) {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  }

  function updateAnalyticsTab(total, inProgress, review, completed, rate) {
    // SVG Donut
    const donutCircle = document.getElementById('donut-progress-circle');
    const donutVal = document.getElementById('analytics-percentage-val');
    if (donutCircle && donutVal) {
      donutVal.textContent = `${rate}%`;
      const circumference = 408.4;
      const offset = circumference - (rate / 100) * circumference;
      donutCircle.style.strokeDashoffset = offset;
    }

    // Priority breakdown
    const priorityBarsContainer = document.getElementById('priority-breakdown-bars');
    if (priorityBarsContainer) {
      const urgentCount = boardTasks().filter(t => t.priority === 'urgent').length;
      const highCount = boardTasks().filter(t => t.priority === 'high').length;
      const mediumCount = boardTasks().filter(t => t.priority === 'medium').length;
      const lowCount = boardTasks().filter(t => t.priority === 'low').length;

      const items = [
        { label: '🔴 Urgent', count: urgentCount, color: 'var(--priority-urgent)' },
        { label: '🟠 High', count: highCount, color: 'var(--priority-high)' },
        { label: '🔵 Medium', count: mediumCount, color: 'var(--priority-medium)' },
        { label: '🟢 Low', count: lowCount, color: 'var(--priority-low)' }
      ];

      priorityBarsContainer.innerHTML = items.map(item => {
        const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return `
          <div class="chart-bar-row">
            <div class="chart-bar-header">
              <span>${item.label}</span>
              <span>${item.count} (${pct}%)</span>
            </div>
            <div class="chart-track">
              <div class="chart-bar-fill" style="width: ${pct}%; background: ${item.color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Category distribution
    const categoryContainer = document.getElementById('category-distribution-container');
    if (categoryContainer) {
      const catMap = {};
      boardTasks().forEach(t => {
        const cat = t.category ? t.category.trim() : 'Uncategorized';
        catMap[cat] = (catMap[cat] || 0) + 1;
      });

      const catKeys = Object.keys(catMap).sort((a, b) => catMap[b] - catMap[a]);
      if (catKeys.length === 0) {
        categoryContainer.innerHTML = '<div class="empty-col-message">No categorized tasks yet.</div>';
      } else {
        categoryContainer.innerHTML = catKeys.map(cat => `
          <div class="cat-dist-row">
            <span class="cat-dist-pill">🏷️ ${escapeHtml(cat)}</span>
            <span class="cat-dist-count">${catMap[cat]} tasks</span>
          </div>
        `).join('');
      }
    }

    // Workflow distribution
    const statusDisplay = document.getElementById('status-summary-display');
    if (statusDisplay) {
      statusDisplay.innerHTML = boardColumns().map(c => `
        <div class="status-metric-box">
          <div class="${indicatorClass(c)}" style="margin: 0 auto 0.5rem auto;${indicatorStyle(c)}"></div>
          <span class="metric-label">${escapeHtml(c.name)}</span>
          <div class="status-box-val" style="${c.id in BUILTIN_COL_IDS ? 'color: var(--status-' + c.id + ');' : 'color:' + colColor(c) + ';'}">${colCount(c.id)}</div>
        </div>`).join('');
    }
  }

  // --- Rendering Functions ---
  // --- Categories ---
  function saveCategories() {
    try { localStorage.setItem(STORAGE_KEY_CATS, JSON.stringify(categories)); } catch (e) { /* ignore */ }
  }

  function syncCategoriesWithTasks() {
    // Any category used by a task must exist in the list (covers legacy / restored data)
    let changed = false;
    tasks.forEach(t => {
      const c = (t.category || '').trim();
      if (c && !categories.some(x => x.toLowerCase() === c.toLowerCase())) {
        categories.push(c);
        changed = true;
      }
    });
    if (changed) saveCategories();
  }

  function renderCategoryFilters() {
    const group = document.getElementById('tag-filter-group');
    if (!group) return;
    if (activeTagFilter !== 'all' && !categories.some(c => c.toLowerCase() === activeTagFilter.toLowerCase())) {
      activeTagFilter = 'all';
    }
    const sig = categories.join('|') + '#' + activeTagFilter;
    if (sig === catSignature) return;
    catSignature = sig;
    group.innerHTML =
      `<button class="filter-pill ${activeTagFilter === 'all' ? 'active' : ''}" data-filter="all" id="pill-all">All Tasks</button>` +
      categories.map(c =>
        `<button class="filter-pill ${c === activeTagFilter ? 'active' : ''}" data-filter="${escapeHtml(c)}">${escapeHtml(c)}</button>`
      ).join('');
  }

  function fillCategorySelect(selected) {
    const sel = document.getElementById('form-task-category');
    if (!sel) return;
    sel.innerHTML = '<option value="">No category</option>' +
      categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    sel.value = categories.includes(selected) ? selected : '';
  }

  function addCategory(name) {
    name = name.trim();
    if (!name) return null;
    const existing = categories.find(c => c.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    categories.push(name);
    saveCategories();
    return name;
  }

  function removeCategory(name) {
    pushUndo();
    categories = categories.filter(c => c !== name);
    tasks.forEach(t => { if (t.category === name) t.category = ''; });
    saveCategories();
    saveTasks();
  }

  // --- Smooth reflow (FLIP) so cards glide to their new place ---
  const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function captureCardRects() {
    const map = new Map();
    document.querySelectorAll('.task-card, .list-row-item').forEach(c => map.set(c.dataset.id, c.getBoundingClientRect()));
    return map;
  }

  function playCardFlip(first) {
    if (prefersReducedMotion()) return;
    document.querySelectorAll('.task-card, .list-row-item').forEach(c => {
      const old = first.get(c.dataset.id);
      if (!old) {
        c.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
          { duration: 220, easing: 'ease-out' });
        return;
      }
      const now = c.getBoundingClientRect();
      const dx = old.left - now.left, dy = old.top - now.top;
      if (!dx && !dy) return;
      c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    });
  }

  function renderAll() {
    const first = captureCardRects();
    syncCategoriesWithTasks();
    renderCategoryFilters();
    renderBoardStrip();
    const filtered = getFilteredTasks();
    if (currentView === 'kanban') {
      renderKanban(filtered);
    } else if (currentView === 'list') {
      renderList(filtered);
    } else if (currentView === 'timer') {
      renderTimerView();
    }
    updateMetrics();
    renderDueBanner();
    updateTabBadge();
    playCardFlip(first);
  }

  // --- Themed dialogs (replace browser prompt/confirm) ---
  function openDialog({ title, message, input, value, placeholder, okLabel, danger }) {
    return new Promise((resolve) => {
      const prevFocus = document.activeElement;
      const wrap = document.createElement('div');
      wrap.className = 'tf-dialog-overlay';
      wrap.innerHTML = `
        <div class="tf-dialog" role="dialog" aria-modal="true" aria-labelledby="tf-dialog-title">
          <h3 class="tf-dialog-title" id="tf-dialog-title">${escapeHtml(title || '')}</h3>
          ${message ? `<p class="tf-dialog-msg">${escapeHtml(message)}</p>` : ''}
          ${input ? `<input type="text" class="tf-dialog-input" maxlength="60" placeholder="${escapeHtml(placeholder || '')}" value="${escapeHtml(value || '')}" aria-label="${escapeHtml(title || '')}">` : ''}
          <div class="tf-dialog-actions">
            <button type="button" class="tf-btn tf-btn-ghost" data-act="cancel">Cancel</button>
            <button type="button" class="tf-btn ${danger ? 'tf-btn-danger' : 'tf-btn-primary'}" data-act="ok">${escapeHtml(okLabel || 'OK')}</button>
          </div>
        </div>`;
      document.body.appendChild(wrap);
      const field = wrap.querySelector('.tf-dialog-input');
      const okBtn = wrap.querySelector('[data-act="ok"]');
      requestAnimationFrame(() => wrap.classList.add('show'));
      (field || okBtn).focus();
      if (field) field.select();

      let done = false;
      const finish = (result) => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        wrap.classList.remove('show');
        setTimeout(() => wrap.remove(), 160);
        if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) { /* ignore */ } }
        resolve(result);
      };
      const accept = () => finish(input ? field.value : true);
      const cancel = () => finish(input ? null : false);
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
        else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('[data-act="cancel"]'))) { e.preventDefault(); e.stopPropagation(); accept(); }
        else if (e.key === 'Tab') {
          const f = [...wrap.querySelectorAll('input, button')];
          const i = f.indexOf(document.activeElement);
          e.preventDefault();
          f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        }
      }
      document.addEventListener('keydown', onKey, true);
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) cancel(); });
      wrap.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'ok') accept(); else cancel();
      });
    });
  }
  function askText(opts) { return openDialog({ ...opts, input: true }); }
  function askConfirm(opts) { return openDialog({ ...opts, input: false }); }

  // --- Search across all boards ---
  const STORAGE_KEY_SEARCH_ALL = 'taskflow_pro_search_all';
  let searchAll = true;
  try { searchAll = localStorage.getItem(STORAGE_KEY_SEARCH_ALL) !== '0'; } catch (e) { /* ignore */ }

  function hideGlobalResults() {
    const box = document.getElementById('search-results');
    if (box) box.classList.add('hidden');
  }

  function renderGlobalResults() {
    const box = document.getElementById('search-results');
    const toggle = document.getElementById('search-all-toggle');
    if (toggle) {
      toggle.classList.toggle('on', searchAll);
      toggle.setAttribute('aria-pressed', String(searchAll));
    }
    if (!box) return;
    const q = searchQuery.trim();
    if (!searchAll || !q) { box.classList.add('hidden'); return; }
    const hits = tasks.filter(t => taskMatchesQuery(t, q));
    const shown = hits.slice(0, 8);
    box.innerHTML = shown.length ? shown.map(t => {
      const b = boards.find(x => x.id === t.boardId);
      return `<button type="button" class="sr-item" data-id="${escapeHtml(t.id)}">
        <span class="sr-title ${t.status === 'done' ? 'completed-title' : ''}">${escapeHtml(t.title)}</span>
        <span class="sr-meta">${escapeHtml(b ? b.name : '')} &middot; ${escapeHtml(colName(t.status, t.boardId))}</span>
      </button>`;
    }).join('') + (hits.length > shown.length ? `<div class="sr-more">+${hits.length - shown.length} more</div>` : '')
      : '<div class="sr-empty">No matches on any board</div>';
    box.classList.remove('hidden');
  }

  function initGlobalSearch() {
    const box = document.getElementById('search-results');
    const toggle = document.getElementById('search-all-toggle');
    renderGlobalResults();
    if (toggle) {
      toggle.addEventListener('click', () => {
        searchAll = !searchAll;
        try { localStorage.setItem(STORAGE_KEY_SEARCH_ALL, searchAll ? '1' : '0'); } catch (e) { /* ignore */ }
        renderGlobalResults();
        showToast(searchAll ? 'Search covers all boards' : 'Search covers this board only', 'info');
      });
    }
    if (box) {
      box.addEventListener('click', (e) => {
        const item = e.target.closest('.sr-item');
        if (!item) return;
        const task = tasks.find(t => t.id === item.getAttribute('data-id'));
        if (!task) return;
        searchQuery = '';
        const input = document.getElementById('global-search-input');
        if (input) input.value = '';
        hideGlobalResults();
        goToTask(task.id);
      });
    }
  }

  // --- Search matching, notes & links ---
  function taskMatchesQuery(task, rawQuery) {
    const q = String(rawQuery).trim().toLowerCase();
    if (!q) return true;
    return [task.title, task.description, task.notes, task.category]
      .some(v => v && String(v).toLowerCase().includes(q)) ||
      (task.subtasks || []).some(st => st.text.toLowerCase().includes(q));
  }

  // Escape, then turn http(s) URLs into safe links
  function linkify(text) {
    return escapeHtml(text).replace(/https?:\/\/[^\s<]+/g, (m) => {
      let url = m, tail = '';
      const t = url.match(/[.,;:!?)\]]+$/);
      if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
      let label = url;
      try { label = new URL(url.replace(/&amp;/g, '&')).hostname.replace(/^www\./, ''); } catch (e) { /* keep */ }
      return `<a class="card-link" href="${url}" target="_blank" rel="noopener noreferrer" title="${url}">${label}</a>${tail}`;
    });
  }

  // --- Columns (per board) ---
  const DEFAULT_COLUMNS = [
    { id: 'todo', name: 'To Do' },
    { id: 'inprogress', name: 'In Progress' },
    { id: 'review', name: 'In Review' },
    { id: 'done', name: 'Done' }
  ];
  const BUILTIN_COL_IDS = { todo: 1, inprogress: 1, review: 1, done: 1 };
  const PROTECTED_COLS = { todo: 1, done: 1 };
  let draggedColId = null;

  function cloneDefaultColumns() { return DEFAULT_COLUMNS.map(c => ({ ...c })); }

  function currentBoard() { return boards.find(b => b.id === activeBoardId) || boards[0]; }

  function boardColumns() {
    const b = currentBoard();
    return (b && b.columns && b.columns.length) ? b.columns : DEFAULT_COLUMNS;
  }

  function colName(id, boardId) {
    const b = boardId ? boards.find(x => x.id === boardId) : currentBoard();
    const c = b && b.columns && b.columns.find(x => x.id === id);
    if (c) return c.name;
    const d = DEFAULT_COLUMNS.find(x => x.id === id);
    return d ? d.name : id;
  }

  // The column a task actually shows in (unknown status falls back to the first column)
  function colOf(task) {
    const cols = boardColumns();
    return cols.some(c => c.id === task.status) ? task.status : cols[0].id;
  }

  function colCount(id) { return boardTasks().filter(t => colOf(t) === id).length; }

  function colHue(c) {
    let h = 0;
    for (let i = 0; i < c.id.length; i++) h = (h * 31 + c.id.charCodeAt(i)) % 360;
    return h;
  }
  function colColor(c) { return `hsl(${colHue(c)} 45% 55%)`; }
  function indicatorClass(c) { return 'status-indicator ' + (c.id in BUILTIN_COL_IDS ? 'status-' + c.id : 'status-custom'); }
  function indicatorStyle(c) { return c.id in BUILTIN_COL_IDS ? '' : ` background:${colColor(c)};`; }

  function cleanColName(raw, ignoreId) {
    const name = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!name) return '';
    if (boardColumns().some(c => c.id !== ignoreId && c.name.toLowerCase() === name.toLowerCase())) {
      showToast(`A column named "${name}" already exists.`, 'info');
      return '';
    }
    return name;
  }

  async function addColumn() {
    const name = cleanColName(await askText({ title: 'New column', message: 'Name this column (e.g. Blocked, Testing).', placeholder: 'Column name', okLabel: 'Add column' }));
    if (!name) return;
    pushUndo();
    const b = currentBoard();
    b.columns = boardColumns().map(c => ({ ...c }));
    const col = { id: 'col-' + Date.now().toString(36), name };
    const doneAt = b.columns.findIndex(c => c.id === 'done');
    b.columns.splice(doneAt < 0 ? b.columns.length : doneAt, 0, col);
    saveBoards();
    renderAll();
    showToast(`Column "${name}" added`, 'success', { action: UNDO_ACTION });
  }

  async function renameColumn(id) {
    const b = currentBoard();
    const col = boardColumns().find(c => c.id === id);
    if (!col) return;
    const name = cleanColName(await askText({ title: 'Rename column', value: col.name, placeholder: 'Column name', okLabel: 'Save' }), id);
    if (!name || name === col.name) return;
    pushUndo();
    b.columns = boardColumns().map(c => c.id === id ? { ...c, name } : { ...c });
    saveBoards();
    renderAll();
  }

  async function deleteColumn(id) {
    if (PROTECTED_COLS[id]) return;
    const b = currentBoard();
    const cols = boardColumns();
    const col = cols.find(c => c.id === id);
    if (!col) return;
    const n = colCount(id);
    if (!(await askConfirm({ title: 'Delete column', message: n ? `Delete "${col.name}"? Its ${n} task(s) move to "${cols[0].name}".` : `Delete column "${col.name}"?`, okLabel: 'Delete', danger: true }))) return;
    pushUndo();
    boardTasks().forEach(t => { if (t.status === id) t.status = cols[0].id; });
    b.columns = cols.filter(c => c.id !== id).map(c => ({ ...c }));
    saveBoards();
    saveTasks();
    renderAll();
    showToast(`Column "${col.name}" deleted`, 'info', { action: UNDO_ACTION });
  }

  async function setColumnLimit(id) {
    const col = boardColumns().find(c => c.id === id);
    if (!col) return;
    const raw = await askText({ title: `WIP limit: ${col.name}`, message: 'Max tasks this column should hold. Leave blank for no limit.', value: col.limit ? String(col.limit) : '', placeholder: 'e.g. 3', okLabel: 'Save' });
    if (raw === null) return;
    const n = parseInt(raw, 10);
    const limit = Number.isFinite(n) && n > 0 ? Math.min(n, 99) : 0;
    pushUndo();
    currentBoard().columns = boardColumns().map(c => {
      const copy = { ...c };
      if (c.id === id) { if (limit) copy.limit = limit; else delete copy.limit; }
      return copy;
    });
    saveBoards();
    renderAll();
    showToast(limit ? `${col.name}: limit ${limit}` : `${col.name}: limit removed`, 'info');
  }

  function fillStatusSelect(value) {
    const sel = document.getElementById('form-task-status');
    if (!sel) return;
    sel.innerHTML = boardColumns().map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    const cols = boardColumns();
    sel.value = cols.some(c => c.id === value) ? value : cols[0].id;
  }

  function initColumnEvents() {
    const grid = document.querySelector('.kanban-columns-grid');
    if (!grid) return;
    grid.addEventListener('click', (e) => {
      const add = e.target.closest('.col-add-btn');
      if (add) { openCreateTaskModal(add.getAttribute('data-status-preset') || 'todo'); return; }
      if (e.target.closest('#btn-clear-done')) { clearCompleted(); return; }
      const tool = e.target.closest('[data-col-act]');
      if (!tool) return;
      const id = tool.getAttribute('data-col');
      const act = tool.getAttribute('data-col-act');
      if (act === 'rename') renameColumn(id);
      else if (act === 'limit') setColumnLimit(id);
      else deleteColumn(id);
    });

    // Reorder columns by dragging headers
    const clearColMarks = () => grid.querySelectorAll('.kanban-column').forEach(c => c.classList.remove('col-dragging', 'col-drop-before', 'col-drop-after'));
    const dropAfter = (e, col) => { const r = col.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
    grid.addEventListener('dragstart', (e) => {
      const h = e.target.closest && e.target.closest('.column-header');
      if (!h) return;
      draggedTaskId = null;
      draggedColId = h.closest('.kanban-column').getAttribute('data-status');
      e.dataTransfer.setData('text/plain', 'column');
      e.dataTransfer.effectAllowed = 'move';
      h.closest('.kanban-column').classList.add('col-dragging');
    });
    grid.addEventListener('dragend', () => { draggedColId = null; clearColMarks(); });
    grid.addEventListener('dragover', (e) => {
      if (!draggedColId) return;
      const col = e.target.closest('.kanban-column');
      if (!col || col.getAttribute('data-status') === draggedColId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      grid.querySelectorAll('.kanban-column').forEach(c => c.classList.remove('col-drop-before', 'col-drop-after'));
      col.classList.add(dropAfter(e, col) ? 'col-drop-after' : 'col-drop-before');
    });
    grid.addEventListener('drop', (e) => {
      if (!draggedColId) return;
      const col = e.target.closest('.kanban-column');
      e.preventDefault();
      const fromId = draggedColId;
      draggedColId = null;
      if (!col || col.getAttribute('data-status') === fromId) { clearColMarks(); return; }
      const after = dropAfter(e, col);
      const toId = col.getAttribute('data-status');
      clearColMarks();
      const b = currentBoard();
      const cols = boardColumns().map(c => ({ ...c }));
      const from = cols.findIndex(c => c.id === fromId);
      if (from < 0) return;
      pushUndo();
      const [moved] = cols.splice(from, 1);
      let to = cols.findIndex(c => c.id === toId);
      if (after) to++;
      cols.splice(to, 0, moved);
      b.columns = cols;
      saveBoards();
      renderAll();
      showToast('Column moved', 'info', { action: UNDO_ACTION });
    });
    grid.addEventListener('dblclick', (e) => {
      const h = e.target.closest('.col-title');
      if (h) renameColumn(h.closest('.kanban-column').getAttribute('data-status'));
    });
  }

  async function clearCompleted() {
    const doneTasks = boardTasks().filter(t => t.status === 'done');
    if (doneTasks.length === 0) {
      showToast('No completed tasks to clear.', 'info');
      return;
    }
    if (await askConfirm({ title: 'Clear completed', message: `Remove ${doneTasks.length} completed task(s)?`, okLabel: 'Remove', danger: true })) {
      tasks = tasks.filter(t => !(t.boardId === activeBoardId && t.status === 'done'));
      saveTasks();
      renderAll();
      showToast(`Cleared ${doneTasks.length} completed tasks.`, 'info');
    }
  }

  const PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
  const TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';

  // Render Kanban Board
  function renderKanban(filteredList) {
    const grid = document.querySelector('.kanban-columns-grid');
    if (!grid) return;
    const cols = boardColumns();
    grid.innerHTML = cols.map(c => {
      const columnTasks = filteredList.filter(t => colOf(t) === c.id);
      const body = columnTasks.length === 0 ? `
          <div class="empty-col-message">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span>No tasks in this column</span>
          </div>` : columnTasks.map(createTaskCardHTML).join('');
      const nm = escapeHtml(c.name);
      return `
        <div class="kanban-column" data-status="${escapeHtml(c.id)}" id="column-${escapeHtml(c.id)}">
          <div class="column-header" draggable="true" title="Drag to reorder columns">
            <div class="col-title-group">
              <span class="${indicatorClass(c)}" style="${indicatorStyle(c)}"></span>
              <h2 class="col-title" title="Double-click to rename">${nm}</h2>
              <span class="col-badge" id="count-${escapeHtml(c.id)}">0</span>
            </div>
            <div class="col-actions">
 <button type="button" class="col-tool" data-col-act="limit" data-col="${escapeHtml(c.id)}" title="Set WIP limit" aria-label="Set limit for ${nm}">&#9873;</button>
              <button type="button" class="col-tool" data-col-act="rename" data-col="${escapeHtml(c.id)}" title="Rename column" aria-label="Rename ${nm}">&#9998;</button>
              ${PROTECTED_COLS[c.id] ? '' : `<button type="button" class="col-tool danger" data-col-act="delete" data-col="${escapeHtml(c.id)}" title="Delete column" aria-label="Delete ${nm}">&times;</button>`}
              ${c.id === 'done'
                ? `<button class="col-clear-done-btn" id="btn-clear-done" title="Clear all completed tasks">${TRASH_SVG}</button>`
                : `<button class="col-add-btn" data-status-preset="${escapeHtml(c.id)}" title="Add task to ${nm}">${PLUS_SVG}</button>`}
            </div>
          </div>
          <div class="task-dropzone" id="dropzone-${escapeHtml(c.id)}" data-status="${escapeHtml(c.id)}">${body}</div>
        </div>`;
    }).join('');

    attachCardEventListeners();
  }

  function createTaskCardHTML(task) {
    const priorityClass = `priority-${task.priority || 'medium'}`;
    const dateInfo = formatDueDate(task.dueDate);
    const dateClass = dateInfo ? (dateInfo.isOverdue ? 'overdue' : dateInfo.isToday ? 'due-today' : '') : '';

    // Subtasks: progress ring, reorderable list, inline add
    const subs = task.subtasks || [];
    const totalSubs = subs.length;
    const doneSubs = subs.filter(s => s.completed).length;
    const subPct = totalSubs ? Math.round((doneSubs / totalSubs) * 100) : 0;
    const R = 9, C = 2 * Math.PI * R;
    const ring = `<svg class="sub-ring" viewBox="0 0 24 24" aria-hidden="true"><circle class="sub-ring-bg" cx="12" cy="12" r="${R}"></circle><circle class="sub-ring-fg" cx="12" cy="12" r="${R}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - subPct / 100)).toFixed(2)}" transform="rotate(-90 12 12)"></circle></svg>`;
    const subtaskHTML = `
        <div class="card-subtasks-preview">
          ${totalSubs ? `<div class="subtasks-stat-line">
            ${ring}<span>Checklist</span>
            <span class="sub-count">${doneSubs}/${totalSubs}</span>
          </div>` : ''}
          <ul class="card-subtask-list" data-id="${task.id}">
            ${subs.map((st, i) => `
              <li class="card-subtask-item ${st.completed ? 'done' : ''}" draggable="true" data-idx="${i}">
                <span class="sub-grip" title="Drag to reorder" aria-hidden="true">&#8942;&#8942;</span>
                <label>
                  <input type="checkbox" class="card-subtask-checkbox" data-id="${task.id}" data-idx="${i}" ${st.completed ? 'checked' : ''}>
                  <span class="card-subtask-text">${escapeHtml(st.text)}</span>
                </label>
              </li>`).join('')}
          </ul>
          <input type="text" class="card-subtask-add" data-id="${task.id}" placeholder="+ Add subtask" maxlength="120" aria-label="Add subtask">
        </div>
      `;

    const isDone = task.status === 'done';

    return `
      <div class="task-card ${timerIsOn(task.id) ? 'timing' : ''}" draggable="true" data-id="${task.id}" id="card-${task.id}">
        <div class="card-top-row">
          <div class="card-badges">
            <span class="priority-badge ${priorityClass}">${task.priority || 'medium'}</span>
            ${task.category ? `<span class="category-tag">${escapeHtml(task.category)}</span>` : ''}
            ${task.recurrence ? `<span class="category-tag" title="Repeats ${task.recurrence}">&#8635; ${task.recurrence}</span>` : ''}
            <span class="category-tag card-time" data-id="${task.id}" ${(task.timeSpent || timerIsOn(task.id)) ? '' : 'hidden'}>${fmtDuration(task.timeSpent || 0)}</span>
          </div>
          <button class="card-menu-btn btn-edit-task" data-id="${task.id}" title="Edit Task" aria-label="Edit Task">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
        </div>

        <h3 class="card-title ${isDone ? 'completed-title' : ''}">${escapeHtml(task.title)}</h3>

        ${task.description ? `<p class="card-description">${linkify(task.description)}</p>` : ''}
        ${task.notes ? `<div class="card-notes" title="Notes">${linkify(task.notes)}</div>` : ''}

        ${subtaskHTML}

        <div class="card-footer">
          <div class="due-date-pill ${dateClass}">
            ${dateInfo ? `
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <span>${dateInfo.label}</span>
            ` : `
              <span style="opacity: 0.5;">No due date</span>
            `}
          </div>

          <div class="card-quick-actions">
            ${extraActionButtons(task)}
            <button class="action-icon-btn btn-check" data-id="${task.id}" title="${isDone ? 'Mark as Incomplete' : 'Mark as Complete'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </button>
            <button class="action-icon-btn btn-delete" data-id="${task.id}" title="Delete Task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // Render List View
  function renderList(filteredList) {
    const container = document.getElementById('list-items-container');
    if (!container) return;

    if (filteredList.length === 0) {
      container.innerHTML = `
        <div class="empty-col-message" style="margin: 2rem;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <line x1="8" y1="6" x2="21" y2="6"></line>
            <line x1="8" y1="12" x2="21" y2="12"></line>
            <line x1="8" y1="18" x2="21" y2="18"></line>
            <line x1="3" y1="6" x2="3.01" y2="6"></line>
            <line x1="3" y1="12" x2="3.01" y2="12"></line>
            <line x1="3" y1="18" x2="3.01" y2="18"></line>
          </svg>
          <span>No tasks match your active filters</span>
        </div>
      `;
      return;
    }

    container.innerHTML = filteredList.map(task => {
      const isDone = task.status === 'done';
      const dateInfo = formatDueDate(task.dueDate);
      const dateClass = dateInfo ? (dateInfo.isOverdue ? 'overdue' : dateInfo.isToday ? 'due-today' : '') : '';
      const priorityClass = `priority-${task.priority || 'medium'}`;

      let subtaskText = '—';
      if (task.subtasks && task.subtasks.length > 0) {
        const done = task.subtasks.filter(s => s.completed).length;
        subtaskText = `${done}/${task.subtasks.length} done`;
      }

      return `
        <div class="list-row-item" draggable="true" data-id="${task.id}" id="list-row-${task.id}">
          <span class="row-drag-handle" title="Drag to reorder" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
          </span>
          <div class="list-col col-check">
            <div class="custom-checkbox-wrapper" data-id="${task.id}">
              <div class="custom-checkbox ${isDone ? 'checked' : ''}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </div>
            </div>
          </div>

          <div class="list-col col-main">
            <div class="list-title ${isDone ? 'completed-title' : ''}" data-id="${task.id}">${escapeHtml(task.title)}</div>
            ${task.description ? `<div class="list-desc-mini">${escapeHtml(task.description)}</div>` : ''}
          </div>

          <div class="list-col col-priority">
            <span class="priority-badge ${priorityClass}">${task.priority || 'medium'}</span>
          </div>

          <div class="list-col col-category">
            ${task.category ? `<span class="category-tag">${escapeHtml(task.category)}</span>` : '<span style="color: var(--text-dim);">—</span>'}
          </div>

          <div class="list-col col-due">
            <span class="due-date-pill ${dateClass}">${dateInfo ? dateInfo.label : '—'}</span>
          </div>

          <div class="list-col col-progress">
            <span style="font-size: 0.8rem; color: var(--text-muted);">${subtaskText}</span>
          </div>

          <div class="list-col col-actions">
            ${extraActionButtons(task)}
            <button class="action-icon-btn btn-edit-task" data-id="${task.id}" title="Edit Task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </button>
            <button class="action-icon-btn btn-delete" data-id="${task.id}" title="Delete Task">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    attachListEventListeners();
  }

  // --- Drag and Drop API Engine ---
  function setupDragAndDrop() {
    const grid = document.querySelector('.kanban-columns-grid');
    if (!grid) return;
    const zoneOf = (e) => e.target.closest ? e.target.closest('.task-dropzone') : null;
    const clearMarks = () => grid.querySelectorAll('.card-drop-before, .card-drop-end').forEach(el => el.classList.remove('card-drop-before', 'card-drop-end'));

    // Card the dragged one should be inserted before (null = end of column)
    const beforeCardAt = (zone, y) => {
      const cards = [...zone.querySelectorAll('.task-card:not(.dragging)')];
      for (const c of cards) {
        const r = c.getBoundingClientRect();
        if (y < r.top + r.height / 2) return c;
      }
      return null;
    };

    grid.addEventListener('dragover', (e) => {
      const zone = zoneOf(e);
      if (!zone || !draggedTaskId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      zone.classList.add('drag-over');
      clearMarks();
      const before = beforeCardAt(zone, e.clientY);
      if (before) before.classList.add('card-drop-before');
      else if (zone.querySelector('.task-card')) zone.classList.add('card-drop-end');
    });

    grid.addEventListener('dragleave', (e) => {
      const zone = zoneOf(e);
      if (zone && !zone.contains(e.relatedTarget)) { zone.classList.remove('drag-over'); clearMarks(); }
    });

    grid.addEventListener('dragend', clearMarks);

    grid.addEventListener('drop', (e) => {
      const zone = zoneOf(e);
      if (!zone) return;
      e.preventDefault();
      zone.classList.remove('drag-over');

      const newStatus = zone.getAttribute('data-status');
      if (!draggedTaskId || !newStatus) return;
      const task = tasks.find(t => t.id === draggedTaskId);
      if (!task) { draggedTaskId = null; clearMarks(); return; }

      const beforeEl = beforeCardAt(zone, e.clientY);
      const beforeId = beforeEl ? beforeEl.getAttribute('data-id') : null;
      clearMarks();
      draggedTaskId = null;

      const oldStatus = task.status;
      const sameCol = colOf(task) === newStatus;
      if (sameCol && beforeId === task.id) return;

      // Work out the new array position
      const without = tasks.filter(t => t !== task);
      let idx;
      if (beforeId) {
        idx = without.findIndex(t => t.id === beforeId);
      } else {
        // end of column: right after the last task currently shown in it
        let last = -1;
        without.forEach((t, i) => { if (t.boardId === activeBoardId && colOf(t) === newStatus) last = i; });
        idx = last >= 0 ? last + 1 : without.length;
      }
      if (idx < 0) idx = without.length;

      // No-op check for same column
      if (sameCol) {
        const sameOrder = tasks.indexOf(task) === idx;
        if (sameOrder) return;
      }

      pushUndo();
      task.status = newStatus;
      without.splice(idx, 0, task);
      tasks = without;
      let switched = false;
      if (sortBy !== 'manual') {
        sortBy = 'manual';
        const sel = document.getElementById('sort-select');
        if (sel) sel.value = 'manual';
        switched = true;
      }
      if (!sameCol && newStatus === 'done' && oldStatus !== 'done') spawnRecurrence(task);
      saveTasks();
      renderAll();

      if (!sameCol && newStatus === 'done' && oldStatus !== 'done') {
        triggerConfetti();
        playCompletionChime();
        showToast(`Task completed! 🎉`, 'success');
      } else if (!sameCol) {
        showToast(`Moved to ${formatStatusName(newStatus)}`, 'info', { action: UNDO_ACTION });
      } else {
        showToast(switched ? 'Reordered (sort set to Manual Order)' : 'Reordered', 'info', { action: UNDO_ACTION });
      }
    });
  }

  function formatStatusName(status) { return colName(status); }

  function attachCardEventListeners() {
    // Drag cards
    const cards = document.querySelectorAll('.task-card');
    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        draggedTaskId = card.getAttribute('data-id');
        requestAnimationFrame(() => card.classList.add('dragging'));
        e.dataTransfer.setData('text/plain', draggedTaskId);
        e.dataTransfer.effectAllowed = 'move';
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        draggedTaskId = null;
      });
    });

    // Edit button on card
    document.querySelectorAll('.btn-edit-task').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        openEditTaskModal(id);
      });
    });

    // Delete button on card
    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        deleteTask(id);
      });
    });

    // Checkmark button on card
    document.querySelectorAll('.btn-check').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        toggleTaskCompletion(id);
      });
    });

    attachExtraListeners('#view-kanban');

    // Inline subtask toggle (no modal needed)
    document.querySelectorAll('.card-subtask-checkbox').forEach(chk => {
      chk.addEventListener('change', (e) => {
        e.stopPropagation();
        const task = tasks.find(t => t.id === chk.getAttribute('data-id'));
        const st = task && task.subtasks[Number(chk.getAttribute('data-idx'))];
        if (!st) return;
        st.completed = chk.checked;
        saveTasks();
        renderAll();
      });
    });

    // Inline subtask add
    document.querySelectorAll('.card-subtask-add').forEach(inp => {
      ['click', 'mousedown', 'dragstart'].forEach(ev => inp.addEventListener(ev, e => e.stopPropagation()));
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { inp.value = ''; inp.blur(); return; }
        if (e.key !== 'Enter') return;
        const text = inp.value.trim();
        const id = inp.getAttribute('data-id');
        const task = tasks.find(t => t.id === id);
        if (!text || !task) return;
        pushUndo();
        task.subtasks = task.subtasks || [];
        task.subtasks.push({ text, completed: false });
        saveTasks();
        renderAll();
        const again = document.querySelector('.card-subtask-add[data-id="' + id + '"]');
        if (again) again.focus();
      });
    });

    // Inline subtask reorder (drag handle rows)
    (function () {
      let drag = null;
      const items = document.querySelectorAll('.card-subtask-item');
      const clear = () => items.forEach(i => i.classList.remove('sub-drop-before', 'sub-drop-after'));
      items.forEach(li => {
        li.addEventListener('dragstart', (e) => {
          e.stopPropagation();
          drag = { id: li.parentElement.getAttribute('data-id'), idx: Number(li.dataset.idx) };
          e.dataTransfer.setData('text/plain', 'subtask');
          e.dataTransfer.effectAllowed = 'move';
          requestAnimationFrame(() => li.classList.add('sub-dragging'));
        });
        li.addEventListener('dragend', () => { drag = null; li.classList.remove('sub-dragging'); clear(); });
        li.addEventListener('dragover', (e) => {
          if (!drag || li.parentElement.getAttribute('data-id') !== drag.id) return;
          e.preventDefault(); e.stopPropagation();
          clear();
          const r = li.getBoundingClientRect();
          li.classList.add(e.clientY < r.top + r.height / 2 ? 'sub-drop-before' : 'sub-drop-after');
        });
        li.addEventListener('drop', (e) => {
          if (!drag || li.parentElement.getAttribute('data-id') !== drag.id) return;
          e.preventDefault(); e.stopPropagation();
          const task = tasks.find(t => t.id === drag.id);
          if (!task) return;
          const r = li.getBoundingClientRect();
          let to = Number(li.dataset.idx) + (e.clientY < r.top + r.height / 2 ? 0 : 1);
          const from = drag.idx;
          if (to > from) to--;
          drag = null; clear();
          if (to === from) return;
          pushUndo();
          const [m] = task.subtasks.splice(from, 1);
          task.subtasks.splice(to, 0, m);
          saveTasks();
          renderAll();
        });
      });
    })();

    // Card click opens edit
    cards.forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-subtask-list') || e.target.closest('.card-subtask-add')) return;
        // Prevent click if clicking an action button
        if (e.target.closest('button') || e.target.closest('a') || e.target.closest('.card-quick-actions')) return;
        const id = card.getAttribute('data-id');
        openEditTaskModal(id);
      });
    });
  }

  // --- List view: drag to reorder ---
  function setupListReorder() {
    let dragId = null;
    const rows = document.querySelectorAll('.list-row-item');
    const clearMarks = () => rows.forEach(r => r.classList.remove('drop-before', 'drop-after'));

    rows.forEach(row => {
      row.addEventListener('dragstart', (e) => {
        dragId = row.getAttribute('data-id');
        e.dataTransfer.setData('text/plain', dragId);
        e.dataTransfer.effectAllowed = 'move';
        requestAnimationFrame(() => row.classList.add('row-dragging'));
      });

      row.addEventListener('dragend', () => {
        row.classList.remove('row-dragging');
        clearMarks();
        dragId = null;
      });

      row.addEventListener('dragover', (e) => {
        if (!dragId || row.getAttribute('data-id') === dragId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const r = row.getBoundingClientRect();
        const after = e.clientY > r.top + r.height / 2;
        clearMarks();
        row.classList.add(after ? 'drop-after' : 'drop-before');
      });

      row.addEventListener('drop', (e) => {
        if (!dragId) return;
        e.preventDefault();
        const targetId = row.getAttribute('data-id');
        const after = row.classList.contains('drop-after');
        clearMarks();
        if (targetId === dragId) return;

        const from = tasks.findIndex(t => t.id === dragId);
        if (from < 0) return;
        pushUndo();
        const [moved] = tasks.splice(from, 1);
        let to = tasks.findIndex(t => t.id === targetId);
        if (to < 0) { tasks.splice(from, 0, moved); return; }
        tasks.splice(after ? to + 1 : to, 0, moved);

        // Manual order takes over from any automatic sort
        sortBy = 'manual';
        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) sortSelect.value = 'manual';
        dragId = null;
        saveTasks();
        renderAll();
      });
    });
  }

  function attachListEventListeners() {
    setupListReorder();
    attachExtraListeners('#view-list');
    // Checkbox click
    document.querySelectorAll('.custom-checkbox-wrapper').forEach(wrapper => {
      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = wrapper.getAttribute('data-id');
        toggleTaskCompletion(id);
      });
    });

    // Title click
    document.querySelectorAll('.list-title').forEach(title => {
      title.addEventListener('click', () => {
        const id = title.getAttribute('data-id');
        openEditTaskModal(id);
      });
    });

    // Edit button in list
    document.querySelectorAll('.list-view .btn-edit-task').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        openEditTaskModal(id);
      });
    });

    // Delete button in list
    document.querySelectorAll('.list-view .btn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        deleteTask(id);
      });
    });
  }

  // --- Task CRUD Operations ---
  function toggleTaskCompletion(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    pushUndo();

    if (task.status === 'done') {
      task.status = 'todo';
      saveTasks();
      renderAll();
      showToast('Marked as To Do', 'info');
    } else {
      task.status = 'done';
      if (task.subtasks) {
        task.subtasks.forEach(s => s.completed = true);
      }
      spawnRecurrence(task);
      saveTasks();
      renderAll();
      triggerConfetti();
      playCompletionChime();
      showToast('Task completed! 🎉', 'success', { action: UNDO_ACTION });
    }
  }

  function deleteTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    pushUndo();
    if (timer && timer.taskId === taskId) stopTimer();

    tasks = tasks.filter(t => t.id !== taskId);
    saveTasks();
    renderAll();
    showToast(`Deleted "${task.title}"`, 'danger', { action: UNDO_ACTION });
  }

  function quickAddTask(title, targetStatus = 'todo') {
    if (!title || title.trim() === '') return;

    const newTask = {
      id: 'task-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      title: title.trim(),
      description: '',
      status: targetStatus,
      priority: 'high',
      category: activeTagFilter !== 'all' ? activeTagFilter : (categories.includes('Work') ? 'Work' : ''),
      dueDate: getRelativeDate(2),
      subtasks: [],
      boardId: activeBoardId,
      createdAt: Date.now()
    };

    tasks.unshift(newTask);
    saveTasks();
    renderAll();
    showToast(`Added: "${newTask.title}"`, 'success');
  }

  // --- Modal Form Engine ---
  const taskModal = document.getElementById('modal-task-form');
  const taskForm = document.getElementById('task-form');
  const subtasksContainer = document.getElementById('form-subtasks-container');
  const newSubtaskInput = document.getElementById('form-new-subtask-input');
  let currentModalSubtasks = [];

  function openCreateTaskModal(statusPreset = 'todo') {
    document.getElementById('modal-task-title').textContent = 'Create New Task';
    document.getElementById('form-task-id').value = '';
    document.getElementById('form-task-name').value = '';
    document.getElementById('form-task-description').value = '';
    document.getElementById('form-task-notes').value = '';
    fillStatusSelect(statusPreset);
    document.getElementById('form-task-priority').value = 'high';
    fillCategorySelect(activeTagFilter !== 'all' ? activeTagFilter : '');
    document.getElementById('form-task-repeat').value = '';
    setModalTime(0);
    document.getElementById('cat-add-row').classList.add('hidden');
    document.getElementById('form-task-duedate').value = getRelativeDate(2);

    currentModalSubtasks = [];
    renderModalSubtasks();

    taskModal.classList.remove('hidden');
    setTimeout(() => document.getElementById('form-task-name').focus(), 50);
  }

  function openEditTaskModal(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    document.getElementById('modal-task-title').textContent = 'Edit Task';
    document.getElementById('form-task-id').value = task.id;
    document.getElementById('form-task-name').value = task.title;
    document.getElementById('form-task-description').value = task.description || '';
    document.getElementById('form-task-notes').value = task.notes || '';
    fillStatusSelect(task.status || 'todo');
    document.getElementById('form-task-priority').value = task.priority || 'medium';
    fillCategorySelect(task.category || '');
    document.getElementById('form-task-repeat').value = task.recurrence || '';
    setModalTime(task.timeSpent || 0);
    document.getElementById('cat-add-row').classList.add('hidden');
    document.getElementById('form-task-duedate').value = task.dueDate || '';

    currentModalSubtasks = task.subtasks ? JSON.parse(JSON.stringify(task.subtasks)) : [];
    renderModalSubtasks();

    taskModal.classList.remove('hidden');
    setTimeout(() => document.getElementById('form-task-name').focus(), 50);
  }

  function setModalTime(sec) {
    const h = document.getElementById('form-time-h');
    const m = document.getElementById('form-time-m');
    h.value = Math.floor(sec / 3600);
    m.value = Math.floor((sec % 3600) / 60);
    h.dataset.orig = h.value + ':' + m.value;
  }

  function readModalTime() {
    const h = Math.max(0, parseInt(document.getElementById('form-time-h').value, 10) || 0);
    const m = Math.min(59, Math.max(0, parseInt(document.getElementById('form-time-m').value, 10) || 0));
    const changed = `${h}:${m}` !== document.getElementById('form-time-h').dataset.orig;
    return { sec: h * 3600 + m * 60, changed };
  }

  function closeTaskModal() {
    taskModal.classList.add('hidden');
  }

  function renderModalSubtasks() {
    if (!subtasksContainer) return;
    const counterEl = document.getElementById('form-subtask-counter');
    if (counterEl) {
      counterEl.textContent = `${currentModalSubtasks.length} items`;
    }

    if (currentModalSubtasks.length === 0) {
      subtasksContainer.innerHTML = '<span style="font-size: 0.775rem; color: var(--text-dim); font-style: italic;">No subtasks added.</span>';
      return;
    }

    subtasksContainer.innerHTML = currentModalSubtasks.map((st, idx) => `
      <div class="subtask-form-item" data-idx="${idx}">
        <input type="checkbox" class="subtask-form-checkbox" ${st.completed ? 'checked' : ''} data-idx="${idx}">
        <span class="subtask-form-text ${st.completed ? 'subtask-done' : ''}">${escapeHtml(st.text)}</span>
        <button type="button" class="btn-remove-subtask" data-idx="${idx}" title="Remove milestone">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    `).join('');

    // Attach subtask checkbox listener
    subtasksContainer.querySelectorAll('.subtask-form-checkbox').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const idx = parseInt(e.target.getAttribute('data-idx'), 10);
        if (currentModalSubtasks[idx]) {
          currentModalSubtasks[idx].completed = e.target.checked;
          renderModalSubtasks();
        }
      });
    });

    // Attach subtask delete listener
    subtasksContainer.querySelectorAll('.btn-remove-subtask').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        currentModalSubtasks.splice(idx, 1);
        renderModalSubtasks();
      });
    });
  }

  function addSubtaskToModal() {
    if (!newSubtaskInput) return;
    const text = newSubtaskInput.value.trim();
    if (!text) return;

    currentModalSubtasks.push({
      id: 'sub-' + Date.now() + '-' + Math.floor(Math.random() * 100),
      text: text,
      completed: false
    });

    newSubtaskInput.value = '';
    renderModalSubtasks();
    newSubtaskInput.focus();
  }

  if (taskForm) {
    taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const taskId = document.getElementById('form-task-id').value;
      const title = document.getElementById('form-task-name').value.trim();
      const description = document.getElementById('form-task-description').value.trim();
      const notes = document.getElementById('form-task-notes').value.trim();
      const status = document.getElementById('form-task-status').value;
      const priority = document.getElementById('form-task-priority').value;
      const category = document.getElementById('form-task-category').value.trim();
      const dueDate = document.getElementById('form-task-duedate').value;
      const recurrence = document.getElementById('form-task-repeat').value;
      const modalTime = readModalTime();

      if (!title) return;

      if (taskId) {
        // Edit existing
        const task = tasks.find(t => t.id === taskId);
        if (task) {
          const wasDone = task.status === 'done';
          task.title = title;
          task.description = description;
          task.notes = notes;
          task.status = status;
          task.priority = priority;
          task.category = category;
          task.dueDate = dueDate;
          task.recurrence = recurrence;
          if (modalTime.changed) adjustTaskTime(task, modalTime.sec);
          task.subtasks = currentModalSubtasks;

          if (status === 'done' && !wasDone) {
            spawnRecurrence(task);
            triggerConfetti();
            playCompletionChime();
          }
          showToast(`Updated "${title}"`, 'success');
        }
      } else {
        // Create new
        const newTask = {
          id: 'task-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          title: title,
          description: description,
          notes: notes,
          status: status,
          priority: priority,
          category: category,
          dueDate: dueDate,
          subtasks: currentModalSubtasks,
          recurrence: recurrence,
          timeSpent: 0,
          boardId: activeBoardId,
          createdAt: Date.now()
        };
        tasks.unshift(newTask);
        if (modalTime.sec > 0) adjustTaskTime(newTask, modalTime.sec);

        if (status === 'done') {
          triggerConfetti();
          playCompletionChime();
        }
        showToast(`Created task: "${title}"`, 'success');
      }

      saveTasks();
      renderAll();
      closeTaskModal();
    });
  }

  // --- Settings & Backup Modal Engine ---
  const settingsModal = document.getElementById('modal-settings');

  function openSettingsModal() {
    refreshCardColorInputs();
    renderBackupUI();
    if (settingsModal) settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    if (settingsModal) settingsModal.classList.add('hidden');
  }

  function buildBackup() {
    return {
      app: 'TaskFlow Pro',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      tasks,
      boards,
      activeBoardId,
      categories,
      timeLog
    };
  }

  function downloadBackup(auto) {
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taskflow_backup_${toISODate(new Date())}${auto ? '_auto' : ''}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    backupMeta.last = Date.now();
    backupMeta.kind = auto ? 'auto' : 'manual';
    saveBackupMeta();
    renderBackupUI();
    showToast(auto ? 'Weekly backup downloaded' : 'Backup downloaded successfully', 'success');
  }

  function exportJSONBackup() { downloadBackup(false); }

  function importJSONBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        const importedTasks = Array.isArray(imported) ? imported : imported.tasks;

        if (Array.isArray(importedTasks)) {
          pushUndo();
          tasks = importedTasks;
          if (!Array.isArray(imported) && Array.isArray(imported.boards) && imported.boards.length) {
            boards = imported.boards.filter(b => b && b.id && b.name);
            activeBoardId = imported.activeBoardId || null;
          }
          if (!Array.isArray(imported) && Array.isArray(imported.categories)) {
            categories = imported.categories;
            saveCategories();
          }
          if (!Array.isArray(imported) && imported.timeLog && typeof imported.timeLog === 'object') {
            timeLog = imported.timeLog;
            saveTimeLog();
          }
          normalizeBoards();
          saveTasks();
          renderAll();
          closeSettingsModal();
          showToast(`Imported ${tasks.length} tasks!`, 'success', { action: UNDO_ACTION });
        } else {
          showToast('Invalid backup file format.', 'danger');
        }
      } catch (err) {
        showToast('Failed to parse JSON file.', 'danger');
      }
    };
    reader.readAsText(file);
  }

  async function loadDemoData() {
    if (await askConfirm({ title: 'Load demo data', message: 'Replace tasks on this board with the demo dataset?', okLabel: 'Replace' })) {
      pushUndo();
      const stamp = Date.now();
      const demo = JSON.parse(JSON.stringify(INITIAL_DEMO_TASKS)).map(t => ({ ...t, id: `${t.id}-${stamp}`, boardId: activeBoardId }));
      tasks = tasks.filter(t => t.boardId !== activeBoardId).concat(demo);
      saveTasks();
      renderAll();
      closeSettingsModal();
      showToast('Demo tasks loaded!', 'info', { action: UNDO_ACTION });
    }
  }

  async function clearAllData() {
    if (await askConfirm({ title: 'Clear board', message: 'Permanently clear all tasks on this board?', okLabel: 'Clear all', danger: true })) {
      pushUndo();
      tasks = tasks.filter(t => t.boardId !== activeBoardId);
      if (timer && !tasks.some(t => t.id === timer.taskId)) stopTimer();
      saveTasks();
      renderAll();
      closeSettingsModal();
      showToast('Board cleared.', 'danger', { action: UNDO_ACTION });
    }
  }

  // --- View Switcher ---
  function switchView(newView) {
    currentView = newView;

    // Tab buttons
    ['kanban', 'list', 'analytics', 'timer'].forEach(view => {
      const tab = document.getElementById(`tab-${view}`);
      const section = document.getElementById(`view-${view}`);
      if (tab) {
        tab.classList.toggle('active', view === newView);
        tab.setAttribute('aria-selected', (view === newView).toString());
      }
      if (section) {
        section.classList.toggle('hidden', view !== newView);
      }
    });

    renderAll();
    renderTimer();
  }

  // --- Global Event Listeners & Binding ---
  function initEvents() {
    // Top view switcher tabs
    document.getElementById('tab-kanban').addEventListener('click', () => switchView('kanban'));
    document.getElementById('tab-list').addEventListener('click', () => switchView('list'));
    document.getElementById('tab-analytics').addEventListener('click', () => switchView('analytics'));
    document.getElementById('tab-timer').addEventListener('click', () => switchView('timer'));

    // Theme & Sound
    document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('btn-sound-toggle').addEventListener('click', toggleSound);

    // Settings & Modal openers
    document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);
    document.getElementById('footer-btn-shortcuts').addEventListener('click', openSettingsModal);
    document.getElementById('footer-btn-export').addEventListener('click', openSettingsModal);
    document.getElementById('btn-close-settings-modal').addEventListener('click', closeSettingsModal);

    // Create task buttons
    document.getElementById('btn-open-create-task').addEventListener('click', () => openCreateTaskModal('todo'));
    document.getElementById('btn-close-task-modal').addEventListener('click', closeTaskModal);
    document.getElementById('btn-cancel-task-form').addEventListener('click', closeTaskModal);

    initColumnEvents();

    // Subtask add in modal
    const btnAddSubtask = document.getElementById('btn-add-subtask-row');
    if (btnAddSubtask) btnAddSubtask.addEventListener('click', addSubtaskToModal);
    if (newSubtaskInput) {
      newSubtaskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addSubtaskToModal();
        }
      });
    }

    // Inline Quick Add Bar
    const inlineInput = document.getElementById('inline-quick-add-input');
    const inlineBtn = document.getElementById('inline-quick-add-btn');
    function handleInlineAdd() {
      if (!inlineInput) return;
      const text = inlineInput.value.trim();
      if (text) {
        quickAddTask(text, 'todo');
        inlineInput.value = '';
      }
    }
    if (inlineBtn) inlineBtn.addEventListener('click', handleInlineAdd);
    if (inlineInput) {
      inlineInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleInlineAdd();
      });
    }

    // Global Search
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderAll();
        renderGlobalResults();
      });
      searchInput.addEventListener('focus', renderGlobalResults);
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { hideGlobalResults(); }
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-box-wrapper')) hideGlobalResults();
      });
      initGlobalSearch();
    }

    // Tag filter pills (delegated: pills are generated from the category list)
    const tagGroup = document.getElementById('tag-filter-group');
    if (tagGroup) {
      tagGroup.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        activeTagFilter = pill.getAttribute('data-filter') || 'all';
        renderAll();
      });
    }

    // Category add / remove in task modal
    const catSelect = document.getElementById('form-task-category');
    const catAddRow = document.getElementById('cat-add-row');
    const catInput = document.getElementById('cat-new-input');
    const saveNewCategory = () => {
      const added = addCategory(catInput.value);
      if (!added) return;
      fillCategorySelect(added);
      catInput.value = '';
      catAddRow.classList.add('hidden');
      renderAll();
    };
    document.getElementById('btn-cat-add').addEventListener('click', () => {
      catAddRow.classList.toggle('hidden');
      if (!catAddRow.classList.contains('hidden')) catInput.focus();
    });
    document.getElementById('cat-new-save').addEventListener('click', saveNewCategory);
    catInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveNewCategory(); }
    });
    document.getElementById('btn-cat-remove').addEventListener('click', async () => {
      const name = catSelect.value;
      if (!name) { showToast('Select a category to remove', 'info'); return; }
      const used = tasks.filter(t => t.category === name).length;
      const msg = used ? `Remove "${name}"? ${used} task(s) will become uncategorized.` : `Remove "${name}"?`;
      if (!(await askConfirm({ title: 'Remove category', message: msg, okLabel: 'Remove', danger: true }))) return;
      removeCategory(name);
      fillCategorySelect('');
      renderAll();
    });

    // Priority filter dropdown
    const prioritySelect = document.getElementById('priority-filter-select');
    if (prioritySelect) {
      prioritySelect.addEventListener('change', (e) => {
        activePriorityFilter = e.target.value;
        renderAll();
      });
    }

    // Sort dropdown
    const sortSelect = document.getElementById('sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        sortBy = e.target.value;
        renderAll();
      });
    }

    // Reset filters button
    const clearFiltersBtn = document.getElementById('btn-clear-filters');
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', () => {
        activeTagFilter = 'all';
        activePriorityFilter = 'all';
        todayOnly = false;
        const todayBtn = document.getElementById('btn-today-filter');
        if (todayBtn) todayBtn.classList.remove('active');
        searchQuery = '';
        if (searchInput) searchInput.value = '';
        if (prioritySelect) prioritySelect.value = 'all';
        if (tagGroup) {
          tagGroup.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
          const allPill = document.getElementById('pill-all');
          if (allPill) allPill.classList.add('active');
        }
        renderAll();
        showToast('Filters reset', 'info');
      });
    }

    // Settings actions
    document.getElementById('btn-export-json').addEventListener('click', exportJSONBackup);
    document.getElementById('import-file-input').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importJSONBackup(e.target.files[0]);
      }
    });
    document.getElementById('btn-load-demo-data').addEventListener('click', loadDemoData);
    document.getElementById('btn-clear-all-data').addEventListener('click', clearAllData);

    // Overlay backdrop clicks
    [taskModal, settingsModal].forEach(modal => {
      if (modal) {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            modal.classList.add('hidden');
          }
        });
      }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // If modal is open, Esc closes it
      if (e.key === 'Escape') {
        if (!document.getElementById('help-overlay').classList.contains('hidden')) { toggleHelp(false); return; }
        if (focusOpen) { closeFocus(); return; }
        if (!taskModal.classList.contains('hidden')) {
          closeTaskModal();
          return;
        }
        if (!settingsModal.classList.contains('hidden')) {
          closeSettingsModal();
          return;
        }
      }

      // Avoid shortcuts when typing inside form inputs
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      // Global shortcuts
      if (e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        if (searchInput) searchInput.focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openCreateTaskModal('todo');
      } else if (e.key === ' ' && !(document.activeElement && /^(button|a)$/i.test(document.activeElement.tagName))) {
        e.preventDefault();
        if (timer) toggleTimer();
        else { const c = focusCandidates()[0]; if (c) startTimer(c.id); else showToast('Add a task or pin one to Today first', 'info'); }
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
        focusOpen ? closeFocus() : openFocus();
      } else if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey) {
        setTodayOnly(!todayOnly);
      } else if ((e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) || e.key.toLowerCase() === 'u') {
        e.preventDefault();
        undo();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        openReview();
      } else if (e.key === '[' || e.key === ']') {
        cycleBoard(e.key === ']' ? 1 : -1);
      } else if (e.key === '?') {
        toggleHelp();
      } else if (e.key === '1') {
        switchView('kanban');
      } else if (e.key === '2') {
        switchView('list');
      } else if (e.key === '3') {
        switchView('analytics');
      } else if (e.key === '4') {
        switchView('timer');
      }
    });

    // Setup Drag & Drop
    setupDragAndDrop();
  }

  // ==========================================================================
  // Undo
  // ==========================================================================
  const undoStack = [];
  const UNDO_ACTION = { label: 'Undo', fn: () => undo() };

  function pushUndo() {
    undoStack.push(JSON.stringify({ tasks, categories, boards, activeBoardId }));
    if (undoStack.length > 30) undoStack.shift();
  }

  function undo() {
    const snap = undoStack.pop();
    if (!snap) { showToast('Nothing to undo', 'info'); return; }
    const data = JSON.parse(snap);
    // Keep tracked time: undo should never erase focus minutes
    const spent = new Map(tasks.map(t => [t.id, t.timeSpent || 0]));
    data.tasks.forEach(t => { if (spent.has(t.id)) t.timeSpent = spent.get(t.id); });
    tasks = data.tasks;
    categories = data.categories;
    if (data.boards) { boards = data.boards; activeBoardId = data.activeBoardId; }
    normalizeBoards();
    saveCategories();
    saveTasks();
    if (timer && !tasks.some(t => t.id === timer.taskId)) stopTimer();
    renderAll();
    showToast('Undone', 'info');
  }

  // ==========================================================================
  // Recurring tasks
  // ==========================================================================
  function toISODate(d) {
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function stepDate(d, rec) {
    if (rec === 'weekly') d.setDate(d.getDate() + 7);
    else if (rec === 'monthly') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + 1);
  }

  function nextDueDate(dateStr, rec) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date(today);
    stepDate(d, rec);
    let guard = 0;
    while (d < today && guard++ < 400) stepDate(d, rec);
    return toISODate(d);
  }

  function spawnRecurrence(task) {
    if (!task.recurrence) return;
    const next = JSON.parse(JSON.stringify(task));
    next.id = 'task-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    next.status = 'todo';
    next.dueDate = nextDueDate(task.dueDate, task.recurrence);
    next.subtasks = (task.subtasks || []).map(st => ({ ...st, completed: false }));
    next.timeSpent = 0;
    next.today = false;
    next.createdAt = Date.now();
    task.recurrence = ''; // the finished copy stops repeating; the new one carries it on
    tasks.unshift(next);
    showToast(`Next "${task.title}" scheduled for ${next.dueDate}`, 'info');
  }

  // ==========================================================================
  // Focus timer (Pomodoro)
  // ==========================================================================
  const STORAGE_KEY_TIMER = 'taskflow_pro_timer';
  const STORAGE_KEY_TIMELOG = 'taskflow_pro_timelog';
  let timer = null; // { taskId, running, elapsed, lastTick } : open-ended stopwatch
  let timeLog = {};
  let persistCounter = 0;
  let timerViewTaskId = null;
  const baseTitle = document.title;

  function timerIsOn(taskId) {
    return !!(timer && timer.taskId === taskId && timer.running);
  }

  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function fmtDuration(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec > 0 ? '<1m' : '0m';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  function loadTimerState() {
    try { timeLog = JSON.parse(localStorage.getItem(STORAGE_KEY_TIMELOG)) || {}; } catch (e) { timeLog = {}; }
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_TIMER));
      if (raw && typeof raw.elapsed === 'number' && tasks.some(t => t.id === raw.taskId)) timer = raw;
    } catch (e) { timer = null; }
    if (timer && timer.running) tickTimer();
  }

  function persistTimer() {
    try {
      if (timer) localStorage.setItem(STORAGE_KEY_TIMER, JSON.stringify(timer));
      else localStorage.removeItem(STORAGE_KEY_TIMER);
    } catch (e) { /* ignore */ }
  }

  function saveTimeLog() {
    try { localStorage.setItem(STORAGE_KEY_TIMELOG, JSON.stringify(timeLog)); } catch (e) { /* ignore */ }
  }

  function persistTimeData() {
    try { localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks)); } catch (e) { /* ignore */ }
    saveTimeLog();
  }

  function addFocusTime(taskId, sec) {
    const t = tasks.find(x => x.id === taskId);
    if (t) t.timeSpent = (t.timeSpent || 0) + sec;
    const key = toISODate(new Date());
    timeLog[key] = (timeLog[key] || 0) + sec;
  }

  // Manually set a task's total time; today's log absorbs the difference
  function adjustTaskTime(task, newSec) {
    newSec = Math.max(0, Math.round(newSec));
    const delta = newSec - (task.timeSpent || 0);
    task.timeSpent = newSec;
    const key = toISODate(new Date());
    timeLog[key] = Math.max(0, (timeLog[key] || 0) + delta);
    saveTimeLog();
  }

  function startTimer(taskId) {
    const t = tasks.find(x => x.id === taskId);
    if (!t) return;
    if (timer && timer.taskId === taskId) {
      if (!timer.running) toggleTimer();
      return;
    }
    if (timer) { tickTimer(); persistTimeData(); }
    timer = { taskId, running: true, elapsed: 0, lastTick: Date.now() };
    timerViewTaskId = taskId;
    persistTimer();
    if (t.status === 'todo' && boardColumns().some(c => c.id === 'inprogress')) { t.status = 'inprogress'; saveTasks(); }
    renderAll();
    renderTimer();
    showToast(`Tracking: ${t.title}`, 'info');
  }

  function toggleTimer() {
    if (!timer) return;
    if (timer.running) { tickTimer(); timer.running = false; persistTimeData(); }
    else { timer.running = true; timer.lastTick = Date.now(); }
    persistTimer();
    renderAll();
    renderTimer();
  }

  function stopTimer() {
    if (!timer) return;
    tickTimer();
    const logged = timer.elapsed;
    persistTimeData();
    timer = null;
    persistTimer();
    renderAll();
    renderTimer();
    showToast(`Logged ${fmtDuration(logged)}`, 'success');
  }

  function tickTimer() {
    if (!timer || !timer.running) return;
    const now = Date.now();
    const dt = (now - timer.lastTick) / 1000;
    timer.lastTick = now;
    if (dt <= 0) return;
    timer.elapsed += dt;
    addFocusTime(timer.taskId, dt);
    persistTimer();
    if (++persistCounter % 10 === 0) persistTimeData();
    renderTimer();
  }

  function renderTimer() {
    const bar = document.getElementById('timer-bar');
    if (!bar) return;
    const t = timer ? tasks.find(x => x.id === timer.taskId) : null;
    if (!timer) {
      bar.classList.add('hidden');
    } else {
      bar.classList.toggle('hidden', currentView === 'timer');
      document.getElementById('timer-mode').textContent = timer.running ? 'Tracking' : 'Paused';
      document.getElementById('timer-task').textContent = t ? t.title : '';
      document.getElementById('timer-time').textContent = fmtClock(timer.elapsed);
      document.getElementById('timer-toggle').textContent = timer.running ? 'Pause' : 'Resume';
      if (t) {
        document.querySelectorAll(`.card-time[data-id="${t.id}"]`).forEach(el => {
          el.hidden = false;
          el.textContent = fmtDuration(t.timeSpent || 0);
        });
      }
    }
    updateTabBadge();
    if (currentView === 'timer') updateTimerViewLive();
    if (focusOpen) renderFocus();
  }

  // --- Dedicated Timer view ---
  function timerViewCandidates() {
    return boardTasks().filter(t => t.status !== 'done');
  }

  function renderTimerView() {
    const sel = document.getElementById('tv-task-select');
    const listEl = document.getElementById('tv-task-list');
    if (!sel || !listEl) return;

    const open = timerViewCandidates();
    if (!open.some(t => t.id === timerViewTaskId)) timerViewTaskId = timer ? timer.taskId : (open[0] ? open[0].id : null);
    const opts = open.slice();
    if (timer && !opts.some(t => t.id === timer.taskId)) {
      const cur = tasks.find(t => t.id === timer.taskId);
      if (cur) opts.unshift(cur);
    }
    sel.innerHTML = opts.length
      ? opts.map(t => `<option value="${t.id}">${escapeHtml(t.title)}</option>`).join('')
      : '<option value="">No open tasks</option>';
    if (timerViewTaskId) sel.value = timerViewTaskId;

    const rows = boardTasks()
      .filter(t => t.status !== 'done' || t.timeSpent > 0)
      .sort((a, b) => (timerIsOn(b.id) - timerIsOn(a.id)) || ((b.timeSpent || 0) - (a.timeSpent || 0)));
    listEl.innerHTML = rows.length ? rows.map(t => {
      const on = timerIsOn(t.id);
      const sec = t.timeSpent || 0;
      return `
        <div class="tv-row ${on ? 'tracking' : ''}" data-id="${t.id}">
          <div class="tv-row-main">
            <span class="tv-row-title ${t.status === 'done' ? 'completed-title' : ''}">${escapeHtml(t.title)}</span>
            ${t.category ? `<span class="category-tag">${escapeHtml(t.category)}</span>` : ''}
          </div>
          <span class="tv-time" data-id="${t.id}">${fmtDuration(sec)}</span>
          <span class="tv-editor">
            <input type="number" class="form-input tv-h" min="0" value="${Math.floor(sec / 3600)}" aria-label="Hours"><span>h</span>
            <input type="number" class="form-input tv-m" min="0" max="59" value="${Math.floor((sec % 3600) / 60)}" aria-label="Minutes"><span>m</span>
            <button type="button" class="timer-btn primary tv-save">Save</button>
            <button type="button" class="timer-btn tv-cancel">Cancel</button>
          </span>
          <span class="tv-row-actions">
            <button type="button" class="action-icon-btn tv-play ${on ? 'active' : ''}" title="${on ? 'Pause' : 'Start'}">${on ? '&#10074;&#10074;' : '&#9654;'}</button>
            <button type="button" class="timer-btn tv-edit">Edit time</button>
          </span>
        </div>`;
    }).join('') : '<div class="empty-col-message">No tasks yet.</div>';
    updateTimerViewLive();
  }

  function updateTimerViewLive() {
    const clock = document.getElementById('tv-clock');
    if (!clock) return;
    const sel = document.getElementById('tv-task-select');
    const toggle = document.getElementById('tv-toggle');
    const stop = document.getElementById('tv-stop');
    const status = document.getElementById('tv-status');
    const chosen = sel.value;
    const same = timer && timer.taskId === chosen;

    clock.textContent = timer ? fmtClock(timer.elapsed) : '00:00';
    clock.classList.toggle('running', !!(timer && timer.running));
    const cur = timer ? tasks.find(t => t.id === timer.taskId) : null;
    status.textContent = timer ? `${timer.running ? 'Tracking' : 'Paused'}: ${cur ? cur.title : ''}` : 'Ready when you are';
    toggle.textContent = same ? (timer.running ? 'Pause' : 'Resume') : (timer ? 'Switch to this task' : 'Start');
    toggle.disabled = !chosen;
    stop.disabled = !timer;
    document.getElementById('tv-today').textContent =
      `Today: ${fmtDuration(timeLog[toISODate(new Date())] || 0)} tracked`;

    document.querySelectorAll('#tv-task-list .tv-time').forEach(el => {
      const t = tasks.find(x => x.id === el.dataset.id);
      if (t) el.textContent = fmtDuration(t.timeSpent || 0);
    });
  }

  function initTimerViewEvents() {
    const sel = document.getElementById('tv-task-select');
    sel.addEventListener('change', () => { timerViewTaskId = sel.value; updateTimerViewLive(); });
    document.getElementById('tv-toggle').addEventListener('click', () => {
      if (!sel.value) return;
      if (timer && timer.taskId === sel.value) toggleTimer();
      else startTimer(sel.value);
    });
    document.getElementById('tv-stop').addEventListener('click', stopTimer);

    const list = document.getElementById('tv-task-list');
    const saveRow = (row) => {
      const task = tasks.find(t => t.id === row.dataset.id);
      if (!task) return;
      const h = Math.max(0, parseInt(row.querySelector('.tv-h').value, 10) || 0);
      const m = Math.min(59, Math.max(0, parseInt(row.querySelector('.tv-m').value, 10) || 0));
      adjustTaskTime(task, h * 3600 + m * 60);
      saveTasks();
      renderAll();
      showToast('Time updated', 'success');
    };
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.tv-row');
      if (!row) return;
      const id = row.dataset.id;
      if (e.target.closest('.tv-play')) {
        if (timer && timer.taskId === id) toggleTimer(); else startTimer(id);
      } else if (e.target.closest('.tv-edit')) {
        const task = tasks.find(t => t.id === id);
        const sec = (task && task.timeSpent) || 0;
        row.querySelector('.tv-h').value = Math.floor(sec / 3600);
        row.querySelector('.tv-m').value = Math.floor((sec % 3600) / 60);
        row.classList.add('editing');
        row.querySelector('.tv-h').focus();
      } else if (e.target.closest('.tv-save')) {
        saveRow(row);
      } else if (e.target.closest('.tv-cancel')) {
        row.classList.remove('editing');
      }
    });
    list.addEventListener('keydown', (e) => {
      const row = e.target.closest('.tv-row');
      if (!row || !row.classList.contains('editing')) return;
      if (e.key === 'Enter') { e.preventDefault(); saveRow(row); }
      else if (e.key === 'Escape') { e.stopPropagation(); row.classList.remove('editing'); }
    });
  }

  function extraActionButtons(task) {
    const starOn = !!task.today;
    const on = timerIsOn(task.id);
    return `
      <button class="action-icon-btn btn-star ${starOn ? 'active' : ''}" data-id="${task.id}" title="${starOn ? 'Unpin from Today' : 'Pin to Today'}" aria-label="Pin to Today" aria-pressed="${starOn}">${starOn ? '&#9733;' : '&#9734;'}</button>
      <button class="action-icon-btn btn-timer ${on ? 'active' : ''}" data-id="${task.id}" title="${on ? 'Pause focus timer' : 'Start focus timer'}" aria-label="Focus timer">${on ? '&#10074;&#10074;' : '&#9654;'}</button>`;
  }

  function toggleToday(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    if (!task.today) {
      const count = boardTasks().filter(t => t.today && t.status !== 'done').length;
      if (count >= 3) { showToast('Max 3 tasks for Today. Unpin one first.', 'info'); return; }
    }
    task.today = !task.today;
    saveTasks();
    renderAll();
  }

  function attachExtraListeners(rootSel) {
    const root = document.querySelector(rootSel);
    if (!root) return;
    root.querySelectorAll('.btn-star').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); toggleToday(btn.getAttribute('data-id')); });
    });
    root.querySelectorAll('.btn-timer').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        if (timer && timer.taskId === id) toggleTimer();
        else startTimer(id);
      });
    });
  }

  // ==========================================================================
  // Today filter, Focus mode, Help
  // ==========================================================================
  let focusOpen = false;
  let focusIdx = 0;

  function setTodayOnly(on) {
    todayOnly = on;
    const btn = document.getElementById('btn-today-filter');
    if (btn) btn.classList.toggle('active', on);
    renderAll();
  }

  function focusCandidates() {
    const open = boardTasks().filter(t => t.status !== 'done');
    const pinned = open.filter(t => t.today);
    if (pinned.length) return pinned;
    return open.filter(t => t.status === 'inprogress').concat(open.filter(t => t.status === 'todo'));
  }

  function openFocus() {
    const list = focusCandidates();
    const idx = timer ? list.findIndex(t => t.id === timer.taskId) : -1;
    focusIdx = idx >= 0 ? idx : 0;
    focusOpen = true;
    document.getElementById('focus-overlay').classList.remove('hidden');
    renderFocus();
  }

  function closeFocus() {
    focusOpen = false;
    document.getElementById('focus-overlay').classList.add('hidden');
  }

  function renderFocus() {
    const list = focusCandidates();
    const titleEl = document.getElementById('focus-title');
    const subsEl = document.getElementById('focus-subtasks');
    const toggleBtn = document.getElementById('focus-toggle');
    const doneBtn = document.getElementById('focus-done');
    if (!list.length) {
      titleEl.textContent = 'Nothing to focus on';
      document.getElementById('focus-meta').textContent = 'Add a task, or pin up to 3 to Today.';
      document.getElementById('focus-time').textContent = fmtClock(0);
      document.getElementById('focus-count').textContent = '';
      subsEl.innerHTML = '';
      toggleBtn.disabled = doneBtn.disabled = true;
      return;
    }
    toggleBtn.disabled = doneBtn.disabled = false;
    if (focusIdx >= list.length) focusIdx = list.length - 1;
    if (focusIdx < 0) focusIdx = 0;
    const task = list[focusIdx];
    const mine = timer && timer.taskId === task.id;

    document.getElementById('focus-meta').textContent =
      [task.category, task.priority, task.timeSpent ? `${fmtDuration(task.timeSpent)} spent` : ''].filter(Boolean).join(' · ');
    titleEl.textContent = task.title;
    document.getElementById('focus-time').textContent = fmtClock(mine ? timer.elapsed : 0);
    toggleBtn.textContent = mine ? (timer.running ? 'Pause' : 'Resume') : 'Start focus';
    document.getElementById('focus-count').textContent = `${focusIdx + 1} / ${list.length}`;
    subsEl.dataset.id = task.id;
    const sig = task.id + JSON.stringify((task.subtasks || []).map(s => [s.text, s.completed]));
    if (subsEl.dataset.sig !== sig) {
      subsEl.dataset.sig = sig;
      subsEl.innerHTML = (task.subtasks || []).map((st, i) => `
        <li class="${st.completed ? 'done' : ''}"><label>
          <input type="checkbox" data-idx="${i}" ${st.completed ? 'checked' : ''}>
          <span>${escapeHtml(st.text)}</span></label></li>`).join('');
    }
  }

  function toggleHelp(force) {
    const el = document.getElementById('help-overlay');
    const show = force === undefined ? el.classList.contains('hidden') : force;
    el.classList.toggle('hidden', !show);
  }

  function initFeatureEvents() {
    document.getElementById('btn-today-filter').addEventListener('click', () => setTodayOnly(!todayOnly));
    document.getElementById('btn-focus-mode').addEventListener('click', openFocus);
    document.getElementById('focus-close').addEventListener('click', closeFocus);
    document.getElementById('timer-toggle').addEventListener('click', toggleTimer);
    document.getElementById('timer-stop').addEventListener('click', stopTimer);
    document.getElementById('help-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'help-overlay') toggleHelp(false);
    });

    document.getElementById('focus-prev').addEventListener('click', () => { focusIdx--; const n = focusCandidates().length; if (focusIdx < 0) focusIdx = n - 1; renderFocus(); });
    document.getElementById('focus-next').addEventListener('click', () => { focusIdx++; if (focusIdx >= focusCandidates().length) focusIdx = 0; renderFocus(); });
    document.getElementById('focus-toggle').addEventListener('click', () => {
      const task = focusCandidates()[focusIdx];
      if (!task) return;
      if (timer && timer.taskId === task.id) toggleTimer();
      else startTimer(task.id);
    });
    document.getElementById('focus-done').addEventListener('click', () => {
      const task = focusCandidates()[focusIdx];
      if (!task) return;
      if (timer && timer.taskId === task.id) stopTimer();
      toggleTaskCompletion(task.id);
      renderFocus();
    });
    document.getElementById('focus-subtasks').addEventListener('change', (e) => {
      const task = tasks.find(t => t.id === e.currentTarget.dataset.id);
      const st = task && task.subtasks[Number(e.target.dataset.idx)];
      if (!st) return;
      st.completed = e.target.checked;
      saveTasks();
      renderAll();
      renderFocus();
    });
  }

  // ==========================================================================
  // Focus time report (Analytics)
  // ==========================================================================
  function renderFocusReport() {
    const wrap = document.getElementById('focus-week-bars');
    if (!wrap) return;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), sec: timeLog[toISODate(d)] || 0 });
    }
    const max = Math.max(...days.map(d => d.sec), 1);
    const total = days.reduce((a, d) => a + d.sec, 0);
    document.getElementById('focus-week-total').textContent = total ? `· ${fmtDuration(total)}` : '';
    wrap.innerHTML = days.map(d => `
      <div class="focus-week-row">
        <span class="focus-week-day">${d.label}</span>
        <div class="focus-week-track"><div class="focus-week-fill" style="width:${Math.round(d.sec / max * 100)}%"></div></div>
        <span class="focus-week-val">${d.sec ? fmtDuration(d.sec) : '—'}</span>
      </div>`).join('');
  }

  // ==========================================================================
  // Card colors (Settings)
  // ==========================================================================
  function applyCardColors() {
    const root = document.documentElement;
    const mine = cardColors[activeTheme] || {};
    Object.keys(CARD_COLOR_VARS).forEach(k => {
      if (mine[k]) root.style.setProperty(CARD_COLOR_VARS[k], mine[k]);
      else root.style.removeProperty(CARD_COLOR_VARS[k]);
    });
    refreshCardColorInputs();
  }

  function cssColorToHex(value) {
    const m = value.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return '#888888';
    return '#' + m.slice(0, 3).map(n => Math.round(Number(n)).toString(16).padStart(2, '0')).join('');
  }

  function refreshCardColorInputs() {
    const note = document.getElementById('cc-theme-note');
    if (!note) return;
    note.textContent = `\u00b7 ${activeTheme === 'dark' ? 'Dark' : 'Light'} theme`;
    const mine = cardColors[activeTheme] || {};
    Object.keys(CARD_COLOR_VARS).forEach(k => {
      const input = document.getElementById('cc-' + k);
      if (!input) return;
      if (mine[k]) { input.value = mine[k]; return; }
      const probe = document.createElement('span');
      probe.style.color = `var(${CARD_COLOR_DEFAULT_TOKEN[k]})`;
      probe.style.display = 'none';
      document.body.appendChild(probe);
      input.value = cssColorToHex(getComputedStyle(probe).color);
      probe.remove();
    });
  }

  function saveCardColors() {
    try { localStorage.setItem(STORAGE_KEY_CARDCOLORS, JSON.stringify(cardColors)); } catch (e) { /* ignore */ }
  }

  function initCardColorEvents() {
    document.querySelectorAll('.cc-input').forEach(input => {
      input.addEventListener('input', () => {
        cardColors[activeTheme][input.dataset.key] = input.value;
        saveCardColors();
        applyCardColors();
      });
    });
    document.querySelectorAll('.cc-reset').forEach(btn => {
      btn.addEventListener('click', () => {
        delete cardColors[activeTheme][btn.dataset.key];
        saveCardColors();
        applyCardColors();
      });
    });
    document.getElementById('cc-reset-all').addEventListener('click', () => {
      cardColors[activeTheme] = {};
      saveCardColors();
      applyCardColors();
      showToast('Card colors reset', 'info');
    });
  }

  // ==========================================================================
  // Boards
  // ==========================================================================
  function boardTasks() {
    return tasks.filter(t => t.boardId === activeBoardId);
  }

  function saveBoards() {
    try {
      localStorage.setItem(STORAGE_KEY_BOARDS, JSON.stringify(boards));
      localStorage.setItem(STORAGE_KEY_ACTIVE_BOARD, activeBoardId);
    } catch (e) { /* ignore */ }
  }

  function normalizeBoards() {
    if (!boards.length) boards = [{ id: 'board-main', name: 'Main' }];
    boards.forEach(b => {
      if (!Array.isArray(b.columns) || !b.columns.length) b.columns = cloneDefaultColumns();
      if (!b.columns.some(c => c.id === 'todo')) b.columns.unshift({ id: 'todo', name: 'To Do' });
      if (!b.columns.some(c => c.id === 'done')) b.columns.push({ id: 'done', name: 'Done' });
    });
    if (!boards.some(b => b.id === activeBoardId)) activeBoardId = boards[0].id;
    tasks.forEach(t => {
      if (!t.boardId || !boards.some(b => b.id === t.boardId)) t.boardId = boards[0].id;
    });
    saveBoards();
  }

  function renderBoardStrip() {
    const strip = document.getElementById('board-strip');
    if (!strip) return;
    const counts = {};
    tasks.forEach(t => { if (t.status !== 'done') counts[t.boardId] = (counts[t.boardId] || 0) + 1; });
    strip.innerHTML =
      boards.map(b => `
        <button type="button" class="board-chip ${b.id === activeBoardId ? 'active' : ''}" data-board="${escapeHtml(b.id)}" aria-pressed="${b.id === activeBoardId}">
          ${escapeHtml(b.name)}<span class="board-count">${counts[b.id] || 0}</span>
        </button>`).join('') +
      `<button type="button" class="board-chip add" id="board-add" title="New board">+ Board</button>
       <span class="board-spacer"></span>
 <button type="button" class="board-tool" id="board-review" title="Weekly review (R)">Review</button>
       <button type="button" class="board-tool" id="board-add-col" title="Add a column to this board">+ Column</button>
       <button type="button" class="board-tool" id="board-rename">Rename</button>
       <button type="button" class="board-tool danger" id="board-delete">Delete</button>`;
  }

  function switchBoard(id) {
    if (!boards.some(b => b.id === id) || id === activeBoardId) return;
    activeBoardId = id;
    saveBoards();
    renderAll();
  }

  function cleanBoardName(raw, exceptId) {
    const name = (raw || '').trim().slice(0, 24);
    if (!name) return null;
    if (boards.some(b => b.id !== exceptId && b.name.toLowerCase() === name.toLowerCase())) {
      showToast(`A board named "${name}" already exists`, 'info');
      return null;
    }
    return name;
  }

  async function addBoard() {
    const name = cleanBoardName(await askText({ title: 'New board', message: 'Name your board (e.g. Work, Personal).', placeholder: 'Board name', okLabel: 'Create board' }));
    if (!name) return;
    const board = { id: 'board-' + Date.now(), name, columns: cloneDefaultColumns() };
    boards.push(board);
    activeBoardId = board.id;
    saveBoards();
    renderAll();
    showToast(`Board "${name}" created`, 'success');
  }

  async function renameBoard() {
    const board = boards.find(b => b.id === activeBoardId);
    if (!board) return;
    const name = cleanBoardName(await askText({ title: 'Rename board', value: board.name, placeholder: 'Board name', okLabel: 'Save' }), board.id);
    if (!name) return;
    board.name = name;
    saveBoards();
    renderAll();
  }

  async function deleteBoard() {
    if (boards.length < 2) { showToast('You need at least one board', 'info'); return; }
    const board = boards.find(b => b.id === activeBoardId);
    const count = boardTasks().length;
    if (!(await askConfirm({ title: 'Delete board', message: `Delete board "${board.name}" and its ${count} task(s)?`, okLabel: 'Delete', danger: true }))) return;
    pushUndo();
    tasks = tasks.filter(t => t.boardId !== board.id);
    boards = boards.filter(b => b.id !== board.id);
    if (timer && !tasks.some(t => t.id === timer.taskId)) stopTimer();
    activeBoardId = boards[0].id;
    saveBoards();
    saveTasks();
    renderAll();
    showToast(`Deleted board "${board.name}"`, 'danger', { action: UNDO_ACTION });
  }

  function cycleBoard(step) {
    const i = boards.findIndex(b => b.id === activeBoardId);
    switchBoard(boards[(i + step + boards.length) % boards.length].id);
  }

  function initBoardEvents() {
    document.getElementById('board-strip').addEventListener('click', (e) => {
      const chip = e.target.closest('.board-chip[data-board]');
      if (chip) return switchBoard(chip.dataset.board);
      if (e.target.closest('#board-add')) return addBoard();
      if (e.target.closest('#board-review')) return openReview();
      if (e.target.closest('#board-add-col')) return addColumn();
      if (e.target.closest('#board-rename')) return renameBoard();
      if (e.target.closest('#board-delete')) return deleteBoard();
    });
  }

  // ==========================================================================
  // Backup reminders / weekly auto-backup
  // ==========================================================================
  const BACKUP_INTERVAL_MS = 7 * 24 * 3600 * 1000;

  function loadBackupMeta() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_BACKUP));
      if (raw && typeof raw === 'object') backupMeta = { ...backupMeta, ...raw };
    } catch (e) { /* defaults */ }
    if (!backupMeta.since) { backupMeta.since = Date.now(); saveBackupMeta(); }
  }

  function saveBackupMeta() {
    try { localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(backupMeta)); } catch (e) { /* ignore */ }
  }

  function backupIsStale() {
    return Date.now() - (backupMeta.last || backupMeta.since) > BACKUP_INTERVAL_MS;
  }

  function renderBackupUI() {
    const status = document.getElementById('backup-status');
    const toggle = document.getElementById('backup-auto-toggle');
    if (toggle) toggle.checked = !!backupMeta.auto;
    if (status) {
      if (!backupMeta.last) {
        status.textContent = 'Last backup: never';
      } else {
        const d = new Date(backupMeta.last);
        status.textContent = `Last backup: ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${backupMeta.kind || 'manual'})`;
      }
      status.classList.toggle('stale', backupIsStale());
    }
    const gear = document.getElementById('btn-open-settings');
    if (gear) {
      const need = backupIsStale();
      gear.classList.toggle('needs-backup', need);
      gear.title = need ? 'Backup overdue: open to download one' : 'Data Backup & Keyboard Shortcuts';
    }
  }

  function checkAutoBackup() {
    if (backupMeta.auto && tasks.length && backupIsStale()) downloadBackup(true);
    else renderBackupUI();
  }

  function initBackupEvents() {
    document.getElementById('backup-auto-toggle').addEventListener('change', (e) => {
      backupMeta.auto = e.target.checked;
      saveBackupMeta();
      renderBackupUI();
    });
  }

  // --- Initialize Application ---
  // ==========================================================================
  // Reminders, tab badge, weekly review, PWA
  // ==========================================================================
  const STORAGE_KEY_DUE_DISMISS = 'taskflow_pro_due_dismissed';
  const STORAGE_KEY_NOTIFY = 'taskflow_pro_notify';
  const STORAGE_KEY_NOTIFIED = 'taskflow_pro_notified_day';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  function goToTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    if (task.boardId !== activeBoardId) { activeBoardId = task.boardId; saveBoards(); }
    renderAll();
    openEditTaskModal(task.id);
  }

  // Open tasks (all boards) that are overdue or due today
  function dueSummary() {
    const today = toISODate(new Date());
    const open = tasks.filter(t => t.status !== 'done' && t.dueDate);
    return {
      overdue: open.filter(t => t.dueDate < today),
      today: open.filter(t => t.dueDate === today)
    };
  }

  function renderDueBanner() {
    const el = document.getElementById('due-banner');
    if (!el) return;
    const { overdue, today } = dueSummary();
    const total = overdue.length + today.length;
    if (!total || lsGet(STORAGE_KEY_DUE_DISMISS) === toISODate(new Date())) {
      el.classList.add('hidden');
      return;
    }
    const parts = [];
    if (overdue.length) parts.push(`<strong class="due-overdue">${overdue.length} overdue</strong>`);
    if (today.length) parts.push(`<strong>${today.length} due today</strong>`);
    const chips = overdue.concat(today).slice(0, 3).map(t =>
      `<button type="button" class="due-chip" data-id="${escapeHtml(t.id)}">${escapeHtml(t.title)}</button>`).join('');
    const more = total > 3 ? `<span class="due-more">+${total - 3} more</span>` : '';
    el.innerHTML = `<span class="due-text">&#9888; ${parts.join(' &middot; ')}</span><span class="due-chips">${chips}${more}</span>
      <button type="button" class="due-dismiss" aria-label="Dismiss for today" title="Dismiss for today">&times;</button>`;
    el.classList.remove('hidden');
  }

  function maybeNotifyDue() {
    if (lsGet(STORAGE_KEY_NOTIFY) !== '1') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const todayStr = toISODate(new Date());
    if (lsGet(STORAGE_KEY_NOTIFIED) === todayStr) return;
    const { overdue, today } = dueSummary();
    if (!overdue.length && !today.length) return;
    const bits = [];
    if (overdue.length) bits.push(`${overdue.length} overdue`);
    if (today.length) bits.push(`${today.length} due today`);
    try {
      new Notification('TaskFlow Pro', { body: `${bits.join(', ')}: ${overdue.concat(today)[0].title}${overdue.length + today.length > 1 ? ' and more' : ''}`, icon: 'icons/icon-192.png' });
      lsSet(STORAGE_KEY_NOTIFIED, todayStr);
    } catch (e) { /* ignore */ }
  }

  // --- Tab title + favicon badge ---
  let favKey = '';
  let favImg = null;

  function updateTabBadge() {
    const { overdue, today } = dueSummary();
    const n = overdue.length + today.length;
    const running = !!(timer && timer.running);
    let title = baseTitle;
    if (timer) title = `${running ? '⏱' : '⏸'} ${fmtClock(timer.elapsed)} — ${baseTitle}`;
    if (n) title = `(${n}) ${title}`;
    if (document.title !== title) document.title = title;
    drawFavicon(n, running);
  }

  function drawFavicon(n, running) {
    const key = n + '|' + running;
    if (key === favKey) return;
    favKey = key;
    const link = document.getElementById('app-favicon');
    if (!link) return;
    if (!n && !running) { link.href = 'icons/icon-64.png'; return; }
    const paint = (img) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, 64, 64);
      if (running) {
        g.fillStyle = '#22c55e'; g.strokeStyle = '#fff'; g.lineWidth = 4;
        g.beginPath(); g.arc(15, 49, 11, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      if (n) {
        g.fillStyle = '#ef4444'; g.strokeStyle = '#fff'; g.lineWidth = 3;
        g.beginPath(); g.arc(44, 20, 19, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(n > 9 ? '9+' : String(n), 44, 21);
      }
      try { link.href = c.toDataURL('image/png'); } catch (e) { link.href = 'icons/icon-64.png'; }
    };
    if (favImg && favImg.complete && favImg.naturalWidth) paint(favImg);
    else {
      favImg = new Image();
      favImg.onload = () => paint(favImg);
      favImg.src = 'icons/icon-64.png';
    }
  }

  // --- Weekly review ---
  function nextMonday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    return d;
  }

  function openReview() {
    if (document.querySelector('.tf-dialog-overlay')) return;
    const weekAgo = Date.now() - 7 * 86400000;
    const todayStr = toISODate(new Date());
    const mine = boardTasks();
    const doneWeek = mine.filter(t => t.status === 'done' && (t.doneAt || 0) >= weekAgo);
    let focusSec = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      focusSec += timeLog[toISODate(d)] || 0;
    }
    const open = mine.filter(t => t.status !== 'done');
    const overdue = open.filter(t => t.dueDate && t.dueDate < todayStr);
    const mon = nextMonday();
    const monLabel = mon.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const list = (arr, empty) => arr.length
      ? `<ul class="rv-list">${arr.slice(0, 5).map(t => `<li>${escapeHtml(t.title)}</li>`).join('')}${arr.length > 5 ? `<li class="rv-more">+${arr.length - 5} more</li>` : ''}</ul>`
      : `<p class="rv-empty">${empty}</p>`;

    const prevFocus = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'tf-dialog-overlay';
    wrap.innerHTML = `
      <div class="tf-dialog tf-review" role="dialog" aria-modal="true" aria-labelledby="rv-title">
        <h3 class="tf-dialog-title" id="rv-title">Weekly review <span class="rv-board">${escapeHtml(currentBoard().name)}</span></h3>
        <div class="rv-stats">
          <div><b>${doneWeek.length}</b><span>done in 7 days</span></div>
          <div><b>${fmtDuration(focusSec) || '0m'}</b><span>focus time</span></div>
          <div><b>${open.length}</b><span>still open</span></div>
          <div class="${overdue.length ? 'rv-warn' : ''}"><b>${overdue.length}</b><span>overdue</span></div>
        </div>
        <h4 class="rv-h">Finished</h4>${list(doneWeek, 'Nothing completed yet this week.')}
        <h4 class="rv-h">Carried over (overdue)</h4>${list(overdue, 'Nothing overdue. Nice.')}
        <div class="tf-dialog-actions">
          <button type="button" class="tf-btn tf-btn-ghost" data-act="close">Close</button>
          ${overdue.length ? `<button type="button" class="tf-btn tf-btn-primary" data-act="move">Move ${overdue.length} overdue to ${escapeHtml(monLabel)}</button>` : ''}
        </div>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));
    const first = wrap.querySelector('[data-act="move"]') || wrap.querySelector('[data-act="close"]');
    first.focus();

    const close = () => {
      document.removeEventListener('keydown', onKey, true);
      wrap.classList.remove('show');
      setTimeout(() => wrap.remove(), 160);
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) { /* ignore */ } }
    };
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') {
        const f = [...wrap.querySelectorAll('button')];
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      } else { e.stopPropagation(); }
    }
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'move') {
        pushUndo();
        const iso = toISODate(mon);
        overdue.forEach(t => { t.dueDate = iso; });
        saveTasks();
        renderAll();
        showToast(`Moved ${overdue.length} task(s) to ${monLabel}`, 'success', { action: UNDO_ACTION });
      }
      close();
    });
  }

  // --- Init: banner clicks, notifications, PWA ---
  let deferredInstall = null;

  function initReminders() {
    const banner = document.getElementById('due-banner');
    if (banner) {
      banner.addEventListener('click', (e) => {
        if (e.target.closest('.due-dismiss')) {
          lsSet(STORAGE_KEY_DUE_DISMISS, toISODate(new Date()));
          renderDueBanner();
          return;
        }
        const chip = e.target.closest('.due-chip');
        if (chip) goToTask(chip.getAttribute('data-id'));
      });
    }

    const toggle = document.getElementById('notify-toggle');
    if (toggle) {
      toggle.checked = lsGet(STORAGE_KEY_NOTIFY) === '1' && 'Notification' in window && Notification.permission === 'granted';
      toggle.addEventListener('change', async () => {
        if (!toggle.checked) { lsSet(STORAGE_KEY_NOTIFY, '0'); return; }
        if (!('Notification' in window)) { toggle.checked = false; showToast('Notifications are not supported in this browser', 'info'); return; }
        const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (perm === 'granted') {
          lsSet(STORAGE_KEY_NOTIFY, '1');
          lsSet(STORAGE_KEY_NOTIFIED, '');
          maybeNotifyDue();
          showToast('Due-date notifications on', 'success');
        } else {
          toggle.checked = false;
          lsSet(STORAGE_KEY_NOTIFY, '0');
          showToast('Notification permission was blocked', 'info');
        }
      });
    }
    maybeNotifyDue();
    setInterval(() => { maybeNotifyDue(); renderDueBanner(); }, 1800000);

    // PWA
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* ignore */ });
    }
    const installBtn = document.getElementById('btn-install-app');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstall = e;
      if (installBtn) installBtn.hidden = false;
    });
    window.addEventListener('appinstalled', () => { deferredInstall = null; if (installBtn) installBtn.hidden = true; });
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstall) return;
        deferredInstall.prompt();
        try { await deferredInstall.userChoice; } catch (e) { /* ignore */ }
        deferredInstall = null;
        installBtn.hidden = true;
      });
    }
  }

  function init() {
    loadInitialState();
    loadTimerState();
    initEvents();
    initFeatureEvents();
    initTimerViewEvents();
    initCardColorEvents();
    loadBackupMeta();
    initBoardEvents();
    initBackupEvents();
    applyCardColors();
    renderAll();
    renderTimer();
    checkAutoBackup();
    initReminders();
    setInterval(checkAutoBackup, 3600000);
    setInterval(tickTimer, 1000);
    document.addEventListener('visibilitychange', tickTimer);
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
