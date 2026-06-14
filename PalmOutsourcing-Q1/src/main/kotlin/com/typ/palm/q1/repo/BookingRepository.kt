package com.typ.palm.q1.repo

import com.typ.palm.q1.domain.Booking

interface BookingRepository {
    fun findByRoom(roomId: String): List<Booking>
    fun save(booking: Booking): Booking
}

class InMemoryBookingRepository : BookingRepository {
    private val bookings = mutableListOf<Booking>()

    override fun findByRoom(roomId: String): List<Booking> {
        return bookings.filter { it.roomId == roomId }.toList()
    }

    override fun save(booking: Booking): Booking {
        return booking.also { bookings.add(it) }
    }
}