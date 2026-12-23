// Deployment adapter only. All page implementation stays in frontend/.
import { GET as frontendPage } from '../../frontend/app/[[...page]]/route.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request, context) {
  return frontendPage(request, context);
}
