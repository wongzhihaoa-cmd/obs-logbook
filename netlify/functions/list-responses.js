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

  const sheetsWebAppUrl = process.env.SHEETS_WEBAPP_URL;
  const sheetsSharedSecret = process.env.SHEETS_SHARED_SECRET;

  if (!sheetsWebAppUrl || !sheetsSharedSecret) {
    return json(500, {
      error: 'SHEETS_WEBAPP_URL / SHEETS_SHARED_SECRET are not configured in Netlify environment variables.'
    });
  }

  try {
    const url = `${sheetsWebAppUrl}?action=list&secret=${encodeURIComponent(sheetsSharedSecret)}`;
    const res = await fetch(url);
    const result = await res.json();

    if (result.error) {
      throw new Error(result.error);
    }

    const items = Array.isArray(result.items) ? result.items : [];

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
      error: 'Could not load responses.'
    });
  }
};
