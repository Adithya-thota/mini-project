import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const serviceWorkerSource = await readFile(new URL('../public/firebase-messaging-sw.js', import.meta.url), 'utf8');

function loadWorker({ clients = [], openWindow = async (url) => ({ url }), showNotification = async () => {} } = {}) {
  const listeners = new Map();
  let backgroundHandler;
  const self = {
    location: { origin: 'https://taskmate.example', href: 'https://taskmate.example/firebase-messaging-sw.js' },
    clients: {
      matchAll: async () => clients,
      openWindow,
    },
    registration: { showNotification },
    addEventListener: (type, callback) => listeners.set(type, callback),
  };
  const firebase = {
    initializeApp: () => {},
    messaging: () => ({ onBackgroundMessage: (callback) => { backgroundHandler = callback; } }),
  };
  vm.runInNewContext(serviceWorkerSource, { self, firebase, URL, Object, Promise, importScripts: () => {} });
  return { listeners, get backgroundHandler() { return backgroundHandler; } };
}

test('notification click navigates and focuses an existing TaskMate window before closing', async () => {
  const calls = [];
  const client = {
    url: 'https://taskmate.example/dashboard',
    navigate: async (url) => { calls.push(['navigate', url]); },
    focus: async () => { calls.push(['focus']); },
  };
  const worker = loadWorker({ clients: [client] });
  let closed = false;
  let pending;
  worker.listeners.get('notificationclick')({
    notification: { data: { url: '/tasks?taskId=task-123' }, close: () => { closed = true; } },
    waitUntil: (promise) => { pending = promise; },
  });
  assert.equal(closed, false);
  await pending;
  assert.deepEqual(calls, [['navigate', 'https://taskmate.example/tasks?taskId=task-123'], ['focus']]);
  assert.equal(closed, true);
});

test('notification click opens a TaskMate window when none exists', async () => {
  const calls = [];
  const worker = loadWorker({ clients: [], openWindow: async (url) => { calls.push(url); return {}; } });
  let closed = false;
  let pending;
  worker.listeners.get('notificationclick')({
    notification: { data: { url: 'https://taskmate.example/tasks?taskId=task-456' }, close: () => { closed = true; } },
    waitUntil: (promise) => { pending = promise; },
  });
  await pending;
  assert.deepEqual(calls, ['https://taskmate.example/tasks?taskId=task-456']);
  assert.equal(closed, true);
});

test('background message keeps a same-origin task destination and rejects external URLs', async () => {
  const shown = [];
  const worker = loadWorker({ showNotification: async (...args) => { shown.push(args); } });
  await worker.backgroundHandler({ data: { title: 'Task reminder', body: 'Task is due', url: '/tasks?taskId=task-789' } });
  await worker.backgroundHandler({ data: { title: 'Task reminder', url: 'https://attacker.example/' } });
  assert.equal(shown[0][1].data.url, '/tasks?taskId=task-789');
  assert.equal(shown[1][1].data.url, '/tasks');
});
