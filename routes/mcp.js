import { Router } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerTools } from '../mcp/tools.js';

const router = Router();

// ─── Auth: token is part of the URL path ─────────────────────────────────────
// Claude.ai's "Add custom connector" only accepts a URL, with no header/token
// fields for non-OAuth servers. So the secret token lives in the path itself:
//   https://coffeeapi.rajanassour.com/api/mcp/<MCP_AUTH_TOKEN>
// Anyone without this exact URL (64 random hex chars) cannot access it.
function checkAuth(req, res, next) {
  const expected = process.env.MCP_AUTH_TOKEN;

  if (!expected) {
    console.error('[mcp] MCP_AUTH_TOKEN is not set — refusing all requests.');
    return res.status(503).json({ error: 'MCP server not configured' });
  }

  if (req.params.token !== expected) {
    return res.status(404).json({ error: 'Not found' }); // 404, not 401 — don't reveal the endpoint exists
  }

  next();
}

router.post('/:token', checkAuth, async (req, res) => {
  try {
    const server = new McpServer({
      name: 'talia-coffee-shop',
      version: '1.0.0',
    });

    registerTools(server);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      transport.close();
      server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[mcp] Error handling request:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null,
      });
    }
  }
});

router.get('/:token', checkAuth, (_req, res) => {
  res.status(405).json({ error: 'Method not allowed (stateless MCP server — use POST)' });
});

export default router;
