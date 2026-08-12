import { getStore } from '@netlify/blobs';

// The PIN lives in a Netlify environment variable (Site settings > Environment
// variables > TEACHER_PIN), never in client-side code — anyone reading the
// page source can't see it, unlike the old artifact version.
export const handler = async (event) => {
  const expected = process.env.TEACHER_PIN;
  const provided = event.headers['x-teacher-pin'] || (event.queryStringParameters || {}).pin;

  if (!expected) {
    return { statusCode: 500, body: JSON.stringify({ error: 'TEACHER_PIN not configured on the server' }) };
  }
  if (provided !== expected) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Incorrect PIN' }) };
  }

  try {
    // Eventual consistency — see save-response.js. A just-submitted logbook can
    // take a moment to appear; the dashboard's Refresh button covers that.
    const store = getStore({ name: 'kayak-responses' });
    const { blobs } = await store.list({ prefix: 'resp_' });

    const items = [];
    for (const b of blobs) {
      const val = await store.get(b.key, { type: 'json' });
      if (val) items.push(val);
    }

    // Aggregate counts per emotion, for the teacher dashboard summary
    const emotionCounts = {};
    let completeCount = 0;
    items.forEach(it => {
      if (it.complete) completeCount++;
      (it.emotions || []).forEach(e => {
        if (!e.label) return;
        emotionCounts[e.label] = (emotionCounts[e.label] || 0) + 1;
      });
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        total: items.length,
        complete: completeCount,
        emotionCounts,
        items,
      }),
    };
  } catch (err) {
    console.error('list-responses failed', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Could not load responses' }) };
  }
};
