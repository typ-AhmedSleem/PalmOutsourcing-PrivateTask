import React, { useState, useCallback } from 'react';

/* ═══════════════════════════════════════════════════════════════════════════
   Storage
   ═══════════════════════════════════════════════════════════════════════════ */

const STORAGE_KEY = 'hearth_last_venue';

/**
 * Why localStorage and not alternatives:
 *
 * - sessionStorage: wrong lifecycle — it is scoped to a single browser tab/session.
 *   The user's venue preference should persist across sessions and tabs so they
 *   don't have to re-select it every time they open a new tab or return later.
 *
 * - cookies: unnecessary GDPR surface area — cookies are sent with every HTTP
 *   request and fall under stricter consent requirements in many jurisdictions.
 *   A non-sensitive UX preference like "last selected venue" does not need to
 *   travel to the server, making cookies the wrong tool for this job.
 *
 * Known trade-offs of localStorage:
 *   1. Device-specific — the preference will not follow the user across devices
 *      or browsers. A server-side preference store would be needed for that.
 *   2. Clearable — the user (or browser) can clear localStorage at any time,
 *      so the code must always handle the "no stored value" case gracefully.
 *   3. Unavailable in private/incognito browsing in some browsers — the code
 *      wraps reads in a try/catch and falls back to the first venue.
 */
function readLastVenue() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLastVenue(venueId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, venueId);
  } catch {
    // Silently ignore — private browsing or quota exceeded
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   Mock data
   ═══════════════════════════════════════════════════════════════════════════ */

const VENUES = [
  { id: 'v1', name: 'The Grand Hall' },
  { id: 'v2', name: 'Riverside Pavilion' },
  { id: 'v3', name: 'Sunset Terrace' },
  { id: 'v4', name: 'Rooftop Lounge' },
];

const MOCK_RESPONSES = {
  v1: {
    delay: 400,
    data: {
      available_slots: [
        { id: 's1', label: '09:00 – 10:00' },
        { id: 's2', label: '10:30 – 11:30' },
        { id: 's3', label: '12:00 – 13:00' },
        { id: 's4', label: '14:00 – 15:00' },
        { id: 's5', label: '16:00 – 17:00' },
      ],
      reason: null,
    },
  },
  v2: {
    delay: 2000,
    data: {
      available_slots: [],
      reason: 'fully_booked',
    },
  },
  v3: {
    delay: 400,
    data: {
      available_slots: [],
      reason: 'venue_closed',
    },
  },
  v4: {
    delay: 400,
    data: {
      available_slots: [],
      reason: 'outside_hours',
    },
  },
};

function mockFetch(venueId) {
  const mock = MOCK_RESPONSES[venueId];
  return new Promise((resolve) => {
    setTimeout(() => resolve(mock.data), mock.delay);
  });
}

/* ═══════════════════════════════════════════════════════════════════════════
   Empty state config
   ═══════════════════════════════════════════════════════════════════════════ */

const EMPTY_CONFIG = {
  fully_booked: {
    icon: '📅',
    heading: 'Fully booked',
    body: 'All time slots for this date have been reserved. Please try selecting a different date to find availability.',
    cta: 'Try another date',
  },
  venue_closed: {
    icon: '🔒',
    heading: 'Venue is closed',
    body: 'This venue is not open on the selected date. Please pick a different date when the venue is operating.',
    cta: 'Pick a different date',
  },
  outside_hours: {
    icon: '🕐',
    heading: 'Outside available hours',
    body: "The selected time falls outside this venue's operating hours. Please adjust your time window.",
    cta: 'Adjust time window',
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   Style tokens
   ═══════════════════════════════════════════════════════════════════════════ */

const S = {
  label: {
    display: 'block',
    marginBottom: 6,
    fontSize: 14,
    fontWeight: 600,
    color: '#b0b8c8',
    letterSpacing: '0.03em',
    textTransform: 'uppercase',
  },
  input: {
    display: 'block',
    width: '100%',
    padding: '12px 14px',
    fontSize: 16,
    border: '1px solid #2e3a50',
    borderRadius: 10,
    backgroundColor: '#1a2236',
    color: '#e8ecf4',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  },
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '13px 28px',
    fontSize: 15,
    fontWeight: 600,
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'background 0.2s, opacity 0.2s, transform 0.1s',
    color: '#fff',
    background: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)',
  },
  card: {
    background: 'linear-gradient(145deg, #141c2e 0%, #1a2440 100%)',
    borderRadius: 16,
    padding: 32,
    boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
    maxWidth: 560,
    width: '100%',
  },
  heading: {
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    color: '#e8ecf4',
    letterSpacing: '-0.02em',
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════════════════════ */

function Spinner() {
  return (
    <>
      <style>{`
        @keyframes hearthSpin {
          0%   { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{ textAlign: 'center', padding: '40px 0' }}>
        <div
          role="status"
          aria-label="Checking availability"
          style={{
            width: 44,
            height: 44,
            margin: '0 auto 16px',
            border: '4px solid #2e3a50',
            borderTopColor: '#818cf8',
            borderRadius: '50%',
            animation: 'hearthSpin 0.8s linear infinite',
          }}
        />
        <p style={{ margin: 0, fontSize: 15, color: '#8892a8' }}>
          Checking availability…
        </p>
      </div>
    </>
  );
}

function EmptyState({ reason, onReset }) {
  const cfg = EMPTY_CONFIG[reason];
  if (!cfg) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ textAlign: 'center', padding: '36px 0' }}
    >
      <div style={{ fontSize: 52, marginBottom: 12 }}>{cfg.icon}</div>
      <h2 style={{ ...S.heading, fontSize: 22, marginBottom: 8 }}>
        {cfg.heading}
      </h2>
      <p style={{ margin: '0 0 24px', fontSize: 15, color: '#8892a8', lineHeight: 1.5 }}>
        {cfg.body}
      </p>
      <button
        style={{ ...S.btn, background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)' }}
        onClick={onReset}
      >
        {cfg.cta}
      </button>
    </div>
  );
}

function SlotGrid({ slots, selectedSlotId, onSelect }) {
  return (
    <div
      role="group"
      aria-label="Available time slots"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 10,
        marginTop: 20,
      }}
    >
      {slots.map((slot) => {
        const isSelected = slot.id === selectedSlotId;
        return (
          <button
            key={slot.id}
            aria-pressed={isSelected}
            onClick={() => onSelect(slot.id)}
            style={{
              ...S.btn,
              padding: '12px 8px',
              fontSize: 14,
              background: isSelected
                ? 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)'
                : 'transparent',
              border: isSelected ? '2px solid #818cf8' : '2px solid #2e3a50',
              color: isSelected ? '#fff' : '#b0b8c8',
              transform: isSelected ? 'scale(1.04)' : 'scale(1)',
            }}
          >
            {slot.label}
          </button>
        );
      })}
    </div>
  );
}

function ConfirmationScreen({ venueName, date, slotLabel, onReset }) {
  return (
    <div style={{ textAlign: 'center', padding: '28px 0' }}>
      <div style={{ fontSize: 52, marginBottom: 12 }}>✅</div>
      <h2 style={{ ...S.heading, fontSize: 22, marginBottom: 16 }}>
        Booking Confirmed
      </h2>
      <div
        style={{
          background: '#0f1625',
          borderRadius: 12,
          padding: 20,
          marginBottom: 24,
          textAlign: 'left',
        }}
      >
        {[
          ['Venue', venueName],
          ['Date', date],
          ['Time Slot', slotLabel],
        ].map(([label, value]) => (
          <div key={label} style={{ marginBottom: 10 }}>
            <span style={{ ...S.label, display: 'inline', marginBottom: 0, fontSize: 12 }}>
              {label}
            </span>
            <p style={{ margin: '4px 0 0', fontSize: 16, color: '#e8ecf4', fontWeight: 500 }}>
              {value}
            </p>
          </div>
        ))}
      </div>
      <button style={S.btn} onClick={onReset}>
        Book another slot
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main component
   ═══════════════════════════════════════════════════════════════════════════ */

export default function BookingFlow() {
  // ── Venue state (persisted) ──────────────────────────────────────────────
  const [venue, setVenue] = useState(() => {
    const stored = readLastVenue();
    return VENUES.some((v) => v.id === stored) ? stored : VENUES[0].id;
  });

  // ── Form + result state ──────────────────────────────────────────────────
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);       // { available_slots, reason }
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

  // ── Derived ──────────────────────────────────────────────────────────────
  const hasSlots = result !== null && result.available_slots.length > 0;
  const isEmpty = result !== null && result.available_slots.length === 0 && result.reason !== null;

  // ── Today string for min date ────────────────────────────────────────────
  const today = new Date().toISOString().split('T')[0];

  // ── Handlers ─────────────────────────────────────────────────────────────
  const reset = useCallback(() => {
    setDate('');
    setResult(null);
    setSelectedSlot(null);
    setConfirmed(false);
  }, []);

  const handleCheck = useCallback(async () => {
    if (!date || loading) return;
    setLoading(true);
    setResult(null);
    setSelectedSlot(null);
    setConfirmed(false);
    try {
      const data = await mockFetch(venue);
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [date, loading, venue]);

  const handleVenueChange = (e) => {
    const newVenue = e.target.value;
    setVenue(newVenue);
    writeLastVenue(newVenue);
    setResult(null);
    setSelectedSlot(null);
    setConfirmed(false);
  };

  const handleDateChange = (e) => {
    setDate(e.target.value);
    setResult(null);
    setSelectedSlot(null);
    setConfirmed(false);
  };

  const handleConfirm = () => {
    setConfirmed(true);
  };

  // ── Selected entities (for confirmation display) ─────────────────────────
  const venueName = VENUES.find((v) => v.id === venue)?.name ?? '';
  const slotLabel =
    hasSlots && selectedSlot
      ? result.available_slots.find((s) => s.id === selectedSlot)?.label ?? ''
      : '';

  // ── Check button disabled state ──────────────────────────────────────────
  const checkDisabled = !date || loading;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(160deg, #0b1120 0%, #131b2e 50%, #0f1a2e 100%)',
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        padding: 24,
        boxSizing: 'border-box',
      }}
    >
      <div style={S.card}>
        {/* ── Title ──────────────────────────────────────────────────── */}
        <h1 style={{ ...S.heading, marginBottom: 28 }}>Book a Slot</h1>

        {confirmed ? (
          <ConfirmationScreen
            venueName={venueName}
            date={date}
            slotLabel={slotLabel}
            onReset={reset}
          />
        ) : (
          <>
            {/* ── Venue select ───────────────────────────────────────── */}
            <div style={{ marginBottom: 18 }}>
              <label htmlFor="venue" style={S.label}>
                Venue
              </label>
              <select
                id="venue"
                value={venue}
                onChange={handleVenueChange}
                style={{ ...S.input, appearance: 'none', cursor: 'pointer' }}
              >
                {VENUES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            {/* ── Date input ─────────────────────────────────────────── */}
            <div style={{ marginBottom: 22 }}>
              <label htmlFor="date" style={S.label}>
                Date
              </label>
              <input
                id="date"
                type="date"
                value={date}
                min={today}
                onChange={handleDateChange}
                style={S.input}
              />
            </div>

            {/* ── Check button ───────────────────────────────────────── */}
            <button
              style={{
                ...S.btn,
                width: '100%',
                opacity: checkDisabled ? 0.45 : 1,
                cursor: checkDisabled ? 'not-allowed' : 'pointer',
              }}
              disabled={checkDisabled}
              onClick={handleCheck}
            >
              Check Availability
            </button>

            {/* ── Loading ────────────────────────────────────────────── */}
            {loading && <Spinner />}

            {/* ── Empty states ───────────────────────────────────────── */}
            {isEmpty && <EmptyState reason={result.reason} onReset={reset} />}

            {/* ── Slot grid ──────────────────────────────────────────── */}
            {hasSlots && (
              <>
                <SlotGrid
                  slots={result.available_slots}
                  selectedSlotId={selectedSlot}
                  onSelect={setSelectedSlot}
                />
                {selectedSlot && (
                  <button
                    style={{ ...S.btn, width: '100%', marginTop: 18 }}
                    onClick={handleConfirm}
                  >
                    Confirm Booking
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
