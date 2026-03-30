import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

async function test() {
  const { data, error } = await supabase.from('scans').select('*').limit(1);
  console.log('Scans:', data);
  console.log('Error:', error);
  
  const { data: users, error: userError } = await supabase.from('users').select('*').limit(1);
  console.log('Users:', users);
  console.log('User Error:', userError);
}
test();
