import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { analyzeTransition } from '../../src/services/transitionInsights/index.ts';
import { buildTransitionFeedback } from '../../src/services/transitionInsights/feedbackAdapter.ts';
import { adaptTransitionContext } from '../../src/services/transitionInsights/contextAdapter.ts';
import { enhanceTransitionTone, localTransitionToneEndpoint, toneRequestFor } from '../../src/services/transitionInsights/aiEnhancer.ts';
import { transitionToneOptions, transitionToneOrigin, transitionTonePath } from '../../src/services/transitionInsights/toneContract.ts';
import { createLocalToneHandler } from '../../server/transitionInsightsTone.ts';

function result(studentText: string, speech?: string) {
  const { analysisInput, feedbackContext } = adaptTransitionContext({
    studentText, ...(speech ? { speech: { confirmation: 'pending_confirmation', value: speech } } : {}),
  });
  return buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
}

const sentinel = 'PRIVATE-STUDENT@EXAMPLE.INVALID';
const education = result('作業寫到半夜，睡不飽。' + sentinel);
const payload = toneRequestFor(education)!;
const choices = transitionToneOptions(payload);
const valid = { empathyOpening: choices.empathyOpening[1], reflectionPrompt: choices.reflectionPrompt[1] };
const endpoint = localTransitionToneEndpoint(true, transitionToneOrigin)!;
const signal = new AbortController().signal;
function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json', 'x-transition-mode': 'mock' },
  });
}

test('opt-in sends only reviewed template text and returns an overlay without touching rules, tasks or sharing', async () => {
  const before = structuredClone(education);
  const send: typeof fetch = async (_, options) => {
    assert.deepEqual(JSON.parse(String(options?.body)), payload);
    assert.ok(!String(options?.body).includes(sentinel));
    assert.equal(options?.credentials, 'omit');
    return response(valid);
  };
  assert.deepEqual(await enhanceTransitionTone(education, { endpoint, signal, send }), { kind: 'mock', tone: valid });
  assert.deepEqual(education, before);
});

test('direct crisis, mixed crisis and pending speech crisis never call the transport', async () => {
  let calls = 0;
  const send: typeof fetch = async () => { calls++; return response(valid); };
  for (const feedback of [
    result('同學一直威脅我，不准我告訴老師。'),
    result('好多科段考不知道要從哪裡開始。同學一直威脅我。'),
    result('今天好多作業。', '我現在就要傷害自己。'),
  ]) {
    assert.equal(feedback.mode, 'safety');
    assert.deepEqual(await enhanceTransitionTone(feedback, { endpoint, signal, send }), { kind: 'fallback' });
  }
  assert.equal(calls, 0);
});

test('static sites do not resolve an endpoint; unknown dynamic text cannot pass an allowlisted field', async () => {
  assert.equal(localTransitionToneEndpoint(false, transitionToneOrigin), undefined);
  assert.equal(localTransitionToneEndpoint(false, 'https://example.github.io'), undefined);
  assert.equal(localTransitionToneEndpoint(true, 'https://example.github.io'), undefined);
  assert.equal(localTransitionToneEndpoint(false, 'https://example.vercel.app'), undefined);
  const send: typeof fetch = async () => assert.fail('no request expected');
  assert.deepEqual(await enhanceTransitionTone(education, { signal, send }), { kind: 'fallback' });
  assert.equal(education.mode, 'education');
  const tainted = { ...education, forRadarDashboard: { ...education.forRadarDashboard, empathyOpening: sentinel } };
  assert.deepEqual(await enhanceTransitionTone(tainted, { endpoint, signal, send }), { kind: 'fallback' });
});

test('transport, timeout, HTTP status and unsafe response fail closed without retries', async () => {
  const attempts: (() => Promise<Response>)[] = [
    ...[401, 403, 404, 429, 500, 503].map(status => async () => response({}, status)),
    async () => { throw Error('offline'); },
    async () => new Response('not json', { headers: { 'content-type': 'application/json', 'x-transition-mode': 'mock' } }),
    async () => response({}),
    async () => new Response(JSON.stringify(valid), { headers: { 'content-type': 'application/json', 'x-transition-mode': 'gemini' } }),
    async () => response({ ...valid, microTasks: ['overridden'] }),
    async () => response({ ...valid, reflectionPrompt: '<a href="https://example.invalid">輸入資料</a>' }),
    async () => response({ ...valid, empathyOpening: '你有心理疾病，同學都比你強。' }),
    async () => response({ ...valid, empathyOpening: '你本週已經完成所有作業。' }),
    async () => response({ ...valid, empathyOpening: 42 }),
    async () => response({ ...valid, empathyOpening: '測'.repeat(200) }),
  ];
  for (const attempt of attempts) {
    let count = 0;
    const send: typeof fetch = () => { count++; return attempt(); };
    assert.deepEqual(await enhanceTransitionTone(education, { endpoint, signal, send }), { kind: 'fallback' });
    assert.equal(count, 1);
  }
  const slow: typeof fetch = async (_, options) => {
    await delay(50, undefined, { signal: options?.signal ?? undefined });
    return response(valid);
  };
  assert.deepEqual(await enhanceTransitionTone(education, { endpoint, signal, send: slow, timeoutMs: 5 }), { kind: 'fallback' });
  const controller = new AbortController();
  const pending = enhanceTransitionTone(education, {
    endpoint, signal: controller.signal, send: async () => { controller.abort(); return response(valid); },
  });
  assert.deepEqual(await pending, { kind: 'fallback' });
});

async function callHandler(handler: ReturnType<typeof createLocalToneHandler>, {
  body = JSON.stringify(payload), method = 'POST', origin = transitionToneOrigin, host = '127.0.0.1:5174',
  contentType = 'application/json',
}: { body?: string; method?: string; origin?: string; host?: string; contentType?: string } = {}) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    headers: { host, origin, 'content-type': contentType }, method, url: transitionTonePath,
  });
  const headers: Record<string, string> = {};
  const res = Object.assign(new EventEmitter(), {
    statusCode: 0, body: undefined as string | undefined,
    setHeader(name: string, value: string) { headers[name] = value; },
    end(value?: string) { this.body = value; },
  });
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse);
  return { status: res.statusCode, body: res.body, headers };
}

test('loopback API guards method, origin, host, body size and strict template allowlist', async () => {
  const handler = createLocalToneHandler({ mode: 'mock' });
  assert.equal((await callHandler(handler, { method: 'OPTIONS' })).status, 204);
  assert.equal((await callHandler(handler, { method: 'GET' })).status, 405);
  assert.equal((await callHandler(handler, { origin: 'https://example.invalid' })).status, 403);
  assert.equal((await callHandler(handler, { host: 'example.invalid' })).status, 403);
  assert.equal((await callHandler(handler, { contentType: 'text/plain' })).status, 415);
  assert.equal((await callHandler(handler, { body: sentinel.repeat(100) })).status, 413);
  for (const body of [sentinel, JSON.stringify({ ...payload, rawText: sentinel }), JSON.stringify({ ...payload, empathyOpening: sentinel })]) {
    const r = await callHandler(handler, { body });
    assert.equal(r.status, 400);
    assert.equal(r.body, undefined);
  }
  const r = await callHandler(handler);
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.body!), valid);
  assert.equal(r.headers['X-Transition-Mode'], 'mock');
});

test('live mode refuses absent provider, rate limits, and suppresses unsafe model content', async () => {
  assert.equal((await callHandler(createLocalToneHandler({ mode: 'gemini' }))).status, 503);
  let calls = 0;
  const handler = createLocalToneHandler({ mode: 'gemini', generate: async input => {
    calls++;
    assert.deepEqual(input, payload);
    return JSON.stringify({ ...valid, reflectionPrompt: sentinel });
  } });
  const first = await callHandler(handler);
  assert.equal(first.status, 502);
  assert.equal(first.body, undefined);
  assert.equal((await callHandler(handler)).status, 429);
  assert.equal(calls, 1);
});

test('live-mode abort closes the wait and returns only a status', async () => {
  const handler = createLocalToneHandler({ mode: 'gemini', timeoutMs: 5, generate: async (_, signal) => {
    await delay(50, undefined, { signal });
    return JSON.stringify(valid);
  } });
  const result = await callHandler(handler);
  assert.ok([502, 504].includes(result.status));
  assert.equal(result.body, undefined);
});
