import { supabase } from './server/supabase.ts';

async function listTables() {
  try {
    const { data, error } = await supabase
      .from('pg_tables')
      .select('tablename')
      .eq('schemaname', 'public');
    
    if (error) {
      console.error('Error listing tables:', error);
    } else {
      console.log('Tables:', data);
    }
  } catch (e: any) {
    console.error('Exception:', e.message);
  }
}
listTables();
