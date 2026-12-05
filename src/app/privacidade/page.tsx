import Brand from "@/components/site/brand";
export default function Privacy() {
  return (
    <main className="legal-page">
      <Brand />
      <h1>Privacidade e agendamento</h1>
      <p>
        Usamos nome, telefone e as observações que você optar por enviar para
        identificar, organizar e atender seu agendamento. Reservas anteriores
        podem incluir email. Não solicitamos dados de cartão nem compartilhamos
        seus contatos para publicidade.
      </p>
      <p>
        Somente administradores autorizados da Imperial Barber acessam os dados
        das reservas. O link privado permite consultar ou alterar sua reserva:
        guarde-o com cuidado e não o compartilhe.
      </p>
      <p>
        O sistema usa cookies estritamente necessários à autenticação do
        profissional. Não utiliza rastreamento publicitário. O conteúdo e as
        regras de cancelamento ficam disponíveis no momento da reserva.
      </p>
      <p>
        Para solicitar correção, acesso ou exclusão de dados, fale com a
        barbearia pelos canais informados no site. O responsável pelo
        estabelecimento deverá informar seu contato e prazo de retenção antes de
        iniciar a operação.
      </p>
      <a className="button" href="/">
        Voltar ao site
      </a>
    </main>
  );
}
