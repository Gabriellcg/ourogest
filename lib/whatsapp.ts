const telefoneBrasileiro = /^[1-9][0-9](?:9[0-9]{8}|[2-5][0-9]{7})$/;
const telefoneInternacional = /^[1-9][0-9]{6,14}$/;

export function numeroWhatsApp(telefone: string | null): string | null {
  const texto = telefone?.trim() ?? "";
  if (!/^\+?[\d().\s-]+$/.test(texto)) return null;

  const digitos = texto.replace(/\D/g, "");
  if (telefoneBrasileiro.test(digitos) && !texto.startsWith("+")) return `55${digitos}`;
  if (digitos.startsWith("55") && telefoneBrasileiro.test(digitos.slice(2))) return digitos;
  if (!texto.startsWith("+") && !digitos.startsWith("00")) return null;

  const internacional = texto.startsWith("+") ? digitos : digitos.slice(2);
  if (internacional.startsWith("55")) {
    return telefoneBrasileiro.test(internacional.slice(2)) ? internacional : null;
  }
  return telefoneInternacional.test(internacional) ? internacional : null;
}

export function linkWhatsApp(telefone: string | null, mensagem: string): string | null {
  const numero = numeroWhatsApp(telefone);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}` : null;
}
