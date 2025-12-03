import { Pool, PoolClient, QueryResult } from 'pg';

// --- Configuration Check ---
if (!process.env.DATABASE_URL) {
	throw new Error('DATABASE_URL environment variable is not set. Set it to your local Postgres connection string.');
}

// --- Initialize the Connection Pool (Executed only once) ---
const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	// Add a connection timeout for faster failure detection
	connectionTimeoutMillis: 5000,
});

// --- Helper function for direct queries ---
/**
 * Executes a non-transactional SQL query using the pool.
 */
export const query = (text: string, params?: (string | number | boolean | null)[]): Promise<QueryResult<any>> => {
	console.log('EXECUTING RAW QUERY:', text, params);
	return pool.query(text, params);
};

// Convenience helper: get a raw client (for manual transactions)
export async function getClient(): Promise<PoolClient> {
	return pool.connect();
}

// --- Transaction helper ---
/**
 * Runs a function within a transaction safely.
 */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		const result = await fn(client);
		await client.query('COMMIT');
		return result;
	} catch (err) {
		console.error('Transaction failed, attempting rollback.');
		await client.query('ROLLBACK');
		throw err;
	} finally {
		client.release();
	}
}
