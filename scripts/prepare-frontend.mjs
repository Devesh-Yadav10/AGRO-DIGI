import { cp, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = path.join(root, 'frontend');
// Generated root copies allow a Vercel project configured with root '.' to build
// normally. We do not duplicate source files in Git or install backend dependencies.
for (const name of ['public','templates']) {
  const source = path.join(frontend,name);
  const destination = path.join(root,name);
  await access(source);
  await mkdir(destination,{recursive:true});
  await cp(source,destination,{recursive:true,force:true});
}
for (const name of ['index','login','register','dashboard']) await access(path.join(root,'templates',name+'.html'));
await access(path.join(root,'public','js','api.js'));
await access(path.join(root,'public','js','dashboard-ui.css'));
console.log('Frontend assets and templates prepared for repository-root deployment.');
