# University Hostel Booking System

A mobile-first hostel room browser and booking UI built with TypeScript, React, Vite, Vercel serverless functions, PostgreSQL, and Safaricom Daraja STK Push.

The interface and API skeleton are ready to develop locally. The booking endpoint and Daraja callback intentionally return a placeholder response; payment processing and booking confirmation are not implemented yet.

## Stack

- Frontend: React + TypeScript + Vite, plain CSS
- API: Vercel serverless functions in `/api`
- Database: PostgreSQL via `pg` and `DATABASE_URL`
- Payments: Daraja helpers run server-side only
- Deployment: one Vercel project

## Project structure

```text
api/
  booking/[id].ts     # GET /api/booking/:id
  book.ts             # POST /api/book (501 placeholder)
  callback.ts         # POST /api/callback (acknowledgement placeholder)
  rooms.ts            # GET /api/rooms
lib/
  daraja.ts           # Daraja token and STK Push helpers
  db.ts               # PostgreSQL connection pool
  validate.ts         # Kenyan phone validation
src/
  components/         # Header, room browsing, booking and payment UI
  api.ts
  App.tsx
  index.css
  main.tsx
  types.ts
public/images/        # Kisii campus and illustrative hostel photos
schema.sql
```

## Room units

Each `rooms` row represents one physical unit and includes a unique `room_number`, description, amenities in `features`, price, and availability. `GET /api/rooms` groups units of the same room type for the UI. Students can select an available numbered unit in the grid; occupied units are disabled. The booking form submits that unit's database id.

Run [`schema.sql`](./schema.sql) to add the inventory columns and sample units. Existing room rows receive generated room numbers and basic features; the sample inventory is inserted only when the rooms table is empty.

When the polled booking status becomes `paid`, the UI shows an on-screen confirmation with the student's details, selected unit, monthly rate, included features, booking reference, and a `KSI-<room_number>` house/unit code. The current booking API is still a placeholder; replace this display code with a server-issued confirmation code when implementing real booking and payment processing. No SMS or email is sent.

## Local setup

### Preview the UI with mock data

Node.js 18 or newer is required. Install dependencies and start Vite:

```bash
npm install
npm run dev
```

Vite enables mock mode by default during development, so the room list and a simulated payment status work without PostgreSQL or Daraja. Set `VITE_USE_MOCK=false` in `.env` to use the real API from the Vite app; the API then needs to be served by Vercel.

### Run the Vercel app and API

1. Create a PostgreSQL database on Supabase, Neon, or another PostgreSQL provider.
2. Run [`schema.sql`](./schema.sql) against that database.
3. Copy `.env.example` to `.env` and set your database and Daraja values. Leave `VITE_USE_MOCK=true` for a mock UI, or set it to `false` to use the API.
4. Start the Vercel development server:

```bash
npm install
npm i -g vercel
cp .env.example .env
vercel dev
```

`vercel dev` serves both the Vite frontend and `/api` functions. Configure a publicly reachable HTTPS `CALLBACK_URL` before using a Daraja environment. Daraja credentials are read only by serverless functions; never add secrets to `VITE_` variables.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `CONSUMER_KEY` | Daraja app consumer key |
| `CONSUMER_SECRET` | Daraja app consumer secret |
| `BUSINESS_SHORTCODE` | Daraja business shortcode |
| `PASSKEY` | Daraja STK Push passkey |
| `CALLBACK_URL` | Public HTTPS URL for the Daraja callback |
| `DARAJA_BASE_URL` | Daraja base URL (defaults to the sandbox) |
| `VITE_USE_MOCK` | Use in-memory room and payment data in the browser (`true`/`false`; not a secret) |

## API

| Method | Path | Current behavior |
|---|---|---|
| GET | `/api/rooms` | Groups numbered units and their features from PostgreSQL |
| POST | `/api/book` | Validates the request and returns `501 Not Implemented` |
| GET | `/api/booking/:id` | Reads a booking status from PostgreSQL |
| POST | `/api/callback` | Acknowledges the callback; does not update records |

Booking creation, callback processing, amount verification, matching by `CheckoutRequestID`, and double-booking protection are TODOs. The planned booking flow must lock a room row in a transaction and use a five-minute pending hold.

## Checks

```bash
npm run typecheck
npm run build
```

## Deployment

Set the environment variables in the single Vercel project, including `DATABASE_URL` and Daraja credentials, then deploy the project. The API functions and Vite frontend are deployed together.

## Photo credits

The Kisii Town Campus image is “Kisii is boom town” by Moshe Njema, used under [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) ([source](https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg)). Room galleries include illustrative photos, not photos of the listed Kisii rooms: “GIM Student Hostel” by Abhijitdyp, “Nile University student room” by Chris Ikpemi, and “Spring Hostel in KNUST” by Delsek, each used under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each gallery photo links to its source and displays its author and license. Images from Airbnb and Booking.com are not copied into the project.

## Setup

```bash
npm install
npm i -g vercel
cp .env.example .env
vercel dev
```
