// lib/auth.ts
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from "next/server";

// --- Types (Matching your custom 'users' table) ---
export interface AuthUser {
    userId: string;
    role: 'admin' | 'customer' | 'restaurant' | 'delivery';
    iat: number; // Issued at time
    exp: number; // Expiration time
}

// --- Supabase Admin Client Setup (Requires Service Role Key) ---
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
});

// --- AUTHENTICATION (Verifies JWT and fetches Role) ---
export async function authenticate(req: Request): Promise<AuthUser | null> {
    const auth = req.headers.get("authorization");
    const token = auth?.split(" ")[1];

    if (!token) return null;

    try {
        // 1. Verify token signature and expiry using Supabase
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return null;

        const user = data.user;

        // 2. Retrieve authoritative role from your custom 'users' table
        // This query bypasses RLS because it uses the service_role key.
        const { data: userData } = await supabaseAdmin
            .from('users')
            .select('role')
            .eq('id', user.id)
            .single();

        if (!userData) return null; // User exists in Auth, but not in custom DB table

        // 3. Map to AuthUser payload
        return {
            userId: user.id,
            role: userData.role as AuthUser['role'],
            iat: user.last_sign_in_at ? Math.floor(new Date(user.last_sign_in_at).getTime() / 1000) : 0,
            exp: user.last_sign_in_at || 0,
        } as AuthUser;

    } catch (err) {
        return null;
    }
}

// --- AUTHORIZATION (Role Check) ---
export function authorize(user: AuthUser | null, allowedRoles: AuthUser['role'][] = []) {
    if (!user) {
        return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }
    if (allowedRoles.length && !allowedRoles.includes(user.role)) {
        return NextResponse.json({ error: "Forbidden: Insufficient privileges" }, { status: 403 });
    }
    return null; // Authorized
}