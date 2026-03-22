/* ══════════════════════════════════════════════
   LIFE OS — app.js  v2.0
   Mobile-first · Sounds · Notifications · No AI page
   ══════════════════════════════════════════════ */
'use strict';

const VER = '2.0.0';

/* ── Sound Engine ──────────────────────────────── */
const Sounds = {
  ctx: null,

  _init() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
    }
  },

  _beep(freq, dur, type = 'sine', vol = 0.3) {
    this._init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + dur);
    } catch(e) {}
  },

  // Success – ascending chime
  success() {
    if (!State.sounds) return;
    this._beep(523, 0.12);
    setTimeout(() => this._beep(659, 0.12), 100);
    setTimeout(() => this._beep(784, 0.2), 200);
  },

  // Task check – soft tick
  tick() {
    if (!State.sounds) return;
    this._beep(880, 0.08, 'square', 0.15);
    setTimeout(() => this._beep(1047, 0.1, 'sine', 0.2), 60);
  },

  // Error / warning
  error() {
    if (!State.sounds) return;
    this._beep(220, 0.15, 'sawtooth', 0.2);
    setTimeout(() => this._beep(185, 0.2, 'sawtooth', 0.15), 130);
  },

  // Notification / reminder
  notify() {
    if (!State.sounds) return;
    this._beep(880, 0.08);
    setTimeout(() => this._beep(1108, 0.08), 100);
    setTimeout(() => this._beep(880, 0.08), 200);
    setTimeout(() => this._beep(1108, 0.12), 300);
  },

  // Habit done – motivational
  habit() {
    if (!State.sounds) return;
    [0,80,160,240].forEach((t,i) => {
      setTimeout(() => this._beep([392,494,587,698][i], 0.15, 'sine', 0.25), t);
    });
  },

  // Delete
  delete() {
    if (!State.sounds) return;
    this._beep(330, 0.1, 'triangle', 0.2);
    setTimeout(() => this._beep(261, 0.15, 'triangle', 0.15), 80);
  },

  // Navigate
  nav() {
    if (!State.sounds) return;
    this._beep(440, 0.06, 'sine', 0.1);
  }
};

/* ── Notification Manager ──────────────────────── */
const Notifs = {
  list: [],
  maxVisible: 20,

  push(icon, text, type = 'info') {
    const item = {
      id: uid(),
      icon, text, type,
      time: new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
    };
    this.list.unshift(item);
    if (this.list.length > this.maxVisible) this.list.pop();
    this._updateUI();
    this._updateDot();
    Sounds.notify();
  },

  _updateUI() {
    const el = document.getElementById('notif-list');
    if (!el) return;
    if (this.list.length === 0) {
      el.innerHTML = '<div class="notif-empty">Brak powiadomień 🎉</div>';
      return;
    }
    el.innerHTML = this.list.map(n => `
      <div class="notif-item">
        <span class="notif-item-icon">${n.icon}</span>
        <span class="notif-item-text">${n.text}</span>
        <span class="notif-item-time">${n.time}</span>
      </div>`).join('');
  },

  _updateDot() {
    const dot = document.getElementById('notif-dot');
    const btn = document.getElementById('notif-btn');
    if (dot) dot.classList.toggle('hidden', this.list.length === 0);
    if (btn) btn.classList.toggle('has-notifs', this.list.length > 0);
  },

  clear() {
    this.list = [];
    this._updateUI();
    this._updateDot();
  }
};

/* ── State ─────────────────────────────────────── */
const State = {
  module: 'dashboard',
  theme: 'dark',
  sounds: true,
  data: {
    tasks: [],
    habits: [],
    goals: [],
    health: { sleep: [], workouts: [] },
    finance: { transactions: [], budget: 0 },
    reminders: []
  },

  init() {
    try {
      const d = localStorage.getItem('lifeos-data');
      if (d) this.data = { ...this.data, ...JSON.parse(d) };
    } catch(e) {}
    this.theme = localStorage.getItem('lifeos-theme') || 'dark';
    this.sounds = localStorage.getItem('lifeos-sounds') !== 'false';
    document.documentElement.setAttribute('data-theme', this.theme);
  },

  save() {
    try { localStorage.setItem('lifeos-data', JSON.stringify(this.data)); } catch(e) {}
  },

  score() {
    let s = 0;
    const td = today();
    const tasks = this.data.tasks;
    const done = tasks.filter(t => t.done).length;
    if (tasks.length) s += (done / tasks.length) * 25;

    const habits = this.data.habits;
    const hdone = habits.filter(h => h.log?.[td]).length;
    if (habits.length) s += (hdone / habits.length) * 25;

    const goals = this.data.goals;
    if (goals.length) s += (goals.reduce((a,g) => a + (g.progress||0), 0) / goals.length) * 0.25;

    const sl = this.data.health.sleep[0];
    if (sl) s += Math.min(25, (parseFloat(sl.hours||0) / 8) * 25);

    return Math.round(s);
  }
};

/* ── Utils ─────────────────────────────────────── */
function uid() { return Math.random().toString(36).slice(2,9) + Date.now().toString(36); }
function today() { return new Date().toISOString().slice(0,10); }
function fmtDate(d) { return d ? new Date(d).toLocaleDateString('pl-PL', { day:'numeric', month:'short' }) : ''; }
function fmtCurrency(n) { return new Intl.NumberFormat('pl-PL', { style:'currency', currency:'PLN', maximumFractionDigits:0 }).format(n||0); }
function last7() {
  return Array.from({length:7},(_,i) => {
    const d = new Date(); d.setDate(d.getDate()-(6-i));
    return d.toISOString().slice(0,10);
  });
}
function dayLabel(d) { return ['Nd','Pn','Wt','Śr','Cz','Pt','Sb'][new Date(d).getDay()]; }

/* ── Toast ─────────────────────────────────────── */
function toast(msg, type='info', dur=3000) {
  const icons = { success:'✅', error:'❌', info:'ℹ️', warning:'⚠️' };
  const c = document.getElementById('toasts');
  if (!c) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${icons[type]}</span> ${msg}`;
  c.appendChild(el);
  if (type === 'error') Sounds.error();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, dur);
}

/* ── Charts ────────────────────────────────────── */
const Charts = {};

function makeBar(id, labels, datasets, opts={}) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  if (Charts[id]) Charts[id].destroy();
  const dark = State.theme === 'dark';
  const gc = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const tc = dark ? '#8888aa' : '#55557a';
  Charts[id] = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: datasets.length > 1, labels: { color: tc, font: { family: 'Plus Jakarta Sans' } } } },
      scales: {
        x: { grid: { color: gc }, ticks: { color: tc, font: { family: 'Plus Jakarta Sans' } } },
        y: { grid: { color: gc }, ticks: { color: tc, font: { family: 'Plus Jakarta Sans' } } }
      },
      ...opts
    }
  });
}

function makeLine(id, labels, data, color) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  if (Charts[id]) Charts[id].destroy();
  const dark = State.theme === 'dark';
  const gc = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  const tc = dark ? '#8888aa' : '#55557a';
  Charts[id] = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets: [{ data, borderColor: color, backgroundColor: color.replace(')', ',0.12)').replace('rgb','rgba'), fill: true, tension: 0.4, pointRadius: 3 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: gc }, ticks: { color: tc, font: { family: 'Plus Jakarta Sans' } } },
        y: { grid: { color: gc }, ticks: { color: tc, font: { family: 'Plus Jakarta Sans' } } }
      }
    }
  });
}

function makeDonut(id, labels, data, colors) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  if (Charts[id]) Charts[id].destroy();
  Charts[id] = new Chart(canvas, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { display: false } } }
  });
}

/* ── Reminder Engine ───────────────────────────── */
const ReminderEngine = {
  timer: null,

  start() {
    this.check();
    this.timer = setInterval(() => this.check(), 30000);
  },

  check() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2,'0');
    const mm = String(now.getMinutes()).padStart(2,'0');
    const timeStr = `${hh}:${mm}`;
    const td = today();

    State.data.reminders.forEach(r => {
      if (r.time === timeStr && r.firedDate !== td) {
        r.firedDate = td;
        State.save();
        this._fire(r.title);
      }
    });

    // Daily habit reminder at 20:00
    if (timeStr === '20:00') {
      const td2 = today();
      const pending = State.data.habits.filter(h => !h.log?.[td2]);
      if (pending.length > 0) {
        Notifs.push('🔥', `Masz ${pending.length} nawyk(ów) do wykonania dziś!`, 'warning');
        this._fire(`Nie zapomnij o nawykach! (${pending.length} do zrobienia)`);
      }
    }
  },

  _fire(text) {
    Sounds.notify();
    const popup = document.getElementById('reminder-popup');
    const textEl = document.getElementById('reminder-text');
    if (popup && textEl) {
      textEl.textContent = text;
      popup.classList.remove('hidden');
      setTimeout(() => popup.classList.add('hidden'), 8000);
    }
    Notifs.push('⏰', text, 'info');

    // Native notification if granted
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Life OS ⚡', { body: text, icon: '/Lifeos/favicon.ico' });
    }
  }
};

/* ── Navigation ────────────────────────────────── */
const MODULES = {
  dashboard: { title: 'Dashboard',    sub: () => new Date().toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'}) },
  tasks:     { title: 'Zadania',      sub: () => `${State.data.tasks.filter(t=>!t.done).length} aktywnych` },
  habits:    { title: 'Nawyki',       sub: () => `${State.data.habits.length} nawyków` },
  goals:     { title: 'Cele',         sub: () => `${State.data.goals.length} aktywnych` },
  health:    { title: 'Zdrowie',      sub: () => 'Sen & Treningi' },
  finance:   { title: 'Finanse',      sub: () => 'Budżet miesięczny' },
  settings:  { title: 'Ustawienia',   sub: () => `Life OS v${VER}` }
};

function navigateTo(mod) {
  if (!MODULES[mod]) return;
  State.module = mod;
  Sounds.nav();

  // Update header
  document.getElementById('topbar-title').textContent = MODULES[mod].title;
  document.getElementById('topbar-date').textContent = MODULES[mod].sub();

  // Update nav active
  document.querySelectorAll('.nav-btn[data-mod]').forEach(b => {
    b.classList.toggle('active', b.dataset.mod === mod);
  });

  // Render
  const page = document.getElementById('page');
  page.innerHTML = renderModule(mod);

  // Task badge
  const pending = State.data.tasks.filter(t=>!t.done).length;
  const badge = document.getElementById('tasks-badge');
  if (badge) {
    badge.textContent = pending;
    badge.classList.toggle('hidden', pending === 0);
  }

  // Post-render charts
  requestAnimationFrame(() => postRender(mod));
}

function renderModule(mod) {
  switch(mod) {
    case 'dashboard': return renderDashboard();
    case 'tasks':     return renderTasks();
    case 'habits':    return renderHabits();
    case 'goals':     return renderGoals();
    case 'health':    return renderHealth();
    case 'finance':   return renderFinance();
    case 'settings':  return renderSettings();
    default: return '<div class="empty"><div class="empty-icon">🚧</div><div class="empty-title">Niedługo</div></div>';
  }
}

function postRender(mod) {
  if (mod === 'dashboard') {
    const l7 = last7();
    const labels = l7.map(dayLabel);
    const taskData = l7.map(d => State.data.tasks.filter(t => t.doneAt?.startsWith(d)).length);
    const habitData = l7.map(d => State.data.habits.filter(h => h.log?.[d]).length);
    makeBar('chart-week', labels, [
      { label: 'Zadania', data: taskData, backgroundColor: 'rgba(108,99,255,0.7)', borderRadius: 5 },
      { label: 'Nawyki',  data: habitData, backgroundColor: 'rgba(61,220,132,0.7)', borderRadius: 5 }
    ]);
  }
  if (mod === 'health') {
    const sleeps = [...State.data.health.sleep].reverse().slice(-7);
    if (sleeps.length) {
      makeBar('chart-sleep', sleeps.map(s => fmtDate(s.date)), [{
        label: 'Sen (h)',
        data: sleeps.map(s => s.hours),
        backgroundColor: sleeps.map(s => parseFloat(s.hours) >= 7 ? 'rgba(61,220,132,0.7)' : parseFloat(s.hours) >= 6 ? 'rgba(255,159,67,0.7)' : 'rgba(255,107,138,0.7)'),
        borderRadius: 5
      }]);
    }
  }
  if (mod === 'finance') {
    const l7d = last7();
    const spendByDay = l7d.map(d => State.data.finance.transactions.filter(t => t.date===d && t.type==='expense').reduce((a,t)=>a+parseFloat(t.amount||0),0));
    makeLine('chart-spend', l7d.map(dayLabel), spendByDay, 'rgb(38,208,206)');

    const catMap = {};
    const monthStr = new Date().toISOString().slice(0,7);
    State.data.finance.transactions.filter(t=>t.type==='expense'&&t.date?.startsWith(monthStr))
      .forEach(t => { catMap[t.category||'Inne'] = (catMap[t.category||'Inne']||0)+parseFloat(t.amount||0); });
    const cats = Object.entries(catMap);
    const catColors = ['#6c63ff','#ff6b8a','#3ddc84','#ff9f43','#26d0ce','#a78bfa'];
    if (cats.length) {
      makeDonut('chart-cats', cats.map(c=>c[0]), cats.map(c=>c[1]), catColors.slice(0,cats.length));
      // Legend
      const leg = document.getElementById('cats-legend');
      if (leg) {
        leg.innerHTML = cats.map(([cat,amt],i) => `
          <div class="legend-row">
            <div class="legend-dot" style="background:${catColors[i%catColors.length]}"></div>
            <span class="legend-lbl">${cat}</span>
            <span class="legend-val">${fmtCurrency(amt)}</span>
          </div>`).join('');
      }
    }
  }
}

/* ══════════════════════════════════════════════
   MODULE RENDERERS
   ══════════════════════════════════════════════ */

/* ── Dashboard ─────────────────────────────────── */
function renderDashboard() {
  const d = State.data;
  const td = today();
  const sc = State.score();
  const tasksDone = d.tasks.filter(t=>t.done).length;
  const tasksTotal = d.tasks.length;
  const habitsDone = d.habits.filter(h=>h.log?.[td]).length;
  const habitsTotal = d.habits.length;
  const lastSleep = d.health.sleep[0];
  const mStr = new Date().toISOString().slice(0,7);
  const mSpend = d.finance.transactions.filter(t=>t.type==='expense'&&t.date?.startsWith(mStr)).reduce((a,t)=>a+parseFloat(t.amount||0),0);

  const scoreColor = sc < 40 ? '#ff6b8a' : sc < 70 ? '#ff9f43' : '#3ddc84';
  const scoreMsg = sc < 40 ? '😔 Możesz lepiej!' : sc < 70 ? '💪 Dobry postęp!' : sc < 90 ? '🚀 Świetnie idzie!' : '🏆 Doskonały dzień!';

  const circ = 2*Math.PI*44;
  const dash = circ*(sc/100);

  return `
<!-- Life Score -->
<div class="card">
  <div class="score-ring-wrap">
    <svg width="100" height="100" class="score-ring-svg">
      <circle cx="50" cy="50" r="44" fill="none" stroke="var(--border)" stroke-width="8"/>
      <circle cx="50" cy="50" r="44" fill="none" stroke="${scoreColor}" stroke-width="8"
        stroke-dasharray="${dash} ${circ-dash}" stroke-linecap="round"
        transform="rotate(-90 50 50)" style="transition:stroke-dasharray 1s ease"/>
    </svg>
    <div class="score-info">
      <div class="score-num" style="color:${scoreColor}">${sc}</div>
      <div class="score-label">/ 100 · Life Score</div>
      <div class="score-msg">${scoreMsg}</div>
    </div>
  </div>
</div>

<!-- Stats -->
<div class="stats-row">
  <div class="stat-card" data-icon="✅" style="--c:var(--c-tasks)">
    <div class="stat-lbl">Zadania</div>
    <div class="stat-val">${tasksDone}<span style="font-size:16px;color:var(--text-2)">/${tasksTotal}</span></div>
    <div class="stat-sub">ukończone dziś</div>
    <div class="mini-bar"><div class="mini-bar-fill" style="width:${tasksTotal?tasksDone/tasksTotal*100:0}%;--c:var(--c-tasks)"></div></div>
  </div>
  <div class="stat-card" data-icon="🔥" style="--c:var(--c-habits)">
    <div class="stat-lbl">Nawyki</div>
    <div class="stat-val">${habitsDone}<span style="font-size:16px;color:var(--text-2)">/${habitsTotal}</span></div>
    <div class="stat-sub">wykonane dziś</div>
    <div class="mini-bar"><div class="mini-bar-fill" style="width:${habitsTotal?habitsDone/habitsTotal*100:0}%;--c:var(--c-habits)"></div></div>
  </div>
  <div class="stat-card" data-icon="😴" style="--c:var(--c-health)">
    <div class="stat-lbl">Sen</div>
    <div class="stat-val">${lastSleep ? lastSleep.hours : '—'}<span style="font-size:14px;color:var(--text-2)">${lastSleep?'h':''}</span></div>
    <div class="stat-sub">${lastSleep ? `jakość ${lastSleep.quality}/5` : 'brak danych'}</div>
    <div class="mini-bar"><div class="mini-bar-fill" style="width:${lastSleep?Math.min(100,parseFloat(lastSleep.hours)/8*100):0}%;--c:var(--c-health)"></div></div>
  </div>
  <div class="stat-card" data-icon="💰" style="--c:var(--c-finance)">
    <div class="stat-lbl">Wydatki</div>
    <div class="stat-val" style="font-size:18px">${fmtCurrency(mSpend)}</div>
    <div class="stat-sub">ten miesiąc</div>
    <div class="mini-bar"><div class="mini-bar-fill" style="width:${d.finance.budget?Math.min(100,mSpend/d.finance.budget*100):0}%;--c:var(--c-finance)"></div></div>
  </div>
</div>

<!-- Pilne zadania -->
<div class="card">
  <div class="card-head">
    <div class="card-title">⚡ Pilne zadania</div>
    <button class="chip on" onclick="navigateTo('tasks')">+ Dodaj</button>
  </div>
  ${d.tasks.filter(t=>!t.done).slice(0,4).map(t => `
  <div class="task-item">
    <div class="task-check" onclick="toggleTask('${t.id}')">${t.done?'✓':''}</div>
    <div style="flex:1"><div class="task-name">${t.title}</div>
    <div class="task-tags"><span class="tag tag-${t.priority}">${t.priority==='high'?'Wysoki':t.priority==='medium'?'Średni':'Niski'}</span>
    ${t.dueDate?`<span class="tag tag-date">📅 ${fmtDate(t.dueDate)}</span>`:''}</div></div>
  </div>`).join('') || '<div class="empty" style="padding:20px"><div class="empty-icon">🎉</div><div class="empty-desc">Brak aktywnych zadań!</div></div>'}
</div>

<!-- Weekly chart -->
<div class="card">
  <div class="card-title mb-8">📊 Aktywność tygodnia</div>
  <div class="chart-wrap"><canvas id="chart-week"></canvas></div>
</div>

<!-- Cele mini -->
${d.goals.length ? `
<div class="card">
  <div class="card-head">
    <div class="card-title">🎯 Cele</div>
    <button class="chip" onclick="navigateTo('goals')">Wszystkie</button>
  </div>
  ${d.goals.slice(0,3).map(g => `
  <div style="margin-bottom:12px">
    <div class="flex-between mb-8"><span style="font-size:13px;font-weight:600">${g.icon||'🎯'} ${g.name}</span><span style="font-weight:800;color:var(--orange)">${g.progress}%</span></div>
    <div class="prog-bar"><div class="prog-fill" style="width:${g.progress}%;background:var(--orange)"></div></div>
  </div>`).join('')}
</div>` : ''}
`;
}

/* ── Tasks ─────────────────────────────────────── */
function renderTasks() {
  const tasks = State.data.tasks;
  const active = tasks.filter(t=>!t.done);
  const done = tasks.filter(t=>t.done);

  return `
<div class="sec-action">
  <div><div class="sec-title">Zadania</div><div class="sec-sub">${active.length} aktywnych</div></div>
  <button class="chip on" onclick="openModal('task')">+ Nowe</button>
</div>

<div class="chips" id="task-chips">
  <div class="chip on" onclick="filterTasks('all',this)">Wszystkie</div>
  <div class="chip" onclick="filterTasks('high',this)">🔴 Wysoki</div>
  <div class="chip" onclick="filterTasks('medium',this)">🟡 Średni</div>
  <div class="chip" onclick="filterTasks('today',this)">📅 Dziś</div>
</div>

${active.length===0&&done.length===0 ? `
<div class="empty">
  <div class="empty-icon">✅</div>
  <div class="empty-title">Brak zadań</div>
  <div class="empty-desc">Dodaj pierwsze zadanie!</div>
  <button class="btn btn-primary" onclick="openModal('task')">+ Dodaj zadanie</button>
</div>` : `
<div id="tasks-list">
  ${active.length>0 ? `<div class="list-label">Do zrobienia · ${active.length}</div>${active.map(taskItem).join('')}` : ''}
  ${done.length>0 ? `<div class="list-label">Ukończone · ${done.length}</div>${done.slice(0,15).map(taskItem).join('')}` : ''}
</div>`}

<!-- Calendar -->
<div class="card mt-16">
  <div class="card-title mb-8">📅 Kalendarz</div>
  ${renderCalendar()}
</div>
`;
}

function taskItem(t) {
  return `
<div class="task-item ${t.done?'done':''}" data-priority="${t.priority}" data-due="${t.dueDate||''}">
  <div class="task-check ${t.done?'checked':''}" onclick="toggleTask('${t.id}')">
    ${t.done?'✓':''}
  </div>
  <div style="flex:1">
    <div class="task-name">${t.title}</div>
    ${t.description?`<div style="font-size:11px;color:var(--text-2);margin-top:3px">${t.description}</div>`:''}
    <div class="task-tags">
      <span class="tag tag-${t.priority}">${t.priority==='high'?'Wysoki':t.priority==='medium'?'Średni':'Niski'}</span>
      ${t.dueDate?`<span class="tag tag-date">📅 ${fmtDate(t.dueDate)}</span>`:''}
      ${t.category?`<span class="tag tag-date">${t.category}</span>`:''}
    </div>
  </div>
  <button class="del-btn" onclick="deleteTask('${t.id}')">🗑️</button>
</div>`;
}

function filterTasks(f, el) {
  document.querySelectorAll('#task-chips .chip').forEach(c=>c.classList.remove('on'));
  el.classList.add('on');
  document.querySelectorAll('.task-item').forEach(item => {
    let show = true;
    if (f==='high' && item.dataset.priority!=='high') show=false;
    if (f==='medium' && item.dataset.priority!=='medium') show=false;
    if (f==='today' && item.dataset.due!==today()) show=false;
    item.style.display = show?'':'none';
  });
}

function renderCalendar() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const firstDay = new Date(y,m,1).getDay();
  const days2 = new Date(y,m+1,0).getDate();
  const todayD = now.getDate();
  const taskDates = new Set(State.data.tasks.filter(t=>t.dueDate).map(t=>t.dueDate));
  const names = ['Nd','Pn','Wt','Śr','Cz','Pt','Sb'];

  let h = `<div class="cal-grid">${names.map(n=>`<div class="cal-hd">${n}</div>`).join('')}`;
  for(let i=0;i<firstDay;i++) h+=`<div class="cal-day other"></div>`;
  for(let d=1;d<=days2;d++) {
    const ds = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    h+=`<div class="cal-day ${d===todayD?'today':''} ${taskDates.has(ds)?'has-ev':''}">${d}</div>`;
  }
  return h+`</div>`;
}

/* ── Habits ────────────────────────────────────── */
function renderHabits() {
  const habits = State.data.habits;
  const l7 = last7();
  const td = today();

  return `
<div class="sec-action">
  <div><div class="sec-title">Nawyki</div><div class="sec-sub">Buduj rutyny dzień po dniu</div></div>
  <button class="chip on" onclick="openModal('habit')">+ Nowy</button>
</div>

${habits.length===0 ? `
<div class="empty">
  <div class="empty-icon">🔥</div>
  <div class="empty-title">Brak nawyków</div>
  <div class="empty-desc">Zacznij od małego kroku!</div>
  <button class="btn btn-primary" onclick="openModal('habit')">+ Dodaj nawyk</button>
</div>` : `

<div class="card">
  <div class="card-head">
    <div class="card-title">📅 Ostatnie 7 dni</div>
    <div style="display:flex;gap:3px">
      ${l7.map(d=>`<div style="width:30px;text-align:center;font-size:9px;color:var(--text-3);font-weight:700">${dayLabel(d)}</div>`).join('')}
    </div>
  </div>
  ${habits.map(h => habitRow(h, l7, td)).join('')}
</div>

<!-- Streaks -->
<div class="card">
  <div class="card-title mb-12">🏆 Serie</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
    ${[...habits].sort((a,b)=>(b.streak||0)-(a.streak||0)).slice(0,3).map((h,i) => `
    <div style="text-align:center;background:var(--surface);border-radius:var(--r);padding:14px 8px">
      <div style="font-size:18px">${['🥇','🥈','🥉'][i]}</div>
      <div style="font-size:12px;font-weight:700;margin:4px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h.name}</div>
      <div style="font-size:22px;font-weight:800;color:var(--green)">${h.streak||0}</div>
      <div style="font-size:10px;color:var(--text-2)">dni</div>
    </div>`).join('')}
  </div>
</div>
`}`;
}

function habitRow(h, l7, td) {
  const doneToday = h.log?.[td];
  return `
<div class="habit-row">
  <div class="habit-dot" style="background:${h.color||'var(--green)'}"></div>
  <span class="habit-emoji">${h.icon||'⭐'}</span>
  <div class="habit-name-wrap">
    <div class="habit-name">${h.name}</div>
    <div class="habit-streak">🔥 ${h.streak||0} dni</div>
  </div>
  <div class="habit-days">
    ${l7.map(d=>`<button class="habit-day ${h.log?.[d]?'done':''}" onclick="toggleHabitDay('${h.id}','${d}')" style="${h.log?.[d]?`background:${h.color||'var(--green)'}`:''}" title="${d}"></button>`).join('')}
  </div>
  <button class="do-btn ${doneToday?'done':''}" onclick="toggleHabitDay('${h.id}','${td}')">
    ${doneToday?'✓ Zrobione!':'Zrób'}
  </button>
  <button class="del-btn" onclick="deleteHabit('${h.id}')">🗑️</button>
</div>`;
}

/* ── Goals ─────────────────────────────────────── */
function renderGoals() {
  const goals = State.data.goals;
  return `
<div class="sec-action">
  <div><div class="sec-title">Cele</div><div class="sec-sub">${goals.length} aktywnych</div></div>
  <button class="chip on" onclick="openModal('goal')">+ Nowy</button>
</div>

${goals.length===0 ? `
<div class="empty">
  <div class="empty-icon">🎯</div>
  <div class="empty-title">Brak celów</div>
  <div class="empty-desc">Zdefiniuj cele, które chcesz osiągnąć!</div>
  <button class="btn btn-primary" onclick="openModal('goal')">+ Dodaj cel</button>
</div>` : goals.map(goalCard).join('')}`;
}

function goalCard(g) {
  const dl = g.deadline ? Math.ceil((new Date(g.deadline)-new Date())/(1000*86400)) : null;
  const pColor = g.progress>=100?'var(--green)':g.progress>=50?'var(--accent)':'var(--orange)';
  return `
<div class="goal-card">
  <div class="goal-head">
    <span class="goal-emoji">${g.icon||'🎯'}</span>
    <div style="flex:1">
      <div class="goal-name">${g.name}</div>
      ${g.description?`<div class="goal-desc">${g.description}</div>`:''}
      ${dl!==null?`<div class="goal-dl">📅 ${dl>0?`${dl} dni`:'Termin minął!'}</div>`:''}
    </div>
    <div class="goal-pct" style="color:${pColor}">${g.progress}%</div>
    <button class="del-btn" onclick="deleteGoal('${g.id}')">🗑️</button>
  </div>
  <div class="prog-bar" style="height:8px"><div class="prog-fill" style="width:${g.progress}%;background:${pColor};height:8px"></div></div>
  <div class="goal-controls">
    <input type="range" class="goal-range" min="0" max="100" value="${g.progress}"
      oninput="this.nextElementSibling.textContent=this.value+'%'"
      onchange="updateGoalProgress('${g.id}',this.value)">
    <span style="font-size:12px;color:var(--text-2);min-width:36px;text-align:right">${g.progress}%</span>
    <button class="chip on" onclick="updateGoalProgress('${g.id}',${Math.min(100,g.progress+10)})">+10%</button>
  </div>
</div>`;
}

/* ── Health ────────────────────────────────────── */
function renderHealth() {
  const h = State.data.health;
  const avgSleep = h.sleep.length ? (h.sleep.slice(0,7).reduce((a,s)=>a+parseFloat(s.hours||0),0)/Math.min(7,h.sleep.length)).toFixed(1) : '—';
  const wksWorkouts = h.workouts.filter(w => {const d=new Date(w.date);return (new Date()-d)<7*86400000;}).length;

  return `
<div class="sec-title mb-8">Zdrowie</div>

<div class="metric-grid">
  <div class="metric-box">
    <div class="metric-val" style="color:var(--pink)">${avgSleep}${avgSleep!=='—'?'h':''}</div>
    <div class="metric-unit">Śr. sen</div>
  </div>
  <div class="metric-box">
    <div class="metric-val" style="color:var(--green)">${wksWorkouts}</div>
    <div class="metric-unit">Treningi/7d</div>
  </div>
  <div class="metric-box">
    <div class="metric-val" style="color:var(--orange)">${h.sleep[0]?h.sleep[0].quality:'—'}</div>
    <div class="metric-unit">Jakość snu</div>
  </div>
</div>

<div style="display:flex;gap:8px;margin-bottom:12px">
  <button class="btn btn-secondary" onclick="openModal('sleep')" style="flex:1">😴 + Sen</button>
  <button class="btn btn-primary" onclick="openModal('workout')" style="flex:1">💪 + Trening</button>
</div>

<!-- Sleep chart -->
<div class="card">
  <div class="card-title mb-8">😴 Sen – ostatnie noce</div>
  ${h.sleep.length===0?`<div class="empty" style="padding:24px"><div class="empty-icon">😴</div><div class="empty-desc">Dodaj dane snu</div></div>`:
  `<div class="chart-wrap"><canvas id="chart-sleep"></canvas></div>`}
</div>

<!-- Sleep log -->
${h.sleep.length>0?`
<div class="card">
  <div class="card-title mb-8">📋 Dziennik snu</div>
  ${h.sleep.slice(0,7).map(s=>`
  <div class="entry-row">
    <span class="entry-icon">😴</span>
    <div class="entry-info">
      <div class="entry-name">${fmtDate(s.date||s.createdAt)}</div>
      <div class="entry-sub">${'⭐'.repeat(parseInt(s.quality)||0)}</div>
    </div>
    <span class="entry-val" style="color:${parseFloat(s.hours)>=7?'var(--green)':parseFloat(s.hours)>=6?'var(--orange)':'var(--pink)'}">${s.hours}h</span>
    <button class="del-btn" onclick="deleteSleep('${s.id}')">🗑️</button>
  </div>`).join('')}
</div>`:``}

<!-- Workouts -->
${h.workouts.length>0?`
<div class="card">
  <div class="card-title mb-8">💪 Treningi</div>
  ${h.workouts.slice(0,8).map(w=>`
  <div class="entry-row">
    <span class="entry-icon">${w.type==='running'?'🏃':w.type==='gym'?'🏋️':w.type==='cycling'?'🚴':w.type==='swimming'?'🏊':'🤸'}</span>
    <div class="entry-info">
      <div class="entry-name">${w.name}</div>
      <div class="entry-sub">${fmtDate(w.date)} · ${w.duration} min</div>
    </div>
    <span class="entry-val">${w.calories||'—'} kcal</span>
    <button class="del-btn" onclick="deleteWorkout('${w.id}')">🗑️</button>
  </div>`).join('')}
</div>`:``}
`;
}

/* ── Finance ───────────────────────────────────── */
function renderFinance() {
  const f = State.data.finance;
  const mStr = new Date().toISOString().slice(0,7);
  const mTx = f.transactions.filter(t=>t.date?.startsWith(mStr));
  const spend = mTx.filter(t=>t.type==='expense').reduce((a,t)=>a+parseFloat(t.amount||0),0);
  const income = mTx.filter(t=>t.type==='income').reduce((a,t)=>a+parseFloat(t.amount||0),0);
  const balance = income - spend;
  const catColors = ['#6c63ff','#ff6b8a','#3ddc84','#ff9f43','#26d0ce','#a78bfa'];

  return `
<div class="sec-action">
  <div><div class="sec-title">Finanse</div><div class="sec-sub">${new Date().toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</div></div>
  <button class="chip on" onclick="openModal('expense')">+ Dodaj</button>
</div>

<!-- Balance -->
<div class="card" style="background:linear-gradient(135deg,rgba(38,208,206,0.08),rgba(108,99,255,0.05));border-color:rgba(38,208,206,0.2)">
  <div style="font-size:11px;color:var(--text-2);text-transform:uppercase;letter-spacing:0.8px">Bilans miesiąca</div>
  <div class="balance-big">${fmtCurrency(balance)}</div>
  <div style="display:flex;gap:20px;margin-top:6px">
    <div><div style="font-size:10px;color:var(--text-2)">↑ Przychody</div><div style="font-size:15px;font-weight:700;color:var(--green)">${fmtCurrency(income)}</div></div>
    <div><div style="font-size:10px;color:var(--text-2)">↓ Wydatki</div><div style="font-size:15px;font-weight:700;color:var(--pink)">${fmtCurrency(spend)}</div></div>
    ${f.budget?`<div><div style="font-size:10px;color:var(--text-2)">📊 Budżet</div><div style="font-size:15px;font-weight:700;color:var(--accent)">${fmtCurrency(f.budget)}</div></div>`:''}
  </div>
  ${f.budget?`<div class="prog-bar mt-8"><div class="prog-fill" style="width:${Math.min(100,spend/f.budget*100)}%;background:${spend>f.budget?'var(--pink)':'var(--teal)'}"></div></div>`:''}
</div>

<div style="display:flex;gap:8px;margin-bottom:12px">
  <button class="btn btn-secondary" onclick="openModal('income')" style="flex:1">💵 Przychód</button>
  <button class="btn btn-secondary" onclick="openSetBudget()" style="flex:1">🎯 Budżet</button>
</div>

<!-- Spending trend -->
<div class="card">
  <div class="card-title mb-8">📈 Wydatki – 7 dni</div>
  <div class="chart-wrap"><canvas id="chart-spend"></canvas></div>
</div>

<!-- Category donut -->
${Object.keys((() => { const c={}; mTx.filter(t=>t.type==='expense').forEach(t=>{c[t.category||'Inne']=(c[t.category||'Inne']||0)+parseFloat(t.amount||0);}); return c; })()).length > 0 ? `
<div class="card">
  <div class="card-title mb-8">📊 Kategorie</div>
  <div class="donut-wrap">
    <canvas id="chart-cats" width="120" height="120" class="donut-canvas"></canvas>
    <div class="donut-legend" id="cats-legend"></div>
  </div>
</div>` : ''}

<!-- Transactions -->
<div class="card">
  <div class="card-title mb-8">💳 Transakcje</div>
  ${f.transactions.length===0?`<div class="empty" style="padding:20px"><div class="empty-icon">💳</div><div class="empty-desc">Brak transakcji</div></div>`:
  f.transactions.slice(0,25).map(tx=>`
  <div class="tx-row">
    <div class="tx-icon" style="background:${tx.type==='income'?'rgba(61,220,132,0.12)':'rgba(255,107,138,0.12)'}">
      ${tx.emoji||(tx.type==='income'?'💵':'💸')}
    </div>
    <div style="flex:1">
      <div class="tx-name">${tx.name}</div>
      <div class="tx-cat">${tx.category||'Bez kategorii'} · ${fmtDate(tx.date)}</div>
    </div>
    <div class="tx-amount" style="color:${tx.type==='income'?'var(--green)':'var(--pink)'}">
      ${tx.type==='income'?'+':'-'}${fmtCurrency(tx.amount)}
    </div>
    <button class="del-btn" style="margin-left:6px" onclick="deleteTx('${tx.id}')">🗑️</button>
  </div>`).join('')}
</div>
`;
}

/* ── Settings ──────────────────────────────────── */
function renderSettings() {
  return `
<div class="sec-title mb-16">Ustawienia</div>

<!-- Sounds -->
<div class="card">
  <div class="card-title mb-12">🔊 Dźwięki i powiadomienia</div>

  <div class="switch-row">
    <div><div class="switch-label">Dźwięki aplikacji</div><div class="switch-sub">Efekty dźwiękowe przy akcjach</div></div>
    <label class="toggle"><input type="checkbox" ${State.sounds?'checked':''} onchange="toggleSounds(this)"><span class="toggle-slider"></span></label>
  </div>

  <div class="switch-row">
    <div><div class="switch-label">Powiadomienia push</div><div class="switch-sub">Przypomnienia o zadaniach</div></div>
    <button class="chip on" onclick="requestNotifPermission()">Włącz</button>
  </div>

  <div class="divider"></div>

  <div class="card-title mb-12">⏰ Przypomnienia</div>
  <div class="form-row">
    <input class="form-input" id="rem-title" placeholder="Nazwa przypomnienia">
    <input class="form-input" id="rem-time" type="time">
  </div>
  <button class="btn btn-primary mt-8" onclick="addReminder()" style="width:auto;padding:10px 20px">+ Dodaj przypomnienie</button>

  ${State.data.reminders.length>0?`
  <div class="divider"></div>
  ${State.data.reminders.map(r=>`
  <div class="reminder-row">
    <span>⏰</span>
    <span style="flex:1">${r.title}</span>
    <span class="mono" style="color:var(--text-2)">${r.time}</span>
    <button class="del-btn" onclick="deleteReminder('${r.id}')">✕</button>
  </div>`).join('')}
  `:''}
</div>

<!-- Appearance -->
<div class="card">
  <div class="card-title mb-12">🎨 Wygląd</div>
  <div class="switch-row">
    <div><div class="switch-label">Tryb ciemny</div><div class="switch-sub">Zmień motyw aplikacji</div></div>
    <label class="toggle"><input type="checkbox" ${State.theme==='dark'?'checked':''} onchange="toggleTheme()"><span class="toggle-slider"></span></label>
  </div>
</div>

<!-- Data -->
<div class="card">
  <div class="card-title mb-12">💾 Dane</div>
  <div style="display:flex;flex-direction:column;gap:8px">
    <button class="btn btn-secondary" onclick="exportData()">📤 Eksportuj dane (JSON)</button>
    <button class="btn btn-secondary" onclick="importData()">📥 Importuj dane</button>
    <button class="btn btn-danger" onclick="confirmReset()">🗑️ Usuń wszystkie dane</button>
  </div>
  <div style="font-size:11px;color:var(--text-2);margin-top:10px;text-align:center">Life OS v${VER} · Dane w localStorage</div>
</div>

<!-- Test sounds -->
<div class="card">
  <div class="card-title mb-12">🎵 Test dźwięków</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
    <button class="btn btn-secondary" onclick="Sounds.success();Sounds._init()">✅ Sukces</button>
    <button class="btn btn-secondary" onclick="Sounds.tick();Sounds._init()">☑️ Tick</button>
    <button class="btn btn-secondary" onclick="Sounds.habit();Sounds._init()">🔥 Nawyk</button>
    <button class="btn btn-secondary" onclick="Sounds.error();Sounds._init()">❌ Błąd</button>
    <button class="btn btn-secondary" onclick="Sounds.notify();Sounds._init()">🔔 Alert</button>
    <button class="btn btn-secondary" onclick="Sounds.delete();Sounds._init()">🗑️ Usuń</button>
  </div>
</div>
`;
}

/* ══════════════════════════════════════════════
   MODAL FORMS
   ══════════════════════════════════════════════ */
const MODAL_CONFIGS = {
  task: {
    title: '✅ Nowe zadanie',
    html: () => `
    <div class="form-group"><label class="form-label">Tytuł *</label>
    <input class="form-input" id="f-title" placeholder="Co chcesz zrobić?" autofocus></div>
    <div class="form-group"><label class="form-label">Opis</label>
    <textarea class="form-textarea" id="f-desc" placeholder="Opcjonalnie..."></textarea></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Priorytet</label>
      <select class="form-select" id="f-priority">
        <option value="high">🔴 Wysoki</option>
        <option value="medium" selected>🟡 Średni</option>
        <option value="low">🟢 Niski</option>
      </select></div>
      <div class="form-group"><label class="form-label">Termin</label>
      <input class="form-input" id="f-due" type="date" value="${today()}"></div>
    </div>
    <div class="form-group"><label class="form-label">Kategoria</label>
    <input class="form-input" id="f-cat" placeholder="Praca, Dom, Osobiste..."></div>
    <div class="btn-row">
      <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
      <button class="btn btn-primary" onclick="submitTask()">Dodaj zadanie</button>
    </div>`
  },
  habit: {
    title: '🔥 Nowy nawyk',
    html: () => `
    <div class="form-group"><label class="form-label">Nazwa *</label>
    <input class="form-input" id="f-name" placeholder="np. Medytacja, Ćwiczenia" autofocus></div>
    <div class="form-group"><label class="form-label">Opis</label>
    <input class="form-input" id="f-desc" placeholder="np. 10 minut dziennie"></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Emoji</label>
      <input class="form-input" id="f-icon" placeholder="🔥" maxlength="2"></div>
      <div class="form-group"><label class="form-label">Kolor</label>
      <input class="form-input" id="f-color" type="color" value="#3ddc84" style="height:48px;padding:6px"></div>
    </div>
    <div class="btn-row">
      <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
      <button class="btn btn-primary" onclick="submitHabit()">Dodaj nawyk</button>
    </div>`
  },
  goal: {
    title: '🎯 Nowy cel',
    html: () => `
    <div class="form-group"><label class="form-label">Nazwa celu *</label>
    <input class="form-input" id="f-name" placeholder="np. Przebiegnij 5km" autofocus></div>
    <div class="form-group"><label class="form-label">Opis</label>
    <textarea class="form-textarea" id="f-desc" placeholder="Dlaczego ten cel jest ważny?"></textarea></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Emoji</label>
      <input class="form-input" id="f-icon" placeholder="🎯" maxlength="2"></div>
      <div class="form-group"><label class="form-label">Termin</label>
      <input class="form-input" id="f-deadline" type="date"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Cel (wartość)</label>
      <input class="form-input" id="f-target" type="number" placeholder="100"></div>
      <div class="form-group"><label class="form-label">Jednostka</label>
      <input class="form-input" id="f-unit" placeholder="km, zł, kg..."></div>
    </div>
    <div class="btn-row">
      <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
      <button class="btn btn-primary" onclick="submitGoal()">Dodaj cel</button>
    </div>`
  },
  sleep: {
    title: '😴 Dodaj sen',
    html: () => `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Godziny snu *</label>
      <input class="form-input" id="f-hours" type="number" min="0" max="24" step="0.5" placeholder="7.5" autofocus></div>
      <div class="form-group"><label class="form-label">Jakość (1–5)</label>
      <select class="form-select" id="f-quality">
        <option value="5">⭐⭐⭐⭐⭐</option>
        <option value="4" selected>⭐⭐⭐⭐</option>
        <option value="3">⭐⭐⭐</option>
        <option value="2">⭐⭐</option>
        <option value="1">⭐</option>
      </select></div>
    </div>
    <div class="form-group"><label class="form-label">Notatki</label>
    <input class="form-input" id="f-notes" placeholder="Jak się czujesz?"></div>
    <div class="btn-row">
      <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
      <button class="btn btn-primary" onclick="submitSleep()">Zapisz</button>
    </div>`
  },
  workout: {
    title: '💪 Dodaj trening',
    html: () => `
    <div class="form-group"><label class="form-label">Nazwa *</label>
    <input class="form-input" id="f-name" placeholder="np. Siłownia, Bieganie 5km" autofocus></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Typ</label>
      <select class="form-select" id="f-type">
        <option value="gym">🏋️ Siłownia</option>
        <option value="running">🏃 Bieganie</option>
        <option value="cycling">🚴 Rower</option>
        <option value="swimming">🏊 Pływanie</option>
        <option value="other">🤸 Inne</option>
      </select></div>
      <div class="form-group"><label class="form-label">Czas (min)</label>
      <input class="form-input" id="f-dur" type="number" min="1" placeholder="45"></div>
    </div>
    <div class="form-group"><label class="form-label">Spalone kalorie</label>
    <input class="form-input" id="f-cal" type="number" placeholder="350"></div>
    <div class="btn-row">
      <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
      <button class="btn btn-primary" onclick="submitWorkout()">Zapisz</button>
    </div>`
  },
  expense: {
    title: '💸 Nowy wydatek',
    html: () => txForm('expense')
  },
  income: {
    title: '💵 Nowy przychód',
    html: () => txForm('income')
  }
};

function txForm(type) {
  const cats = type==='expense'
    ? ['Jedzenie','Transport','Rozrywka','Zdrowie','Dom','Edukacja','Ubrania','Inne']
    : ['Wynagrodzenie','Freelance','Inwestycje','Inne'];
  return `
  <div class="form-group"><label class="form-label">Nazwa *</label>
  <input class="form-input" id="f-name" placeholder="${type==='expense'?'np. Zakupy':'np. Wynagrodzenie'}" autofocus></div>
  <div class="form-row">
    <div class="form-group"><label class="form-label">Kwota (PLN) *</label>
    <input class="form-input" id="f-amount" type="number" min="0" step="0.01" placeholder="0.00"></div>
    <div class="form-group"><label class="form-label">Kategoria</label>
    <select class="form-select" id="f-cat">${cats.map(c=>`<option>${c}</option>`).join('')}</select></div>
  </div>
  <div class="form-row">
    <div class="form-group"><label class="form-label">Emoji</label>
    <input class="form-input" id="f-emoji" placeholder="${type==='expense'?'🛒':'💵'}" maxlength="2"></div>
    <div class="form-group"><label class="form-label">Data</label>
    <input class="form-input" id="f-date" type="date" value="${today()}"></div>
  </div>
  <input type="hidden" id="f-type" value="${type}">
  <div class="btn-row">
    <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
    <button class="btn btn-primary" onclick="submitTx()">Dodaj</button>
  </div>`;
}

function openModal(type) {
  const cfg = MODAL_CONFIGS[type];
  if (!cfg) return;
  document.getElementById('modal-title').textContent = cfg.title;
  document.getElementById('modal-body').innerHTML = cfg.html();
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-sheet').classList.remove('hidden');
  setTimeout(() => document.querySelector('#modal-body .form-input')?.focus(), 100);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-sheet').classList.add('hidden');
}

/* ── Submit Handlers ───────────────────────────── */
function submitTask() {
  const title = document.getElementById('f-title')?.value?.trim();
  if (!title) { toast('Podaj tytuł!', 'warning'); return; }
  State.data.tasks.unshift({
    id: uid(), title,
    description: document.getElementById('f-desc')?.value?.trim(),
    priority: document.getElementById('f-priority')?.value || 'medium',
    dueDate: document.getElementById('f-due')?.value || '',
    category: document.getElementById('f-cat')?.value?.trim(),
    done: false,
    createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast('Zadanie dodane!', 'success');
  Sounds.success();
  Notifs.push('✅', `Dodano zadanie: ${title}`, 'info');
  navigateTo('tasks');
}

function toggleTask(id) {
  const t = State.data.tasks.find(t=>t.id===id);
  if (!t) return;
  t.done = !t.done;
  t.doneAt = t.done ? new Date().toISOString() : null;
  State.save();
  if (t.done) {
    Sounds.tick();
    toast(`✅ "${t.title}" ukończone!`, 'success');
    Notifs.push('✅', `Ukończyłeś: ${t.title}`, 'success');
  }
  navigateTo(State.module);
}

function deleteTask(id) {
  const t = State.data.tasks.find(t=>t.id===id);
  State.data.tasks = State.data.tasks.filter(t=>t.id!==id);
  State.save();
  Sounds.delete();
  toast('Zadanie usunięte', 'info');
  navigateTo(State.module);
}

function submitHabit() {
  const name = document.getElementById('f-name')?.value?.trim();
  if (!name) { toast('Podaj nazwę!', 'warning'); return; }
  State.data.habits.push({
    id: uid(), name,
    description: document.getElementById('f-desc')?.value?.trim(),
    icon: document.getElementById('f-icon')?.value?.trim() || '⭐',
    color: document.getElementById('f-color')?.value || '#3ddc84',
    log: {}, streak: 0,
    createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast('Nawyk dodany!', 'success');
  Sounds.success();
  navigateTo('habits');
}

function toggleHabitDay(id, date) {
  const h = State.data.habits.find(h=>h.id===id);
  if (!h) return;
  h.log = h.log || {};
  h.log[date] = !h.log[date];
  // Recalculate streak
  let streak = 0;
  const d = new Date();
  while(true) {
    const k = d.toISOString().slice(0,10);
    if (h.log[k]) { streak++; d.setDate(d.getDate()-1); } else break;
  }
  h.streak = streak;
  State.save();
  if (h.log[date]) {
    Sounds.habit();
    toast(`🔥 ${h.name} – zrobione! Seria: ${streak} dni`, 'success');
    Notifs.push('🔥', `Nawyk "${h.name}" wykonany! Seria: ${streak} dni`, 'success');
  }
  navigateTo(State.module);
}

function deleteHabit(id) {
  State.data.habits = State.data.habits.filter(h=>h.id!==id);
  State.save();
  Sounds.delete();
  toast('Nawyk usunięty', 'info');
  navigateTo('habits');
}

function submitGoal() {
  const name = document.getElementById('f-name')?.value?.trim();
  if (!name) { toast('Podaj nazwę!', 'warning'); return; }
  const target = parseFloat(document.getElementById('f-target')?.value) || 100;
  State.data.goals.push({
    id: uid(), name,
    description: document.getElementById('f-desc')?.value?.trim(),
    icon: document.getElementById('f-icon')?.value?.trim() || '🎯',
    deadline: document.getElementById('f-deadline')?.value || '',
    target, unit: document.getElementById('f-unit')?.value?.trim() || '',
    progress: 0,
    createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast('Cel dodany!', 'success');
  Sounds.success();
  Notifs.push('🎯', `Nowy cel: ${name}`, 'info');
  navigateTo('goals');
}

function updateGoalProgress(id, val) {
  const g = State.data.goals.find(g=>g.id===id);
  if (!g) return;
  const prev = g.progress;
  g.progress = Math.min(100, Math.max(0, parseInt(val)));
  State.save();
  if (g.progress === 100 && prev < 100) {
    Sounds.success();
    toast(`🏆 Cel "${g.name}" osiągnięty!`, 'success');
    Notifs.push('🏆', `Osiągnąłeś cel: ${g.name}!`, 'success');
  }
  navigateTo(State.module);
}

function deleteGoal(id) {
  State.data.goals = State.data.goals.filter(g=>g.id!==id);
  State.save();
  Sounds.delete();
  toast('Cel usunięty', 'info');
  navigateTo('goals');
}

function submitSleep() {
  const hours = document.getElementById('f-hours')?.value;
  if (!hours) { toast('Podaj liczbę godzin!', 'warning'); return; }
  State.data.health.sleep.unshift({
    id: uid(),
    hours: parseFloat(hours),
    quality: document.getElementById('f-quality')?.value || '4',
    notes: document.getElementById('f-notes')?.value?.trim(),
    date: today(), createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast('Sen zapisany!', 'success');
  Sounds.success();
  const hrs = parseFloat(hours);
  if (hrs < 6) Notifs.push('⚠️', `Tylko ${hrs}h snu! Postaraj się spać więcej.`, 'warning');
  else Notifs.push('😴', `Sen ${hrs}h zapisany. Dobra robota!`, 'success');
  navigateTo('health');
}

function deleteSleep(id) {
  State.data.health.sleep = State.data.health.sleep.filter(s=>s.id!==id);
  State.save();
  Sounds.delete();
  navigateTo('health');
}

function submitWorkout() {
  const name = document.getElementById('f-name')?.value?.trim();
  if (!name) { toast('Podaj nazwę!', 'warning'); return; }
  State.data.health.workouts.unshift({
    id: uid(), name,
    type: document.getElementById('f-type')?.value || 'other',
    duration: parseInt(document.getElementById('f-dur')?.value) || 0,
    calories: parseInt(document.getElementById('f-cal')?.value) || 0,
    date: today(), createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast('Trening zapisany! 💪', 'success');
  Sounds.habit();
  Notifs.push('💪', `Trening "${name}" zapisany!`, 'success');
  navigateTo('health');
}

function deleteWorkout(id) {
  State.data.health.workouts = State.data.health.workouts.filter(w=>w.id!==id);
  State.save();
  Sounds.delete();
  navigateTo('health');
}

function submitTx() {
  const name = document.getElementById('f-name')?.value?.trim();
  const amount = parseFloat(document.getElementById('f-amount')?.value);
  if (!name || !amount) { toast('Podaj nazwę i kwotę!', 'warning'); return; }
  const type = document.getElementById('f-type')?.value || 'expense';
  State.data.finance.transactions.unshift({
    id: uid(), name, amount, type,
    category: document.getElementById('f-cat')?.value,
    emoji: document.getElementById('f-emoji')?.value?.trim(),
    date: document.getElementById('f-date')?.value || today(),
    createdAt: new Date().toISOString()
  });
  State.save();
  closeModal();
  toast(`${type==='income'?'Przychód':'Wydatek'} dodany!`, 'success');
  Sounds.success();
  // Check budget alert
  if (type==='expense') {
    const mStr = new Date().toISOString().slice(0,7);
    const spend = State.data.finance.transactions.filter(t=>t.type==='expense'&&t.date?.startsWith(mStr)).reduce((a,t)=>a+parseFloat(t.amount||0),0);
    if (State.data.finance.budget && spend > State.data.finance.budget*0.9) {
      Notifs.push('💰', `Uwaga! Wydałeś już ${Math.round(spend/State.data.finance.budget*100)}% budżetu.`, 'warning');
      Sounds.error();
    }
  }
  navigateTo('finance');
}

function deleteTx(id) {
  State.data.finance.transactions = State.data.finance.transactions.filter(t=>t.id!==id);
  State.save();
  Sounds.delete();
  navigateTo('finance');
}

function openSetBudget() {
  const current = State.data.finance.budget || '';
  document.getElementById('modal-title').textContent = '🎯 Ustaw budżet';
  document.getElementById('modal-body').innerHTML = `
  <div class="form-group"><label class="form-label">Budżet miesięczny (PLN)</label>
  <input class="form-input" id="f-budget" type="number" min="0" value="${current}" placeholder="np. 5000" autofocus></div>
  <div class="btn-row">
    <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
    <button class="btn btn-primary" onclick="saveBudget()">Zapisz</button>
  </div>`;
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-sheet').classList.remove('hidden');
}

function saveBudget() {
  State.data.finance.budget = parseFloat(document.getElementById('f-budget')?.value) || 0;
  State.save();
  closeModal();
  toast('Budżet zaktualizowany!', 'success');
  navigateTo('finance');
}

/* ── Settings Actions ──────────────────────────── */
function toggleSounds(el) {
  State.sounds = el.checked;
  localStorage.setItem('lifeos-sounds', State.sounds);
  if (State.sounds) { Sounds._init(); Sounds.success(); }
}

function toggleTheme() {
  State.theme = State.theme==='dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', State.theme);
  localStorage.setItem('lifeos-theme', State.theme);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = State.theme==='dark' ? '🌙' : '☀️';
  // Update meta theme
  const meta = document.getElementById('theme-color-meta');
  if (meta) meta.content = State.theme==='dark' ? '#0d0d1a' : '#ffffff';
}

async function requestNotifPermission() {
  if (!('Notification' in window)) { toast('Powiadomienia nie są obsługiwane', 'error'); return; }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    toast('Powiadomienia włączone! 🔔', 'success');
    Sounds.success();
    Notifs.push('🔔', 'Powiadomienia zostały włączone!', 'success');
  } else {
    toast('Powiadomienia odrzucone', 'warning');
  }
}

function addReminder() {
  const title = document.getElementById('rem-title')?.value?.trim();
  const time = document.getElementById('rem-time')?.value;
  if (!title || !time) { toast('Podaj nazwę i godzinę!', 'warning'); return; }
  State.data.reminders.push({ id: uid(), title, time });
  State.save();
  toast('Przypomnienie dodane!', 'success');
  Sounds.success();
  navigateTo('settings');
}

function deleteReminder(id) {
  State.data.reminders = State.data.reminders.filter(r=>r.id!==id);
  State.save();
  Sounds.delete();
  navigateTo('settings');
}

function exportData() {
  const blob = new Blob([JSON.stringify(State.data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lifeos-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Dane wyeksportowane!', 'success');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json';
  input.onchange = async e => {
    try {
      const text = await e.target.files[0].text();
      State.data = { ...State.data, ...JSON.parse(text) };
      State.save();
      toast('Dane zaimportowane!', 'success');
      Sounds.success();
      navigateTo('dashboard');
    } catch { toast('Błąd importu!', 'error'); }
  };
  input.click();
}

function confirmReset() {
  document.getElementById('modal-title').textContent = '⚠️ Usuń dane';
  document.getElementById('modal-body').innerHTML = `
  <p style="font-size:14px;color:var(--text-2);margin-bottom:16px">Czy na pewno chcesz usunąć WSZYSTKIE dane? Tej operacji nie można cofnąć!</p>
  <div class="btn-row">
    <button class="btn btn-secondary" onclick="closeModal()">Anuluj</button>
    <button class="btn btn-danger" onclick="resetAll()">🗑️ Usuń wszystko</button>
  </div>`;
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('modal-sheet').classList.remove('hidden');
}

function resetAll() {
  localStorage.removeItem('lifeos-data');
  State.data = { tasks:[], habits:[], goals:[], health:{sleep:[],workouts:[]}, finance:{transactions:[],budget:0}, reminders:[] };
  closeModal();
  toast('Dane zresetowane', 'info');
  navigateTo('dashboard');
}

/* ── UI Controls ───────────────────────────────── */
function openQuickAdd() {
  Sounds.nav();
  document.getElementById('qa-overlay').classList.remove('hidden');
  document.getElementById('qa-sheet').classList.remove('hidden');
}

function closeQuickAdd() {
  document.getElementById('qa-overlay').classList.add('hidden');
  document.getElementById('qa-sheet').classList.add('hidden');
}

function toggleNotifPanel() {
  const panel = document.getElementById('notif-panel');
  const overlay = document.getElementById('notif-overlay');
  const hidden = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !hidden);
  overlay.classList.toggle('hidden', !hidden);
  if (!hidden) return;
  // Refresh list when opening
  Notifs._updateUI();
}

function clearNotifs() {
  Notifs.clear();
  toast('Powiadomienia wyczyszczone', 'info');
}

/* ── Boot ──────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  State.init();

  // Set date in header
  const dateEl = document.getElementById('topbar-date');
  if (dateEl) dateEl.textContent = new Date().toLocaleDateString('pl-PL', { weekday:'long', day:'numeric', month:'long' });

  // Theme button
  const themeBtn = document.getElementById('theme-btn');
  if (themeBtn) themeBtn.textContent = State.theme==='dark' ? '🌙' : '☀️';

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js')
      .then(() => console.log('[Life OS] SW ready'))
      .catch(e => console.warn('[Life OS] SW:', e));
  }

  // Start reminder engine
  ReminderEngine.start();

  // Initial render
  navigateTo('dashboard');

  // Check for overdue tasks – push notification on load
  setTimeout(() => {
    const overdue = State.data.tasks.filter(t => !t.done && t.dueDate && t.dueDate < today());
    if (overdue.length > 0) {
      Notifs.push('⏰', `Masz ${overdue.length} przeterminowanych zadań!`, 'warning');
    }
    // Greet user
    const h = new Date().getHours();
    const greet = h<12?'Dzień dobry':h<18?'Miłego popołudnia':'Dobry wieczór';
    Notifs.push('👋', `${greet}! Life Score: ${State.score()}/100`, 'info');
  }, 1000);

  console.log(`%c⚡ Life OS v${VER}`, 'font-size:16px;font-weight:bold;color:#6c63ff');
});

// Global exports
window.navigateTo = navigateTo;
window.openModal = openModal;
window.closeModal = closeModal;
window.openQuickAdd = openQuickAdd;
window.closeQuickAdd = closeQuickAdd;
window.toggleNotifPanel = toggleNotifPanel;
window.clearNotifs = clearNotifs;
window.toggleTheme = toggleTheme;
window.toggleSounds = toggleSounds;
window.toggleTask = toggleTask;
window.deleteTask = deleteTask;
window.filterTasks = filterTasks;
window.submitTask = submitTask;
window.submitHabit = submitHabit;
window.toggleHabitDay = toggleHabitDay;
window.deleteHabit = deleteHabit;
window.submitGoal = submitGoal;
window.updateGoalProgress = updateGoalProgress;
window.deleteGoal = deleteGoal;
window.submitSleep = submitSleep;
window.deleteSleep = deleteSleep;
window.submitWorkout = submitWorkout;
window.deleteWorkout = deleteWorkout;
window.submitTx = submitTx;
window.deleteTx = deleteTx;
window.openSetBudget = openSetBudget;
window.saveBudget = saveBudget;
window.requestNotifPermission = requestNotifPermission;
window.addReminder = addReminder;
window.deleteReminder = deleteReminder;
window.exportData = exportData;
window.importData = importData;
window.confirmReset = confirmReset;
window.resetAll = resetAll;
window.Sounds = Sounds;
window.State = State;
