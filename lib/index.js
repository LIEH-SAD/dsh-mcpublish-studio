import { API_PREFIX, handleApiRequest } from './routes.js';
import { store } from './store.js';

export const name = 'mcpublish-studio';
export const inject = ['webServer'];

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Only the local, authenticated DeepSeek Harness page may drive the publish
 * API. DSH authenticates the request before dispatch and passes the admitted
 * Peer as the third handler argument.
 */
function admitted(req, peer) {
  const remote = req.socket?.remoteAddress;
  if (!remote || !LOOPBACK.has(remote)) return false;
  const origin = req.headers.origin;
  if (origin && origin !== 'null') {
    try {
      if (new URL(origin).host !== req.headers.host) return false;
    } catch {
      return false;
    }
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  return (
    peer !== undefined &&
    peer?.principal?.kind === 'owner' &&
    peer.interactions === 'answer' &&
    peer.signal?.aborted === false
  );
}

export async function apply(ctx) {
  await store.init();

  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler: async (req, res, peer) => {
        if (!admitted(req, peer)) {
          const body = JSON.stringify({ error: 'This API only accepts the local, signed-in DeepSeek Harness page.' });
          res.writeHead(403, {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(body),
            'Cache-Control': 'no-store',
          });
          res.end(body);
          return;
        }
        let url;
        try {
          url = new URL(req.url || '/', 'http://localhost');
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'Malformed request URL.' }));
          return;
        }
        await handleApiRequest(req, res, url);
      },
    }),
  );
}
