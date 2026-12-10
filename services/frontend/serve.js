// tiny static server for local dev
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, fs.existsSync(path.join(__dirname, 'dist')) ? 'dist' : 'src');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http
  .createServer((req, res) => {
    let requestedPath;

try {
    requestedPath = decodeURIComponent(req.url.split('?')[0]);
} catch {
    res.writeHead(400);
    return res.end('Bad Request');
}

const file = path.resolve(root, requestedPath === '/' ? 'index.html' : '.' + requestedPath);

if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
}
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end('not found');
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'text/plain' });
      res.end(data);
    });
  })
  .listen(8080, () => console.log('frontend on http://localhost:8080'));
