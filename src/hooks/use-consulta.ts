"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { assinarAlteracoes } from "@/lib/dados";

/** Busca dados e atualiza sozinho quando algo é gravado. */
export function useConsulta<T>(consulta: () => Promise<T>) {
  const [estado, setEstado] = useState<{ dados?: T; erro: boolean }>({ erro: false });
  const [tentativa, setTentativa] = useState(0);
  const consultar = useEffectEvent(consulta);

  useEffect(() => {
    let ultima = 0;
    let ativo = true;
    const buscar = () => {
      const atual = ++ultima;
      const valida = () => ativo && atual === ultima;
      consultar().then(
        (dados) => valida() && setEstado({ dados, erro: false }),
        () => valida() && setEstado({ erro: true }),
      );
    };
    buscar();
    const cancelar = assinarAlteracoes(buscar);
    return () => {
      ativo = false;
      cancelar();
    };
  }, [tentativa]);

  return { ...estado, tentarNovamente: () => setTentativa((t) => t + 1) };
}
