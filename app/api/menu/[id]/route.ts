import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PUT(req: Request, context: { params: Promise<{ restaurantId: string }> }) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        const res_id = await context.params;
        const id = parseInt(res_id.restaurantId);
        const check = await query(
            "SELECT mi.* FROM menu_items mi JOIN restaurants r ON r.id = mi.restaurant_id WHERE mi.id = $1 AND r.user_id = $2",
            [id, user!.userId]
        );
        if (check.rows.length === 0) {
            return NextResponse.json({ error: "Menu item not found or not owned by you" }, { status: 404 });
        }

        const { name, description, price, is_available } = await req.json();
        const result = await query(
            "UPDATE menu_items SET name = COALESCE($1,name), description = COALESCE($2,description), price = COALESCE($3,price), is_available = COALESCE($4,is_available) WHERE id = $5 RETURNING *",
            [
                name || null,
                description || null,
                price === undefined ? null : price,
                is_available === undefined ? null : is_available,
                id,
            ]
        );

        return NextResponse.json({ item: result.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}

export async function DELETE(req: Request, context: { params: Promise<{ restaurantId: string }> }) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        const param = await context.params;
        const id = param.restaurantId;
        const check = await query(
            "SELECT mi.* FROM menu_items mi JOIN restaurants r ON r.id = mi.restaurant_id WHERE mi.id = $1 AND r.user_id = $2",
            [id, user!.userId]
        );
        if (check.rows.length === 0) {
            return NextResponse.json({ error: "Menu item not found or not owned by you" }, { status: 404 });
        }

        await query("DELETE FROM menu_items WHERE id = $1", [id]);
        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
