import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        // Padrão do @supabase/ssr: o token renovado vai para a requisição (o resto
        // do pipeline vê a sessão nova) E para a resposta (o navegador salva).
        setAll: (cookies) => {
          cookies.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookies.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { session } } = await supabase.auth.getSession();

  const pathname = req.nextUrl.pathname;

  // Rotas públicas - não precisa de auth
  const publicRoutes = [
    "/",
    "/login",
    "/entrar",
    "/cadastro",
    "/bem-vindo",
    "/auth/callback",
    "/para-oficinas",
    "/para-motoristas",
    "/parceiro",
    "/parceiros",
    "/exclusao",
    "/sobre",
    "/contato",
    "/como-funciona",
    "/planos",
    "/termos",
    "/privacidade",
    "/cookies",
    "/buscar-oficinas",
    "/solicitar-orcamento",
    "/motoristas",
    "/avaliar-oficina",
  ];

  const isPublicRoute = publicRoutes.some(route => pathname === route) ||
                       pathname.startsWith("/cadastro") ||
                       pathname.startsWith("/oficinas") || // hub + páginas de cidade (público, ≠ /oficina dashboard)
                       pathname.startsWith("/blog") ||
                       pathname.startsWith("/api/") ||
                       pathname.startsWith("/_next/") ||
                       pathname.startsWith("/oficina-detalhes/") ||
                       pathname.includes(".");

  if (isPublicRoute) {
    return res;
  }

  // Rotas protegidas - precisa de auth
  if (!session) {
    const loginUrl = new URL("/login", req.url);
    // Preserva o destino para voltar após o login (ex.: /admin)
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Rotas de admin - precisa ser admin
  if (pathname.startsWith("/admin")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();

    if (profile?.role !== "admin") {
      console.log("🚫 [Middleware] Acesso negado ao admin. User:", session.user.email);
      const homeUrl = new URL("/", req.url);
      return NextResponse.redirect(homeUrl);
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$|.*\\.ico$|.*\\.webp$).*)",
  ],
};
