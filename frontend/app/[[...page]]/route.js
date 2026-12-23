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
  // Preserve browser-native DOM and script ordering; use the backend JWT instead of legacy Firebase.
  const html = source
    .replace(/<script\s+type=["']module["']>[\s\S]*?<\/script>/gi, () => '<script src="/auth-' + page + '.js"></script>')
    .replace(/(href|src)=(["'])(index|login|register|dashboard)\.html\2/gi, (_, attr, quote, name) => attr + '=' + quote + (name === 'index' ? '/' : '/' + name) + quote);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
