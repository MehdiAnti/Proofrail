import { STORAGE_KEY, createEmptyWorkspace, createMission, createEvidence, evaluateQualityGates, normalizeWorkspace } from './core.js';

const root = document.querySelector('#view-root');
const missionDialog = document.querySelector('#mission-dialog');
const evidenceDialog = document.querySelector('#evidence-dialog');
const state = { view: 'overview', selectedMission: null, filter: 'all', search: '' };
let workspace = loadWorkspace();

function loadWorkspace() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeWorkspace(JSON.parse(raw)) : createEmptyWorkspace();
  } catch (error) {
    console.error('Could not load Proofrail workspace:', error);
    return createEmptyWorkspace();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    return true;
  } catch (error) {
    console.error('Could not save Proofrail workspace:', error);
    toast('Browser storage is unavailable or full. Export your data before continuing.', 'error');
    return false;
  }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'DATE UNKNOWN';
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  return days === 0 ? 'TODAY' : days === 1 ? '1 DAY AGO' : `${days} DAYS AGO`;
}
function statusLabel(status) {
  return ({ planned: 'Planned', 'in-progress': 'In progress', completed: 'Completed', blocked: 'Blocked', recorded: 'Recorded', verified: 'Verified' })[status] ?? status;
}
function statusChip(status) {
  return `<span class="status-chip ${escapeHtml(status)}">${escapeHtml(statusLabel(status))}</span>`;
}
function missionProgress(mission) {
  return mission.tasks.length ? Math.round(mission.tasks.filter(task => task.done).length / mission.tasks.length * 100) : 0;
}
function updateNavigation() {
  document.querySelectorAll('[data-view]').forEach(link => link.classList.toggle('active', link.dataset.view === state.view));
  document.querySelector('#mission-nav-count').textContent = workspace.missions.length;
  document.querySelector('#breadcrumb-current').textContent = state.view === 'detail' ? 'Mission detail' : ({ overview: 'Overview', missions: 'Missions', evidence: 'Evidence ledger', quality: 'Quality gates' })[state.view];
}
function render() {
  updateNavigation();
  const renderers = { overview: renderOverview, missions: renderMissions, evidence: renderEvidence, quality: renderQuality };
  root.innerHTML = state.view === 'detail' ? renderMissionDetail() : renderers[state.view]();
}
function heading(kicker, title, subtitle, action = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
}
function emptyState(title, copy, action = '') {
  return `<div class="empty-state"><div class="empty-icon">⌘</div><strong>${title}</strong><p>${copy}</p>${action}</div>`;
}
function missionRows(items) {
  if (!items.length) return emptyState('No missions yet', 'Start with one concrete outcome. Track the work, then attach evidence to prove what changed.', '<button class="button button-primary button-small" data-action="new-mission">Create your first mission →</button>');
  return `<div class="mission-list">${items.map(m => `<article class="mission-row"><div class="mission-symbol">⌘</div><div class="mission-row-main"><div class="mission-name">${escapeHtml(m.title)}</div><div class="mission-description">${escapeHtml(m.description || 'No outcome description added yet.')}</div><div class="mission-meta"><span>${missionProgress(m)}% CHECKLIST</span><span>UPDATED ${timeAgo(m.updatedAt)}</span></div></div>${statusChip(m.status)}<button class="text-link" data-action="open-mission" data-id="${escapeHtml(m.id)}">Open →</button></article>`).join('')}</div>`;
}
function evidenceRows(items, limit = 5) {
  if (!items.length) return '<div class="empty-ledger">No evidence recorded. Add a test result, review, security check, code change, or manual observation.</div>';
  const icons = { test: '✓', review: '⌕', security: '◇', change: '⌘', note: '≡' };
  return items.slice(0, limit).map(item => `<article class="ledger-item"><div class="ledger-icon">${icons[item.kind] ?? '≡'}</div><div class="ledger-main"><div class="ledger-title">${escapeHtml(item.title)}</div><div class="ledger-detail">${escapeHtml(item.detail)}</div><div class="ledger-time">${escapeHtml(item.kind.toUpperCase())} · ${formatDate(item.createdAt)}</div></div>${statusChip(item.status)}</article>`).join('');
}
function gateRows(gates, compact = false) {
  return `<div class="gate-list">${gates.map(g => `<div class="gate-row"><span class="gate-icon ${g.passed ? 'passed' : ''}">${g.passed ? '✓' : '·'}</span><div><div class="gate-name">${escapeHtml(g.title)}</div>${compact ? '' : `<div class="gate-desc">${escapeHtml(g.description)}</div>`}</div><span class="gate-state ${g.passed ? 'passed' : ''}">${g.status}</span></div>`).join('')}</div>`;
}
function renderOverview() {
  const active = workspace.missions.filter(m => m.status === 'in-progress').length;
  const completed = workspace.missions.filter(m => m.status === 'completed').length;
  const verified = workspace.evidence.filter(e => e.status === 'verified').length;
  const gates = evaluateQualityGates(workspace);
  const recent = [...workspace.missions].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
  const evidence = [...workspace.evidence].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
  return `${heading('MISSION CONTROL / 01', 'Build with proof.', 'A clear view of intent, execution, and verified outcomes.', '<button class="button button-primary" data-action="new-mission">＋ New mission</button>')}
    <section class="stats-grid">
      <article class="stat-card"><div class="stat-label">Total missions</div><div class="stat-value">${String(workspace.missions.length).padStart(2, '0')}</div><div class="stat-foot">Across this workspace</div></article>
      <article class="stat-card"><div class="stat-label">In progress</div><div class="stat-value">${String(active).padStart(2, '0')}</div><div class="stat-foot">Active execution tracks</div></article>
      <article class="stat-card"><div class="stat-label">Completed</div><div class="stat-value">${String(completed).padStart(2, '0')}</div><div class="stat-foot">Marked complete by you</div></article>
      <article class="stat-card"><div class="stat-label">Verified evidence</div><div class="stat-value lime">${String(verified).padStart(2, '0')}</div><div class="stat-foot">Explicitly reviewed records</div></article>
    </section>
    <div class="content-grid">
      <div class="section-stack">
        <section class="panel"><div class="panel-header"><div><div class="panel-title">Active missions</div><div class="panel-subtitle">The work currently on your rail</div></div><button class="text-link" data-action="navigate" data-view="missions">View all →</button></div>${missionRows(recent)}</section>
        <section class="panel"><div class="panel-header"><div><div class="panel-title">Recent evidence</div><div class="panel-subtitle">An audit trail of recorded outcomes</div></div><button class="text-link" data-action="navigate" data-view="evidence">Open ledger →</button></div>${evidenceRows(evidence, 4)}</section>
      </div>
      <div class="section-stack">
        <section class="panel"><div class="panel-header"><div><div class="panel-title">Quality gates</div><div class="panel-subtitle">Workspace readiness checks</div></div><button class="text-link" data-action="navigate" data-view="quality">Inspect →</button></div>${gateRows(gates, true)}</section>
        <section class="panel"><div class="panel-title">Operating principle</div><div class="panel-subtitle">Progress is not proof.</div><p class="body-copy">A task can be marked complete. An evidence record can be saved. But only an explicitly reviewed record counts as verified.</p><div class="about-note"><span class="status-pulse"></span> Evidence-first by default</div></section>
      </div>
    </div>`;
}
function renderMissions() {
  const query = state.search.toLowerCase();
  const filtered = workspace.missions.filter(m => (state.filter === 'all' || m.status === state.filter) && `${m.title} ${m.description}`.toLowerCase().includes(query));
  const filters = ['all', 'planned', 'in-progress', 'completed', 'blocked'];
  const cards = filtered.length ? filtered.map(m => `<article class="mission-card">
    <div class="mission-card-top"><div><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.description || 'No outcome description added yet.')}</p></div>${statusChip(m.status)}</div>
    ${m.repository ? `<a class="repo-link" href="${escapeHtml(m.repository)}" target="_blank" rel="noreferrer">↗ ${escapeHtml(m.repository.replace('https://github.com/', ''))}</a>` : ''}
    <div class="progress-track"><div class="progress-fill" style="width:${missionProgress(m)}%"></div></div>
    <div class="mission-card-footer"><span>${m.tasks.filter(t => t.done).length} / ${m.tasks.length} CHECKLIST ITEMS</span><span>CREATED ${formatDate(m.createdAt)}</span></div>
    <div class="mission-card-actions"><button class="button button-quiet button-small" data-action="open-mission" data-id="${escapeHtml(m.id)}">Open mission →</button><button class="button button-quiet button-small" data-action="add-evidence" data-id="${escapeHtml(m.id)}">＋ Add evidence</button></div>
  </article>`).join('') : emptyState('No matching missions', 'Try another filter or search term, or create a new mission.');
  return `${heading('WORKSPACE / MISSIONS', 'Mission board.', 'Turn software work into clear, reviewable outcomes.', '<button class="button button-primary" data-action="new-mission">＋ New mission</button>')}
    <section class="panel"><div class="panel-header panel-header-wrap"><div class="filter-row">${filters.map(f => `<button class="filter-button ${state.filter === f ? 'active' : ''}" data-action="filter-missions" data-filter="${f}">${f === 'all' ? 'All' : statusLabel(f)}</button>`).join('')}</div><input class="search-input" id="mission-search" placeholder="Search missions..." value="${escapeHtml(state.search)}" aria-label="Search missions"></div><div class="section-stack">${cards}</div></section>`;
}
function renderMissionDetail() {
  const mission = workspace.missions.find(item => item.id === state.selectedMission);
  if (!mission) { state.view = 'missions'; return renderMissions(); }
  const linked = workspace.evidence.filter(item => item.missionId === mission.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const progress = missionProgress(mission);
  return `${heading('MISSION DETAIL / TRACKING', 'Mission workspace.', 'One outcome. A visible checklist. Evidence attached to the work.', '<button class="button button-quiet" data-action="navigate" data-view="missions">← Back to missions</button>')}
    <div class="detail-layout"><div class="section-stack">
      <section class="panel"><div class="panel-header panel-header-wrap"><div>${statusChip(mission.status)}<div class="eyebrow detail-kicker">MISSION OBJECTIVE</div><h2 class="detail-title">${escapeHtml(mission.title)}</h2><p class="detail-description">${escapeHtml(mission.description || 'No outcome description added yet.')}</p>${mission.repository ? `<p><a class="repo-link" href="${escapeHtml(mission.repository)}" target="_blank" rel="noreferrer">↗ ${escapeHtml(mission.repository)}</a></p>` : ''}</div><select id="mission-status" aria-label="Mission status"><option value="planned" ${mission.status === 'planned' ? 'selected' : ''}>Planned</option><option value="in-progress" ${mission.status === 'in-progress' ? 'selected' : ''}>In progress</option><option value="completed" ${mission.status === 'completed' ? 'selected' : ''}>Completed</option><option value="blocked" ${mission.status === 'blocked' ? 'selected' : ''}>Blocked</option></select></div>
      <div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><div class="mission-card-footer"><span>ACCEPTANCE CHECKLIST</span><span>${progress}% COMPLETE</span></div>
      <div class="task-list">${mission.tasks.map(task => `<label class="task-item ${task.done ? 'done' : ''}"><input type="checkbox" data-action="toggle-task" data-id="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}><span>${escapeHtml(task.title)}</span></label>`).join('')}</div></section>
      <section class="panel"><div class="panel-header"><div><div class="panel-title">Mission evidence</div><div class="panel-subtitle">Records linked to this outcome</div></div><button class="button button-primary button-small" data-action="add-evidence" data-id="${escapeHtml(mission.id)}">＋ Add evidence</button></div>${evidenceRows(linked, 30)}</section>
    </div><div class="section-stack">
      <section class="panel"><div class="panel-title">Mission snapshot</div><div class="gate-list snapshot-list"><div class="gate-row"><span class="gate-icon">⌘</span><div><div class="gate-name">Created</div><div class="gate-desc">${formatDate(mission.createdAt)}</div></div></div><div class="gate-row"><span class="gate-icon">✓</span><div><div class="gate-name">Checklist</div><div class="gate-desc">${mission.tasks.filter(t => t.done).length} of ${mission.tasks.length} complete</div></div></div><div class="gate-row"><span class="gate-icon">▤</span><div><div class="gate-name">Evidence records</div><div class="gate-desc">${linked.length} total · ${linked.filter(e => e.status === 'verified').length} verified</div></div></div></div></section>
      <section class="panel"><div class="panel-title">Completion rule</div><p class="body-copy">Checklist completion is a progress signal, not a quality verdict. Record test output and review findings before considering the outcome proven.</p></section>
    </div></div>`;
}
function renderEvidence() {
  const items = [...workspace.evidence].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const filtered = items.filter(e => state.filter === 'all' || e.status === state.filter);
  return `${heading('AUDIT / EVIDENCE LEDGER', 'Every claim needs a trail.', 'A chronological record of test output, reviews, security checks, and changes.', '<button class="button button-primary" data-action="add-evidence">＋ Add evidence</button>')}
    <section class="panel"><div class="panel-header panel-header-wrap"><div><div class="panel-title">Evidence records</div><div class="panel-subtitle">${items.length} records · ${items.filter(e => e.status === 'verified').length} verified · ${items.filter(e => e.status === 'blocked').length} blocked</div></div><div class="filter-row">${['all', 'verified', 'recorded', 'blocked'].map(f => `<button class="filter-button ${state.filter === f ? 'active' : ''}" data-action="filter-evidence" data-filter="${f}">${f === 'all' ? 'All' : statusLabel(f)}</button>`).join('')}</div></div>
    ${filtered.length ? `<div class="activity-list">${evidenceRows(filtered, 200)}</div>` : emptyState('No evidence in this view', 'Add a test result, review, or manual observation to create an audit trail.')}</section>`;
}
function renderQuality() {
  const gates = evaluateQualityGates(workspace);
  const passed = gates.filter(g => g.passed).length;
  return `${heading('CONTROL PLANE / QUALITY', 'Quality gates.', 'Transparent checks over the workspace state — no simulated test runs or invented green ticks.')}
    <section class="panel"><div class="gate-score"><div class="score-number">${passed}/${gates.length}</div><div><div class="score-label">Workspace checks passed</div><div class="score-caption">These are local workflow checks, not a substitute for running your project test suite.</div></div></div>
    ${gates.map(g => `<div class="gate-detail-row"><span class="gate-icon ${g.passed ? 'passed' : ''}">${g.passed ? '✓' : '·'}</span><div><strong>${escapeHtml(g.title)}</strong><p>${escapeHtml(g.description)}</p></div><span class="gate-state ${g.passed ? 'passed' : ''}">${g.status}</span></div>`).join('')}</section>
    <section class="panel"><div class="panel-title">What these gates do not claim</div><p class="body-copy">Proofrail does not execute repository tests, inspect source code, scan dependencies, or verify a GitHub commit in this MVP. Those results must be run in the target environment and recorded as evidence. A record marked “verified” means a human explicitly reviewed it.</p></section>`;
}
function toast(message, type = 'success') {
  let region = document.querySelector('.toast-region');
  if (!region) { region = document.createElement('div'); region.className = 'toast-region'; region.setAttribute('aria-live', 'polite'); document.body.append(region); }
  const node = document.createElement('div');
  node.className = `toast ${type === 'error' ? 'error' : ''}`;
  node.textContent = message;
  region.append(node);
  setTimeout(() => node.remove(), 3200);
}
function openMissionDialog() {
  document.querySelector('#mission-form').reset();
  missionDialog.showModal();
  document.querySelector('#mission-title').focus();
}
function openEvidenceDialog(missionId = null) {
  document.querySelector('#evidence-form').reset();
  evidenceDialog.dataset.missionId = missionId ?? '';
  evidenceDialog.showModal();
  document.querySelector('#evidence-title').focus();
}
function downloadWorkspace() {
  const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `proofrail-workspace-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Workspace export prepared.');
}

root.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id, view, filter } = control.dataset;
  if (action === 'new-mission') openMissionDialog();
  if (action === 'add-evidence') openEvidenceDialog(id ?? null);
  if (action === 'navigate') {
    state.view = view; state.selectedMission = null; state.filter = 'all'; state.search = '';
    if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
    render();
  }
  if (action === 'open-mission') { state.view = 'detail'; state.selectedMission = id; render(); }
  if (action === 'filter-missions' || action === 'filter-evidence') { state.filter = filter; render(); }
});
root.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'mission-status') {
    const mission = workspace.missions.find(m => m.id === state.selectedMission);
    if (mission) { mission.status = target.value; mission.updatedAt = new Date().toISOString(); if (persist()) render(); }
  }
  if (target.matches('[data-action="toggle-task"]')) {
    const mission = workspace.missions.find(m => m.id === state.selectedMission);
    const task = mission?.tasks.find(t => t.id === target.dataset.id);
    if (task) { task.done = target.checked; mission.updatedAt = new Date().toISOString(); if (persist()) render(); }
  }
});
root.addEventListener('input', event => {
  if (event.target.id !== 'mission-search') return;
  const cursor = event.target.selectionStart;
  state.search = event.target.value;
  const scroll = window.scrollY;
  render();
  const input = document.querySelector('#mission-search');
  input?.focus();
  input?.setSelectionRange(cursor, cursor);
  window.scrollTo(0, scroll);
});
document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
document.querySelector('#mission-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  try {
    const mission = createMission({ title: data.get('title'), description: data.get('description'), repository: data.get('repository') });
    workspace.missions.unshift(mission);
    if (persist()) { missionDialog.close(); state.view = 'detail'; state.selectedMission = mission.id; render(); toast('Mission created. Define the outcome and track the work.'); }
    else workspace.missions = workspace.missions.filter(item => item.id !== mission.id);
  } catch (error) { toast(error.message, 'error'); }
});
document.querySelector('#evidence-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  try {
    const evidence = createEvidence({ title: data.get('title'), kind: data.get('kind'), detail: data.get('detail'), status: data.get('status'), missionId: evidenceDialog.dataset.missionId || null });
    workspace.evidence.unshift(evidence);
    if (persist()) { evidenceDialog.close(); render(); toast('Evidence saved to the ledger.'); }
    else workspace.evidence = workspace.evidence.filter(item => item.id !== evidence.id);
  } catch (error) { toast(error.message, 'error'); }
});
document.querySelector('#export-data').addEventListener('click', downloadWorkspace);
document.querySelector('#help-button').addEventListener('click', () => document.querySelector('#about-dialog').showModal());
window.addEventListener('hashchange', () => {
  const view = location.hash.slice(1);
  if (['overview', 'missions', 'evidence', 'quality'].includes(view)) { state.view = view; state.selectedMission = null; state.filter = 'all'; render(); }
});
const initialView = location.hash.slice(1);
if (['overview', 'missions', 'evidence', 'quality'].includes(initialView)) state.view = initialView;
render();
