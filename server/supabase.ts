import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ MISSING SUPABASE CONFIGURATION!');
  console.error('Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the AI Studio Settings menu.');
} else {
  console.log('✅ Supabase configuration detected.');
}

// Use the service role key for backend operations to bypass RLS
export const supabase = createClient(supabaseUrl, supabaseServiceKey);
