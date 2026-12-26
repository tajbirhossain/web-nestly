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

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Hosting

See [DEPLOY.md](DEPLOY.md): cPanel, MariaDB and GitHub Actions.

## Database (MariaDB / MySQL)

Set `DATABASE_URL=mysql://user:password@host:3306/database` in `.env.local`, then `npm run db:setup`.
Without it the site runs on built-in sample data. The database tests run when `TEST_DATABASE_URL`
points at a throwaway database (they delete its bookings); CI provides one.

## Admin sign-in

Every `/api/admin/*` route requires a signed, HttpOnly session cookie issued by `/api/admin/session`.

- **Production:** set `ADMIN_PASSWORD` (and optionally `ADMIN_EMAIL`, default `admin@nestly.nyc`, and `ADMIN_SESSION_SECRET`). Without `ADMIN_PASSWORD`, admin login is disabled.
- **Local development:** without `ADMIN_PASSWORD`, the demo login `admin@nestly.nyc` / `nestly-admin` works.

## Pricing

Each listing has a base monthly price plus optional custom prices for specific months (`monthlyPrices`, keyed `YYYY-MM`, so each year is separate). Stays are charged per night at each month's rate ÷ that month's days, rounded to the cent per month (`lib/pricing.ts`). The booking API always prices from the database and stores the result on the booking as `quote`. Clients can't set or change it. Bookings made before this change have no `quote` and keep their original estimate.

Run the tests with `npm test`.

## Photo uploads

Photos from the admin are saved in `UPLOAD_DIR` (`./uploads` in development) and served at `/uploads/…`.

## Email (SMTP or Resend)

New booking, inquiry and host requests email the support address from Admin → Settings (per the notify toggles), guests get an acknowledgement, and confirming or declining a booking or host application emails that person.

Set either SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, optional `SMTP_PORT`, plus `EMAIL_FROM`) or Resend (`RESEND_API_KEY` plus `EMAIL_FROM`) on the server and in `.env.local`. SMTP wins when both are set. For Gmail use `smtp.gmail.com`, the account address and an app password, and set `EMAIL_FROM` to an address listed under Gmail's "Send mail as" (e.g. `Nestly <hello@nestly.nyc>`). Without any of it nothing is sent; messages are only logged.

## Guest reviews (Sign in with Google)

Guests write reviews on `/reviews` and on each listing page after signing in with Google. Reviews arrive as **pending** and appear on the site once approved in Admin → Reviews. One review per person per home, three per day, and a "Verified stay" badge appears when the reviewer's Google email matches a confirmed booking for that home. Only first name and last initial are shown publicly; the email stays private.

Setup (one time):
1. Google Cloud Console → APIs & Services → Credentials → **Create credentials → OAuth client ID** → type **Web application**.
2. Under **Authorized JavaScript origins** add `http://localhost:3000` and your live URL (e.g. `https://nestly.nyc`). No redirect URI is needed.
3. Copy the client ID into `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local` and in the GitHub repository variables, then redeploy (it is inlined at build time).

Without the client ID the review form shows "opening soon" and the API refuses submissions.
