import SignupForm from "@/components/auth/SignupForm";

export const metadata = {
  title: "Cadastre sua oficina",
  description: "Cadastre sua oficina grátis para sempre e apareça para motoristas da sua cidade. Bônus: 14 dias do sistema de gestão PRO.",
  openGraph: {
    title: "Cadastre sua oficina grátis para sempre | Instauto",
    description: "Apareça para motoristas da sua cidade e receba pedidos de orçamento. Cadastro em 2 minutos.",
    images: [{ url: "/og-oficina.jpg", width: 1200, height: 630, alt: "Cadastre sua oficina grátis no Instauto" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-oficina.jpg"] },
};

export default function CadastroOficinaPage() {
  return <SignupForm userType="oficina" />;
}
