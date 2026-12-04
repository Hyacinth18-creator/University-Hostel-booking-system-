import { useState, type FormEvent } from "react";
import { adminGetBookings, adminUpdateBooking } from "../api";
import type { AdminBookingItem } from "../types";

interface AdminPanelProps {
  onInventoryChanged: () => void;
}

export default function AdminPanel({ onInventoryChanged }: AdminPanelProps) {
  const [adminKey, setAdminKey] = useState("");
  const [authedKey, setAuthedKey] = useState("");
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadBookings(key: string, filter = statusFilter) {
    setLoading(true);
    setError("");
    try {
      const rows = await adminGetBookings(key, filter);
      setBookings(rows);
      setAuthedKey(key);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    if (!adminKey.trim()) return;
    await loadBookings(adminKey.trim());
  }

  async function handleAction(
    bookingId: number,
    action: "check_in" | "resolve_confirm" | "release",
  ) {
    if (!authedKey) return;
    setError("");
    try {
      await adminUpdateBooking(authedKey, bookingId, action);
      await loadBookings(authedKey);
      onInventoryChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  return (
    <section className="admin-section" aria-label="Hostel administration">
      <div className="admin-header">
        <div>
          <span className="section-eyebrow">HOSTEL OPERATIONS</span>
          <h2>Bookings &amp; Payment Review</h2>
        </div>
        {authedKey && (
          <div style={{ display: "flex", gap: 10 }}>
            <select
              className="select-field"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void loadBookings(authedKey, e.target.value);
              }}
              aria-label="Filter bookings by status"
            >
              <option value="">All statuses</option>
              <option value="needs_review">Needs Review</option>
              <option value="confirmed">Confirmed</option>
              <option value="awaiting_payment">Awaiting Payment</option>
              <option value="expired">Expired</option>
              <option value="failed">Failed</option>
            </select>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void loadBookings(authedKey)}
            >
              Refresh
            </button>
          </div>
        )}
      </div>

      {!authedKey ? (
        <form className="booking-form" style={{ maxWidth: 420 }} onSubmit={handleLogin}>
          <label className="form-field" htmlFor="admin-key-input">
            <span>Administrator API Key</span>
            <input
              id="admin-key-input"
              type="password"
              placeholder="Enter ADMIN_API_KEY"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              required
            />
          </label>
          {error && <p className="form-request-error" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? "Verifying…" : "Sign in to Operations"}
          </button>
        </form>
      ) : (
        <>
          {error && <p className="form-request-error" role="alert" style={{ marginBottom: 14 }}>{error}</p>}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Student</th>
                  <th>Unit</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>M-Pesa Receipt</th>
                  <th>Check-in Code</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={8}>No bookings match this filter.</td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id}>
                      <td><strong>{b.public_ref}</strong></td>
                      <td>
                        <div>{b.student_name}</div>
                        <small>{b.phone}</small>
                      </td>
                      <td>{b.room_name} · {b.room_number}</td>
                      <td>KES {b.amount_kes.toLocaleString("en-KE")}</td>
                      <td>
                        <span className={`status-pill ${b.status}`}>{b.status}</span>
                      </td>
                      <td>{b.mpesa_receipt ?? "—"}</td>
                      <td>{b.confirmation_code ?? "—"}</td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {b.status === "confirmed" && !b.checked_in_at && (
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void handleAction(b.id, "check_in")}
                            >
                              Check in
                            </button>
                          )}
                          {b.checked_in_at && <span>Checked in</span>}
                          {b.status === "needs_review" && (
                            <button
                              className="button button-primary"
                              type="button"
                              onClick={() => void handleAction(b.id, "resolve_confirm")}
                            >
                              Confirm
                            </button>
                          )}
                          {(b.status === "confirmed" || b.status === "needs_review") && (
                            <button
                              className="button button-ghost"
                              type="button"
                              onClick={() => void handleAction(b.id, "release")}
                            >
                              Release
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
