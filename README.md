This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

-   [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
-   [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Supabase / Production Postgres

When deploying to production with Supabase, set the app's database URL to point to your Supabase Postgres instance. The app will read the connection string from one of these env vars (in this order):

-   `DATABASE_URL`
-   `SUPABASE_DB_URL`
-   `NEXT_PUBLIC_SUPABASE_DB_URL`

Recommendations:

-   Use the Supabase Transaction Pooler URL (port `6543`) in production for better connection handling.
-   If your Supabase host contains `supabase.co` the app will enable SSL (with relaxed cert validation). If your deployment requires stricter validation, set up appropriate SSL options.
-   Also ensure your Supabase auth env vars are set: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for client-side usage, and the service role key if needed on the server.

Example (Vercel / other hosts):

```
DATABASE_URL=postgresql://postgres:password@dbhost.supabase.co:6543/postgres
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=pk_...
```

If you are switching from a local Postgres instance, replace the local connection string with the Supabase one and redeploy.
