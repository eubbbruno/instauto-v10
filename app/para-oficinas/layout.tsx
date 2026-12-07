import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Para Oficinas - Cadastre sua Oficina",
  description: "Cadastre sua oficina no Instauto e receba orçamentos de clientes. Sistema completo de gestão, agenda, estoque e financeiro. Planos gratuitos e PRO disponíveis.",
  keywords: ["cadastrar oficina", "sistema para oficina", "gestão oficina", "ERP oficina", "software oficina mecânica"],
  openGraph: {
    title: "Cadastre sua oficina grátis para sempre | Instauto",
    description: "Apareça para motoristas da sua cidade e receba pedidos de orçamento. Cadastro em 2 minutos.",
    images: [{ url: "/og-oficina.jpg", width: 1200, height: 630, alt: "Cadastre sua oficina grátis no Instauto" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-oficina.jpg"] },
};

export default function ParaOficinasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
