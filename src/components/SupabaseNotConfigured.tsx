export function supabaseConfigured() {
  return (
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  );
}

export function SupabaseNotConfigured() {
  return (
    <div className="rounded-lg border border-sand bg-white/60 p-4 text-sm text-ink">
      <p className="font-medium">Supabase is not connected yet.</p>
      <p className="mt-1 text-mist">
        Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{" "}
        to <code className="font-mono">.env.local</code>, then restart the dev
        server.
      </p>
    </div>
  );
}
