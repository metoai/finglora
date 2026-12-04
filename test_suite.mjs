import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const baseUrl = process.env.FINGLORA_TEST_URL || 'http://127.0.0.1:3000';
const runLiveAi = process.env.FINGLORA_TEST_LIVE_AI === '1';

function post(path, data) {
  return fetch(new URL(path, baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(65_000),
  });
}

test('public landing and customer entry points serve the Finglora app', async () => {
  for (const route of ['/', '/tryon', '/upload', '/history', '/ask-friends']) {
    const response = await fetch(new URL(route, baseUrl), { signal: AbortSignal.timeout(45_000) });
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type') || '', /^text\/html/);
    assert.match(await response.text(), /Finglora/);
  }
});

test('photo extraction rejects a missing photo before calling the provider', async () => {
  const response = await post('/api/extract-nails', {});
  assert.equal(response.status, 400);
  assert.equal(typeof (await response.json()).error, 'string');
});

test('manicure generation rejects an unsupported mode before calling the provider', async () => {
  const response = await post('/api/generate-nail-art', { mode: 'unsupported' });
  assert.equal(response.status, 400);
  assert.equal(typeof (await response.json()).error, 'string');
});

test('live photo analysis returns a structured design for each finger', { skip: !runLiveAi }, async () => {
  const file = new URL('./public/assets/designs/glazed_rosegold_square_04.webp', import.meta.url);
  const photo = await readFile(file);
  const response = await post('/api/extract-nails', {
    imageBase64: `data:image/webp;base64,${photo.toString('base64')}`,
    generateImages: false,
  });

  const result = await response.json();
  assert.equal(response.status, 200, result.error);
  assert.equal(result.success, true);
  assert.match(result.source, /^google-gemini-/);
  assert.equal(result.data.master5NailImageUrl, null);
  assert.ok(Array.isArray(result.data.inferredFingers));
  for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    const nail = result.data.nails[finger];
    assert.match(nail.baseColor, /^#[\da-f]{6}$/i);
    assert.ok(nail.shape && nail.finish && nail.clientNote, finger);
  }
});
