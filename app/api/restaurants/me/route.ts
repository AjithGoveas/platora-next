import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        const result = await query("SELECT * FROM restaurants WHERE user_id = $1", [user!.userId]);
        if (result.rows.length === 0) {
            return NextResponse.json({ error: "No restaurant found for this user" }, { status: 404 });
        }
        return NextResponse.json({ restaurant: result.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}

export async function PUT(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        const { name, address, phone, is_active } = await req.json();
        const result = await query(
            "UPDATE restaurants SET name = COALESCE($1,name), address = COALESCE($2,address), phone = COALESCE($3,phone), is_active = COALESCE($4,is_active) WHERE user_id = $5 RETURNING *",
            [name || null, address || null, phone || null, is_active === undefined ? null : is_active, user!.userId]
        );
        if (result.rows.length === 0) {
            return NextResponse.json({ error: "No restaurant found for this user" }, { status: 404 });
        }
        return NextResponse.json({ restaurant: result.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
