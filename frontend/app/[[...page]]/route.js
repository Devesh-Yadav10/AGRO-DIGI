import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const pages = { '': 'index', index: 'index', login: 'login', register: 'register', dashboard: 'dashboard' };

export async function GET(request, { params }) {
  const segments = (await params).page || [];
  const slug = segments.length <= 1 ? (segments[0] || '').replace(/\.html$/, '') : null;
  const page = slug !== null && Object.hasOwn(pages, slug) ? pages[slug] : null;
  if (!page) return new Response('Not found', { status: 404 });
  const source = await readFile(path.join(process.cwd(), 'templates', page + '.html'), 'utf8');
  // Serve the original complete document with its shared frontend modules.
  const html = source
    .replace(/(href|src)=(["'])(index|login|register|dashboard)\.html\2/gi, (_, attr, quote, name) => attr + '=' + quote + (name === 'index' ? '/' : '/' + name) + quote);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
