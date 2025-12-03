import {authenticate, authorize} from "@/lib/auth";
import {query} from "@/lib/db";
import {NextResponse} from "next/server";

export async function PUT(req: Request, context: { params: Promise<{ orderId: string }> }) {
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    const { status } = await req.json();
    const param = await context.params;
    const orderId = parseInt(param.orderId);

    const check = await query(
        "SELECT o.* FROM orders o JOIN restaurants r ON r.id = o.restaurant_id WHERE o.id = $1 AND r.user_id = $2",
        [orderId, user!.userId]
    );
    if (check.rows.length === 0) {
        return NextResponse.json({ error: "Order not found or not yours" }, { status: 404 });
    }

    await query("UPDATE orders SET status = $1 WHERE id = $2", [status, orderId]);
    return NextResponse.json({ ok: true });
}
