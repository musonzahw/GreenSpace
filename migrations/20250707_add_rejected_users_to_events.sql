-- Migration: Add rejected_users column to events table
ALTER TABLE events ADD COLUMN IF NOT EXISTS rejected_users uuid[] DEFAULT '{}';
