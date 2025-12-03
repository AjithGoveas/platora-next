import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
    // Authenticate and authorize the request
    const user = await authenticate(req);
    const authError = authorize(user, ["customer"]);
    if (authError) return authError;

    try {
        // Ensure we have a numeric customer id
        const customerIdRaw = user?.userId;
        const customerId = Number(customerIdRaw);
        if (!Number.isFinite(customerId)) {
            return NextResponse.json({ error: "Invalid or missing user id" }, { status: 401 });
        }

        // Fetch orders for the authenticated customer, including latest delivery info and items
        const q = `
            SELECT o.id,
                   o.customer_id,
                   o.restaurant_id,
                   o.total_amount,
                   o.status,
                   o.payment_mode,
                   o.created_at,
                   dlast.delivery_agent_id,
                   dlast.delivery_agent_name,
                   dlast.delivery_agent_phone,
                   dlast.delivery_status,
                   COALESCE(
                     json_agg(
                       json_build_object(
                         'id', oi.id,
                         'menu_item_id', oi.menu_item_id,
                         'quantity', oi.quantity,
                         'unit_price', oi.unit_price,
                         'name', mi.name
                       ) ORDER BY oi.id
                     ) FILTER (WHERE oi.id IS NOT NULL), '[]'
                   ) AS items
            FROM orders o
                     LEFT JOIN LATERAL (
                SELECT d.delivery_agent_id,
                       da.name as delivery_agent_name,
                       da.phone as delivery_agent_phone,
                       d.status as delivery_status
                FROM deliveries d
                         LEFT JOIN users da ON da.id = d.delivery_agent_id
                WHERE d.order_id = o.id
                ORDER BY d.assigned_at DESC
                LIMIT 1
            ) dlast ON true
                     LEFT JOIN order_items oi ON oi.order_id = o.id
                     LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
            WHERE o.customer_id = $1
            GROUP BY o.id, dlast.delivery_agent_id, dlast.delivery_agent_name, dlast.delivery_agent_phone, dlast.delivery_status
            ORDER BY o.created_at DESC
        `;

        const result = await query(q, [customerId]);
        const orders = result?.rows ?? [];
        return NextResponse.json({ orders });
    } catch (err) {
        console.error('Error fetching customer orders', err);
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
}
