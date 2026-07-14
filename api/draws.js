const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_TABLE_NAME = process.env.SUPABASE_TABLE_NAME || 'lotto_draws';

function makeHeaders() {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

async function supabaseRequest(path, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      status: 500,
      text: async () => 'Missing Supabase environment variables.',
      json: async () => ({
        error: 'Missing Supabase environment variables.',
      }),
    };
  }

  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      ...makeHeaders(),
      ...(options.headers || {}),
    },
  });
}

function badRequest(message) {
  return {
    error: message,
  };
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const response = await supabaseRequest(
        `${encodeURIComponent(SUPABASE_TABLE_NAME)}?select=id,games,created_at&order=created_at.desc&limit=8`,
        { method: 'GET' },
      );

      if (!response.ok) {
        const detail = await response.text();
        return res.status(response.status).json({ error: detail });
      }

      const rows = await response.json();
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const { games } = payload;

      if (!Array.isArray(games) || games.some((game) => !Array.isArray(game) || game.length !== 6)) {
        return res.status(400).json(badRequest('`games` must be an array of 6-number arrays.'));
      }

      const response = await supabaseRequest(SUPABASE_TABLE_NAME, {
        method: 'POST',
        body: JSON.stringify({ games }),
      });

      if (!response.ok) {
        const detail = await response.text();
        return res.status(response.status).json({ error: detail });
      }

      const rows = await response.json();
      return res.status(201).json(rows[0]);
    }

    if (req.method === 'DELETE') {
      const response = await supabaseRequest(SUPABASE_TABLE_NAME, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const detail = await response.text();
        return res.status(response.status).json({ error: detail });
      }

      return res.status(204).end();
    }

    res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (error) {
    return res.status(500).json({
      error: error.message || 'Unexpected server error.',
    });
  }
};
