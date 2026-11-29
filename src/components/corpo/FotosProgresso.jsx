import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Lock, Trash2 } from "lucide-react";
import Folha from "../Folha";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData, hojeISO } from "../../lib/datas.js";
import { ANGULOS, caminhoFoto, comprimirImagem, fotosPorData } from "../../lib/corpo.js";

const BUCKET = "progresso";
const VALIDADE = 3600; // links temporários de 1 hora: a foto nunca fica pública

function Chips({ opcoes, valor, onChange, rotulo }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap gap-1.5">
      {opcoes.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={valor === o.id}
          className={`min-h-9 rounded-full border px-3 text-xs font-bold ${valor === o.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 text-zinc-300"}`}>
          {o.nome}
        </button>
      ))}
    </div>
  );
}

function Foto({ url, alt, className = "" }) {
  return url
    ? <img src={url} alt={alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />
    : <div className={`h-full w-full animate-pulse bg-white/5 ${className}`} />;
}

export default function FotosProgresso() {
  const { user } = useAuth();
  const { avisar } = useToast();
  const [fotos, setFotos] = useState(null);
  const [links, setLinks] = useState({});
  const [angulo, setAngulo] = useState("frente");
  const [data, setData] = useState(hojeISO());
  const [enviando, setEnviando] = useState(false);
  const [aberta, setAberta] = useState(null);
  const [comparar, setComparar] = useState({ antes: null, depois: null, angulo: "frente" });
  const entrada = useRef(null);

  const carregarLinks = useCallback(async (lista) => {
    const faltam = lista.map((f) => f.caminho);
    if (!faltam.length) return;
    const { data: assinados } = await supabase.storage.from(BUCKET).createSignedUrls(faltam, VALIDADE);
    setLinks((l) => ({ ...l, ...Object.fromEntries((assinados ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])) }));
  }, []);

  useEffect(() => {
    supabase.from("fotos_progresso").select("*").order("data", { ascending: false }).then(({ data: linhas, error }) => {
      if (error) avisar("Não foi possível carregar suas fotos.", "erro");
      const lista = error ? [] : linhas ?? [];
      setFotos(lista);
      carregarLinks(lista);
    });
  }, [avisar, carregarLinks]);

  const porData = useMemo(() => fotosPorData(fotos), [fotos]);
  const datasDoAngulo = porData.filter((d) => d.angulos[comparar.angulo]).map((d) => d.data);
  const antes = comparar.antes && datasDoAngulo.includes(comparar.antes) ? comparar.antes : datasDoAngulo.at(-1);
  const depois = comparar.depois && datasDoAngulo.includes(comparar.depois) ? comparar.depois : datasDoAngulo[0];
  const fotoDe = (d) => porData.find((x) => x.data === d)?.angulos[comparar.angulo];

  async function aoEscolher(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) return avisar("Escolha um arquivo de imagem.", "erro");
    setEnviando(true);
    const caminho = caminhoFoto(user.id, data, angulo);
    try {
      const blob = await comprimirImagem(arquivo);
      const { error: eUp } = await supabase.storage.from(BUCKET).upload(caminho, blob, { contentType: "image/jpeg", upsert: false });
      if (eUp) throw eUp;
      const { data: linha, error } = await supabase.from("fotos_progresso").insert({ user_id: user.id, data, angulo, caminho }).select().single();
      if (error) {
        await supabase.storage.from(BUCKET).remove([caminho]); // não deixa arquivo sem registro
        throw error;
      }
      setFotos((f) => [linha, ...(f ?? [])]);
      setLinks((l) => ({ ...l, [caminho]: URL.createObjectURL(blob) }));
      avisar("Foto salva. Só você pode vê-la.");
    } catch (erro) {
      avisar(erro?.message === "grande" || erro?.message === "formato"
        ? "Não foi possível ler esta imagem. Tente outra foto (JPG ou PNG)."
        : "Não foi possível enviar a foto. Verifique sua conexão.", "erro");
    } finally {
      setEnviando(false);
    }
  }

  async function apagar(foto) {
    const { error } = await supabase.from("fotos_progresso").delete().eq("id", foto.id);
    if (error) return avisar("Não foi possível apagar a foto.", "erro");
    await supabase.storage.from(BUCKET).remove([foto.caminho]);
    setFotos((f) => f.filter((x) => x.id !== foto.id));
    setAberta(null);
    avisar("Foto apagada.");
  }

  const fecharFoto = useCallback(() => setAberta(null), []);

  return (
    <section className="cartao mt-5 p-4" aria-label="Fotos de progresso">
      <p className="flex items-center gap-2 text-sm font-bold"><Camera className="size-4 text-brand-400" /> Fotos de progresso</p>
      <p className="mt-1 flex items-start gap-1.5 text-xs text-zinc-500">
        <Lock className="mt-0.5 size-3.5 shrink-0" />
        Privadas: só você vê. A localização e os dados da câmera são removidos antes do envio.
      </p>

      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <Chips rotulo="Ângulo da foto" opcoes={ANGULOS} valor={angulo} onChange={setAngulo} />
          <input type="date" value={data} max={hojeISO()} onChange={(e) => e.target.value && setData(e.target.value)} aria-label="Data da foto"
            className="min-h-9 rounded-xl border border-white/10 bg-ink-900 px-3 text-sm text-white outline-none focus:border-brand-500" />
        </div>
        <input ref={entrada} type="file" accept="image/*" onChange={aoEscolher} className="hidden" />
        <button onClick={() => entrada.current?.click()} disabled={enviando} className="btn-primary w-full">
          {enviando ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
          {enviando ? "Enviando…" : `Adicionar foto (${ANGULOS.find((a) => a.id === angulo).nome.toLowerCase()})`}
        </button>
        <p className="text-xs text-zinc-500">Dica: mesma luz, mesmo lugar e mesma roupa a cada 2 a 4 semanas deixam a comparação justa.</p>
      </div>

      {fotos === null ? (
        <p className="py-6 text-center text-sm text-zinc-400">Carregando…</p>
      ) : fotos.length > 0 && (
        <>
          {/* Comparação lado a lado */}
          <div className="mt-5 rounded-xl border border-white/10 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Antes e depois</p>
              <Chips rotulo="Ângulo da comparação" opcoes={ANGULOS} valor={comparar.angulo} onChange={(a) => setComparar({ antes: null, depois: null, angulo: a })} />
            </div>
            {datasDoAngulo.length < 2 ? (
              <p className="mt-3 text-xs text-zinc-400">Com duas fotos deste ângulo em datas diferentes, a comparação aparece aqui.</p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[["antes", antes], ["depois", depois]].map(([lado, d]) => (
                  <div key={lado}>
                    <select value={d} onChange={(e) => setComparar((c) => ({ ...c, [lado]: e.target.value }))} aria-label={lado === "antes" ? "Data da foto de antes" : "Data da foto de depois"}
                      className="mb-1.5 w-full rounded-lg border border-white/10 bg-ink-900 px-2 py-1.5 text-xs text-white">
                      {datasDoAngulo.map((x) => <option key={x} value={x}>{formatarData(x)}</option>)}
                    </select>
                    <button onClick={() => setAberta(fotoDe(d))} className="block aspect-[3/4] w-full overflow-hidden rounded-lg">
                      <Foto url={links[fotoDe(d)?.caminho]} alt={`Foto de ${formatarData(d)}`} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Galeria por data */}
          <ul className="mt-4 space-y-3">
            {porData.map(({ data: d, angulos }) => (
              <li key={d}>
                <p className="mb-1.5 text-xs font-semibold text-zinc-400">{formatarData(d)}</p>
                <div className="grid grid-cols-3 gap-2">
                  {ANGULOS.map((a) => (
                    angulos[a.id] ? (
                      <button key={a.id} onClick={() => setAberta(angulos[a.id])} className="relative block aspect-[3/4] overflow-hidden rounded-lg">
                        <Foto url={links[angulos[a.id].caminho]} alt={`${a.nome}, ${formatarData(d)}`} />
                        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold">{a.nome}</span>
                      </button>
                    ) : (
                      <div key={a.id} className="grid aspect-[3/4] place-items-center rounded-lg border border-dashed border-white/10 text-[10px] text-zinc-600">{a.nome}</div>
                    )
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Folha aberta={!!aberta} onFechar={fecharFoto} titulo={aberta ? `${ANGULOS.find((a) => a.id === aberta.angulo)?.nome} · ${formatarData(aberta.data)}` : "Foto"}>
        {aberta && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl"><Foto url={links[aberta.caminho]} alt="Foto de progresso" className="!h-auto max-h-[65vh] object-contain" /></div>
            <button onClick={() => apagar(aberta)} className="btn-ghost w-full !text-red-300"><Trash2 className="size-4" /> Apagar foto</button>
          </div>
        )}
      </Folha>
    </section>
  );
}