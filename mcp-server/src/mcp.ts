import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { deliveriesApi } from "./supabase.js";

function toText(result: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
}

function errorText(message: string) {
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
}

export function createMcpServer() {
  const server = new McpServer(
    { name: "doorready", version: "1.0.0" },
    { instructions: "Tools for managing apartment parcels in DoorReady. Use create_delivery to register a new parcel, list_deliveries to find parcels, update_delivery to edit details, approve_cod to approve or reject cash-on-delivery payments, and mark_collected to record a parcel handed to a resident. No AI is used — these are direct database operations." }
  );

  server.tool(
    "create_delivery",
    "Register a new parcel at the security desk. COD parcels start as Pending Approval and must be approved before collection; prepaid parcels start as Ready for Collection.",
    {
      resident_name: z.string().min(1, "resident_name is required").describe("Resident the parcel belongs to, e.g. Sravya"),
      flat_number: z.string().min(1, "flat_number is required").describe("Flat/unit number, e.g. A-101"),
      courier: z.string().min(1, "courier is required").describe("Courier name, e.g. Amazon"),
      tracking_id: z.string().min(1, "tracking_id is required").describe("Courier tracking ID, e.g. AMZ12345"),
      description: z.string().optional().describe("Parcel description, optional"),
      payment_type: z.enum(["Prepaid", "COD"]).default("Prepaid").describe("Payment type"),
      cod_amount: z.number().min(0).optional().describe("COD amount in rupees; required when payment_type is COD"),
    },
    async ({ resident_name, flat_number, courier, tracking_id, description, payment_type, cod_amount }) => {
      try {
        const amount = payment_type === "COD" ? cod_amount : 0;
        if (payment_type === "COD" && (!amount || amount <= 0)) {
          return errorText("COD deliveries require a cod_amount greater than 0.");
        }
        const { data, error } = await deliveriesApi.insert({
          resident_name: resident_name.trim(),
          flat_number: flat_number.trim().toUpperCase(),
          courier: courier.trim(),
          tracking_id: tracking_id.trim(),
          description: description?.trim() || null,
          payment_type,
          cod_amount: amount ?? 0,
          status: payment_type === "COD" ? "Pending Approval" : "Ready for Collection",
        }).select().single();
        if (error) return errorText(error.message);
        return toText({
          success: true,
          message: `Delivery ${data.tracking_id} for ${data.resident_name} (${data.flat_number}) registered. Status: ${data.status}.`,
          delivery: data,
        });
      } catch (e) {
        return errorText(e instanceof Error ? e.message : String(e));
      }
    }
  );

  server.tool(
    "list_deliveries",
    "List parcels. Optionally filter by flat number or tracking ID, and limit results.",
    {
      flat_number: z.string().optional().describe("Filter by flat number, e.g. B-204"),
      tracking_id: z.string().optional().describe("Filter by tracking ID, e.g. AMZ12345"),
      status: z.enum(["Pending Approval", "Ready for Collection", "Rejected", "Collected"]).optional().describe("Filter by status"),
      limit: z.number().int().min(1).max(100).optional().describe("Max results (default 20)"),
    },
    async ({ flat_number, tracking_id, status, limit }) => {
      try {
        let query = deliveriesApi.select("*").order("created_at", { ascending: false });
        if (flat_number) query = query.ilike("flat_number", flat_number.trim());
        if (tracking_id) query = query.ilike("tracking_id", tracking_id.trim());
        if (status) query = query.eq("status", status);
        const { data, error } = await query.limit(limit ?? 20);
        if (error) return errorText(error.message);
        return toText({
          success: true,
          count: data?.length ?? 0,
          deliveries: data,
        });
      } catch (e) {
        return errorText(e instanceof Error ? e.message : String(e));
      }
    }
  );

  server.tool(
    "update_delivery",
    "Edit parcel details. Pass the tracking ID or flat number to find the parcel, and only the fields to change.",
    {
      tracking_id: z.string().optional().describe("Tracking ID of the parcel to update"),
      resident_name: z.string().optional().describe("New resident name"),
      flat_number: z.string().optional().describe("New flat number"),
      courier: z.string().optional().describe("New courier name"),
      description: z.string().optional().describe("New parcel description"),
      cod_amount: z.number().min(0).optional().describe("New COD amount in rupees"),
      new_tracking_id: z.string().optional().describe("Corrected tracking ID"),
    },
    async ({ tracking_id, resident_name, flat_number, courier, description, cod_amount, new_tracking_id }) => {
      try {
        if (!tracking_id) return errorText("Provide tracking_id to identify the parcel to update.");
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (resident_name !== undefined) patch.resident_name = resident_name.trim();
        if (flat_number !== undefined) patch.flat_number = flat_number.trim().toUpperCase();
        if (courier !== undefined) patch.courier = courier.trim();
        if (description !== undefined) patch.description = description.trim() || null;
        if (cod_amount !== undefined) patch.cod_amount = cod_amount;
        if (new_tracking_id !== undefined) patch.tracking_id = new_tracking_id.trim();
        if (Object.keys(patch).length === 1) return errorText("No fields to update were provided.");

        const { data, error } = await deliveriesApi
          .update(patch)
          .ilike("tracking_id", tracking_id.trim())
          .select();
        if (error) return errorText(error.message);
        if (!data || data.length === 0) {
          return errorText(`No parcel found with tracking ID "${tracking_id}".`);
        }
        return toText({
          success: true,
          message: `Updated ${data.length} parcel(s) with tracking ID ${tracking_id}.`,
          deliveries: data,
        });
      } catch (e) {
        return errorText(e instanceof Error ? e.message : String(e));
      }
    }
  );

  server.tool(
    "approve_cod",
    "Approve or reject a COD parcel on the resident's behalf. Only parcels in Pending Approval can be decided.",
    {
      tracking_id: z.string().describe("Tracking ID of the COD parcel"),
      decision: z.enum(["approve", "reject"]).describe("approve to accept the COD, reject to refuse it"),
    },
    async ({ tracking_id, decision }) => {
      try {
        const approved = decision === "approve";
        const { data, error } = await deliveriesApi
          .update({
            status: approved ? "Ready for Collection" : "Rejected",
            approved_at: approved ? new Date().toISOString() : null,
            notes: approved ? "COD approved by resident" : "COD rejected by resident",
            updated_at: new Date().toISOString(),
          })
          .ilike("tracking_id", tracking_id.trim())
          .eq("payment_type", "COD")
          .eq("status", "Pending Approval")
          .select();
        if (error) return errorText(error.message);
        if (!data || data.length === 0) {
          return errorText(
            `No COD parcel in Pending Approval state found with tracking ID "${tracking_id}". Use list_deliveries to check its current status.`
          );
        }
        return toText({
          success: true,
          message: approved
            ? `COD of ₹${data[0].cod_amount} approved for ${data[0].flat_number}. Parcel is now Ready for Collection.`
            : `COD for ${data[0].flat_number} rejected. Parcel status: Rejected.`,
          delivery: data[0],
        });
      } catch (e) {
        return errorText(e instanceof Error ? e.message : String(e));
      }
    }
  );

  server.tool(
    "mark_collected",
    "Mark a parcel as collected by the resident. Only parcels in Ready for Collection can be marked collected — COD parcels must be approved first.",
    {
      tracking_id: z.string().describe("Tracking ID of the parcel"),
    },
    async ({ tracking_id }) => {
      try {
        const now = new Date().toISOString();
        const { data, error } = await deliveriesApi
          .update({ status: "Collected", collected_at: now, updated_at: now })
          .ilike("tracking_id", tracking_id.trim())
          .eq("status", "Ready for Collection")
          .select();
        if (error) return errorText(error.message);
        if (!data || data.length === 0) {
          return errorText(
            `No parcel in Ready for Collection state found with tracking ID "${tracking_id}". COD parcels must be approved before collection.`
          );
        }
        return toText({
          success: true,
          message: `Parcel ${data[0].tracking_id} marked as collected by ${data[0].resident_name} (${data[0].flat_number}).`,
          delivery: data[0],
        });
      } catch (e) {
        return errorText(e instanceof Error ? e.message : String(e));
      }
    }
  );

  return server;
}
