package com.typ.palm.q1.domain

/**
 * Sealed class for the only acceptable
 * validation result that can be indicated.
 */
sealed class ValidationResult {
    /**
     * Indicates that booking is available for the room within
     * requested time window.
     */
    data object Available : ValidationResult()

    /**
     * Indicates a conflict between two booking within the same room.
     *
     * @param conflictingBooking The conflicting booking instance.
     */
    data class Conflict(val conflictingBooking: Booking) : ValidationResult()

    /**
     * Indicates an invalid time window (start <= end).
     */
    data class Invalid(val reason: String) : ValidationResult()
}