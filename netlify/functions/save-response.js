import { getStore } from '@netlify/blobs';

const STORE_NAME = process.env.BLOB_STORE_NAME || 'kayak-logbook-v2';

// Netlify is supposed to inject Blobs credentials into every function's runtime
// automatically. On some deploys that injection never happens (a known Netlify
// issue on some sites — see answers.netlify.com/t/missingblobsenvironmenterror-on-fresh-sites),
// and getStore() throws "The environment has not been configured to use Netlify
// Blobs" on every call. When BLOB_SITE_ID/BLOB_TOKEN are set (Project ID +
// a personal access token, added as env vars), pass them explicitly to route
// around the broken auto-detection.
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

export const handler = async (event) => {
  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  // Parse request body
  let body;

  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  const {
    sessionId,
    pseudonym,
    persona,
    emotions,
    complete
  } = body;

  // Basic validation
  if (
    !sessionId ||
    typeof sessionId !== 'string' ||
    typeof pseudonym !== 'string' ||
    !pseudonym.trim()
  ) {
    return json(400, {
      error: 'Missing sessionId or pseudonym'
    });
  }

  // Keep only the data we actually need
  const safeEmotions = Array.isArray(emotions)
    ? emotions.slice(0, 3).map((e) => ({
        id: String(e?.id || '').slice(0, 30),
        label: String(e?.label || '').slice(0, 30),
        reason: String(e?.reason || '').slice(0, 2000)
      }))
    : [];

  const payload = {
    pseudonym: String(pseudonym).trim().slice(0, 60),
    persona: String(persona || '').slice(0, 20),
    emotions: safeEmotions,
    complete: Boolean(complete),
    updatedAt: new Date().toISOString()
  };

  try {
    const store = getStore(getStoreConfig());

    const cleanedSessionId = String(sessionId)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 80);

    if (!cleanedSessionId) {
      return json(400, {
        error: 'Invalid sessionId'
      });
    }

    const key = `resp_${cleanedSessionId}`;

    await store.setJSON(key, payload);

    return json(200, {
      ok: true
    });

  } catch (err) {
    console.error('save-response failed:', err);

    return json(500, {
      error: 'Could not save response.',
      detail: err instanceof Error
        ? err.message
        : String(err)
    });
  }
};
