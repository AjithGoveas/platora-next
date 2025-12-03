import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { authenticate, authorize } from "@/lib/auth";
import type { ServerOrder, ServerOrderItem } from '@/types/orders';

type DBRow = {
    id: number;
    customer_id: number | null;
    restaurant_id: number | null;
    total_amount: string | number | null;
    status: string | null;
    payment_mode: string | null;
    created_at: string | null;
    delivery_agent_id: number | null;
    delivery_agent_name: string | null;
    delivery_agent_phone: string | null;
    delivery_status: string | null;
    items: unknown; // JSON array or Postgres JSON value
};

export async function GET(req: Request) {
    // Authenticate and ensure the caller is a restaurant user
    const user = await authenticate(req);
    const authError = authorize(user, ["restaurant"]);
    if (authError) return authError;

    try {
        // Use the authenticated user's id (should be the users.id that owns a restaurant)
        const userIdRaw = user?.userId;
        const userId = Number(userIdRaw);
        if (!Number.isFinite(userId)) {
            return NextResponse.json({ error: 'Invalid or missing user id' }, { status: 401 });
        }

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
                     JOIN restaurants r ON r.id = o.restaurant_id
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
            WHERE r.user_id = $1
            GROUP BY o.id, dlast.delivery_agent_id, dlast.delivery_agent_name, dlast.delivery_agent_phone, dlast.delivery_status
            ORDER BY o.created_at DESC
        `;

        const result = await query(q, [userId]);
        const rows = (result?.rows ?? []) as DBRow[];

        // Map DB rows to ServerOrder objects with safe parsing of items
        const orders: ServerOrder[] = rows.map((r) => {
            let items: ServerOrderItem[] = [];
            try {
                if (Array.isArray(r.items)) items = r.items as ServerOrderItem[];
                else if (typeof r.items === 'string' && r.items.length) items = JSON.parse(r.items) as ServerOrderItem[];
            } catch (parseErr) {
                console.warn('Failed to parse items for order', r.id, parseErr);
                items = [];
            }

            const o: ServerOrder = {
                id: r.id,
                customer_name: undefined,
                created_at: r.created_at ?? undefined,
                total_amount: r.total_amount ?? undefined,
                status: r.status ?? undefined,
                payment_mode: r.payment_mode ?? undefined,
                items,
                delivery_agent_id: r.delivery_agent_id ?? undefined,
                delivery_agent_name: r.delivery_agent_name ?? undefined,
                delivery_agent_phone: r.delivery_agent_phone ?? undefined,
            };
            return o;
        });

        return NextResponse.json({ orders });
    } catch (err) {
        console.error('Error in restaurant orders GET:', err);
        return NextResponse.json({ error: 'Server error' }, { status: 500 });
    }
}
