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

  const sheetsWebAppUrl = process.env.SHEETS_WEBAPP_URL;
  const sheetsSharedSecret = process.env.SHEETS_SHARED_SECRET;

  if (!sheetsWebAppUrl || !sheetsSharedSecret) {
    return json(500, {
      error: 'SHEETS_WEBAPP_URL / SHEETS_SHARED_SECRET are not configured in Netlify environment variables.'
    });
  }

  try {
    const res = await fetch(sheetsWebAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: sheetsSharedSecret,
        action: 'reset'
      })
    });

    const result = await res.json();

    if (!result.ok) {
      throw new Error(result.error || 'Sheet did not confirm the reset.');
    }

    return json(200, { ok: true, deleted: result.deleted || 0 });
  } catch (err) {
    console.error('reset-responses failed:', err);
    return json(500, {
      error: 'Could not reset responses.'
    });
  }
};
