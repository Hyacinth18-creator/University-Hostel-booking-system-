CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  hostel_id INT REFERENCES hostels(id) ON DELETE SET NULL,
  name VARCHAR(100) NOT NULL,
  room_type VARCHAR(60) NOT NULL DEFAULT 'Single',
  room_number VARCHAR(20) NOT NULL,
  price INT NOT NULL CHECK (price > 0),
  capacity INT NOT NULL DEFAULT 1 CHECK (capacity > 0),
  description TEXT NOT NULL DEFAULT '',
  features TEXT[] NOT NULL DEFAULT '{}',
  image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE UNIQUE INDEX IF NOT EXISTS rooms_room_number_idx ON rooms (room_number);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  public_ref VARCHAR(24) UNIQUE NOT NULL,
  status_token_hash VARCHAR(64) NOT NULL,
  room_id INT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  student_name VARCHAR(120) NOT NULL,
  student_reg_no VARCHAR(40),
  phone VARCHAR(12) NOT NULL,
  amount_kes INT NOT NULL CHECK (amount_kes > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'pending_stk'
    CHECK (status IN ('pending_stk', 'awaiting_payment', 'confirmed', 'expired', 'failed', 'cancelled', 'needs_review')),
  failure_reason TEXT,
  confirmation_code VARCHAR(24) UNIQUE,
  checked_in_at TIMESTAMPTZ,
  hold_expires_at TIMESTAMPTZ NOT NULL,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- Seed Kisii University area residences if hostels table is empty
INSERT INTO hostels (slug, name, area, distance_to_campus, description, amenities, hero_image_url)
SELECT v.slug, v.name, v.area, v.distance_to_campus, v.description, v.amenities, v.hero_image_url
FROM (VALUES
  (
    'mwembe-crest',
    'Mwembe Crest Residence',
    'Mwembe, Kisii',
    '6 min walk to Main Gate',
    'Quiet, gated student residence off Kisii-Kilgoris Road with reliable borehole water, solar backup lighting, and dedicated study rooms.',
    ARRAY['24/7 Gate Security', 'Borehole Water', 'High-Speed Wi-Fi', 'Solar Backup'],
    '/images/kisii-campus-housing.jpg'
  ),
  (
    'town-campus-annex',
    'Kisii Town Campus Annex',
    'Kisii Town',
    '4 min walk to Town Campus',
    'Bright, well-ventilated twin and single rooms close to lecture halls, libraries, and transit.',
    ARRAY['24/7 Gate Security', 'Study Lounge', 'High-Speed Wi-Fi', 'Laundry Area'],
    '/images/kisii-campus-housing.jpg'
  ),
  (
    'nyaura-heights',
    'Nyaura Heights Studios',
    'Nyaura, Kisii',
    '8 min walk to Main Campus',
    'Self-contained ensuite student studios designed for senior undergraduates and postgraduates seeking calm, independent living.',
    ARRAY['Ensuite Bathroom', 'Kitchenette', 'High-Speed Wi-Fi', 'Perimeter Wall'],
    '/images/room-maple-single.jpg'
  )
) AS v(slug, name, area, distance_to_campus, description, amenities, hero_image_url)
WHERE NOT EXISTS (SELECT 1 FROM hostels)
ON CONFLICT (slug) DO NOTHING;

-- Seed sample units if rooms table is empty
INSERT INTO rooms (hostel_id, name, room_type, room_number, price, capacity, description, features, image_urls, available, active)
SELECT
  (SELECT id FROM hostels WHERE slug = sample.hostel_slug LIMIT 1),
  sample.name,
  sample.room_type,
  sample.room_number,
  sample.price,
  sample.capacity,
  sample.description,
  sample.features,
  sample.image_urls,
  sample.available,
  TRUE
FROM (VALUES
  ('mwembe-crest', 'Maple Single', 'Single', 'A101', 1000, 1, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Maple Single student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE),
  ('mwembe-crest', 'Maple Single', 'Single', 'A102', 1000, 1, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Maple Single student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE),
  ('mwembe-crest', 'Maple Single', 'Single', 'A103', 1000, 1, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Maple Single student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, FALSE),
  ('town-campus-annex', 'Cedar Twin', 'Twin', 'B201', 1500, 2, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-cedar-twin.jpg","alt":"Illustrative preview of Cedar Twin shared student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE),
  ('town-campus-annex', 'Cedar Twin', 'Twin', 'B202', 1500, 2, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-cedar-twin.jpg","alt":"Illustrative preview of Cedar Twin shared student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, FALSE),
  ('town-campus-annex', 'Cedar Twin', 'Twin', 'B203', 1500, 2, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-cedar-twin.jpg","alt":"Illustrative preview of Cedar Twin shared student room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE),
  ('nyaura-heights', 'Acacia Studio', 'Studio', 'C301', 2200, 1, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Acacia Studio ensuite room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE),
  ('nyaura-heights', 'Acacia Studio', 'Studio', 'C302', 2200, 1, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Acacia Studio ensuite room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, FALSE),
  ('nyaura-heights', 'Acacia Studio', 'Studio', 'C303', 2200, 1, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], '[{"src":"/images/room-maple-single.jpg","alt":"Illustrative preview of Acacia Studio ensuite room","credit":"Illustrative architectural preview","isIllustrative":true}]'::jsonb, TRUE)
) AS sample(hostel_slug, name, room_type, room_number, price, capacity, description, features, image_urls, available)
WHERE NOT EXISTS (SELECT 1 FROM rooms)
ON CONFLICT (room_number) DO NOTHING;
