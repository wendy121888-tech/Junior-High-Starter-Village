import assert from 'node:assert/strict';
import test from 'node:test';
import chat from '../../api/chat.js';
import classifyStep from '../../api/classify-step.js';

const blocked = { code: 'external_ai_disabled', error: '外部 AI 服務目前停用。' };

for (const [route, handler] of [['chat', chat], ['classify-step', classifyStep]] as const) {
  test(`/${route} remains closed before reading any request or contacting a model`, async t => {
    const fetchSpy = t.mock.method(globalThis, 'fetch', async () => {
      throw new Error('Unexpected model request');
    });
    const errorLog = t.mock.method(console, 'error', () => {});
    const savedKey = process.env.GEMINI_API_KEY;

    try {
      for (const key of [undefined, 'SYNTHETIC-NOT-A-REAL-KEY']) {
        if (key === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = key;

        for (const method of ['POST', 'OPTIONS']) {
          const request = {
            method,
            url: '/api/' + route + '?enabled=true',
            headers: { authorization: 'Bearer synthetic', 'x-enable-ai': 'true' },
            get body() { throw new Error('Blocked handler must not read the request body'); },
          };
          let responseBody = '';
          const headers = new Map<string, string>();
          const response = {
            statusCode: 0,
            setHeader(name: string, value: string) { headers.set(name, value); },
            end(body: string) { responseBody = body; },
          };

          await handler(request, response);
          assert.equal(response.statusCode, 503);
          assert.equal(headers.get('Cache-Control'), 'no-store');
          assert.deepEqual(JSON.parse(responseBody), blocked);
        }
      }
      assert.equal(fetchSpy.mock.callCount(), 0);
      assert.equal(errorLog.mock.callCount(), 0);
    } finally {
      if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = savedKey;
    }
  });
}
