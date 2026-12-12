-- Migration: Create greenspace_guardian table for environmental reports with image upload support
CREATE TABLE IF NOT EXISTS greenspace_guardian (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid REFERENCES users(id),
  issue_type text NOT NULL,
  description text NOT NULL,
  image_url text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);
