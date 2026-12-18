import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDocumentWithGemini,
  parseGeminiDocumentJson,
  stripMarkdownJsonFence,
} from './geminiExtraction';

test('stripMarkdownJsonFence strips ```json and generic ``` fences cleanly', () => {
  const fenced = '```json\n{\n  "nameBn": "রাহাদ আহমেদ ইমন"\n}\n```';
  assert.equal(stripMarkdownJsonFence(fenced), '{\n  "nameBn": "রাহাদ আহমেদ ইমন"\n}');

  const plain = '{"nameEn": "Rahad Ahmed Emon"}';
  assert.equal(stripMarkdownJsonFence(plain), plain);
});

test('parseGeminiDocumentJson parses fenced JSON and normalizes fields', () => {
  const result = parseGeminiDocumentJson(
    '```json\n{"nameBn":" রাহাদ ","nameEn":" Rahad ","fatherNameBn":" পিতা ","fatherNameEn":" Father ","motherNameBn":" মাতা ","motherNameEn":" Mother ","presentAddressBn":" সিলেট ","permanentAddressBn":" গোলাপগঞ্জ, সিলেট ","documentType":"NID"}\n```'
  );
  assert.deepEqual(result, {
    nameBn: 'রাহাদ',
    nameEn: 'RAHAD',
    fatherNameBn: 'পিতা',
    fatherNameEn: 'FATHER',
    motherNameBn: 'মাতা',
    motherNameEn: 'MOTHER',
    presentAddressBn: 'সিলেট',
    permanentAddressBn: 'গোলাপগঞ্জ, সিলেট',
    documentType: 'NID',
  });
});

test('extractDocumentWithGemini returns clear Bengali error when API key is missing without calling fetch', async () => {
  let called = false;
  const mockFetch: typeof fetch = async () => {
    called = true;
    throw new Error('Should not be called');
  };

  await assert.rejects(
    () => extractDocumentWithGemini('ZmFrZQ==', 'image/jpeg', '', mockFetch),
    (err: Error) => {
      assert.match(err.message, /VITE_GEMINI_API_KEY/);
      return true;
    }
  );
  assert.equal(called, false);
});

test('extractDocumentWithGemini never calls response.json() on HTML 404/error pages', async () => {
  const mockFetch: typeof fetch = async () =>
    new Response('<!doctype html><html><body>404 Not Found</body></html>', {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });

  await assert.rejects(
    () => extractDocumentWithGemini('ZmFrZQ==', 'image/jpeg', 'test-key-123', mockFetch),
    (err: Error) => {
      assert.doesNotMatch(err.message, /Unexpected token/i);
      assert.match(err.message, /404/);
      return true;
    }
  );
});

test('extractDocumentWithGemini rejects OK response if content-type is not application/json', async () => {
  const mockFetch: typeof fetch = async () =>
    new Response('<html><body>Unexpected HTML</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });

  await assert.rejects(
    () => extractDocumentWithGemini('ZmFrZQ==', 'image/jpeg', 'test-key-123', mockFetch),
    (err: Error) => {
      assert.doesNotMatch(err.message, /Unexpected token/i);
      assert.match(err.message, /JSON/);
      return true;
    }
  );
});

test('extractDocumentWithGemini calls Gemini 3.5 Flash-Lite endpoint directly and parses JSON candidate', async () => {
  let requestedUrl = '';
  const mockFetch: typeof fetch = async (input) => {
    requestedUrl = String(input);
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n{"nameBn":"ইমন","nameEn":"Emon","fatherNameBn":"","fatherNameEn":"","motherNameBn":"","motherNameEn":"","presentAddressBn":"সিলেট","permanentAddressBn":"গোলাপগঞ্জ, সিলেট","documentType":"NID"}\n```',
                },
              ],
            },
          },
        ],
      }),
      {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      }
    );
  };

  const data = await extractDocumentWithGemini(
    'data:image/png;base64,ZmFrZWRhdGE=',
    'image/png',
    'AIzaFakeKey',
    mockFetch
  );

  assert.equal(
    requestedUrl,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=AIzaFakeKey'
  );
  assert.equal(data.nameBn, 'ইমন');
  assert.equal(data.nameEn, 'EMON');
  assert.equal(data.presentAddressBn, 'সিলেট');
  assert.equal(data.permanentAddressBn, 'গোলাপগঞ্জ, সিলেট');
});
