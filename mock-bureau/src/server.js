// Mock credit bureau (TransUnion/Equifax-style responses, fully fictional).
// Day 1: health endpoint only. Test profiles (score, OFAC hit, timeout) come on Day 7.

const http = require('http');

const PORT = process.env.PORT || 3001;

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});

server.listen(PORT, () => {
  console.log(`Mock bureau listening on port ${PORT}`);
});
