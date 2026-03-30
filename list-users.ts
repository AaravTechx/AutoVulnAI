import { supabase } from './server/supabase.ts';

async function listUsers() {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('email, role');
    
    if (error) {
      console.error('Error listing users:', error);
    } else {
      console.log('Users:', data);
    }
  } catch (e: any) {
    console.error('Exception:', e.message);
  }
}
listUsers();
