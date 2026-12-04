CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  room_number VARCHAR(20) NOT NULL,
  price INT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  features TEXT[] NOT NULL DEFAULT '{}',
  available BOOLEAN NOT NULL DEFAULT TRUE
);

ALTER TABLE rooms ADD COLUMN IF NOT EXISTS room_number VARCHAR(20);
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS features TEXT[] NOT NULL DEFAULT '{}';

UPDATE rooms
SET room_number = 'R' || LPAD(id::text, 3, '0')
WHERE room_number IS NULL;

ALTER TABLE rooms ALTER COLUMN room_number SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS rooms_room_number_idx ON rooms (room_number);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  student_name VARCHAR(100) NOT NULL,
  phone VARCHAR(12) NOT NULL,
  room_id INT REFERENCES rooms(id),
  status VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed')),
  checkout_id VARCHAR(100),
  amount INT,
  mpesa_receipt VARCHAR(30),
  created_at TIMESTAMP DEFAULT NOW()
);

UPDATE rooms
SET
  description = CASE
    WHEN name ILIKE '%studio%' OR name ILIKE '%ensuite%'
      THEN 'A spacious private unit with room to study and unwind.'
    WHEN name ILIKE '%twin%' OR name ILIKE '%shared%'
      THEN 'A comfortable shared unit with practical study and storage space.'
    ELSE 'A private student room with the essentials for study and rest.'
  END,
  features = CASE
    WHEN name ILIKE '%studio%' OR name ILIKE '%ensuite%'
      THEN ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']
    WHEN name ILIKE '%twin%' OR name ILIKE '%shared%'
      THEN ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']
    ELSE ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']
  END
WHERE description = '' OR cardinality(features) = 0;

INSERT INTO rooms (name, room_number, price, description, features, available)
SELECT sample.name, sample.room_number, sample.price, sample.description, sample.features, sample.available
FROM (VALUES
  ('Maple Single', 'A101', 1000, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], TRUE),
  ('Maple Single', 'A102', 1000, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], TRUE),
  ('Maple Single', 'A103', 1000, 'A calm, private room with the essentials for focused study and restful nights.', ARRAY['Single bed', 'Study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], FALSE),
  ('Cedar Twin', 'B201', 1500, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], TRUE),
  ('Cedar Twin', 'B202', 1500, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], FALSE),
  ('Cedar Twin', 'B203', 1500, 'A light-filled shared room with space to study, store your things and unwind.', ARRAY['Two single beds', 'Shared study desk', 'Wardrobe', 'Wi-Fi']::TEXT[], TRUE),
  ('Acacia Studio', 'C301', 2200, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], TRUE),
  ('Acacia Studio', 'C302', 2200, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], FALSE),
  ('Acacia Studio', 'C303', 2200, 'A spacious private studio with an ensuite bathroom and extra room to make your own.', ARRAY['Double bed', 'Study desk', 'Wardrobe', 'Ensuite bathroom', 'Wi-Fi']::TEXT[], TRUE)
) AS sample(name, room_number, price, description, features, available)
WHERE NOT EXISTS (SELECT 1 FROM rooms)
ON CONFLICT (room_number) DO NOTHING;
