package com.typ.palm.q1.helper

import com.typ.palm.q1.domain.Booking
import com.typ.palm.q1.domain.ValidationResult
import com.typ.palm.q1.repo.BookingRepository
import java.time.Instant

class BookingValidator(private val repository: BookingRepository) {

    /**
     * Checks whether two intervals overlap or not while
     * respecting the back-to-back intervals.
     */
    private fun intervalsOverlap(
        aStart: Instant, aEnd: Instant,
        bStart: Instant, bEnd: Instant
    ): Boolean = aStart < bEnd && aEnd > bStart

    /** Delegates to the single check [intervalsOverlap]. */
    fun overlaps(b1: Booking, b2: Booking): Boolean {
        return intervalsOverlap(
            aStart = b1.start,
            aEnd = b1.end,
            bStart = b2.start,
            bEnd = b2.end
        )
    }

    /** Delegates to the single check [intervalsOverlap]. */
    fun isAvailable(roomId: String, start: Instant, end: Instant): Boolean {
        return repository.findByRoom(roomId).none { existing ->
            intervalsOverlap(
                aStart = start,
                aEnd = end,
                bStart = existing.start,
                bEnd = existing.end
            )
        }
    }

    /**
     * Validates a new booking request and returns a typed result.
     *
     * Returns [ValidationResult.Invalid] for invalid time window (start <= end).
     * Also, this it returns [ValidationResult.Invalid] to avoid throwing an exception
     * and write more code for handling it.
     */
    fun validate(booking: Booking): ValidationResult {
        if (booking.start >= booking.end) {
            return ValidationResult.Invalid("Booking start must be strictly before end")
        }

        val conflict = repository.findByRoom(booking.roomId)
            .firstOrNull { existing -> overlaps(booking, existing) }

        return if (conflict == null) ValidationResult.Available
        else ValidationResult.Conflict(conflict)
    }

    /**
     * Entry point matching the task spec:
     * accepts raw fields, constructs the Booking, then validates.
     */
    fun validateRequest(
        venueId: String,
        roomId: String,
        startTime: Instant,
        endTime: Instant,
        customerEmail: String
    ): ValidationResult = validate(
        Booking(
            venueId = venueId,
            roomId = roomId,
            start = startTime,
            end = endTime,
            customerEmail = customerEmail
        )
    )
}