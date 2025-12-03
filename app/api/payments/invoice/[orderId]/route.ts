import { NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(
    _req: Request,
    context: { params: Promise<{ orderId: string }> }
) {
    const user = await authenticate(_req);
    if (!user) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }

    const { orderId } = await context.params;
    const id = Number(orderId);
    if (Number.isNaN(id)) {
        return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
    }

    try {
        // --- Order basic info ---
        const ord = await query(
            `SELECT o.id, o.customer_id, o.restaurant_id, o.total_amount, o.payment_mode, o.created_at,
              u.name AS customer_name, u.phone AS customer_phone,
              r.name AS restaurant_name, r.address AS restaurant_address
       FROM orders o
       LEFT JOIN users u ON u.id = o.customer_id
       LEFT JOIN restaurants r ON r.id = o.restaurant_id
       WHERE o.id = $1`,
            [id]
        );
        if (ord.rows.length === 0) {
            return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }
        const order = ord.rows[0];

        // --- Items ---
        const itemsRes = await query(
            `SELECT oi.id, oi.menu_item_id, oi.quantity, oi.unit_price, mi.name AS item_name
             FROM order_items oi
                      JOIN menu_items mi ON mi.id = oi.menu_item_id
             WHERE oi.order_id = $1
             ORDER BY oi.id`,
            [id]
        );
        const items = itemsRes.rows;

        // --- Delivery ---
        const delRes = await query(
            `SELECT d.id AS delivery_id, d.status, d.assigned_at,
                    da.id AS delivery_agent_id, da.name AS delivery_agent_name, da.phone AS delivery_agent_phone
             FROM deliveries d
                      LEFT JOIN users da ON da.id = d.delivery_agent_id
             WHERE d.order_id = $1
             ORDER BY d.assigned_at DESC
                 LIMIT 1`,
            [id]
        );
        const delivery = delRes.rows.length > 0 ? delRes.rows[0] : null;

        // --- Invoice or Payment fallback ---
        let invoice = null;
        const inv = await query(
            "SELECT * FROM invoices WHERE order_id = $1 ORDER BY generated_at DESC LIMIT 1",
            [id]
        );
        if (inv.rows.length > 0) {
            invoice = inv.rows[0];
        } else {
            const pay = await query(
                "SELECT * FROM payments WHERE order_id = $1 ORDER BY paid_at DESC LIMIT 1",
                [id]
            );
            if (pay.rows.length > 0) invoice = pay.rows[0];
        }

        return NextResponse.json({ invoice, order, items, delivery });
    } catch (err) {
        console.error("GET /api/orders/[orderId] failed:", err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}