export const STORAGE_KEY = 'proofrail.workspace.v1';

export function createId(prefix = 'item') {
  return `${prefix}_${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`}`;
}

export function isValidRepositoryUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'github.com' && /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function createMission({ title, description = '', repository = '' }, now = new Date()) {
  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) throw new Error('A mission title is required.');
  if (cleanTitle.length > 100) throw new Error('Mission titles must be 100 characters or fewer.');
  const repo = String(repository ?? '').trim();
  if (repo && !isValidRepositoryUrl(repo)) throw new Error('Enter a valid GitHub repository URL.');
  const timestamp = now.toISOString();
  return {
    id: createId('mission'),
    title: cleanTitle,
    description: String(description ?? '').trim().slice(0, 600),
    repository: repo,
    status: 'planned',
    createdAt: timestamp,
    updatedAt: timestamp,
    tasks: [
      { id: createId('task'), title: 'Define acceptance criteria', done: false },
      { id: createId('task'), title: 'Implement the change', done: false },
      { id: createId('task'), title: 'Run relevant checks', done: false },
      { id: createId('task'), title: 'Review and record evidence', done: false }
    ]
  };
}

export function createEvidence({ title, kind, detail, status = 'recorded', missionId = null }, now = new Date()) {
  const cleanTitle = String(title ?? '').trim();
  const cleanDetail = String(detail ?? '').trim();
  if (!cleanTitle || !cleanDetail) throw new Error('Evidence title and details are required.');
  if (!['test', 'review', 'security', 'change', 'note'].includes(kind)) throw new Error('Unsupported evidence type.');
  if (!['recorded', 'verified', 'blocked'].includes(status)) throw new Error('Unsupported verification status.');
  return {
    id: createId('evidence'),
    title: cleanTitle.slice(0, 120),
    kind,
    detail: cleanDetail.slice(0, 2000),
    status,
    missionId: missionId || null,
    createdAt: now.toISOString()
  };
}

export function evaluateQualityGates(workspace) {
  const missions = Array.isArray(workspace?.missions) ? workspace.missions : [];
  const evidence = Array.isArray(workspace?.evidence) ? workspace.evidence : [];
  const completed = missions.filter(item => item.status === 'completed');
  const gates = [
    { id: 'mission', title: 'Mission is defined', description: 'At least one mission has a clear title and outcome.', passed: missions.length > 0 && missions.every(item => typeof item.title === 'string' && item.title.trim().length > 0) },
    { id: 'acceptance', title: 'Acceptance work is tracked', description: 'Completed missions have all checklist items checked.', passed: completed.every(item => Array.isArray(item.tasks) && item.tasks.length > 0 && item.tasks.every(task => task.done === true)) },
    { id: 'evidence', title: 'Verified evidence exists', description: 'At least one evidence record is explicitly verified.', passed: evidence.some(item => item.status === 'verified') },
    { id: 'failure', title: 'No unresolved failed evidence', description: 'No evidence item is currently marked blocked.', passed: !evidence.some(item => item.status === 'blocked') }
  ];
  return gates.map(gate => ({ ...gate, status: gate.passed ? 'passed' : 'pending' }));
}

export function createEmptyWorkspace() {
  return { version: 1, missions: [], evidence: [] };
}

export function normalizeWorkspace(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid workspace file.');
  if (input.version !== 1 || !Array.isArray(input.missions) || !Array.isArray(input.evidence)) throw new Error('Unsupported workspace format.');
  const missions = input.missions.map(item => {
    if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || !Array.isArray(item.tasks)) throw new Error('Workspace contains an invalid mission.');
    if (!['planned', 'in-progress', 'completed', 'blocked'].includes(item.status)) throw new Error('Workspace contains an invalid mission status.');
    const tasks = item.tasks.map(task => {
      if (!task || typeof task !== 'object' || typeof task.id !== 'string' || typeof task.title !== 'string') throw new Error('Workspace contains an invalid task.');
      return { id: task.id.slice(0, 120), title: task.title.slice(0, 160), done: task.done === true };
    });
    const repository = typeof item.repository === 'string' ? item.repository.slice(0, 500) : '';
    if (repository && !isValidRepositoryUrl(repository)) throw new Error('Workspace contains an invalid repository URL.');
    return {
      id: item.id.slice(0, 120),
      title: item.title.trim().slice(0, 100),
      description: String(item.description ?? '').slice(0, 600),
      repository,
      status: item.status,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date(0).toISOString(),
      tasks
    };
  });
  const evidence = input.evidence.map(item => {
    if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || !['test', 'review', 'security', 'change', 'note'].includes(item.kind) || !['recorded', 'verified', 'blocked'].includes(item.status)) {
      throw new Error('Workspace contains invalid evidence.');
    }
    return {
      id: item.id.slice(0, 120),
      title: item.title.trim().slice(0, 120),
      kind: item.kind,
      detail: String(item.detail ?? '').slice(0, 2000),
      status: item.status,
      missionId: typeof item.missionId === 'string' ? item.missionId.slice(0, 120) : null,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString()
    };
  });
  return { version: 1, missions, evidence };
}
