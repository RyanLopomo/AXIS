import React from "react";

// Divide um texto em palavras para a animação "texto chegando" ([data-reveal="words"]).
// O texto completo continua disponível para leitores de tela (aria-label no elemento pai
// fica a cargo de quem usa; aqui as palavras ficam em spans comuns, lidas em sequência).
export function SplitWords({ text }) {
  if (typeof text !== "string") return text ?? null;
  // Índice de cada palavra (ignorando os espaços), calculado antes de renderizar.
  const parts = text.split(/(\s+)/).filter(Boolean).reduce((list, part) => {
    const isSpace = /^\s+$/.test(part);
    const wordIndex = list.filter((item) => !item.isSpace).length;
    return [...list, { part, isSpace, wordIndex }];
  }, []);
  return (
    <span className="rd-words">
      {parts.map(({ part, isSpace, wordIndex }, position) =>
        isSpace ? part : (
          <span key={`${part}-${position}`} className="rd-word" style={{ "--i": wordIndex }}>
            {part}
          </span>
        ),
      )}
    </span>
  );
}
