# University Hostel Booking System

A web system where university students can view hostel rooms, book a room, and pay instantly with **M-Pesa (Safaricom Daraja STK Push)**. Bookings are confirmed automatically once payment succeeds.

**Problem:** Manual hostel booking is slow, cash-based, and hard to track.
**Solution:** Online booking + instant M-Pesa payment + automatic confirmation.

## Features

- List rooms with name, price and availability
- Search and filter rooms
- Book a room with name and phone (`2547XXXXXXXX`)
- M-Pesa STK Push payment
- Automatic confirmation via Daraja callback
- Room becomes unavailable after payment
- Temporary hold on a room while payment is pending (prevents double booking)
- Success / failed payment screens

**Planned (Phase 2):** admin dashboard, student login, receipts and SMS, room images, payment history.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | TypeScript, Vite, React |
| Backend | Python Flask |
| Database | PostgreSQL (Supabase or Neon) |
| Payments | Safaricom Daraja API (STK Push) |
| Deployment | Vercel |

## Project Structure

```
hostel/
  api/
    index.py        # Flask app and routes
    daraja.py       # STK Push helper
    db.py           # Database connection
  frontend/
    src/
      App.tsx
      components/
        RoomCard.tsx
        BookingForm.tsx
      api.ts
      types.ts
    index.html
    package.json
    tsconfig.json
    .env.example
  vercel.json
  requirements.txt
  .env.example
```

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- A Postgres database (Supabase or Neon)
- A [Daraja](https://developer.safaricom.co.ke) sandbox account and app

### 1. Clone the repo

```bash
git clone https://github.com/<your-username>/hostel.git
cd hostel
```

### 2. Set up the database

Run this in your Postgres SQL editor:

```sql
CREATE TABLE rooms (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price INT NOT NULL,
  available BOOLEAN DEFAULT TRUE
);

CREATE TABLE bookings (
  id SERIAL PRIMARY KEY,
  student_name VARCHAR(100) NOT NULL,
  phone VARCHAR(12) NOT NULL,
  room_id INT REFERENCES rooms(id),
  status VARCHAR(10) DEFAULT 'pending',   -- pending | paid | failed
  checkout_id VARCHAR(100),
  amount INT,
  mpesa_receipt VARCHAR(30),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Sample data
INSERT INTO rooms (name, price) VALUES
  ('Room A1', 1000),
  ('Room A2', 1000),
  ('Room B1', 1500);
```

### 3. Run the backend

```bash
pip install -r requirements.txt
cp .env.example .env      # then fill in your values
cd api
flask --app index run --port 5000
```

### 4. Run the frontend

```bash
cd frontend
cp .env.example .env      # set VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

### 5. Test the callback locally

Daraja needs a public HTTPS URL to send the callback. Use a tunnel such as ngrok:

```bash
ngrok http 5000
```

Set `CALLBACK_URL` in `.env` to `https://<your-ngrok-id>.ngrok.app/callback`.

## Environment Variables

**Backend (`.env`)**

| Variable | Description |
|---|---|
| `CONSUMER_KEY` | Daraja app consumer key |
| `CONSUMER_SECRET` | Daraja app consumer secret |
| `BUSINESS_SHORTCODE` | Shortcode (sandbox: `174379`) |
| `PASSKEY` | Daraja passkey |
| `CALLBACK_URL` | Public HTTPS URL ending in `/callback` |
| `DARAJA_BASE_URL` | Sandbox: `https://sandbox.safaricom.co.ke` / Production: `https://api.safaricom.co.ke` |
| `DATABASE_URL` | Postgres connection string |

**Frontend (`frontend/.env`)**

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL of the deployed API |

> Never commit `.env` files. Add them to `.gitignore`.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/` | Health check |
| GET | `/rooms` | List all rooms |
| POST | `/book` | Body: `{ name, phone, room_id }`. Creates a pending booking and triggers STK Push |
| GET | `/booking/<id>` | Returns booking status (`pending`, `paid`, `failed`) |
| POST | `/callback` | Daraja callback. Updates booking and room |

## How It Works

1. Student selects a room and enters name and phone.
2. Frontend calls `POST /book`.
3. Backend creates a `pending` booking and sends an STK Push via Daraja.
4. Student enters their M-Pesa PIN.
5. Daraja calls `POST /callback`.
6. If `ResultCode == 0` and the amount matches, the booking becomes `paid` and the room becomes unavailable. Otherwise the booking becomes `failed`.
7. Frontend polls `GET /booking/<id>` and shows the result.

## Deployment (Vercel)

Deploy as **two Vercel projects** from the same repo:

1. **API:** root directory `/`, uses `vercel.json` with `@vercel/python`. Add all backend environment variables.
2. **Frontend:** root directory `frontend/`, framework preset **Vite**. Add `VITE_API_URL`.

```bash
npm i -g vercel
vercel login
vercel --prod
```

> Do not use SQLite on Vercel. Use Postgres (Supabase or Neon).

## Security Notes

- Keep all keys in environment variables.
- Callback URL must be HTTPS.
- Validate phone format on frontend and backend.
- Match callbacks by `CheckoutRequestID` and verify the paid amount.
- Lock the room row when booking to prevent double booking.
- Restrict CORS to your frontend domain in production.
- Back up the database regularly and log all payments.

## Testing

- Use the Daraja Sandbox and test phone `254708374149`.
- Test success, failed, cancelled, wrong PIN and timed-out payments.
- Test two users booking the same room at once.
- Test invalid phone numbers.

## Going Live Checklist

- [ ] Get a production Paybill or Till on the Daraja portal
- [ ] Switch `DARAJA_BASE_URL` to `https://api.safaricom.co.ke`
- [ ] Replace sandbox shortcode, passkey and credentials
- [ ] Confirm production `CALLBACK_URL` is reachable over HTTPS
- [ ] Test with a small real payment

## Team

| Member | Role |
|---|---|
| Project Lead | Coordination, end-to-end testing, review, merge, demo |
| @eloquent mike | Backend: Flask API, Daraja STK Push and callback, booking logic |
| @hyacinth | Frontend: homepage, rooms list, booking form, payment screens, mobile UI |
| @Erick Mwangi | DB and DevOps: Postgres schema, Vercel, domain, HTTPS, env vars, security, backups |

## Roadmap

- [ ] Student login and signup
- [ ] Admin dashboard
- [ ] Receipt download and SMS confirmation
- [ ] Room images
- [ ] Payment history
- [ ] Auto-release of expired pending holds

## Contributing

1. Create a branch: `git checkout -b feature/your-feature`
2. Commit your changes: `git commit -m "Add your feature"`
3. Push: `git push origin feature/your-feature`
4. Open a Pull Request for the Project Lead to review.

## License

Add a license of your choice (for example MIT) before publishing.
