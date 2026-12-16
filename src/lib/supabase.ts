import { createClient } from '@supabase/supabase-js';
// This build has no connection to the live Supabase project.
export const supabase = createClient(window.location.origin + '/stage-supabase-disabled', 'stage-offline-placeholder');
