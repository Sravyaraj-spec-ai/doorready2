import express, { Request, Response, NextFunction } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "./mcp.js";

const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(express.json());

// Guard: reject requests that are not JSON (MCP Streamable HTTP requirement).
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method === "POST" && !req.is("application/json")) {
    res.status(415).json({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Content-Type must be application/json" },
      id: null,
    });
    return;
  }
  next();
});

const transports: Map<string, StreamableHTTPServerTransport> = new Map();

app.post("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  let transport = sessionId ? transports.get(sessionId) : undefined;

  if (!transport) {
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => crypto.randomUUID(),
      onsessioninitialized: (id) => {
        transports.set(id, transport!);
      },
    });
    transport.onclose = () => {
      if (transport?.sessionId) transports.delete(transport.sessionId);
    };
    const server = createMcpServer();
    await server.connect(transport);
  }

  await transport.handleRequest(req, res, req.body);
});

app.get("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  const transport = sessionId ? transports.get(sessionId) : undefined;
  if (!transport) {
    res.status(400).json({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Invalid or missing session ID" },
      id: null,
    });
    return;
  }
  await transport.handleRequest(req, res);
});

app.delete("/mcp", async (req: Request, res: Response) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  const transport = sessionId ? transports.get(sessionId) : undefined;
  if (transport) {
    await transport.close();
    transports.delete(sessionId!);
  }
  res.status(204).end();
});

app.get("/", (_req: Request, res: Response) => {
  res.json({
    name: "DoorReady MCP Server",
    status: "running",
    message: "DoorReady MCP server is online.",
    mcp_endpoint: "/mcp",
  });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", server: "doorready-mcp" });
});

app.listen(PORT, () => {
  console.log(`DoorReady MCP server listening on http://localhost:${PORT}/mcp`);
});
