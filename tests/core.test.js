import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMission, createEvidence, evaluateQualityGates,
  normalizeWorkspace, createEmptyWorkspace, isValidRepositoryUrl
} from '../src/core.js';

test('creates a mission with a useful default checklist', () => {
  const mission = createMission({ title: '  Ship the feature  ', description: 'Done means usable.' }, new Date('2026-11-29T10:00:00.000Z'));
  assert.equal(mission.title, 'Ship the feature');
  assert.equal(mission.tasks.length, 4);
  assert.equal(mission.status, 'planned');
  assert.equal(mission.createdAt, '2026-11-29T10:00:00.000Z');
});

test('rejects missing titles and invalid repository URLs', () => {
  assert.throws(() => createMission({ title: ' ' }), /title is required/i);
  assert.throws(() => createMission({ title: 'Valid', repository: 'http://github.com/a/b' }), /valid GitHub/i);
  assert.equal(isValidRepositoryUrl('https://github.com/octocat/hello-world'), true);
  assert.equal(isValidRepositoryUrl('https://github.com.evil.example/octocat/repo'), false);
  assert.equal(isValidRepositoryUrl('https://github.com/octocat/repo?redirect=1'), false);
});

test('quality gates distinguish pending evidence from verified proof', () => {
  const workspace = createEmptyWorkspace();
  workspace.missions.push(createMission({ title: 'Build' }));
  assert.equal(evaluateQualityGates(workspace).find(g => g.id === 'evidence').status, 'pending');
  workspace.evidence.push(createEvidence({ title: 'Tests', kind: 'test', detail: 'node --test: pass', status: 'verified' }));
  assert.equal(evaluateQualityGates(workspace).find(g => g.id === 'evidence').status, 'passed');
});

test('completed missions require every acceptance task to be complete', () => {
  const mission = createMission({ title: 'Release' });
  mission.status = 'completed';
  const workspace = { ...createEmptyWorkspace(), missions: [mission] };
  assert.equal(evaluateQualityGates(workspace).find(g => g.id === 'acceptance').status, 'pending');
  mission.tasks.forEach(task => { task.done = true; });
  assert.equal(evaluateQualityGates(workspace).find(g => g.id === 'acceptance').status, 'passed');
});

test('workspace normalization rejects malformed missions and sanitizes task flags', () => {
  const workspace = normalizeWorkspace({
    version: 1,
    missions: [{ id: 'm1', title: 'Mission', status: 'planned', tasks: [{ id: 't1', title: 'Test', done: 'yes' }] }],
    evidence: []
  });
  assert.equal(workspace.missions[0].tasks[0].done, false);
  assert.throws(() => normalizeWorkspace({ version: 9, missions: [], evidence: [] }), /Unsupported workspace/i);
  assert.throws(() => normalizeWorkspace({ version: 1, missions: [{ id: 'm1', title: 'Bad', tasks: [] }], evidence: [] }), /mission status/i);
});

test('evidence requires a supported type, status, title, and details', () => {
  assert.throws(() => createEvidence({ title: '', kind: 'test', detail: 'output' }), /required/i);
  assert.throws(() => createEvidence({ title: 'Run', kind: 'unknown', detail: 'output' }), /type/i);
  assert.throws(() => createEvidence({ title: 'Run', kind: 'test', detail: 'output', status: 'trusted' }), /status/i);
});
