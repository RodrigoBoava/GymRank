export function traduzirErro(msg = "") {
  const m = msg.toLowerCase();
  if (m.includes("already registered")) return "Este e-mail já está cadastrado.";
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar (veja sua caixa de entrada).";
  if (m.includes("should be different")) return "A nova senha precisa ser diferente da atual.";
  if (m.includes("security purposes")) return "Aguarde alguns segundos antes de pedir outro link.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde um pouco e tente de novo.";
  if (m.includes("invalid email") || m.includes("valid email")) return "Digite um e-mail válido.";
  if (m.includes("password")) return "Senha inválida. Use pelo menos 8 caracteres.";
  if (m.includes("fetch") || m.includes("network")) return "Sem conexão com o servidor. Verifique sua internet.";
  return "Algo deu errado. Tente novamente.";
}