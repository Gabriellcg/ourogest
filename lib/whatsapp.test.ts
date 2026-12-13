import { describe, expect, it } from "vitest";
import { linkWhatsApp, numeroWhatsApp } from "./whatsapp";

describe("telefone de WhatsApp", () => {
  it.each([
    ["(11) 91234-5678", "5511912345678"],
    ["(11) 3333-4444", "551133334444"],
    ["55 11 91234 5678", "5511912345678"],
    ["+55 (11) 91234-5678", "5511912345678"],
    ["0055 11 91234 5678", "5511912345678"],
    ["+1 (415) 555-2671", "14155552671"],
    ["0044 20 7123-4567", "442071234567"],
  ])("normaliza %s", (entrada, esperado) => {
    expect(numeroWhatsApp(entrada)).toBe(esperado);
  });

  it.each([null, "", "99999-9999", "0000", "00123", "(11) 81234-5678", "+55 91234-5678", "11 91234-5678 ramal 2"])(
    "rejeita número incompleto ou inválido %s",
    entrada => expect(numeroWhatsApp(entrada)).toBeNull(),
  );

  it("conserva acentos e símbolos no texto para revisão", () => {
    const texto = "Olá, Joana! Peça A & B · R$ 125,00";
    const href = linkWhatsApp("(11) 91234-5678", texto);
    expect(href).not.toBeNull();
    const link = new URL(href!);
    expect(link.origin).toBe("https://wa.me");
    expect(link.pathname).toBe("/5511912345678");
    expect(link.searchParams.get("text")).toBe(texto);
    expect(linkWhatsApp(null, texto)).toBeNull();
  });
});
