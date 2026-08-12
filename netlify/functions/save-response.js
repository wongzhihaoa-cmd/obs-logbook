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

  const sheetsWebAppUrl = process.env.SHEETS_WEBAPP_URL;
  const sheetsSharedSecret = process.env.SHEETS_SHARED_SECRET;

  if (!sheetsWebAppUrl || !sheetsSharedSecret) {
    return json(500, {
      error: 'SHEETS_WEBAPP_URL / SHEETS_SHARED_SECRET are not configured in Netlify environment variables.'
    });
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

  const cleanedSessionId = String(sessionId)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);

  if (!cleanedSessionId) {
    return json(400, {
      error: 'Invalid sessionId'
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
    sessionId: cleanedSessionId,
    pseudonym: String(pseudonym).trim().slice(0, 60),
    persona: String(persona || '').slice(0, 20),
    emotions: safeEmotions,
    complete: Boolean(complete),
    updatedAt: new Date().toISOString()
  };

  try {
    const res = await fetch(sheetsWebAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: sheetsSharedSecret,
        action: 'save',
        payload
      })
    });

    const result = await res.json();

    if (!result.ok) {
      throw new Error(result.error || 'Sheet did not confirm the save.');
    }

    return json(200, { ok: true });

  } catch (err) {
    console.error('save-response failed:', err);

    return json(500, {
      error: 'Could not save response.'
    });
  }
};
