import {authenticate, authorize} from "@/lib/auth";
import {query} from "@/lib/db";
import {NextResponse} from "next/server";

export async function GET(
    _req: Request,
    {params}: { params: { id: string } }
) {
    const user = await authenticate(_req);
    const authError = authorize(user); // allow any authenticated role
    if (authError) return authError;

    const orderId = Number(params.id);
    if (Number.isNaN(orderId)) {
        return NextResponse.json({error: "Invalid order id"}, {status: 400});
    }

    try {
        // --- Order query: join with customer + restaurant for names ---
        const ordQ = `
            SELECT o.id,
                   o.customer_id,
                   o.restaurant_id,
                   o.total_amount,
                   o.status,
                   o.payment_mode,
                   o.created_at,
                   u.name AS customer_name,
                   r.name AS restaurant_name
            FROM orders o
                     LEFT JOIN users u ON u.id = o.customer_id
                     LEFT JOIN restaurants r ON r.id = o.restaurant_id
            WHERE o.id = $1 LIMIT 1
        `;
        const ordR = await query(ordQ, [orderId]);
        if (ordR.rows.length === 0) {
            return NextResponse.json({error: "Order not found"}, {status: 404});
        }

        // --- Items query: join with menu_items for details ---
        const itemsQ = `
            SELECT oi.id,
                   oi.menu_item_id,
                   oi.quantity,
                   oi.unit_price,
                   m.name        AS item_name,
                   m.description AS item_description
            FROM order_items oi
                     LEFT JOIN menu_items m ON m.id = oi.menu_item_id
            WHERE oi.order_id = $1
            ORDER BY oi.id
        `;
        const itemsR = await query(itemsQ, [orderId]);

        const order = ordR.rows[0];
        return NextResponse.json({
            id: order.id,
            customer_id: order.customer_id,
            restaurant_id: order.restaurant_id,
            total_amount: order.total_amount,
            status: order.status,
            payment_mode: order.payment_mode,
            created_at: order.created_at,
            customer_name: order.customer_name,
            restaurant_name: order.restaurant_name,
            items: itemsR.rows,
        });
    } catch (err: unknown) {
        console.error("GET /api/orders/[id] failed:", err);
        return NextResponse.json({error: "Server error"}, {status: 500});
    }
}
