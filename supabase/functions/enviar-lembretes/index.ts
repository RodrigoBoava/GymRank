// Edge Function: enviar-lembretes
// - POST {acao:"chave"}           → devolve a chave pública VAPID (o navegador usa para se inscrever)
// - POST {acao:"teste"} + login   → manda uma notificação de teste para os aparelhos do usuário
// - POST do pg_cron (x-cron-secret) → confere todos os usuários e envia os lembretes desta hora
// - POST do pg_cron {acao:"descansos"} → avisa quem tem descanso terminando (a cada 5 s, só quando há algum)
//
// As chaves VAPID são geradas aqui no primeiro uso e guardadas na tabela push_chaves,
// que só o service role lê. A chave privada nunca sai do servidor.
import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";
import {
  alvoSemanal, inicioDaSemana, lembreteAgua, lembreteSequencia, lembreteTreino, momentoLocal, podeTerLembrete, semanasSeguidas,
} from "./regras.js";

const CONTATO = "mailto:gymrank.academia.app@gmail.com";
const INICIO_RANKING = "2026-11-29"; // mesmo início do ranking (gr_inicio)

const ORIGENS = new Set([
  "https://gym-rank-one.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
  ...(Deno.env.get("ORIGENS_PERMITIDAS") ?? "").split(",").map((o) => o.trim()).filter(Boolean),
]);
const PREVIA_VERCEL = /^https:\/\/gym-rank-[a-z0-9-]*rodrigoboava[a-z0-9-]*\.vercel\.app$/;
const origemPermitida = (o: string | null) => !!o && (ORIGENS.has(o) || PREVIA_VERCEL.test(o));
const cors = (o: string | null): Record<string, string> => ({
  ...(origemPermitida(o) ? { "Access-Control-Allow-Origin": o! } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------- chaves VAPID ----------
let servidorCache: { app: webpush.ApplicationServer; publica: string } | null = null;
async function servidor() {
  if (servidorCache) return servidorCache;
  let { data } = await admin.from("push_chaves").select("publica, jwk").eq("id", 1).maybeSingle();
  if (!data) {
    const novas = await webpush.generateVapidKeys({ extractable: true });
    const jwk = await webpush.exportVapidKeys(novas);
    const publica = await webpush.exportApplicationServerKey(novas);
    // Se duas chamadas gerarem ao mesmo tempo, vale a primeira gravada
    await admin.from("push_chaves").upsert({ id: 1, publica, jwk }, { onConflict: "id", ignoreDuplicates: true });
    ({ data } = await admin.from("push_chaves").select("publica, jwk").eq("id", 1).single());
  }
  const chaves = await webpush.importVapidKeys(data!.jwk, { extractable: false });
  const app = await webpush.ApplicationServer.new({ contactInformation: CONTATO, vapidKeys: chaves });
  servidorCache = { app, publica: data!.publica };
  return servidorCache;
}

type Inscricao = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };
type Aviso = { titulo: string; corpo: string; url: string; tag: string; focar?: boolean };
type Envio = { ttl?: number; urgente?: boolean };

// Envia para todos os aparelhos da pessoa; remove os que não existem mais
async function enviar(inscricoes: Inscricao[], aviso: Aviso, { ttl = 3600, urgente = false }: Envio = {}) {
  const { app } = await servidor();
  let ok = 0;
  for (const i of inscricoes) {
    try {
      await app.subscribe({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } })
        // Sem "Topic": a Apple recusa tópicos cujo tamanho não é base64 válido (ex.: "teste", "sequencia").
        // Notificações repetidas já são substituídas no aparelho pela "tag" do service worker.
        .pushTextMessage(JSON.stringify(aviso), { ttl, urgency: urgente ? webpush.Urgency.High : webpush.Urgency.Normal });
      ok++;
    } catch (e) {
      const status = e instanceof webpush.PushMessageError ? e.response.status : 0;
      if (status === 404 || status === 410) await admin.from("push_inscricoes").delete().eq("id", i.id);
      else {
        const motivo = e instanceof webpush.PushMessageError ? await e.response.text().catch(() => "") : "";
        console.error("falha no envio", status, new URL(i.endpoint).host, motivo.slice(0, 300), String(e));
      }
    }
  }
  return ok;
}

// Marca como enviado; devolve false se já tinha sido (evita repetir na mesma hora)
async function marcar(userId: string, tipo: string, chave: string) {
  const { data } = await admin.from("lembretes_enviados")
    .upsert({ user_id: userId, tipo, chave }, { onConflict: "user_id,tipo,chave", ignoreDuplicates: true }).select("tipo");
  return (data?.length ?? 0) > 0;
}

// ---------- rodada do agendador ----------
async function rodada() {
  const agora = new Date();
  const [{ data: configs }, { data: inscricoes }] = await Promise.all([
    admin.from("lembretes_config").select("*"),
    admin.from("push_inscricoes").select("id, user_id, endpoint, p256dh, auth"),
  ]);
  const porUsuario = new Map<string, Inscricao[]>();
  for (const i of inscricoes ?? []) porUsuario.set(i.user_id, [...(porUsuario.get(i.user_id) ?? []), i]);

  let enviados = 0;
  for (const cfg of configs ?? []) {
    const aparelhos = porUsuario.get(cfg.user_id);
    if (!aparelhos?.length) continue;
    const { data: hoje, hora, dow } = momentoLocal(agora, cfg.fuso);
    if (!podeTerLembrete(hora, cfg)) continue;
    try {
      const domingo = inicioDaSemana(hoje, dow);
      const [perfil, fichas, treinos, agua, meta] = await Promise.all([
        admin.from("perfis").select("peso_kg, dias_treino_semana").eq("user_id", cfg.user_id).maybeSingle(),
        admin.from("fichas").select("nome, descricao, dias_semana, ordem").eq("user_id", cfg.user_id).order("ordem"),
        admin.rpc("lembretes_dias_treino", { p_user: cfg.user_id, p_desde: maior(INICIO_RANKING, somar(domingo, -7 * 30)), p_ate: hoje }),
        admin.from("hidratacao_registros").select("quantidade_ml").eq("user_id", cfg.user_id).eq("data", hoje),
        admin.from("hidratacao_metas").select("meta_ml").eq("user_id", cfg.user_id).lte("vigente_desde", hoje).order("vigente_desde", { ascending: false }).limit(1).maybeSingle(),
      ]);
      const datas = ((treinos.data ?? []) as unknown[]).map((r) => (typeof r === "string" ? r : Object.values(r as object)[0]) as string);
      const treinouHoje = datas.includes(hoje);
      const alvo = alvoSemanal(perfil.data?.dias_treino_semana);
      const treinosSemana = new Set(datas.filter((d) => d >= domingo)).size;
      const sequencia = semanasSeguidas(datas, domingo, alvo, INICIO_RANKING);
      const metaMl = meta.data?.meta_ml ?? (perfil.data?.peso_kg ? Math.round(perfil.data.peso_kg * 35 / 50) * 50 : 2000);
      const totalMl = (agua.data ?? []).reduce((s, r) => s + (r.quantidade_ml ?? 0), 0);

      const avisos = [
        lembreteSequencia({ hora, dow, cfg, treinosSemana, alvo, sequencia, treinouHoje }),
        lembreteTreino({ hora, dow, cfg, fichas: fichas.data, treinouHoje }),
        lembreteAgua({ hora, cfg, totalMl, metaMl }),
      ].filter(Boolean) as Aviso[];
      // No máximo um aviso de treino por hora (a sequência já fala para treinar)
      const escolhidos = avisos.filter((a, i) => !(a.tag === "treino" && avisos.slice(0, i).some((b) => b.tag === "sequencia")));
      for (const a of escolhidos) {
        if (await marcar(cfg.user_id, a.tag, `${hoje}T${hora}`)) enviados += await enviar(aparelhos, a);
      }
    } catch (e) {
      console.error("usuário com erro", cfg.user_id, String(e));
    }
  }
  return enviados;
}

// ---------- fim do descanso ----------
async function avisarDescansos() {
  // Apagar devolvendo as linhas: se duas chamadas chegarem juntas, cada descanso sai uma vez só
  const { data: vencidos } = await admin.from("descansos_agendados")
    .delete().lte("termina_em", new Date(Date.now() + 2000).toISOString()).select("user_id, rotulo");
  if (!vencidos?.length) return 0;
  const ids = vencidos.map((v) => v.user_id);
  const [{ data: configs }, { data: inscricoes }] = await Promise.all([
    admin.from("lembretes_config").select("user_id, descanso").in("user_id", ids),
    admin.from("push_inscricoes").select("id, user_id, endpoint, p256dh, auth").in("user_id", ids),
  ]);
  const desligado = new Set((configs ?? []).filter((c) => c.descanso === false).map((c) => c.user_id));
  let enviados = 0;
  for (const v of vencidos) {
    if (desligado.has(v.user_id)) continue;
    const aparelhos = (inscricoes ?? []).filter((i) => i.user_id === v.user_id);
    if (!aparelhos.length) continue;
    enviados += await enviar(aparelhos, {
      titulo: "Descanso concluído ⏱️",
      corpo: v.rotulo ? `Bora para: ${v.rotulo}` : "Hora da próxima série!",
      url: "/treino", tag: "descanso", focar: true,
    }, { ttl: 60, urgente: true }); // depois de 1 min o aviso não serve mais
  }
  return enviados;
}

const maior = (a: string, b: string) => (a > b ? a : b);
function somar(data: string, n: number) {
  const d = new Date(`${data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}

const json = (corpo: unknown, status: number, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", ...extra } });

Deno.serve(async (req) => {
  const origem = req.headers.get("Origin");
  const h = cors(origem);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405, h);

  // 1) Agendador
  const segredo = req.headers.get("x-cron-secret");
  if (segredo) {
    const { data: ok } = await admin.rpc("lembretes_segredo_ok", { p_segredo: segredo });
    if (!ok) return json({ erro: "Não autorizado" }, 401);
    const pedido = await req.json().catch(() => ({}));
    if (pedido?.acao === "descansos") return json({ enviados: await avisarDescansos() }, 200);
    const enviados = await rodada();
    return json({ enviados }, 200);
  }

  // 2) Navegador (só o site do GymRank)
  if (origem && !origemPermitida(origem)) return json({ erro: "Origem não permitida" }, 403, h);
  const corpo = await req.json().catch(() => ({}));
  if (corpo?.acao === "chave") return json({ chave: (await servidor()).publica }, 200, h);

  if (corpo?.acao === "teste") {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ erro: "Faça login para testar" }, 401, h);
    // Até 5 testes por dia, para ninguém usar como spam
    const { count } = await admin.from("lembretes_enviados").select("tipo", { count: "exact", head: true })
      .eq("user_id", user.id).eq("tipo", "teste").gte("enviado_em", new Date(Date.now() - 864e5).toISOString());
    if ((count ?? 0) >= 5) return json({ erro: "Limite de 5 testes por dia atingido" }, 429, h);
    await admin.from("lembretes_enviados").insert({ user_id: user.id, tipo: "teste", chave: crypto.randomUUID() });
    const { data: aparelhos } = await admin.from("push_inscricoes").select("id, user_id, endpoint, p256dh, auth").eq("user_id", user.id);
    if (!aparelhos?.length) return json({ erro: "Nenhum aparelho inscrito" }, 404, h);
    const enviados = await enviar(aparelhos, {
      titulo: "Lembretes ativados ✅", corpo: "É assim que os avisos do GymRank vão aparecer no seu celular.", url: "/perfil#lembretes", tag: "teste",
    });
    return json({ enviados }, 200, h);
  }
  return json({ erro: "Ação inválida" }, 400, h);
});
