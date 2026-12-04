import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Cliente sem schema tipado (o projeto não gera tipos do banco): mantém `data`
// como `any`, como era no @supabase/ssr 0.5.
type AnyClient = SupabaseClient<any, any, any>;

// Singleton do client de navegador.
// Sem isto, cada componente/página cria uma NOVA instância de GoTrueClient,
// e várias instâncias disputam o mesmo lock de auth do navegador — o que
// pendura queries ao trocar de página (spinner infinito, só resolve com Ctrl+R).
let browserClient: AnyClient | undefined;

export function createClient(): AnyClient {
  // No servidor (SSR) não compartilhamos instância entre requisições.
  if (typeof window === "undefined") {
    return createBrowserClient<any>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    ) as AnyClient;
  }

  if (!browserClient) {
    browserClient = createBrowserClient<any>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    ) as AnyClient;
  }
  return browserClient;
}
