-- Additive SO status for customer-withdrawn bookings.
ALTER TYPE "SoStatus" ADD VALUE IF NOT EXISTS 'BOOKING_CANCELLED';
