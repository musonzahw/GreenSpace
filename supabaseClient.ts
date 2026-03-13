import 'cross-fetch/polyfill';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://lnefwwezpuworsnadqfn.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuZWZ3d2V6cHV3b3JzbmFkcWZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk3MzEzNjgsImV4cCI6MjA2NTMwNzM2OH0.tdPwaGBMxMT8YjvPIpjPC7UdoYEWzGSvHbymmVh1NXY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
