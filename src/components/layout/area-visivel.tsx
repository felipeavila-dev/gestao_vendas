"use client";

import { useEffect } from "react";

/**
 * O teclado do celular cobre a página sem mudar a altura dela. Publica a área que
 * continua visível em variáveis CSS, usadas pelas janelas, e mostra o campo em uso.
 */
export function AreaVisivel() {
  useEffect(() => {
    const area = window.visualViewport;
    if (!area) return;
    const estilo = document.documentElement.style;

    function atualizar() {
      // Com zoom de pinça, a área visível encolhe sem haver teclado.
      if (area!.scale > 1.01) {
        estilo.removeProperty("--altura-visivel");
        estilo.removeProperty("--topo-visivel");
        return;
      }
      estilo.setProperty("--altura-visivel", `${area!.height}px`);
      estilo.setProperty("--topo-visivel", `${area!.offsetTop}px`);
    }
    function mostrarCampo() {
      const campo = document.activeElement;
      if (campo?.matches("input, textarea") && campo.closest("[role=dialog]")) {
        campo.scrollIntoView({ block: "nearest" });
      }
    }
    function aoRedimensionar() {
      atualizar();
      // Espera a janela assumir o novo tamanho.
      requestAnimationFrame(mostrarCampo);
    }

    atualizar();
    area.addEventListener("resize", aoRedimensionar);
    area.addEventListener("scroll", atualizar);
    return () => {
      area.removeEventListener("resize", aoRedimensionar);
      area.removeEventListener("scroll", atualizar);
    };
  }, []);
  return null;
}
