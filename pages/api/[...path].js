// Thin Vercel transport adapter. Express routes and validation live in backend/.
import backend from '../../backend/server/server.js';

// Use the original Node request stream for Express JSON parsing.
export const config = { api: { bodyParser: false, externalResolver: true }, maxDuration: 60 };

export default async function handler(req, res) {
  await backend.ensureDatabase();
  return new Promise((resolve, reject) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    try { backend.app(req, res); } catch (error) { reject(error); }
  });
}
