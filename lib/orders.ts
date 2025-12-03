import {authFetch} from "./api";
import type {Address, ClientOrder, ClientOrderItem, DeliveryAgent} from "./types";

const ORDERS_KEY = "platora_orders_v1";

/* -------------------- Storage Helpers -------------------- */

function isClient(): boolean {
    return typeof window !== "undefined" && !!window.localStorage;
}

function readRaw(): ClientOrder[] {
    if (!isClient()) return [];
    try {
        const raw = localStorage.getItem(ORDERS_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as ClientOrder[]) : [];
    } catch {
        return [];
    }
}

function writeRaw(next: ClientOrder[]): void {
    if (!isClient()) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("ordersChange"));
}

/* -------------------- Delivery Agent Selection -------------------- */

async function fetchDeliveryAgents(): Promise<DeliveryAgent[]> {
    const res = await authFetch("/api/delivery-agents");
    if (!res.ok) return [];
    const data: unknown = await res.json().catch(() => []);
    if (Array.isArray(data)) {
        return data as DeliveryAgent[];
    }
    if (typeof data === "object" && data !== null) {
        const obj = data as Record<string, unknown>;
        if (Array.isArray(obj.agents)) return obj.agents as DeliveryAgent[];
        if (Array.isArray(obj.users)) return obj.users as DeliveryAgent[];
    }
    return [];
}

async function pickRandomAgent(): Promise<DeliveryAgent | null> {
    const agents = await fetchDeliveryAgents();
    if (agents.length === 0) return null;
    const idx = Math.floor(Math.random() * agents.length);
    return agents[idx];
}

/* -------------------- Order Creation -------------------- */

export async function createOrder(payload: {
    items: ClientOrderItem[];
    subtotal: number;
    tax?: number;
    total: number;
    address?: Address | null;
    restaurantId: number | string | undefined; // must be provided
}): Promise<ClientOrder> {
    try {
        const res = await authFetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                items: payload.items,
                subtotal: payload.subtotal,
                tax: payload.tax ?? 0,
                total: payload.total,
                address: payload.address ?? null,
                restaurant_id: payload.restaurantId,
            }),
        });

        if (!res.ok) {
            const text = await res.text().catch(() => "");
            throw new Error(`Order creation failed: ${res.status} ${text}`);
        }

        const data = (await res.json()) as Record<string, unknown>;

        // ✅ Always prefer DB integer id
        const id =
            typeof data["id"] === "number"
                ? data["id"]
                : typeof data["order_id"] === "number"
                    ? data["order_id"]
                    : null;

        if (id === null) {
            throw new Error("Order created but response missing id");
        }

        const assignedAgent = await pickRandomAgent();

        const order: ClientOrder = {
            id,
            items: payload.items,
            subtotal: Number(data["subtotal"] ?? payload.subtotal),
            tax: Number(data["tax"] ?? payload.tax ?? 0),
            total: Number(data["total"] ?? payload.total),
            createdAt: String(
                data["createdAt"] ?? data["created_at"] ?? new Date().toISOString()
            ),
            status: String(data["status"] ?? "Pending"),
            address: payload.address ?? null,
            assignedAgent: assignedAgent,
            metadata: { restaurantId: payload.restaurantId },
        };

        writeRaw([order, ...readRaw()]);
        return order;
    } catch (err) {
        console.error("createOrder failed:", err);

        // ✅ Fallback: local order with timestamp id
        const id = Date.now();
        const agent = await pickRandomAgent();
        const clientOrder: ClientOrder = {
            id,
            items: payload.items,
            subtotal: payload.subtotal,
            tax: payload.tax ?? 0,
            total: payload.total,
            createdAt: new Date().toISOString(),
            status: "Pending",
            address: payload.address ?? null,
            assignedAgent: agent,
            metadata: { restaurantId: payload.restaurantId },
        };
        writeRaw([clientOrder, ...readRaw()]);
        return clientOrder;
    }
}

export async function getOrders(): Promise<ClientOrder[]> {
    const arr = readRaw();
    return arr.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function getOrderById(id: string): Promise<ClientOrder | undefined> {
    const arr = readRaw();
    return arr.find((o) => String(o.id) === String(id));
}