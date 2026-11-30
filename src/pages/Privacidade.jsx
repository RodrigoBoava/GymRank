import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { EMAIL_CONTATO, NOME_APP } from "../lib/marca";

const ATUALIZADA_EM = "29 de novembro de 2026";

function Secao({ titulo, children }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">{titulo}</h2>
      <div className="mt-2 space-y-2 text-zinc-300 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-white">{children}</div>
    </section>
  );
}

// Política de Privacidade (LGPD - Lei 13.709/2018)
export default function Privacidade() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="flex items-center gap-2 text-sm font-semibold text-ok-400"><ShieldCheck className="size-4" /> LGPD</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        Política de <span className="text-brand-500">privacidade</span>
      </h1>
      <p className="mt-2 text-sm text-zinc-500">Atualizada em {ATUALIZADA_EM}</p>
      <p className="mt-4 text-zinc-300">
        Esta política explica quais dados o {NOME_APP} coleta, por que coleta, com quem compartilha e como você controla
        seus dados, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).
      </p>

      <Secao titulo="Quais dados coletamos">
        <ul>
          <li><strong>Conta:</strong> nome, e-mail e senha (a senha é guardada criptografada; nem nós conseguimos vê-la).</li>
          <li><strong>Perfil:</strong> sexo biológico, data de nascimento, peso, altura, nível de atividade, objetivo e preferências de treino.</li>
          <li><strong>Treinos:</strong> fichas, séries, cargas, recordes, frequência e pontos do ranking.</li>
          <li><strong>Corpo:</strong> histórico de peso, medidas corporais e fotos de progresso (opcionais).</li>
          <li><strong>Alimentação e água:</strong> refeições registradas, calorias, macros e a água que você bebe.</li>
          <li><strong>Lembretes (opcional):</strong> se você ativar as notificações, guardamos o endereço de entrega do seu navegador, o tipo de aparelho e os horários escolhidos. Durante um descanso com o app fora da tela, guardamos por alguns minutos só o horário em que ele termina, para avisar você.</li>
          <li><strong>Saúde (opcional):</strong> condições como lesões ou problemas cardíacos, informadas só com o seu consentimento.</li>
        </ul>
      </Secao>

      <Secao titulo="Para que usamos">
        <ul>
          <li>Calcular metas de calorias e de água, sugerir fichas de treino e cargas e mostrar sua evolução.</li>
          <li>Enviar os lembretes que você ativar (água, treino do dia, sequência e fim do descanso). Dá para desligar a qualquer momento em Meus dados.</li>
          <li>Montar o ranking: aparecem apenas o seu nome, liga e pontos. Cargas, medidas, fotos e dados de saúde nunca aparecem para outras pessoas.</li>
          <li>Desafios dos grupos: os membros do mesmo grupo veem só o seu nome e o número do desafio (dias treinados, pontos ou quantidade de séries).</li>
          <li>Manter sua conta funcionando, como login, recuperação de senha e segurança.</li>
        </ul>
        <p>Não vendemos seus dados e não usamos seus dados para publicidade.</p>
      </Secao>

      <Secao titulo="Dados de saúde">
        <p>
          Peso, medidas, fotos do corpo e condições de saúde são <strong>dados sensíveis</strong>. Eles são opcionais, usados
          só para personalizar o app para você, e tratados com base no seu consentimento, que pode ser retirado a qualquer momento
          apagando essas informações no app.
        </p>
      </Secao>

      <Secao titulo="Fotos">
        <ul>
          <li><strong>Fotos de progresso</strong> ficam em um armazenamento privado: só a sua conta consegue abri-las. Antes do envio, o app remove a localização e os dados da câmera.</li>
          <li>
            <strong>Fotos de refeições</strong> são enviadas ao <strong>Google Gemini</strong> só para estimar as calorias e <strong>não são salvas</strong> no {NOME_APP}.
            O Google pode processar e reter o conteúdo enviado conforme os termos da API Gemini; no uso gratuito, o Google pode usá-lo para melhorar
            os produtos dele. Por isso, envie apenas fotos de comida, sem pessoas ou documentos.
          </li>
        </ul>
      </Secao>

      <Secao titulo="Com quem compartilhamos">
        <ul>
          <li><strong>Supabase:</strong> banco de dados, login e armazenamento (servidores nos Estados Unidos).</li>
          <li><strong>Vercel:</strong> hospedagem do site.</li>
          <li><strong>Google (Gemini):</strong> análise de refeições por foto ou texto e sugestão de cardápio, só quando você usa esses recursos. Para o cardápio vão só as metas de calorias e macros, o seu objetivo e as preferências que você marcar; nenhum dado de saúde ou de identificação.</li>
          <li><strong>Brevo:</strong> envio de e-mails da conta, como confirmação e recuperação de senha.</li>
          <li><strong>Serviço de notificações do seu navegador</strong> (Google, Apple ou Mozilla): entrega os lembretes, só se você ativá-los. A mensagem vai criptografada.</li>
        </ul>
        <p>
          Esses serviços ficam fora do Brasil. A transferência internacional é feita para viabilizar o app, com fornecedores que
          adotam medidas de segurança.
        </p>
      </Secao>

      <Secao titulo="Seus direitos">
        <p>Você pode, a qualquer momento:</p>
        <ul>
          <li>Ver e corrigir seus dados no próprio app.</li>
          <li>
            <strong>Baixar todos os seus dados</strong> e <strong>excluir sua conta</strong> em <Link to="/perfil" className="font-semibold text-brand-400 hover:underline">Perfil → Privacidade e seus dados</Link>.
            A exclusão apaga tudo de forma permanente.
          </li>
          <li>Retirar o consentimento para dados de saúde, apagando-os do perfil.</li>
          <li>Tirar dúvidas ou fazer pedidos pelo e-mail <a href={`mailto:${EMAIL_CONTATO}`} className="font-semibold text-brand-400 hover:underline">{EMAIL_CONTATO}</a>.</li>
        </ul>
      </Secao>

      <Secao titulo="Segurança e guarda">
        <p>
          A conexão é criptografada (HTTPS) e cada pessoa só tem acesso aos próprios dados, por regras aplicadas no banco de dados.
          Guardamos os dados enquanto a conta existir. Ao excluir a conta, eles são apagados.
        </p>
      </Secao>

      <Secao titulo="Idade">
        <p>O {NOME_APP} é destinado a maiores de 18 anos. Menores devem usar com autorização e acompanhamento dos responsáveis.</p>
      </Secao>

      <Secao titulo="Mudanças">
        <p>Se esta política mudar, a data no topo é atualizada e avisaremos no app quando a mudança for importante.</p>
      </Secao>

      <p className="mt-10 text-sm text-zinc-500">
        As estimativas de calorias, cargas e metas do {NOME_APP} são informativas e não substituem a orientação de médicos,
        nutricionistas ou profissionais de educação física.
      </p>
    </main>
  );
}