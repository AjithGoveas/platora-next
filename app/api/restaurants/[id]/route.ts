import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

// Utility: consistent error response
function jsonError(message: string, status = 400) {
    return NextResponse.json({ error: message }, { status });
}

// --- GET /api/restaurants/[id] ---
export async function GET(
    _req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const { id } = await context.params; // ✅ await the params
    const restaurantId = Number(id);

    if (Number.isNaN(restaurantId)) {
        return NextResponse.json({ error: "Invalid restaurant id" }, { status: 400 });
    }

    const sql = `
    SELECT r.*, u.email AS owner_email, u.name AS owner_name
    FROM restaurants r
    LEFT JOIN users u ON u.id = r.user_id
    WHERE r.id = $1
    LIMIT 1
  `;
    const result = await query(sql, [restaurantId]);

    if (result.rows.length === 0) {
        return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    return NextResponse.json({ restaurant: result.rows[0] });
}

// --- DELETE /api/restaurants/[id] ---
export async function DELETE(
    req: Request,
    context: { params: { id: string } }
) {
    const user = await authenticate(req);
    const authError = authorize(user, ["admin"]);
    if (authError) return authError;

    const idParam = context.params?.id;
    const restaurantId = Number(idParam);

    if (!idParam || Number.isNaN(restaurantId)) {
        return jsonError("Invalid restaurant id", 400);
    }

    try {
        const result = await query("DELETE FROM restaurants WHERE id = $1", [restaurantId]);

        if (result.rowCount === 0) {
            return jsonError("Restaurant not found", 404);
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("DELETE /restaurants/:id failed:", err);
        return jsonError("Server error", 500);
    }
}
