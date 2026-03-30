import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();
const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
async function test() {
  try {
    const { data, error } = await supabase
      .from('users')
      .update({ role: 'admin' })
      .eq('email', 'tiger@gmail.com')
      .select();
    console.log('Update result:', data, error);
  } catch (e: any) {
    console.log('Exception:', e.message);
  }
}
test();
