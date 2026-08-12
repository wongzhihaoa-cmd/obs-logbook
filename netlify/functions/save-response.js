import { getStore } from '@netlify/blobs';

// Saves (or updates) one student's logbook. Called once after each cutscene
// (progressive autosave) and again on final submit — same key each time,
// so it's always an overwrite, never a duplicate.
export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  const { sessionId, pseudonym, persona, emotions, complete } = body;

  if (!sessionId || typeof sessionId !== 'string' || typeof pseudonym !== 'string' || !pseudonym.trim()) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing sessionId or pseudonym' }) };
  }

  // Basic shape-guarding so a malformed or hostile payload can't blow up storage
  const safeEmotions = Array.isArray(emotions)
    ? emotions.slice(0, 3).map(e => ({
        id: String(e?.id || '').slice(0, 30),
        label: String(e?.label || '').slice(0, 30),
        reason: String(e?.reason || '').slice(0, 2000),
      }))
    : [];

  const payload = {
    pseudonym: String(pseudonym).slice(0, 60),
    persona: String(persona || '').slice(0, 20),
    emotions: safeEmotions,
    complete: !!complete,
    updatedAt: new Date().toISOString(),
  };

  try {
    // Default (eventual) consistency on purpose. `consistency: 'strong'` throws
    // BlobsConsistencyError on any Netlify runtime that doesn't expose an
    // `uncachedEdgeURL`, which silently broke every save and every teacher read.
    const store = getStore({ name: 'kayak-responses' });
    const key = 'resp_' + String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    await store.setJSON(key, payload);
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error('save-response failed', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'Could not save response' }) };
  }
};
