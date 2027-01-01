import { Campo } from "@/components/comum/campos";
import { Input } from "@/components/ui/input";

export function CamposNovaSenha({
  erroSenha,
  erroConfirmacao,
  senha,
  confirmacao,
}: {
  erroSenha?: string;
  erroConfirmacao?: string;
  senha: React.ComponentProps<"input">;
  confirmacao: React.ComponentProps<"input">;
}) {
  return (
    <>
      <Campo rotulo="Senha" erro={erroSenha} ajuda="Use pelo menos 8 caracteres">
        {(a) => <Input {...a} type="password" autoComplete="new-password" {...senha} />}
      </Campo>
      <Campo rotulo="Confirmação de senha" erro={erroConfirmacao}>
        {(a) => <Input {...a} type="password" autoComplete="new-password" {...confirmacao} />}
      </Campo>
    </>
  );
}
