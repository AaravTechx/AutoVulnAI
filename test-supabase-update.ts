import { supabase } from './server/supabase.ts';
import dotenv from 'dotenv';
dotenv.config();

async function testUpdate() {
  const { data: users, error: selectError } = await supabase.from('users').select('id').limit(1);
  if (selectError) {
    console.error('Select error:', selectError);
    return;
  }
  if (!users || users.length === 0) {
    console.error('No users found');
    return;
  }
  const userId = users[0].id;
  console.log('Testing update for user:', userId);
  const { error } = await supabase
    .from('users')
    .update({ 
      is_2fa_enabled: true,
      two_factor_secret: 'test-secret'
    })
    .eq('id', userId);

  if (error) {
    console.error('Update error:', JSON.stringify(error, null, 2));
  } else {
    console.log('Update successful (unexpected if columns are missing)');
  }
}
testUpdate();
