import { randomUUID } from 'node:crypto';

let appPromise;

function getApp() {
  if (!appPromise) {
    appPromise = import('../dist/server.cjs')
      .then(({ startServer }) => startServer())
      .catch(error => {
        // Do not cache a failed start: the next request retries instead of failing forever.
        appPromise = undefined;
        throw error;
      });
  }
  return appPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    app(req, res);
  } catch (error) {
    const errorId = randomUUID();
    console.error(`Unable to initialize Vercel API [${errorId}]:`, error);
    res.status(500).json({ error: 'Server initialization failed.', error_id: errorId });
  }
}
