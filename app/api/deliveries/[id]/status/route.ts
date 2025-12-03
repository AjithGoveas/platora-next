import {NextResponse} from "next/server";
import {authenticate, authorize} from "@/lib/auth";
import {query} from "@/lib/db";

export async function PUT(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const user = await authenticate(req);
    const authError = authorize(user, ["delivery"]);
    if (authError) return authError;

    try {
        const {id} = await context.params; // ✅ must await
        const deliveryId = parseInt(id);
        const {status} = await req.json();

        // Ensure delivery is assigned to this agent
        const check = await query(
            "SELECT id FROM deliveries WHERE id = $1 AND delivery_agent_id = $2",
            [deliveryId, user!.userId]
        );

        if (check.rows.length === 0) {
            return NextResponse.json(
                {error: "Delivery not found or not assigned to you"},
                {status: 404}
            );
        }

        // Update delivery status
        await query(
            "UPDATE deliveries SET status = $1, updated_at = now() WHERE id = $2",
            [status, deliveryId]
        );

        // If delivered, update order status too
        if (status === "Delivered") {
            await query(
                `UPDATE orders
                 SET status = $1
                 WHERE id = (SELECT order_id FROM deliveries WHERE id = $2)`,
                ["Delivered", deliveryId]
            );
        }

        return NextResponse.json({ok: true});
    } catch (err) {
        console.error("updateStatus error:", err);
        return NextResponse.json({error: "Server error"}, {status: 500});
    }
}
