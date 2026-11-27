# DoorReady

Every delivery. Accounted for.

DoorReady helps Indian apartment security guards manage incoming parcels, COD approvals and resident parcel collection.

- **Frontend:** React + Vite + TypeScript + Tailwind CSS
- **Database:** Supabase PostgreSQL
- **MCP server:** Node.js + TypeScript, official MCP TypeScript SDK, Streamable HTTP transport

There is **no AI inside this application**. Claude connects externally through MCP and creates/updates records directly in the database.

## Sections

1. **Dashboard** — Deliveries Today, Pending COD Approval, Ready for Collection, Collected; recent deliveries table. Polls the database every 10 seconds, so parcels created through MCP appear without reloading.
2. **Add Delivery** — form for resident, flat number, courier, tracking ID, description, payment type and COD amount. Prepaid parcels start as *Ready for Collection*; COD parcels start as *Pending Approval*.
3. **Delivery Management** — all parcels with search by flat number or tracking ID, inline editing, COD approve/reject, mark as collected, and delivery history (timestamps for registered / approved / collected).

## Business rules

- COD parcels cannot be marked collected without resident approval (status must move from *Pending Approval* to *Ready for Collection* first).
- COD parcels over ₹5,000 are flagged as high value and require direct handover.
- Only confirmed collections (Ready for Collection) can be marked Collected, with the timestamp recorded.
- Status changes record `approved_at`, `collected_at` and `updated_at` timestamps.

## Database setup

The `deliveries` table is already applied to the Supabase project. To set it up on a new Supabase project, run this in the Supabase SQL editor:

```sql
CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_name text NOT NULL,
  flat_number text NOT NULL,
  courier text NOT NULL,
  tracking_id text NOT NULL,
  description text,
  payment_type text NOT NULL CHECK (payment_type IN ('Prepaid', 'COD')),
  cod_amount numeric NOT NULL DEFAULT 0 CHECK (cod_amount >= 0),
  status text NOT NULL DEFAULT 'Pending Approval'
    CHECK (status IN ('Pending Approval', 'Ready for Collection', 'Rejected', 'Collected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  collected_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_deliveries_flat_number ON deliveries (flat_number);
CREATE INDEX IF NOT EXISTS idx_deliveries_tracking_id ON deliveries (tracking_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_created_at ON deliveries (created_at DESC);

ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON deliveries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON deliveries TO service_role;

CREATE POLICY "deliveries_select" ON deliveries FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "deliveries_insert" ON deliveries FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "deliveries_update" ON deliveries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
```

## Frontend setup

```bash
npm install
```

Copy `.env.example` to `.env` and fill in your Supabase URL and anon key (Supabase dashboard → Settings → API). Then:

```bash
npm run dev      # development
npm run build    # production build in dist/
```

The frontend uses only the anon key; row level security policies allow the read/write operations the app performs.

## MCP server setup

The MCP server lives in `mcp-server/` and talks to the same Supabase database using the service role key.

```bash
cd mcp-server
npm install
npm run build
```

Copy `mcp-server/.env.example` to `mcp-server/.env`:

```
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PORT=3001
```

Then start it:

```bash
npm start
```

The server listens on `http://localhost:3001/mcp` and exposes five tools, all plain database operations (no AI):

| Tool | What it does |
|---|---|
| `create_delivery` | Registers a parcel. COD → Pending Approval, prepaid → Ready for Collection. |
| `list_deliveries` | Lists parcels, optionally filtered by flat number, tracking ID or status. |
| `update_delivery` | Edits resident, flat, courier, description, COD amount or tracking ID. |
| `approve_cod` | Approves or rejects a pending COD parcel. |
| `mark_collected` | Marks a Ready-for-Collection parcel as collected. Only those can be collected. |

## Connecting Claude to the MCP server

The server uses Streamable HTTP. With it running on port 3001, add this to your Claude configuration (`claude_desktop_config.json` for Claude Desktop, or the connector settings in Claude web/desktop):

```json
{
  "mcpServers": {
    "doorready": {
      "type": "http",
      "url": "http://localhost:3001/mcp"
    }
  }
}
```

A copy is also in `mcp-server/mcp-config.json`. Restart Claude and enable the "doorready" connector.

### Demonstration script

With DoorReady open in one window and Claude connected:

1. Ask Claude: *"Register an Amazon prepaid delivery for Sravya in flat A-101. Tracking ID AMZ12345."*
   Claude calls `create_delivery`. Within 10 seconds the parcel appears on the DoorReady dashboard with status *Ready for Collection*. Open Delivery Management, click the pencil icon, and edit it.
2. Ask Claude: *"Create a COD parcel for flat B-204 worth Rs. 850 for Ramesh via Flipkart, tracking FKB204COD."*
   It appears as *Pending Approval* and stays pending until someone clicks **Approve** in DoorReady (or Claude calls `approve_cod`).
3. Approve it in the dashboard — the status becomes *Ready for Collection* and the approval time is recorded — then click **Collected** to hand it over.

## Deployment

### Frontend

Any static host works (Netlify, Vercel, Cloudflare Pages, Supabase Hosting):

```bash
npm run build
```

Deploy the `dist/` folder and set these environment variables on the host:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Add your deployed domain to Supabase → Settings → API → URL Configuration (allowed origins) if you restrict origins.

### MCP server

The MCP server must run somewhere Claude can reach it over HTTP:

- **Same machine / LAN:** run `npm start` in `mcp-server/` and point Claude at `http://localhost:3001/mcp`.
- **Cloud (Railway, Render, Fly.io, a VM):** deploy the `mcp-server/` folder, set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `PORT` in the host's environment, and use its public URL in your Claude connector config. For Claude web, the URL must be publicly reachable over HTTPS — put a TLS-terminating proxy in front of the server.

Never expose the service role key to the frontend; it belongs only in the MCP server's environment.
