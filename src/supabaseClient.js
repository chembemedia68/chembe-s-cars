import { createClient } from "@supabase/supabase-js";

// Paste your Supabase Project URL below
const SUPABASE_URL = "https://xbtukasrsygbgpetjgbr.supabase.co";

// Paste your Supabase Publishable (public) Key below
const SUPABASE_PUBLIC_KEY = "sb_publishable_0G9s8i1FL-h-IQTMDPm1Mw_PudCECoD";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
