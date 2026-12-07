import SignupForm from "@/components/auth/SignupForm";

export const metadata = {
  title: "Cadastre sua oficina",
  description: "Cadastre sua oficina grátis para sempre e apareça para motoristas da sua cidade. Bônus: 14 dias do sistema de gestão PRO.",
};

export default function CadastroOficinaPage() {
  return <SignupForm userType="oficina" />;
}
