/* =========================================================
   Calendario Appuntamenti — app.js
   ========================================================= */

const STORAGE_KEY = 'agenda_appointments';
const DAYS_IT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MONTHS_IT = [
  'Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
  'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'
];

// ── State ────────────────────────────────────────────────
let state = {
  today: new Date(),
  cursor: new Date(),        // navigated month/week/day
  view: 'month',             // 'month' | 'week' | 'day'
  appointments: loadData(),
  selectedColor: '#4F7EF7',
  editingId: null,
  popoverDate: null,
};

// ── Persistence ──────────────────────────────────────────
function loadData() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.appointments));
}

// ── Helpers ──────────────────────────────────────────────
function pad(n) { return String(n).padStart(2, '0'); }

function toDateStr(date) {
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}

function formatDateLong(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m-1, d);
  return `${DAYS_IT[date.getDay()]} ${d} ${MONTHS_IT[m-1]} ${y}`;
}

function formatTime(t) { return t ? t.slice(0,5) : ''; }

function sameDay(a, b) {
  return a.getFullYear()===b.getFullYear() &&
         a.getMonth()===b.getMonth() &&
         a.getDate()===b.getDate();
}

function aptsForDate(dateStr) {
  return state.appointments
    .filter(a => a.date === dateStr)
    .sort((a,b) => (a.start||'').localeCompare(b.start||''));
}

function uniqueId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function startOfWeek(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

// ── DOM refs ─────────────────────────────────────────────
const elMonthYear     = document.getElementById('current-month-year');
const elGrid          = document.getElementById('calendar-grid');
const elModalOverlay  = document.getElementById('modal-overlay');
const elForm          = document.getElementById('appointment-form');
const elModalTitle    = document.getElementById('modal-title');
const elAptId         = document.getElementById('appointment-id');
const elAptTitle      = document.getElementById('apt-title');
const elAptDate       = document.getElementById('apt-date');
const elAptStart      = document.getElementById('apt-start');
const elAptEnd        = document.getElementById('apt-end');
const elAptLocation   = document.getElementById('apt-location');
const elAptPerson     = document.getElementById('apt-person');
const elAptNotes      = document.getElementById('apt-notes');
const elAptReminder   = document.getElementById('apt-reminder');
const elBtnDelete     = document.getElementById('btn-delete');
const elUpcoming      = document.getElementById('upcoming-list');
const elMiniCal       = document.getElementById('mini-calendar');
const elPopover       = document.getElementById('day-popover');
const elPopoverDate   = document.getElementById('popover-date');
const elPopoverList   = document.getElementById('popover-list');
const elPopoverAdd    = document.getElementById('popover-add');
const elColorPicker   = document.getElementById('color-picker');

// ── Render dispatcher ────────────────────────────────────
function render() {
  updateHeader();
  if (state.view === 'month') renderMonth();
  else if (state.view === 'week') renderWeek();
  else renderDay();
  renderMiniCalendar();
  renderUpcoming();
}

// ── Header ───────────────────────────────────────────────
function updateHeader() {
  const c = state.cursor;
  if (state.view === 'month') {
    elMonthYear.textContent = `${MONTHS_IT[c.getMonth()]} ${c.getFullYear()}`;
  } else if (state.view === 'week') {
    const ws = startOfWeek(c);
    const we = new Date(ws); we.setDate(we.getDate()+6);
    elMonthYear.textContent = ws.getMonth()===we.getMonth()
      ? `${ws.getDate()} – ${we.getDate()} ${MONTHS_IT[ws.getMonth()]} ${ws.getFullYear()}`
      : `${ws.getDate()} ${MONTHS_IT[ws.getMonth()]} – ${we.getDate()} ${MONTHS_IT[we.getMonth()]} ${ws.getFullYear()}`;
  } else {
    elMonthYear.textContent = formatDateLong(toDateStr(c));
  }
}

// ── Month View ───────────────────────────────────────────
function renderMonth() {
  const c = state.cursor;
  const firstDay = new Date(c.getFullYear(), c.getMonth(), 1);
  const lastDay  = new Date(c.getFullYear(), c.getMonth()+1, 0);
  const startCol = firstDay.getDay(); // 0=Sun

  elGrid.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'month-grid';

  // Day names
  DAYS_IT.forEach(d => {
    const el = document.createElement('div');
    el.className = 'month-day-name';
    el.textContent = d;
    grid.appendChild(el);
  });

  // Prev-month filler
  for (let i = 0; i < startCol; i++) {
    const prevDate = new Date(firstDay);
    prevDate.setDate(prevDate.getDate() - (startCol - i));
    grid.appendChild(makeDayCell(prevDate, true));
  }

  // Current month days
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const date = new Date(c.getFullYear(), c.getMonth(), d);
    grid.appendChild(makeDayCell(date, false));
  }

  // Next-month filler
  const total = startCol + lastDay.getDate();
  const remaining = (7 - (total % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const nextDate = new Date(lastDay);
    nextDate.setDate(nextDate.getDate() + i);
    grid.appendChild(makeDayCell(nextDate, true));
  }

  elGrid.appendChild(grid);
}

function makeDayCell(date, otherMonth) {
  const dateStr = toDateStr(date);
  const apts = aptsForDate(dateStr);
  const isToday = sameDay(date, state.today);

  const cell = document.createElement('div');
  cell.className = 'month-day' +
    (otherMonth ? ' other-month' : '') +
    (isToday ? ' today' : '');
  cell.dataset.date = dateStr;

  const num = document.createElement('div');
  num.className = 'day-num';
  num.textContent = date.getDate();
  cell.appendChild(num);

  const maxVisible = 3;
  apts.slice(0, maxVisible).forEach(apt => {
    cell.appendChild(makePill(apt));
  });

  if (apts.length > maxVisible) {
    const more = document.createElement('div');
    more.className = 'more-events';
    more.textContent = `+${apts.length - maxVisible} altri`;
    more.addEventListener('click', e => { e.stopPropagation(); showPopover(dateStr, e); });
    cell.appendChild(more);
  }

  cell.addEventListener('click', e => {
    if (e.target.classList.contains('event-pill') || e.target.closest('.event-pill')) return;
    showPopover(dateStr, e);
  });

  return cell;
}

function makePill(apt) {
  const pill = document.createElement('div');
  pill.className = 'event-pill';
  pill.style.background = apt.color || '#4F7EF7';
  pill.innerHTML = `
    ${apt.start ? `<span class="pill-time">${formatTime(apt.start)}</span>` : ''}
    <span>${apt.title}</span>
  `;
  pill.addEventListener('click', e => { e.stopPropagation(); openEditModal(apt.id); });
  return pill;
}

// ── Week View ────────────────────────────────────────────
function renderWeek() {
  const ws = startOfWeek(state.cursor);
  elGrid.innerHTML = '';

  const grid = document.createElement('div');
  grid.className = 'week-grid';

  // Top-left empty corner
  const corner = document.createElement('div');
  corner.className = 'week-time-label';
  grid.appendChild(corner);

  // Day headers
  for (let i = 0; i < 7; i++) {
    const d = new Date(ws); d.setDate(d.getDate() + i);
    const isToday = sameDay(d, state.today);
    const hdr = document.createElement('div');
    hdr.className = 'week-day-header' + (isToday ? ' today' : '');
    hdr.innerHTML = `<div class="wdh-name">${DAYS_IT[d.getDay()]}</div><div class="wdh-num">${d.getDate()}</div>`;
    grid.appendChild(hdr);
  }

  // Time rows
  for (let h = 0; h < 24; h++) {
    // Time label
    const label = document.createElement('div');
    label.className = 'week-time-col';
    const lspan = document.createElement('div');
    lspan.className = 'week-hour-label';
    lspan.textContent = `${pad(h)}:00`;
    label.appendChild(lspan);
    grid.appendChild(label);

    // Day columns for this hour
    for (let i = 0; i < 7; i++) {
      const d = new Date(ws); d.setDate(d.getDate() + i);
      const dateStr = toDateStr(d);
      const slot = document.createElement('div');
      slot.className = 'week-day-col';
      const inner = document.createElement('div');
      inner.className = 'week-hour-slot';
      slot.appendChild(inner);
      slot.dataset.date = dateStr;
      slot.dataset.hour = h;
      slot.addEventListener('click', () => openNewModal(dateStr, `${pad(h)}:00`));
      grid.appendChild(slot);
    }
  }

  elGrid.appendChild(grid);

  // Overlay events after DOM is painted
  for (let i = 0; i < 7; i++) {
    const d = new Date(ws); d.setDate(d.getDate() + i);
    const dateStr = toDateStr(d);
    aptsForDate(dateStr).forEach(apt => {
      placeWeekEvent(grid, apt, i);
    });
  }
}

function placeWeekEvent(grid, apt, colIndex) {
  if (!apt.start) return;
  const [sh, sm] = apt.start.split(':').map(Number);
  const startMin = sh * 60 + sm;
  let endMin = startMin + 60;
  if (apt.end) {
    const [eh, em] = apt.end.split(':').map(Number);
    endMin = eh * 60 + em;
  }
  const duration = Math.max(30, endMin - startMin);
  const TOP_OFFSET = 49; // header row height
  const HOUR_H = 56;

  const el = document.createElement('div');
  el.className = 'week-event';
  el.style.background = apt.color || '#4F7EF7';
  el.style.top = `${TOP_OFFSET + (startMin / 60) * HOUR_H}px`;
  el.style.height = `${(duration / 60) * HOUR_H - 2}px`;
  el.style.left = `${60 + colIndex * ((grid.offsetWidth - 60) / 7) + 3}px`;
  el.style.width = `${(grid.offsetWidth - 60) / 7 - 6}px`;
  el.innerHTML = `<div class="we-title">${apt.title}</div><div class="we-time">${formatTime(apt.start)}${apt.end?' – '+formatTime(apt.end):''}</div>`;
  el.style.position = 'absolute';
  el.addEventListener('click', e => { e.stopPropagation(); openEditModal(apt.id); });
  grid.appendChild(el);
}

// ── Day View ─────────────────────────────────────────────
function renderDay() {
  const dateStr = toDateStr(state.cursor);
  elGrid.innerHTML = '';

  const grid = document.createElement('div');
  grid.className = 'day-view-grid';

  for (let h = 0; h < 24; h++) {
    const label = document.createElement('div');
    label.className = 'week-time-col';
    const lspan = document.createElement('div');
    lspan.className = 'week-hour-label';
    lspan.textContent = `${pad(h)}:00`;
    label.appendChild(lspan);
    grid.appendChild(label);

    const slot = document.createElement('div');
    slot.className = 'week-day-col day-events-col';
    const inner = document.createElement('div');
    inner.className = 'week-hour-slot';
    slot.appendChild(inner);
    slot.addEventListener('click', () => openNewModal(dateStr, `${pad(h)}:00`));
    grid.appendChild(slot);
  }

  elGrid.appendChild(grid);

  aptsForDate(dateStr).forEach(apt => placeDayEvent(grid, apt));
}

function placeDayEvent(grid, apt) {
  if (!apt.start) return;
  const [sh, sm] = apt.start.split(':').map(Number);
  const startMin = sh * 60 + sm;
  let endMin = startMin + 60;
  if (apt.end) {
    const [eh, em] = apt.end.split(':').map(Number);
    endMin = eh * 60 + em;
  }
  const duration = Math.max(30, endMin - startMin);
  const HOUR_H = 56;

  const el = document.createElement('div');
  el.className = 'week-event';
  el.style.background = apt.color || '#4F7EF7';
  el.style.top = `${(startMin / 60) * HOUR_H}px`;
  el.style.height = `${(duration / 60) * HOUR_H - 2}px`;
  el.style.left = '63px';
  el.style.right = '6px';
  el.style.width = 'auto';
  el.innerHTML = `<div class="we-title">${apt.title}</div><div class="we-time">${formatTime(apt.start)}${apt.end?' – '+formatTime(apt.end):''}</div>`;
  el.style.position = 'absolute';
  el.addEventListener('click', e => { e.stopPropagation(); openEditModal(apt.id); });
  grid.appendChild(el);
}

// ── Mini Calendar ────────────────────────────────────────
let miniCursor = new Date(state.cursor);

function renderMiniCalendar() {
  const c = miniCursor;
  const firstDay = new Date(c.getFullYear(), c.getMonth(), 1);
  const lastDay  = new Date(c.getFullYear(), c.getMonth()+1, 0);
  const startCol = firstDay.getDay();

  const allDates = new Set(state.appointments.map(a => a.date));

  elMiniCal.innerHTML = `
    <div class="mini-cal-header">
      <button class="mini-nav" id="mini-prev">&#8249;</button>
      <span>${MONTHS_IT[c.getMonth()].slice(0,3)} ${c.getFullYear()}</span>
      <button class="mini-nav" id="mini-next">&#8250;</button>
    </div>
    <div class="mini-cal-grid" id="mini-grid"></div>
  `;

  const grid = elMiniCal.querySelector('#mini-grid');
  DAYS_IT.forEach(d => {
    const el = document.createElement('div');
    el.className = 'mini-day-name';
    el.textContent = d[0];
    grid.appendChild(el);
  });

  for (let i = 0; i < startCol; i++) {
    const pd = new Date(firstDay); pd.setDate(pd.getDate()-(startCol-i));
    appendMiniDay(grid, pd, true, allDates);
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    appendMiniDay(grid, new Date(c.getFullYear(), c.getMonth(), d), false, allDates);
  }
  const total = startCol + lastDay.getDate();
  const rem = (7-(total%7))%7;
  for (let i = 1; i <= rem; i++) {
    const nd = new Date(lastDay); nd.setDate(nd.getDate()+i);
    appendMiniDay(grid, nd, true, allDates);
  }

  elMiniCal.querySelector('#mini-prev').addEventListener('click', () => {
    miniCursor = new Date(miniCursor.getFullYear(), miniCursor.getMonth()-1, 1);
    renderMiniCalendar();
  });
  elMiniCal.querySelector('#mini-next').addEventListener('click', () => {
    miniCursor = new Date(miniCursor.getFullYear(), miniCursor.getMonth()+1, 1);
    renderMiniCalendar();
  });
}

function appendMiniDay(grid, date, otherMonth, allDates) {
  const el = document.createElement('div');
  const ds = toDateStr(date);
  el.className = 'mini-day' +
    (otherMonth ? ' other-month' : '') +
    (sameDay(date, state.today) ? ' today' : '') +
    (sameDay(date, state.cursor) && !otherMonth ? ' selected' : '') +
    (allDates.has(ds) ? ' has-event' : '');
  el.textContent = date.getDate();
  el.addEventListener('click', () => {
    state.cursor = new Date(date);
    if (state.view !== 'month') {
      state.view = 'day';
      document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b.dataset.view==='day'));
    }
    render();
  });
  grid.appendChild(el);
}

// ── Upcoming List ────────────────────────────────────────
function renderUpcoming() {
  const todayStr = toDateStr(state.today);
  const upcoming = state.appointments
    .filter(a => a.date >= todayStr)
    .sort((a,b) => a.date.localeCompare(b.date) || (a.start||'').localeCompare(b.start||''))
    .slice(0, 8);

  elUpcoming.innerHTML = '';
  if (upcoming.length === 0) {
    elUpcoming.innerHTML = '<div class="empty-upcoming">Nessun appuntamento</div>';
    return;
  }
  upcoming.forEach(apt => {
    const el = document.createElement('div');
    el.className = 'upcoming-item';
    el.style.borderLeftColor = apt.color || '#4F7EF7';
    el.innerHTML = `
      <div class="up-title">${apt.title}</div>
      <div class="up-date">${formatDateLong(apt.date)}${apt.start?' · '+formatTime(apt.start):''}</div>
    `;
    el.addEventListener('click', () => openEditModal(apt.id));
    elUpcoming.appendChild(el);
  });
}

// ── Popover ──────────────────────────────────────────────
function showPopover(dateStr, event) {
  state.popoverDate = dateStr;
  elPopoverDate.textContent = formatDateLong(dateStr);
  elPopoverList.innerHTML = '';

  const apts = aptsForDate(dateStr);
  if (apts.length === 0) {
    openNewModal(dateStr);
    return;
  }

  apts.forEach(apt => {
    const el = document.createElement('div');
    el.className = 'popover-event';
    el.innerHTML = `
      <div class="popover-dot" style="background:${apt.color||'#4F7EF7'}"></div>
      <div class="popover-event-info">
        <div class="popover-event-title">${apt.title}</div>
        <div class="popover-event-time">${apt.start?formatTime(apt.start):''}${apt.end?' – '+formatTime(apt.end):''}</div>
      </div>
    `;
    el.addEventListener('click', () => { hidePopover(); openEditModal(apt.id); });
    elPopoverList.appendChild(el);
  });

  // Position near click
  const x = Math.min(event.clientX + 10, window.innerWidth - 320);
  const y = Math.min(event.clientY + 10, window.innerHeight - 200);
  elPopover.style.left = `${x}px`;
  elPopover.style.top  = `${y}px`;
  elPopover.classList.remove('hidden');
}

function hidePopover() {
  elPopover.classList.add('hidden');
  state.popoverDate = null;
}

elPopoverAdd.addEventListener('click', () => {
  const d = state.popoverDate;
  hidePopover();
  openNewModal(d);
});

document.addEventListener('click', e => {
  if (!elPopover.classList.contains('hidden') &&
      !elPopover.contains(e.target) &&
      !e.target.closest('.month-day') &&
      !e.target.closest('.week-day-col')) {
    hidePopover();
  }
});

// ── Modal Open/Close ─────────────────────────────────────
function openNewModal(dateStr, time = '') {
  state.editingId = null;
  elModalTitle.textContent = 'Nuovo Appuntamento';
  elAptId.value = '';
  elForm.reset();
  elAptDate.value = dateStr || toDateStr(state.today);
  elAptStart.value = time;
  elBtnDelete.classList.add('hidden');
  setSelectedColor('#4F7EF7');
  openModal();
}

function openEditModal(id) {
  const apt = state.appointments.find(a => a.id === id);
  if (!apt) return;
  state.editingId = id;
  elModalTitle.textContent = 'Modifica Appuntamento';
  elAptId.value = apt.id;
  elAptTitle.value = apt.title || '';
  elAptDate.value = apt.date || '';
  elAptStart.value = apt.start || '';
  elAptEnd.value = apt.end || '';
  elAptLocation.value = apt.location || '';
  elAptPerson.value = apt.person || '';
  elAptNotes.value = apt.notes || '';
  elAptReminder.checked = apt.reminder || false;
  setSelectedColor(apt.color || '#4F7EF7');
  elBtnDelete.classList.remove('hidden');
  openModal();
}

function openModal() {
  elModalOverlay.classList.add('open');
  setTimeout(() => elAptTitle.focus(), 100);
}

function closeModal() {
  elModalOverlay.classList.remove('open');
  state.editingId = null;
}

// ── Color Picker ─────────────────────────────────────────
function setSelectedColor(color) {
  state.selectedColor = color;
  document.querySelectorAll('.color-dot').forEach(dot => {
    dot.classList.toggle('active', dot.dataset.color === color);
  });
}

elColorPicker.addEventListener('click', e => {
  const dot = e.target.closest('.color-dot');
  if (dot) setSelectedColor(dot.dataset.color);
});

// ── Form Submit ──────────────────────────────────────────
elForm.addEventListener('submit', e => {
  e.preventDefault();
  const apt = {
    id:       state.editingId || uniqueId(),
    title:    elAptTitle.value.trim(),
    date:     elAptDate.value,
    start:    elAptStart.value,
    end:      elAptEnd.value,
    location: elAptLocation.value.trim(),
    person:   elAptPerson.value.trim(),
    notes:    elAptNotes.value.trim(),
    color:    state.selectedColor,
    reminder: elAptReminder.checked,
  };

  if (state.editingId) {
    const idx = state.appointments.findIndex(a => a.id === state.editingId);
    if (idx !== -1) state.appointments[idx] = apt;
  } else {
    state.appointments.push(apt);
  }

  saveData();
  closeModal();
  render();

  if (apt.reminder) scheduleReminder(apt);
});

// ── Delete ───────────────────────────────────────────────
elBtnDelete.addEventListener('click', () => {
  if (!state.editingId) return;
  if (!confirm('Eliminare questo appuntamento?')) return;
  state.appointments = state.appointments.filter(a => a.id !== state.editingId);
  saveData();
  closeModal();
  render();
});

// ── Reminders (Notification API) ─────────────────────────
function scheduleReminder(apt) {
  if (!('Notification' in window)) return;
  Notification.requestPermission().then(perm => {
    if (perm !== 'granted') return;
    const [y,m,d] = apt.date.split('-').map(Number);
    const [h=9,min=0] = (apt.start||'09:00').split(':').map(Number);
    const aptTime = new Date(y,m-1,d,h,min,0).getTime();
    const now = Date.now();
    const delay = aptTime - now - 10 * 60 * 1000; // 10 min before
    if (delay > 0) {
      setTimeout(() => {
        new Notification(`Promemoria: ${apt.title}`, {
          body: `${apt.date} alle ${apt.start}${apt.location?' · '+apt.location:''}`,
          icon: ''
        });
      }, delay);
    }
  });
}

// ── Navigation ───────────────────────────────────────────
document.getElementById('btn-prev').addEventListener('click', () => {
  navigate(-1);
});
document.getElementById('btn-next').addEventListener('click', () => {
  navigate(1);
});
document.getElementById('btn-today').addEventListener('click', () => {
  state.cursor = new Date(state.today);
  miniCursor = new Date(state.today);
  render();
});

function navigate(dir) {
  const c = state.cursor;
  if (state.view === 'month') {
    state.cursor = new Date(c.getFullYear(), c.getMonth() + dir, 1);
    miniCursor = new Date(state.cursor);
  } else if (state.view === 'week') {
    state.cursor = new Date(c.getFullYear(), c.getMonth(), c.getDate() + dir * 7);
  } else {
    state.cursor = new Date(c.getFullYear(), c.getMonth(), c.getDate() + dir);
    miniCursor = new Date(state.cursor);
  }
  render();
}

// ── View Buttons ─────────────────────────────────────────
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.view = btn.dataset.view;
    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

// ── New Appointment from Sidebar ─────────────────────────
document.getElementById('btn-new-appointment').addEventListener('click', () => {
  openNewModal(toDateStr(state.today));
});

// ── Modal Close ──────────────────────────────────────────
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('btn-cancel').addEventListener('click', closeModal);
elModalOverlay.addEventListener('click', e => {
  if (e.target === elModalOverlay) closeModal();
});

// ── Keyboard shortcuts ───────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (elModalOverlay.classList.contains('open')) closeModal();
    else hidePopover();
  }
  if (e.key === 'n' && !elModalOverlay.classList.contains('open') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
    openNewModal(toDateStr(state.cursor));
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !elModalOverlay.classList.contains('open')) {
    navigate(e.key === 'ArrowLeft' ? -1 : 1);
  }
});

// ── Bootstrap ────────────────────────────────────────────
render();
