import { getStore } from '@netlify/blobs';

// Permanently deletes every submitted logbook response. PIN-gated the same way
// as list-responses.js — the PIN is the only authorization boundary for the
// whole teacher dashboard, viewing and destructive actions alike.
export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  const expected = process.env.TEACHER_PIN;
  const provided = event.headers['x-teacher-pin'] || (event.queryStringParameters || {}).pin;

  if (!expected) {
    return { statusCode: 500, body: JSON.stringify({ error: 'TEACHER_PIN not configured on the server' }) };
  }
  if (provided !== expected) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Incorrect PIN' }) };
  }

  try {
    // Eventual consistency — see save-response.js.
    const store = getStore({ name: 'kayak-responses' });
    const { blobs } = await store.list({ prefix: 'resp_' });

    let deleted = 0;
    for (const b of blobs) {
      await store.delete(b.key);
      deleted++;
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true, deleted }),
    };
  } catch (err) {
    console.error('reset-responses failed', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Could not reset responses' }) };
  }
};
