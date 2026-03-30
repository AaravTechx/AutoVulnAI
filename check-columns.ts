import { supabase } from './server/supabase.ts';
import dotenv from 'dotenv';
dotenv.config();

async function checkColumns() {
  const { data, error } = await supabase.from('users').select('*').limit(1);
  if (error) {
    console.error('Error selecting from users:', error);
  } else {
    console.log('Columns in users table:', Object.keys(data[0] || {}));
  }
}
checkColumns();
