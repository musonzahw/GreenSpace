-- Add notification preferences columns to users table
alter table users
add column if not exists notify_push boolean default true,
add column if not exists notify_email boolean default true,
add column if not exists notify_forum_posts boolean default true,
add column if not exists notify_forum_comments boolean default true,
add column if not exists notify_events boolean default true;
