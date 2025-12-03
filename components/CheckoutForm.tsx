'use client';
import React, {useState} from 'react';
import type {Address} from '@/types/address';
import * as ordersLib from '@/lib/orders';
import {clearCart, getCartSubtotal, loadCart, toClientOrderItems} from '@/lib/cart';
import {useRouter} from 'next/navigation';
import {Button} from '@/components/ui/button';
import {toast} from 'sonner';
import {authFetch, getToken} from '@/lib/api';
import {Label} from "@/components/ui/label";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";

function extractOrderId(data: unknown): string | number | null {
    if (!data) return null;
    try {
        const rec = data as Record<string, unknown>;
        // common shapes: { id } or { order_id } or { order: { id } }
        if (rec.id !== undefined && (typeof rec.id === 'string' || typeof rec.id === 'number')) return rec.id;
        if (rec.order_id !== undefined && (typeof rec.order_id === 'string' || typeof rec.order_id === 'number')) return rec.order_id;
        if (rec.order && typeof rec.order === 'object') {
            const o = rec.order as Record<string, unknown>;
            if (o.id !== undefined && (typeof o.id === 'string' || typeof o.id === 'number')) return o.id;
            if (o.order_id !== undefined && (typeof o.order_id === 'string' || typeof o.order_id === 'number')) return o.order_id;
        }
    } catch {
        // ignore
    }
    return null;
}

export default function CheckoutForm() {
    const router = useRouter();
    const [address, setAddress] = useState<Address>({
        fullName: '',
        street: '',
        city: '',
        postcode: '',
        phone: '',
        notes: ''
    });
    const [loading, setLoading] = useState(false);

    const cart = loadCart();
    const items = toClientOrderItems(cart);
    const subtotal = getCartSubtotal(cart);
    const tax = Number((subtotal * 0.05).toFixed(2));
    const total = subtotal + tax;

    const onChange = (k: keyof Address, v: string) => setAddress(prev => ({...prev, [k]: v}));

    const submit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!items || items.length === 0) {
            toast.error('Cart is empty');
            return;
        }
        if (!address.fullName || !address.street || !address.city || !address.postcode) {
            toast.error('Please complete the delivery address');
            return;
        }
        setLoading(true);
        try {
            // Attempt server-side flow only when authenticated (backend requires auth)
            const token = getToken();
            if (token) {
                try {
                    const orderPayload = {
                        restaurant_id: cart?.[0]?.restaurant_id ?? null,
                        items: cart.map((c) => ({menu_item_id: c.menu_item_id, quantity: c.quantity || 1})),
                        payment_mode: 'COD',
                        address,
                    };

                    const res = await authFetch(`/api/orders`, {
                        method: 'POST',
                        body: JSON.stringify(orderPayload),
                    });

                    if (res.ok) {
                        const data = await res.json().catch(() => ({}));
                        const serverOrderId = extractOrderId(data);
                        if (serverOrderId !== null) {
                            // best-effort: call payments endpoint to generate invoice; don't block success
                            try {
                                const payRes = await authFetch(`/api/payments/pay`, {
                                    method: 'POST',
                                    body: JSON.stringify({order_id: serverOrderId, mode: 'COD'}),
                                });
                                if (!payRes.ok) {
                                    console.warn('Payment endpoint returned non-ok', payRes.status);
                                }
                            } catch (payErr) {
                                console.warn('Payment call failed', payErr);
                            }

                            // success path: clear cart and redirect to invoice (use server id regardless of pay outcome)
                            clearCart();
                            try {
                                document.cookie = 'cart=; Max-Age=0; path=/';
                            } catch {
                            }
                            toast.success('Order placed');
                            router.push(`/customer/invoices/${String(serverOrderId)}`);
                            return;
                        }
                        console.error('Server created order but response missing id', data);
                    } else {
                        const txt = await res.text().catch(() => '');
                        console.error('Server order creation failed', res.status, txt);
                    }
                } catch (srvErr) {
                    console.error('Server checkout flow failed', srvErr);
                }
            }

            // Fallback to client-side order creation
            const created = await ordersLib.createOrder({
                items,
                subtotal,
                tax,
                total,
                address,
                restaurantId: cart?.[0]?.restaurant_id
            });
            const rec = created as unknown as Record<string, unknown>;
            let id: string | number | null;
            if (rec.id !== undefined && (typeof rec.id === 'string' || typeof rec.id === 'number')) id = rec.id;
            else if (rec.order_id !== undefined && (typeof rec.order_id === 'string' || typeof rec.order_id === 'number')) id = rec.order_id;
            else id = null;

            clearCart();
            try {
                document.cookie = 'cart=; Max-Age=0; path=/';
            } catch {
            }
            toast.success('Order placed');
            if (id !== null && id !== undefined) {
                router.push(`/customer/invoices/${String(id)}`);
            } else {
                router.push('/customer/orders');
            }
        } catch (err) {
            console.error('Checkout failed', err);
            toast.error('Failed to place order');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4 max-w-xl">
            <div>
                <Label className="block text-sm font-medium">Full name</Label>
                <Input value={address.fullName} onChange={(e) => onChange('fullName', e.target.value)}
                       className="input"/>
            </div>
            <div>
                <Label className="block text-sm font-medium">Street address</Label>
                <Input value={address.street} onChange={(e) => onChange('street', e.target.value)} className="input"/>
            </div>
            <div className="grid grid-cols-2 gap-2">
                <div>
                    <label className="block text-sm font-medium">City</label>
                    <Input value={address.city} onChange={(e) => onChange('city', e.target.value)} className="input"/>
                </div>
                <div>
                    <label className="block text-sm font-medium">Postcode</label>
                    <Input value={address.postcode} onChange={(e) => onChange('postcode', e.target.value)}
                           className="input"/>
                </div>
            </div>
            <div>
                <label className="block text-sm font-medium">Phone</label>
                <Input value={address.phone} onChange={(e) => onChange('phone', e.target.value)} className="input"/>
            </div>
            <div>
                <label className="block text-sm font-medium">Notes (optional)</label>
                <Textarea value={address.notes} onChange={(e) => onChange('notes', e.target.value)} className="input"/>
            </div>

            <div className="p-4 border rounded">
                <div className="flex justify-between">
                    <div className="text-sm text-muted-foreground">Subtotal</div>
                    <div>{subtotal}</div>
                </div>
                <div className="flex justify-between">
                    <div className="text-sm text-muted-foreground">Tax</div>
                    <div>{tax}</div>
                </div>
                <div className="flex justify-between font-semibold">
                    <div>Total</div>
                    <div>{total}</div>
                </div>
            </div>

            <div className="flex gap-2">
                <Button type="submit"
                        disabled={loading}>{loading ? 'Placing...' : 'Place order (assume payment)'}</Button>
            </div>
        </form>
    );
}
