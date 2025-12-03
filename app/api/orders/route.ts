import {NextResponse} from "next/server";
import {authenticate, authorize} from "@/lib/auth";
import {getClient} from "@/lib/db";

export async function POST(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["customer"]);
    if (authError) return authError;

    const client = await getClient();
    try {
        const {restaurant_id, items, payment_mode} = await req.json();

        if (!restaurant_id || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
                {error: "restaurant_id and items required"},
                {status: 400}
            );
        }

        await client.query("BEGIN");

        const orderInsert = await client.query(
            `INSERT INTO orders(customer_id, restaurant_id, status, payment_mode)
             VALUES ($1, $2, $3, $4) RETURNING id`,
            [user!.userId, restaurant_id, "Pending", payment_mode || null]
        );
        const orderId: number = orderInsert.rows[0].id;

        let total = 0;
        for (const it of items) {
            const {menu_item_id, quantity} = it;
            if (!menu_item_id || !quantity || quantity <= 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {error: "Invalid menu item payload"},
                    {status: 400}
                );
            }

            const mi = await client.query(
                "SELECT price FROM menu_items WHERE id = $1",
                [menu_item_id]
            );
            if (mi.rows.length === 0) {
                await client.query("ROLLBACK");
                return NextResponse.json(
                    {error: `Menu item not found: ${menu_item_id}`},
                    {status: 400}
                );
            }

            const unit_price = Number(mi.rows[0].price);
            await client.query(
                `INSERT INTO order_items(order_id, menu_item_id, quantity, unit_price)
                 VALUES ($1, $2, $3, $4)`,
                [orderId, menu_item_id, quantity, unit_price]
            );
            total += unit_price * Number(quantity);
        }

        await client.query("UPDATE orders SET total_amount = $1 WHERE id = $2", [
            total,
            orderId,
        ]);

        // Create delivery assignment
        await client.query("SELECT fn_create_delivery_for_order($1)", [orderId]);

        const delRes = await client.query(
            `SELECT d.id     as delivery_id,
                    d.delivery_agent_id,
                    da.name  as delivery_agent_name,
                    da.phone as delivery_agent_phone,
                    d.status,
                    d.assigned_at
             FROM deliveries d
                      LEFT JOIN users da ON da.id = d.delivery_agent_id
             WHERE d.order_id = $1
             ORDER BY d.assigned_at DESC LIMIT 1`,
            [orderId]
        );

        const delivery = delRes.rows[0] || null;
        const assignedAgent =
            delivery?.delivery_agent_id != null
                ? {
                    id: delivery.delivery_agent_id,
                    name: delivery.delivery_agent_name || null,
                    phone: delivery.delivery_agent_phone || null,
                }
                : null;

        await client.query("COMMIT");

        return NextResponse.json({
            id: orderId,
            total,
            delivery,
            assignedAgent,
        });
    } catch (err: any) {
        await client.query("ROLLBACK");
        console.error("Order creation failed:", err);
        return NextResponse.json(
            {error: err.message || "Server error"},
            {status: 500}
        );
    } finally {
        client.release();
    }
}
