"use client";

import { useState } from "react";

import { Campo, InputMoeda } from "@/components/comum/campos";
import { salvarComAviso } from "@/components/comum/dialogo-formulario";
import { Button } from "@/components/ui/button";
import { informarCustoItem } from "@/lib/dados";

/** Completa o custo de um item manual vendido por um funcionário. */
export function InformarCusto({ itemId }: { itemId: string }) {
  const [custo, setCusto] = useState<number | null>(null);
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (custo === null) return setErro("Informe o preço de compra");
    setErro(undefined);
    setSalvando(true);
    await salvarComAviso(
      () => informarCustoItem(itemId, custo),
      "Custo informado",
      () => {},
    );
    setSalvando(false);
  }

  return (
    <form noValidate onSubmit={salvar} className="mt-3 flex items-end gap-2 border-t pt-3">
      <Campo rotulo="Preço de compra (unidade)" erro={erro} className="flex-1">
        {(a) => <InputMoeda {...a} value={custo} onChange={setCusto} />}
      </Campo>
      <Button type="submit" variant="outline" disabled={salvando}>
        Salvar custo
      </Button>
    </form>
  );
}
