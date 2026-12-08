import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { buildStatic } from './build.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function getLanIpv4Addresses() {
  const interfaces = networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      const isIPv4 = info.family === 'IPv4' || info.family === 4;
      if (isIPv4 && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

const { fileCount, publicCount, distDir } = buildStatic();
const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || '0.0.0.0';

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const target = resolve(distDir, relPath);

  // Prevent directory traversal outside distDir
  if (target !== distDir && !target.startsWith(`${distDir}${sep}`)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let filePath = target;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = join(filePath, 'index.html');
  }

  if (!existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not Found: ${urlPath}`);
    return;
  }

  const mime = MIME_TYPES[extname(filePath)] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': 'no-store',
  });
  res.end(readFileSync(filePath));
});

server.listen(port, host, () => {
  console.log(`Built ${fileCount} modules (+ ${publicCount} public assets) -> ${distDir}`);
  console.log(`Local:   http://localhost:${port}/`);
  const lanIps = getLanIpv4Addresses();
  if (host === '0.0.0.0' || host === '::') {
    for (const ip of lanIps) {
      console.log(`Network: http://${ip}:${port}/`);
    }
  } else if (host !== '127.0.0.1' && host !== 'localhost') {
    console.log(`Network: http://${host}:${port}/`);
  }
});
