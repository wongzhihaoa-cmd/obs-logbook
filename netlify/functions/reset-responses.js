import { getStore } from '@netlify/blobs';

const STORE_NAME = process.env.BLOB_STORE_NAME || 'kayak-logbook-v2';

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify(payload)
  };
}

function getProvidedPin(event) {
  return String(
    event?.headers?.['x-teacher-pin'] ||
    event?.headers?.['X-Teacher-Pin'] ||
    ''
  ).trim();
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  const expected = String(process.env.TEACHER_PIN || '').trim();
  const provided = getProvidedPin(event);

  if (!expected) {
    return json(500, {
      error: 'TEACHER_PIN is not configured in Netlify environment variables.'
    });
  }

  if (!provided || provided !== expected) {
    return json(401, { error: 'Incorrect PIN' });
  }

  try {
    // Eventual (default) consistency on purpose — see save-response.js.
    // `consistency: 'strong'` throws BlobsConsistencyError on any Netlify runtime
    // that doesn't expose an `uncachedEdgeURL`, which silently broke this reset.
    const store = getStore({ name: STORE_NAME });
    const { blobs } = await store.list({ prefix: 'resp_' });
    let deleted = 0;

    for (const blob of blobs) {
      await store.delete(blob.key);
      deleted++;
    }

    return json(200, { ok: true, deleted });
  } catch (err) {
    console.error('reset-responses failed:', err);
    return json(500, {
      error: 'Could not reset responses.',
      detail: err instanceof Error ? err.message : String(err)
    });
  }
};
