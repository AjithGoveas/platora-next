import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(
    _req: Request,
    context: { params: Promise<{ restaurantId: string }> }
) {
    const { restaurantId } = await context.params; // ✅ await
    const id = Number(restaurantId);

    if (Number.isNaN(id)) {
        return NextResponse.json({ error: "Invalid restaurant id" }, { status: 400 });
    }

    const result = await query(
        "SELECT * FROM menu_items WHERE restaurant_id = $1",
        [id]
    );
    return NextResponse.json({ items: result.rows });
}

