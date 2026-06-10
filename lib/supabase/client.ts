import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  // Clean URL and trim any carriage returns or whitespace
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim().replace(/\/rest\/v1\/?$/, '')
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim()

  return createBrowserClient(supabaseUrl, supabaseKey)
}
