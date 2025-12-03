'use client';

import React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { loadCart } from '@/lib/cart';

export default function CheckoutButton() {
    const router = useRouter();

    const handleCheckout = () => {
        const cart = loadCart();
        if (!cart || cart.length === 0) {
            toast.error('Cart is empty');
            return;
        }
        // simple: navigate to the centralized checkout page
        router.push('/checkout');
    };

    return (
        <Button onClick={handleCheckout} aria-label="Go to checkout">
            Checkout
        </Button>
    );
}