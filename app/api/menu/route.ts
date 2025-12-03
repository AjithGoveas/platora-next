import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        const r = await query("SELECT id FROM restaurants WHERE user_id = $1", [user!.userId]);
        if (r.rows.length === 0) {
            return NextResponse.json({ error: "No restaurant associated with this user" }, { status: 400 });
        }
        const restaurantId = r.rows[0].id;

        const { name, description, price, is_available } = await req.json();
        if (!name || price === undefined) {
            return NextResponse.json({ error: "name and price required" }, { status: 400 });
        }

        const result = await query(
            "INSERT INTO menu_items(restaurant_id, name, description, price, is_available) VALUES($1,$2,$3,$4,$5) RETURNING *",
            [restaurantId, name, description || null, price, is_available === undefined ? true : is_available]
        );

        return NextResponse.json({ item: result.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
