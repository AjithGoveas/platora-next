import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
    try {
        // return basic public-facing fields for delivery-agents
        const q = `SELECT id, name, phone FROM users WHERE role = $1 ORDER BY name`;
        const result = await query(q, ["delivery"]);

        // respond with { delivery-agents: [...] } to make frontend normalization easier
        return NextResponse.json({ agents: result.rows });
    } catch (err) {
        console.error("listDeliveryAgents error:", err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
