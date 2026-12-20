"use client";

import { useEffect } from "react";

// "Texto apagado desliza deixando uma sombra": ao apagar caracteres em um <input> ou
// <textarea>, o trecho removido aparece por um instante no mesmo lugar e desliza
// para a direita, desfocando. Puramente visual (aria-hidden); não muda o valor digitado.
// O campo precisa estar dentro de um elemento com position: relative (o "wrapper").
const COPIED_STYLES = [
  "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "textTransform",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing", "wordSpacing", "tabSize",
];

function caretOffset(field, index) {
  // Espelho invisível com o mesmo estilo do campo para medir onde fica o caractere `index`.
  const style = window.getComputedStyle(field);
  const mirror = document.createElement("div");
  const isTextarea = field.tagName === "TEXTAREA";
  for (const property of COPIED_STYLES) mirror.style[property] = style[property];
  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.top = "0";
  mirror.style.left = "-9999px";
  mirror.style.width = `${field.clientWidth}px`;
  mirror.style.whiteSpace = isTextarea ? "pre-wrap" : "pre";
  mirror.style.overflowWrap = isTextarea ? "break-word" : "normal";
  mirror.textContent = field.value.slice(0, index);
  const marker = document.createElement("span");
  marker.textContent = "​";
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  const left = marker.offsetLeft - field.scrollLeft;
  const top = marker.offsetTop - field.scrollTop;
  mirror.remove();
  return { left, top, style };
}

// `enabled`: liga o efeito só quando o campo está na tela (ex.: etapa visível do formulário).
export function useDeleteGhost(ref, enabled = true) {
  useEffect(() => {
    const field = ref.current;
    if (!enabled || !field) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    function onBeforeInput(event) {
      if (!event.inputType?.startsWith("delete")) return;
      const { selectionStart, selectionEnd, value } = field;
      if (selectionStart == null || selectionEnd == null) return;
      let start = selectionStart;
      let end = selectionEnd;
      if (start === end) {
        if (event.inputType.includes("Backward")) start = Math.max(0, start - 1);
        else end = Math.min(value.length, end + 1);
      }
      const removed = value.slice(start, end);
      if (!removed.trim()) return;
      const wrapper = field.parentElement;
      if (!wrapper) return;

      const { left, top, style } = caretOffset(field, start);
      const ghost = document.createElement("span");
      ghost.className = "rd-delete-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = removed.length > 40 ? `${removed.slice(0, 40)}…` : removed;
      ghost.style.font = style.font;
      ghost.style.letterSpacing = style.letterSpacing;
      ghost.style.left = `${field.offsetLeft + left}px`;
      ghost.style.top = `${field.offsetTop + top}px`;
      ghost.style.lineHeight = style.lineHeight;
      wrapper.appendChild(ghost);
      window.setTimeout(() => ghost.remove(), 560);
    }

    field.addEventListener("beforeinput", onBeforeInput);
    return () => field.removeEventListener("beforeinput", onBeforeInput);
  }, [ref, enabled]);
}
