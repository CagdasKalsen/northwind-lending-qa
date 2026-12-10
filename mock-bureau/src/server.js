// Mock credit bureau (TransUnion/Equifax-style responses, fully fictional).
// Returns a credit report for a national ID. Each test profile is one national ID,
// so a test chooses its outcome by signing in as the applicant that owns that ID.
// The app, not the bureau, decides approve / decline / manual review.

const http = require('http');

const PORT = process.env.PORT || 3001;
const BUREAU_NAME = 'Mock Bureau';

// Test profiles. Keep in sync with db/init/03-bureau-profiles.sql.
const PROFILES = {
  'NW-800-000-001': { score: 700, ofacHit: true, exceptions: null, delayMs: 0 },          // score ok, OFAC hit
  'NW-800-000-002': { score: 780, ofacHit: false, exceptions: null, delayMs: 0 },         // high score, clean file
  'NW-800-000-003': { score: 520, ofacHit: false, exceptions: 'High credit utilisation', delayMs: 0 }, // low score
  'NW-800-000-004': { score: null, ofacHit: false, exceptions: 'Thin credit file', delayMs: 0 },       // no score
  'NW-800-000-005': { score: 700, ofacHit: false, exceptions: null, delayMs: 10000 },    // bureau too slow
};
// Any other national ID gets a clean, good report.
const DEFAULT_PROFILE = { score: 700, ofacHit: false, exceptions: null, delayMs: 0 };

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, { status: 'ok' });
  }

  if (req.method === 'POST' && req.url === '/credit-reports') {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      let input;
      try {
        input = JSON.parse(raw || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Body must be JSON' });
      }
      const nationalId = String(input.nationalId || '').toUpperCase();
      if (!nationalId) {
        return sendJson(res, 400, { error: 'nationalId is required' });
      }

      const profile = PROFILES[nationalId] || DEFAULT_PROFILE;
      setTimeout(() => {
        if (res.destroyed) return;
        sendJson(res, 200, {
          bureau: BUREAU_NAME,
          nationalId,
          score: profile.score,
          ofacHit: profile.ofacHit,
          exceptions: profile.exceptions,
        });
      }, profile.delayMs);
    });
    return;
  }

  sendJson(res, 404, { error: 'not found' });
});

server.listen(PORT, () => {
  console.log(`Mock bureau listening on port ${PORT}`);
});
