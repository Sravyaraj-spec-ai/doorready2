# Project memory

## Product intent & audience

- DoorReady: parcel management web app for apartment security guards.
- Core workflows: log incoming parcels, handle COD (cash-on-delivery) approvals, track resident collections.
- Dashboard surfaces operational stats for guards on shift.
- Includes a functional MCP server for external integrations (e.g., Claude).

## Brand personality & voice

- Operational, clear, utility-first — built for guards doing fast real-world tasks.
- Plain labels; avoid marketing tone.

## Visual design & UX direction

- Stack: Vite + React (JSX), Tailwind CSS, Lucide React icons; `@/` alias → `src/`.
- Layout: tabbed top nav with three sections — Dashboard, Add Delivery, Delivery Management.
- Dashboard: four stat cards (Deliveries Today, Pending COD Approval, Ready for Collection, Collected) + recent deliveries table.
- Empty states expected (e.g., "No deliveries yet") — design for them.
- Production-quality, non-cookie-cutter UI per global prompt instructions.
- No extra UI/icon packages beyond Tailwind + Lucide unless explicitly requested.

## Decisions, constraints & rationale

- Backend: Supabase (database for parcel records).
- Parcel lifecycle inferred: received → pending COD approval → ready for collection → collected.
- Data entry paths: manual Add Delivery form and MCP server (external integration).
- Guards are primary users; resident-facing surface not yet evidenced.
- Avoid deep relative imports; use `@/` alias.

## Open questions & assumptions

- Auth/role model undefined (guard vs. admin vs. resident?).
- COD approval workflow details and payment handling unclear.
- Resident notification mechanism unknown (SMS, email, in-app?).
- MCP server endpoints/capabilities not yet documented.
- Sample/seed data strategy TBD (demo parcels vs. live-only).
- Multi-building or single-property scope unconfirmed.