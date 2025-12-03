import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["delivery"]);
    if (authError) return authError;

    try {
        const result = await query("SELECT * FROM fn_get_deliveries_for_agent($1)", [user!.userId]);
        return NextResponse.json({ deliveries: result.rows });
    } catch (err) {
        console.error("listMyDeliveries error:", err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
