import { supabase } from './server/supabase.ts';

async function setAdmin() {
  try {
    const { data, error } = await supabase
      .from('users')
      .update({ role: 'admin' })
      .eq('email', 'tiger@gmail.com')
      .select();
    
    if (error) {
      console.error('Error updating role:', error);
    } else {
      console.log('Role updated successfully:', data);
    }
  } catch (e: any) {
    console.error('Exception:', e.message);
  }
}
setAdmin();
