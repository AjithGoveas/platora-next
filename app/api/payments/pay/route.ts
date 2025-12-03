import { NextResponse } from "next/server";
import { authenticate, authorize } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
    const user = await authenticate(req);
    const authError = authorize(user, ["customer"]);
    if (authError) return authError;

    try {
        const { order_id, mode } = await req.json();

        // ensure order belongs to customer
        const r = await query("SELECT * FROM orders WHERE id = $1 AND customer_id = $2", [
            order_id,
            user!.userId,
        ]);
        if (r.rows.length === 0) {
            return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }

        // call stored procedure to generate invoice and payment
        await query("SELECT fn_generate_invoice($1,$2)", [order_id, mode || "COD"]);

        // return payment record
        const pay = await query(
            "SELECT * FROM payments WHERE order_id = $1 ORDER BY paid_at DESC LIMIT 1",
            [order_id]
        );

        return NextResponse.json({ payment: pay.rows[0] });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
