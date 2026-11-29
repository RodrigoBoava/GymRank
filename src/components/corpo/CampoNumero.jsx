// Campo numérico compacto (aceita vírgula), usado nos formulários de avaliação corporal
export default function CampoNumero({ id, rotulo, unidade, valor, onChange, placeholder, dica, origem }) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1 text-xs font-medium text-zinc-400" title={dica}>
      <span className="flex items-baseline justify-between gap-1">
        <span className="truncate">{rotulo}</span>
        {origem && <span className="shrink-0 text-[10px] font-normal text-zinc-500">{origem}</span>}
      </span>
      <span className="relative">
        <input
          id={id} inputMode="decimal" value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "–"}
          className="min-h-11 w-full rounded-xl border border-white/10 bg-ink-900 pl-3 pr-10 text-base text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">{unidade}</span>
      </span>
    </label>
  );
}