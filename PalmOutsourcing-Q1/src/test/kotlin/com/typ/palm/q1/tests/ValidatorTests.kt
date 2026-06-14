package com.typ.palm.q1.tests


import com.typ.palm.q1.domain.Booking
import com.typ.palm.q1.domain.ValidationResult
import com.typ.palm.q1.helper.BookingValidator
import com.typ.palm.q1.repo.InMemoryBookingRepository
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertIs

/**
 * Just a helper method to make it easy creating new bookings
 */
private fun booking(
    roomId: String = "room-1",
    venueId: String = "venue-1",
    startIso: String,
    endIso: String,
    email: String = "typahmedsleem@gmail.com"
) = Booking(
    venueId = venueId,
    roomId = roomId,
    start = Instant.parse(startIso),
    end = Instant.parse(endIso),
    customerEmail = email
)

class BookingValidatorTest {

    private lateinit var repository: InMemoryBookingRepository
    private lateinit var validator: BookingValidator

    @BeforeEach
    fun setUp() {
        repository = InMemoryBookingRepository()
        validator = BookingValidator(repository)
    }

    // --- Bug ---

    /**
     * THE BUG: the legacy isAvailable causes back-to-back
     * bookings to be incorrectly treated as conflicts.
     * This test must pass against the fixed validator.
     */
    @Test
    fun `back-to-back bookings sharing a boundary must NOT conflict`() {
        repository.save(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T13:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T13:00:00Z",
                endIso = "2024-06-14T15:00:00Z"
            )
        )
        assertIs<ValidationResult.Available>(result)
    }

    // --- Conflict cases ---

    @Test
    fun `partial overlap from the front should conflict`() {
        repository.save(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T14:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T13:00:00Z",
                endIso = "2024-06-14T16:00:00Z"
            )
        )
        assertIs<ValidationResult.Conflict>(result)
    }

    @Test
    fun `partial overlap from the rear should conflict`() {
        repository.save(
            booking(
                startIso = "2024-06-14T13:00:00Z",
                endIso = "2024-06-14T17:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T11:00:00Z",
                endIso = "2024-06-14T14:00:00Z"
            )
        )
        assertIs<ValidationResult.Conflict>(result)
    }

    @Test
    fun `new booking that entirely contains existing booking should conflict`() {
        repository.save(
            booking(
                startIso = "2024-06-14T11:00:00Z",
                endIso = "2024-06-14T13:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T15:00:00Z"
            )
        )
        assertIs<ValidationResult.Conflict>(result)
    }

    @Test
    fun `identical booking should conflict`() {
        repository.save(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T12:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T12:00:00Z"
            )
        )
        assertIs<ValidationResult.Conflict>(result)
    }

    @Test
    fun `conflict result carries the conflicting booking`() {
        val existing = booking(
            startIso = "2024-06-14T10:00:00Z",
            endIso = "2024-06-14T14:00:00Z"
        )
        repository.save(existing)

        val result = validator.validate(
            booking(
                startIso = "2024-06-14T12:00:00Z",
                endIso = "2024-06-14T15:00:00Z"
            )
        )

        assertIs<ValidationResult.Conflict>(result)
        assertEquals(existing.id, result.conflictingBooking.id)
    }

    @Test
    fun `booking entirely before existing should be available`() {
        repository.save(
            booking(
                startIso = "2024-06-14T14:00:00Z",
                endIso = "2024-06-14T16:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T13:00:00Z"
            )
        )
        assertIs<ValidationResult.Available>(result)
    }

    @Test
    fun `booking entirely after existing should be available`() {
        repository.save(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T12:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T14:00:00Z",
                endIso = "2024-06-14T16:00:00Z"
            )
        )
        assertIs<ValidationResult.Available>(result)
    }

    @Test
    fun `same time window in a different room should be available`() {
        repository.save(
            booking(
                roomId = "room-1",
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T14:00:00Z"
            )
        )
        val result = validator.validate(
            booking(
                roomId = "room-2",
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T14:00:00Z"
            )
        )
        assertIs<ValidationResult.Available>(result)
    }

    @Test
    fun `empty room should always be available`() {
        val result = validator.validate(
            booking(
                startIso = "2024-06-14T10:00:00Z",
                endIso = "2024-06-14T12:00:00Z"
            )
        )
        assertIs<ValidationResult.Available>(result)
    }

    // --- Invalid input ---

    @Test
    fun `start equal to end should be invalid`() {
        val result = validator.validate(
            booking(startIso = "2024-06-14T13:00:00Z", endIso = "2024-06-14T13:00:00Z")
        )
        assertIs<ValidationResult.Invalid>(result)
    }

    @Test
    fun `start after end should be invalid`() {
        val result = validator.validate(
            booking(startIso = "2024-06-14T15:00:00Z", endIso = "2024-06-14T13:00:00Z")
        )
        assertIs<ValidationResult.Invalid>(result)
    }

    // --- validateRequest convenience method -------------------------------

    @Test
    fun `validateRequest wires raw fields correctly`() {
        val result = validator.validateRequest(
            venueId = "venue-1",
            roomId = "room-1",
            startTime = Instant.parse("2024-06-14T09:00:00Z"),
            endTime = Instant.parse("2024-06-14T11:00:00Z"),
            customerEmail = "guest@example.com"
        )
        assertIs<ValidationResult.Available>(result)
    }
}