const { createClient } = require('@supabase/supabase-js');

// Replace with your Supabase project URL and service role key
const SUPABASE_URL = 'https://lnefwwezpuworsnadqfn.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuZWZ3d2V6cHV3b3JzbmFkcWZuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0OTczMTM2OCwiZXhwIjoyMDY1MzA3MzY4fQ.8So4C_JvFuI2xADP6KsPuqu09QGjuisNkASHr6dFiuo';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const BUCKET = 'events';

async function updateEventImageUrls() {
  // Fetch all events
  const { data: events, error } = await supabase
    .from('events')
    .select('id, image_url');

  if (error) {
    console.error('Error fetching events:', error);
    return;
  }

  for (const event of events) {
    if (
      event.image_url &&
      !event.image_url.startsWith('http') &&
      event.image_url.startsWith('events/')
    ) {
      const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${event.image_url}`;
      const { error: updateError } = await supabase
        .from('events')
        .update({ image_url: publicUrl })
        .eq('id', event.id);
      if (updateError) {
        console.error(`Failed to update event ${event.id}:`, updateError);
      } else {
        console.log(`Updated event ${event.id} image_url to ${publicUrl}`);
      }
    }
  }
}
updateEventImageUrls();