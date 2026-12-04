CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price INT NOT NULL,
  available BOOLEAN DEFAULT TRUE
);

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

INSERT INTO rooms (name, price, available)
SELECT sample.name, sample.price, TRUE
FROM (VALUES
  ('Maple Single', 1000),
  ('Cedar Twin', 1500),
  ('Acacia Studio', 2200),
  ('Hillview Ensuite', 2800),
  ('Garden Shared', 1200),
  ('Courtyard Single', 1800)
) AS sample(name, price)
WHERE NOT EXISTS (
  SELECT 1 FROM rooms WHERE rooms.name = sample.name
);
