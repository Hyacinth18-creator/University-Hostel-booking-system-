-- Migration 002: Upgrade existing rooms/bookings tables to full hostel, hold, payment & audit schema

CREATE TABLE IF NOT EXISTS hostels (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(60) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  area VARCHAR(80) NOT NULL,
  distance_to_campus VARCHAR(80) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  hero_image_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE rooms ADD COLUMN IF NOT EXISTS hostel_id INT REFERENCES hostels(id) ON DELETE SET NULL;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS room_type VARCHAR(60) NOT NULL DEFAULT 'Single';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS capacity INT NOT NULL DEFAULT 1;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS public_ref VARCHAR(24);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS status_token_hash VARCHAR(64);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS student_reg_no VARCHAR(40);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS amount_kes INT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS failure_reason TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmation_code VARCHAR(24);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill legacy bookings rows safely
UPDATE bookings
SET
  public_ref = COALESCE(public_ref, 'KSI-LEG-' || LPAD(id::text, 4, '0')),
  status_token_hash = COALESCE(status_token_hash, md5(id::text || '-' || COALESCE(created_at::text, '0'))),
  amount_kes = COALESCE(amount_kes, amount, 1000),
  hold_expires_at = COALESCE(hold_expires_at, COALESCE(created_at, NOW()) + INTERVAL '5 minutes'),
  status = CASE
    WHEN status = 'paid' THEN 'confirmed'
    WHEN status = 'pending' THEN 'expired'
    ELSE status
  END
WHERE public_ref IS NULL OR status_token_hash IS NULL OR amount_kes IS NULL OR hold_expires_at IS NULL OR status IN ('paid', 'pending');

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending_stk', 'awaiting_payment', 'confirmed', 'expired', 'failed', 'cancelled', 'needs_review'));

ALTER TABLE bookings ALTER COLUMN public_ref SET NOT NULL;
ALTER TABLE bookings ALTER COLUMN status_token_hash SET NOT NULL;
ALTER TABLE bookings ALTER COLUMN amount_kes SET NOT NULL;
ALTER TABLE bookings ALTER COLUMN hold_expires_at SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_public_ref_idx ON bookings (public_ref);
CREATE UNIQUE INDEX IF NOT EXISTS bookings_confirmation_code_idx ON bookings (confirmation_code) WHERE confirmation_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_active_per_room_idx
  ON bookings (room_id)
  WHERE status IN ('pending_stk', 'awaiting_payment', 'confirmed');

CREATE INDEX IF NOT EXISTS bookings_hold_expires_idx
  ON bookings (hold_expires_at)
  WHERE status IN ('pending_stk', 'awaiting_payment');

CREATE INDEX IF NOT EXISTS bookings_phone_idx ON bookings (phone);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  booking_id INT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  idempotency_key VARCHAR(64) UNIQUE NOT NULL,
  phone VARCHAR(12) NOT NULL,
  amount_kes INT NOT NULL CHECK (amount_kes > 0),
  merchant_request_id VARCHAR(100),
  checkout_request_id VARCHAR(100) UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'initiated'
    CHECK (status IN ('initiated', 'stk_accepted', 'stk_rejected', 'succeeded', 'failed', 'cancelled', 'unknown', 'reconciling', 'mismatch')),
  result_code INT,
  result_desc TEXT,
  mpesa_receipt VARCHAR(30) UNIQUE,
  paid_amount_kes INT,
  paid_phone VARCHAR(20),
  transaction_date VARCHAR(20),
  raw_callback JSONB,
  next_reconcile_at TIMESTAMPTZ,
  reconcile_attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payments_booking_id_idx ON payments (booking_id);
CREATE INDEX IF NOT EXISTS payments_reconcile_idx
  ON payments (next_reconcile_at)
  WHERE status IN ('stk_accepted', 'unknown', 'reconciling');

CREATE TABLE IF NOT EXISTS payment_events (
  id BIGSERIAL PRIMARY KEY,
  booking_id INT REFERENCES bookings(id) ON DELETE SET NULL,
  payment_id INT REFERENCES payments(id) ON DELETE SET NULL,
  event_type VARCHAR(50) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payment_events_booking_idx ON payment_events (booking_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_events_payment_idx ON payment_events (payment_id, created_at DESC);
