import { API_PREFIX, handleApiRequest } from './routes.js';
import { store } from './store.js';
import { createToolDefinitions } from './tools.js';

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

  // Optional services are read per call, so a late-loaded credentials service
  // is picked up without restarting this plugin.
  const services = () => ({ credentials: ctx.get('credentials') });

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
        await handleApiRequest(req, res, url, services());
      },
    }),
  );

  // Agent tools: same operations as the settings UI, registered in the Host
  // tool registry so every native/PTC agent root in this profile can call them.
  ctx.inject(['tools'], (scope) => {
    const baseUrl = () => {
      try {
        const origin = scope.get('webServer')?.getOrigin?.() || 'http://127.0.0.1:62310';
        return `${origin}/mcpublish-studio`;
      } catch {
        return 'http://127.0.0.1:62310/mcpublish-studio';
      }
    };
    const definitions = createToolDefinitions({
      getServices: () => ({ credentials: scope.get('credentials') }),
      getPublicBaseUrl: baseUrl,
    });
    for (const definition of definitions) {
      scope.effect(() => scope.tools.register(definition), `mcpublish-studio: tool ${definition.name}`);
    }
  });
}
