# Q1 — Booking Validator

## Two Design Issues in the Legacy Validator

### Issue 1: Incorrect Boundary Check (Back-to-Back Bug)

The original `isAvailable` used **inclusive** comparisons on interval boundaries:

```kotlin
// Legacy (buggy)
aStart <= bEnd && aEnd >= bStart
```

This treats two bookings that share an exact boundary — like one ending at 13:00 and the next starting at 13:00 — as a conflict, even though they don't actually overlap.

**My version** switches to **strict** inequality:

```kotlin
// Fixed
aStart < bEnd && aEnd > bStart
```

The difference is easier to see on a timeline:

```
Existing  ████████████████░░░░░░░░░░░░░░░░░░
          10:00           13:00

New       ░░░░░░░░░░░░░░░░████████████████░░
                          13:00           15:00
                          ▲
                    shared boundary — NOT a conflict
```

| Comparison | `aStart <= bEnd` | `aStart < bEnd` |
|---|---|---|
| 13:00 vs 13:00 | `true` → false conflict | `false` → correctly available |

Switching `<=` to `<` (and `>=` to `>`) is the only change needed. Back-to-back bookings pass, and every real overlap is still caught.

---

### Issue 2: Boolean Return Hides Failure Context

`isAvailable` returns a plain `Boolean`. The caller knows the booking was rejected, but not *why* — was it an overlap? An invalid time range? This forces callers to guess or duplicate validation logic to produce a meaningful error message.

**My version** replaces the boolean with a sealed result type:

```kotlin
sealed class ValidationResult {
    data object Available : ValidationResult()
    data class Conflict(val conflictingBooking: Booking) : ValidationResult()
    data class Invalid(val reason: String) : ValidationResult()
}
```

Each branch carries its own context, so the caller can pattern-match and respond directly:

```
                  ┌──────────────┐
                  │   validate() │
                  └──────┬───────┘
                         │
            ┌────────────┼────────────┐
            ▼            ▼            ▼
       Available      Conflict     Invalid
       (proceed)    (which booking) (why)
```

| Aspect | `Boolean` | `ValidationResult` |
|---|---|---|
| Conflict detail | ✗ lost | ✓ carries the conflicting `Booking` |
| Invalid-input handling | throws or silent | returns `Invalid(reason)` |
| Caller code | needs extra checks | single `when` block |
