import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { query } from "@/lib/db";
import { signupSchema } from "@/lib/validation/auth";

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const parsed = signupSchema.parse(body);
        const { email, password, name, phone, role } = parsed;

        // check existing
        const exists = await query("SELECT id FROM users WHERE email = $1", [email]);
        if (exists.rows.length > 0) {
            return NextResponse.json({ error: "Email already registered" }, { status: 400 });
        }

        const hash = await bcrypt.hash(password, 12);
        const result = await query(
            "INSERT INTO users (email, password_hash, name, phone, role) VALUES ($1,$2,$3,$4,$5) RETURNING id, email, name, role",
            [email, hash, name, phone || null, role]
        );

        const user = result.rows[0];
        const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });

        return NextResponse.json({ token, user });
    } catch (err: any) {
        if (err.name === "ZodError") {
            return NextResponse.json({ error: err.errors }, { status: 400 });
        }
        console.error(err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
