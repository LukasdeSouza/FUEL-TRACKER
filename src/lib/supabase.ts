import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://cicdgeswdewaugcgwyyo.supabase.co';
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_NYbR-otHkm6XOFSFNtXwOg_0CDIVKWU';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

// Helper function to check if Supabase tables exist and connection is healthy
export async function checkSupabaseConnection(): Promise<{
  connected: boolean;
  tablesExist: boolean;
  error?: string;
}> {
  try {
    const { data, error } = await supabase.from('vehicles').select('id').limit(1);
    if (error) {
      // Table doesn't exist (PGRST204 or 42P01) or other DB error
      if (error.code === '42P01' || error.message?.includes('does not exist') || error.code === 'PGRST204') {
        return { connected: true, tablesExist: false, error: 'As tabelas ainda não foram criadas no Supabase.' };
      }
      return { connected: true, tablesExist: false, error: error.message };
    }
    return { connected: true, tablesExist: true };
  } catch (err: any) {
    return { connected: false, tablesExist: false, error: err?.message || 'Falha na conexão com Supabase' };
  }
}
