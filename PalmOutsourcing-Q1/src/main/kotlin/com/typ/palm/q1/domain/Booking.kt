package com.typ.palm.q1.domain

import java.time.Instant
import java.util.*

data class Booking(
    val id: String = UUID.randomUUID().toString(),
    val venueId: String, // Maybe we don't need venueId ??
    val roomId: String,
    val start: Instant,
    val end: Instant,
    val customerEmail: String
)