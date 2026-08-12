import { getStore } from '@netlify/blobs';

const STORE_NAME = process.env.BLOB_STORE_NAME || 'kayak-logbook-v2';

// See save-response.js — some Netlify deploys never get Blobs credentials
// auto-injected into the function runtime. Fall back to explicit credentials
// when BLOB_SITE_ID/BLOB_TOKEN are set.
function getStoreConfig() {
  const config = { name: STORE_NAME };
  if (process.env.BLOB_SITE_ID && process.env.BLOB_TOKEN) {
    config.siteID = process.env.BLOB_SITE_ID;
    config.token = process.env.BLOB_TOKEN;
  }
  return config;
}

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
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed' });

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
    // v2 store name avoids namespace problems with older @netlify/blobs stores.
    // Eventual (default) consistency on purpose — see save-response.js.
    // `consistency: 'strong'` throws BlobsConsistencyError on any Netlify runtime
    // that doesn't expose an `uncachedEdgeURL`, which silently broke this dashboard.
    const store = getStore(getStoreConfig());
    const { blobs } = await store.list({ prefix: 'resp_' });

    const items = [];
    for (const blob of blobs) {
      const value = await store.get(blob.key, { type: 'json' });
      if (value) items.push(value);
    }

    items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

    const emotionCounts = {};
    let completeCount = 0;

    for (const item of items) {
      if (item.complete) completeCount++;
      for (const emotion of Array.isArray(item.emotions) ? item.emotions : []) {
        if (!emotion?.label) continue;
        emotionCounts[emotion.label] = (emotionCounts[emotion.label] || 0) + 1;
      }
    }

    return json(200, {
      total: items.length,
      complete: completeCount,
      emotionCounts,
      items
    });
  } catch (err) {
    console.error('list-responses failed:', err);
    return json(500, {
      error: 'Could not load responses.',
      detail: err instanceof Error ? err.message : String(err)
    });
  }
};
