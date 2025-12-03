import { query } from '@/lib/db';
import { loginSchema } from '@/lib/validation/auth';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

function isZodError(err: unknown): err is { name: string; errors?: unknown } {
	return (
		!!err &&
		typeof err === 'object' &&
		'name' in (err as Record<string, unknown>) &&
		(err as Record<string, unknown>).name === 'ZodError'
	);
}

export async function POST(req: Request) {
	try {
		const body = await req.json();
		const parsed = loginSchema.parse(body);
		const { email, password } = parsed;

		const result = await query('SELECT id, email, password_hash, name, role FROM users WHERE email = $1', [email]);
		if (result.rows.length === 0) {
			// don't reveal whether user exists
			return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
		}

		const user = result.rows[0];

		// Defensive: ensure we actually have a password hash (could be null for social/legacy accounts)
		if (!user.password_hash) {
			if (process.env.NODE_ENV !== 'production') {
				console.warn(`Login attempt for user id=${user.id} email=${user.email} but no password_hash stored`);
			}
			return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
		}

		// Dev diagnostics: check whether stored hash looks like bcrypt (starts with $2)
		let ok = false;
		const storedRaw = String(user.password_hash || '');

		// In some migrations or DB providers, stored strings may include hidden whitespace or control characters.
		// For diagnostics, in non-production show a JSON-escaped version so hidden chars are visible.
		if (process.env.NODE_ENV !== 'production') {
			console.log(
				`Stored password_hash raw=${JSON.stringify(storedRaw)}, length=${
					storedRaw.length
				}, providedPasswordLength=${String(password).length}`
			);
		}

		// Normalize by trimming whitespace (common accidental issue after migrations). We'll try compare on the
		// trimmed hash if the direct compare fails — but still prefer exact match first.
		const storedTrimmed = storedRaw.trim();
		const looksLikeBcrypt = storedTrimmed.startsWith('$2');

		try {
			if (looksLikeBcrypt) {
				ok = await bcrypt.compare(password, storedRaw);

				// If the raw value fails but a trimmed version looks more correct, try comparing trimmed value.
				if (!ok && storedTrimmed !== storedRaw) {
					if (process.env.NODE_ENV !== 'production') {
						console.log('bcrypt.compare failed for raw hash, retrying with trimmed hash');
					}
					ok = await bcrypt.compare(password, storedTrimmed);
				}
			} else {
				// fallback: timing-safe direct comparison to avoid leaking timing info
				const pwBuf = Buffer.from(String(password));
				const storedBuf = Buffer.from(storedRaw);
				if (pwBuf.length === storedBuf.length) {
					ok = crypto.timingSafeEqual(pwBuf, storedBuf);
				} else {
					ok = false;
				}
				if (process.env.NODE_ENV !== 'production') {
					console.log('Fallback plaintext compare used for user', user.id, {
						storedPreview: storedRaw.slice(0, 12),
					});
				}
			}
		} catch (bcryptErr) {
			console.error('Error comparing password for user', user.id, bcryptErr);
			return NextResponse.json({ error: 'Server error' }, { status: 500 });
		}

		if (process.env.NODE_ENV !== 'production') {
			console.log('Login check:', { email, userId: user.id, ok, looksLikeBcrypt });
		}

		if (!ok) {
			return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
		}

		const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

		return NextResponse.json({
			token,
			user: { id: user.id, email: user.email, name: user.name, role: user.role },
		});
	} catch (err: unknown) {
		if (isZodError(err)) {
			return NextResponse.json({ error: err.errors }, { status: 400 });
		}
		console.error(err);
		return NextResponse.json({ error: 'Server error' }, { status: 500 });
	}
}
