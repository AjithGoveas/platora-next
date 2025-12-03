import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
    try {
        const q = `SELECT r.*, u.email as owner_email, u.name as owner_name
               FROM restaurants r
               LEFT JOIN users u ON u.id = r.user_id
               WHERE r.is_active = true`;
        const result = await query(q);
        return NextResponse.json({ restaurants: result.rows });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["admin"]);
    if (authError) return authError;

    try {
        const { user_id, name, address, phone } = await req.json();
        if (!user_id || !name) {
            return NextResponse.json({ error: "user_id and name required" }, { status: 400 });
        }

        const result = await query(
            "INSERT INTO restaurants(user_id, name, address, phone) VALUES($1,$2,$3,$4) RETURNING *",
            [user_id, name, address || null, phone || null]
        );

        return NextResponse.json({ restaurant: result.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
