// Lembretes no celular (Web Push): inscrição do aparelho, testes e preferências.
import { supabase } from "./supabase";

const FUNCAO = "enviar-lembretes";

export const PADRAO_LEMBRETES = {
  agua: true, agua_inicio: 9, agua_fim: 21, agua_intervalo: 2,
  treino: true, treino_hora: 7,
  sequencia: true, sequencia_hora: 18,
};

/** O que este navegador permite */
export function situacaoDoAparelho() {
  const temApi = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && typeof document !== "undefined" && "ontouchend" in document);
  const instalado = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true);
  if (ios && !instalado) return { suporta: false, motivo: "ios-instalar" };
  if (!temApi) return { suporta: false, motivo: "sem-suporte" };
  return { suporta: true, permissao: Notification.permission };
}

// Chave pública VAPID em base64url -> bytes
function chaveParaBytes(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

let chaveCache = null;
async function chavePublica() {
  if (chaveCache) return chaveCache;
  const { data, error } = await supabase.functions.invoke(FUNCAO, { body: { acao: "chave" } });
  if (error || !data?.chave) throw new Error("Não foi possível preparar as notificações. Tente de novo.");
  return (chaveCache = data.chave);
}

const nomeDoAparelho = () => {
  const ua = navigator.userAgent;
  const so = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone" : /Windows/i.test(ua) ? "Windows" : /Mac/i.test(ua) ? "Mac" : "Outro";
  const nav = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  return `${nav} no ${so}`;
};

async function salvarInscricao(insc) {
  const j = insc.toJSON();
  const { error } = await supabase.rpc("registrar_push", {
    p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_aparelho: nomeDoAparelho(),
  });
  if (error) throw new Error("Não foi possível salvar este aparelho. Tente de novo.");
}

/** Pede permissão, inscreve este aparelho e salva no banco */
export async function ativarNotificacoes() {
  const s = situacaoDoAparelho();
  if (!s.suporta) throw new Error("Este navegador não recebe notificações.");
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") throw new Error(permissao === "denied"
    ? "As notificações estão bloqueadas. Libere nas configurações do navegador (cadeado ao lado do endereço) e tente de novo."
    : "Você não permitiu as notificações.");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  let insc = await reg.pushManager.getSubscription();
  if (!insc) insc = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(await chavePublica()) });
  await salvarInscricao(insc);
  return true;
}

/** Este aparelho já está inscrito? (e reenvia ao banco, caso a inscrição tenha mudado) */
export async function aparelhoInscrito({ sincronizar = true } = {}) {
  if (!situacaoDoAparelho().suporta || Notification.permission !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const insc = await reg?.pushManager.getSubscription();
  if (!insc) return false;
  if (sincronizar) await salvarInscricao(insc).catch(() => {});
  return true;
}

/** Desliga as notificações neste aparelho */
export async function desativarNotificacoes() {
  const reg = await navigator.serviceWorker?.getRegistration("/");
  const insc = await reg?.pushManager.getSubscription();
  if (insc) {
    await supabase.from("push_inscricoes").delete().eq("endpoint", insc.endpoint);
    await insc.unsubscribe().catch(() => {});
  }
}

/** Ao sair da conta: este aparelho para de receber os lembretes dela */
export async function esquecerAparelhoAoSair() {
  try {
    if (!("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration("/");
    const insc = await reg?.pushManager.getSubscription();
    if (insc) await supabase.from("push_inscricoes").delete().eq("endpoint", insc.endpoint);
  } catch { /* sair nunca pode falhar por causa disso */ }
}

export async function enviarTeste() {
  const { data, error } = await supabase.functions.invoke(FUNCAO, { body: { acao: "teste" } });
  if (error) {
    const msg = await error.context?.json?.().then((j) => j.erro).catch(() => null);
    throw new Error(msg || "Não foi possível enviar o teste.");
  }
  return data;
}

export async function carregarPreferencias(uid) {
  const { data } = await supabase.from("lembretes_config").select("*").eq("user_id", uid).maybeSingle();
  return data ? { ...PADRAO_LEMBRETES, ...data } : null;
}

export async function salvarPreferencias(uid, prefs) {
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
  const campos = Object.fromEntries(Object.keys(PADRAO_LEMBRETES).map((k) => [k, prefs[k]]));
  const { error } = await supabase.from("lembretes_config")
    .upsert({ user_id: uid, ...campos, fuso, atualizado_em: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error("Não foi possível salvar. Confira os horários e tente de novo.");
}

/** Horários de água que a pessoa vai receber, para mostrar na tela */
export function horariosAgua({ agua_inicio, agua_fim, agua_intervalo }) {
  const h = [];
  for (let x = agua_inicio; x <= agua_fim; x += agua_intervalo) h.push(x);
  return h;
}
