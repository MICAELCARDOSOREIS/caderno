const guides = {
  conta: {
    match: /senha|recuper.*conta|entrar|login|acesso a conta/,
    answer:
      "Na tela Entrar, escolha “Esqueci minha senha”. Informe o e-mail, o código de recuperação e a nova senha. Se ainda tiver acesso, gere o código antes de sair em Configurações → Recuperação da conta.",
    fix: "Confira se o e-mail corresponde à conta e se o código já foi usado. Se ainda estiver conectado, gere um novo código em Configurações. Nunca compartilhe sua senha ou código aqui.",
    route: "/configuracoes",
    label: "Configurações",
  },
  salvar: {
    match:
      /nao salv|sincron|conflito|outra aba|perdi.*alterac|nao.*salvar.*alterac/,
    answer:
      "Copie o texto pendente antes de recarregar. Verifique sua conexão e se a mesma conta está aberta em outra aba. Se houver conflito, recarregue a versão salva e reaplique as alterações em uma única aba.",
    fix: "Confira o aviso de salvamento. Se ele mencionar o limite de 5 MB, guarde uma cópia e reduza o conteúdo antes de tentar salvar de novo. Se mencionar outra aba, preserve sua edição antes de atualizar.",
  },
  backup: {
    match: /backup|exportar|importar/,
    answer:
      "Em Configurações, procure a opção de backup da conta. Para exportar só o catálogo, abra Biblioteca → Importar e exportar. Guarde os arquivos originais separadamente.",
    fix: "Confira se o arquivo JSON corresponde ao tipo de importação escolhido. Um catálogo da Biblioteca e um backup da conta têm formatos diferentes.",
    route: "/configuracoes",
    label: "Configurações",
  },
  voz: {
    match: /microfone|ditado|voz/,
    answer:
      "No Chat IA, selecione um modelo e use o microfone. Permita o acesso ao microfone no navegador. Confira a transcrição antes de enviar.",
    fix: "Confira a permissão de microfone do site e a entrada de áudio escolhida no sistema. Se o reconhecimento de voz estiver indisponível no navegador, use o teclado.",
  },
  limite: {
    match: /cota|limite.*chat|429/,
    answer:
      "Aguarde o tempo indicado pelo Chat IA e envie a mensagem novamente. A Ajuda local continua disponível sem consumir a cota.",
    fix: "Evite várias tentativas seguidas. Se o aviso voltar após a contagem, confira a disponibilidade do provedor e a cota da conta configurada.",
  },
  fila: {
    match: /fila|cancelar pergunta|ajuda local|historico.*ajuda/,
    answer:
      "Envie uma pergunta por vez ou várias em sequência. Respondo na ordem de chegada. Use o X na fila para cancelar uma pergunta ou “Parar” para interromper a resposta atual.",
    fix: "Para recomeçar, use “Limpar conversa”. Isso apaga só a conversa de ajuda e cancela a fila. Ao sair da página do Chat ou recarregar, a conversa local também é apagada.",
  },
  biblioteca: {
    match: /biblioteca|livro|pdf|documento|leitura|arquivo|docx/,
    answer:
      "Abra Biblioteca → Adicionar item. Escolha o tipo, preencha o título e, se quiser, anexe um PDF, DOCX, Markdown ou TXT de até 15 MB. Clique em Salvar material. Abra o item para registrar páginas, anotações e destaques.",
    fix: "Confira o formato e o tamanho do arquivo. Se o material não aparecer, limpe os filtros e confira Arquivados e Lixeira. Se a busca falhar em um PDF digitalizado, verifique se o texto pode ser selecionado.",
    route: "/biblioteca",
    label: "Biblioteca",
  },
  chat: {
    match: /modelo|\bapi\b|chave|chat|inteligencia artificial|\bia\b|provedor/,
    answer:
      "Abra Configurações → Modelos de IA e API própria. Cadastre o modelo com nome e identificador. Volte ao Chat IA, abra o seletor no topo e procure pelo nome.",
    fix: "Confira o endereço do provedor, o identificador do modelo e se a chave está configurada. Não cole a chave aqui. Se o aviso for de limite, aguarde a contagem antes de tentar novamente.",
    route: "/configuracoes",
    label: "Configurações",
  },
  habitos: {
    match: /habito|rotina/,
    answer:
      "Em Hábitos, crie um hábito e escolha a frequência. Marque a conclusão em Hábitos ou no painel Hoje para registrar seu progresso.",
    fix: "Confira a frequência escolhida. Se marcou a conclusão por engano, toque novamente na marcação do hábito para desfazer.",
    route: "/habitos",
    label: "Hábitos",
  },
  diario: {
    match: /diario|adesivo|figurinha|sticker|\/figura|\/selo|\/poster|folha/,
    answer:
      "Em Diário, você pode manter o diário principal e criar outros volumes na estante. Escreva por data, adicione várias folhas e cole figurinhas da coleção ou geradas no Chat IA com /figura (die-cut), /selo (picotado) ou /poster (retrô), todas no estilo risograph com fundo transparente e download em PNG. Os textos do Diário não entram no contexto da IA.",
    fix: "Confira o volume selecionado na estante e a data escolhida no caderno. Se excluiu uma folha ou diário por engano, use Desfazer no aviso ou recupere uma versão em Configurações.",
    route: "/diario",
    label: "Diário",
  },
  foco: {
    match: /foco|cronometro|pomodoro/,
    answer:
      "Abra Foco, escolha a prioridade e ajuste a duração. Inicie o cronômetro. Você pode mudar de página sem perder a sessão e voltar a Foco para pausar ou retomar.",
    fix: "Confira se a sessão está pausada e use o controle de retomada. Para evitar reiniciar a contagem, mantenha a aba aberta e não altere a duração durante a sessão.",
    route: "/foco",
    label: "Foco",
  },
  metas: {
    match: /\bmetas?\b|objetivo/,
    answer:
      "Em Metas, crie uma meta com valor inicial, alvo e unidade. Registre o avanço na própria meta. Ao agendar uma tarefa, você também pode vinculá-la a uma meta ativa.",
    fix: "Confira se a meta já atingiu o alvo. Nesse caso, procure na seção de metas concluídas. Apenas metas em andamento aparecem para vincular.",
    route: "/metas",
    label: "Metas",
  },
  ideias: {
    match: /ideia|rascunho/,
    answer:
      "Em Ideias, crie uma ideia, informe título e conteúdo e salve. Use o alfinete para manter as ideias importantes em destaque.",
    fix: "Limpe a busca e confira os filtros Todas, Fixadas e Rascunhos. Pesquise por um trecho do conteúdo.",
    route: "/ideias",
    label: "Ideias",
  },
  espacos: {
    match: /espaco|projeto/,
    answer:
      "Use Criar espaço no menu lateral, dê um nome ao projeto e salve. Abra o espaço para vincular tarefas, ideias, metas e materiais da Biblioteca.",
    fix: "Abra o menu lateral e escolha o espaço pelo nome. Confira o tipo de item selecionado antes de procurar o material para vincular.",
  },
  agenda: {
    match: /agenda|taref|reuniao|compromisso|horario|lembrete/,
    answer:
      "Abra Agenda → Nova tarefa. Informe o título, escolha a data e o horário e salve. Para repetir a tarefa, ajuste a recorrência. Confira o compromisso no dia escolhido.",
    fix: "Selecione a data do compromisso na Agenda e confira o filtro de categoria. Se o horário estiver errado, use Editar tarefa, ajuste o horário e salve.",
    route: "/agenda",
    label: "Agenda",
  },
  hoje: {
    match: /hoje|painel|meu dia/,
    answer:
      "Hoje reúne as tarefas do dia, o foco e os hábitos. Marque as tarefas concluídas ou abra Agenda para consultar outras datas.",
    fix: "Confira na Agenda se a tarefa está marcada para hoje. Para outros dias, selecione a data no calendário.",
    route: "/hoje",
    label: "Hoje",
  },
  busca: {
    match: /busca|pesquis|encontrar/,
    answer:
      "Pressione Ctrl + K para abrir a busca geral. Para procurar palavras dentro de materiais ou anotações, use a busca da Biblioteca.",
    fix: "Experimente uma palavra do título. Na Biblioteca, limpe os filtros de tipo, coleção e etiqueta antes de repetir a busca.",
  },
} satisfies Record<
  string,
  { match: RegExp; answer: string; fix: string; route?: string; label?: string }
>;

export type Topic = keyof typeof guides;
export interface Reply {
  text: string;
  topic?: Topic;
  route?: string;
  label?: string;
  troubleshooting?: boolean;
}

export function supportReply(prompt: string, previous?: Reply): Reply {
  const query = prompt
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim();
  if (/^(obrigad[oa]|valeu|deu certo|resolvido|funcionou)[.! ]*$/.test(query))
    return {
      text: "Que bom que resolveu! Se tiver outra dúvida sobre o Caderno, pode perguntar.",
    };
  if (
    /^(oi+|ola+|e ai|fala|bom dia|boa tarde|boa noite|tudo bem|td bem|hey|hello)[!?., ]*$/.test(
      query,
    )
  )
    return {
      text: "Olá! Sou a Ajuda local do Caderno. Posso explicar como usar qualquer tela (Agenda, Foco, Hábitos, Ideias, Diário, Metas, Biblioteca, Espaços ou Conta) e ajudar a resolver erros. Sobre o que você quer saber?",
    };
  const issue =
    /nao (?:deu|funcion|consigo|aparece|abre|encontrei|salv)|ainda nao|erro|falha|travou|problema|sumiu|nao resolveu|indisponivel/.test(
      query,
    );
  const matched = (Object.keys(guides) as Topic[]).find((k) =>
    guides[k].match.test(query),
  );
  const followUp =
    /^(e\b|como\b|onde\b|me explique|expli|detalh|repet|editar|excluir|apagar|mais detalhes|proximo)/.test(
      query,
    );
  const topic = matched ?? (issue || followUp ? previous?.topic : undefined);
  if (!topic) {
    if (
      !issue &&
      /^(como|me explique|explica|como funciona|como usar|por onde comecar|comecar|o que e( o caderno)?|ajuda|visao geral|tutorial)[?!., ]*$/.test(
        query,
      )
    )
      return {
        text: "O Caderno organiza seu dia em um só lugar: use Hoje para ver tarefas, foco e hábitos; Agenda para planejar horários e recorrências; Foco para sessões com cronômetro; Hábitos e Metas para acompanhar rotina e progresso; Ideias, Diário e Biblioteca para notas, memórias pessoais, PDFs e materiais; e Espaços para agrupar tudo por projeto. Para conversar com IA, troque “Ajuda local” por um modelo no seletor acima.",
        route: "/hoje",
        label: "Hoje",
      };
    return {
      text:
        issue || /suporte/.test(query)
          ? "Em qual tela apareceu o problema? Informe o nome do recurso e a mensagem de erro, sem dados pessoais, senhas ou códigos."
          : "Posso explicar como usar o Caderno e ajudar a resolver problemas. Pergunte sobre Agenda, Foco, Hábitos, Ideias, Metas, Biblioteca, Espaços, Chat IA ou acesso à conta. Para outros assuntos, escolha um modelo de IA.",
    };
  }
  const guide = guides[topic];
  let text = issue ? guide.fix : guide.answer;
  if (
    issue &&
    previous?.topic === topic &&
    previous.troubleshooting &&
    !matched
  )
    text =
      "Se o problema continuar, anote a tela, a ação que tentou, o aviso exibido e o navegador usado. Guarde suas alterações antes de recarregar. Esta ajuda é automática e não abre chamados nem acessa sua conta.";
  else if (topic === "agenda" && !issue) {
    if (/edit|alterar|mudar/.test(query))
      text =
        "Na Agenda, selecione o dia e use Editar tarefa ao lado do compromisso. Altere os campos desejados e salve.";
    else if (/excluir|apagar|remover/.test(query))
      text =
        "Abra o dia na Agenda e confira o título antes de usar Excluir tarefa. A exclusão é feita por você na Agenda.";
    else if (/repet|recorren/.test(query))
      text =
        "Em Agenda → Nova tarefa, escolha a recorrência diária ou semanal. Defina a primeira data, o horário e salve.";
    else if (/subtaref/.test(query))
      text =
        "Na Agenda, abra Subtarefas no compromisso desejado. Digite o título da etapa e clique em Adicionar.";
  } else if (!matched && previous?.topic === topic && previous.text === text) {
    text = guide.fix;
  }
  return {
    text,
    topic,
    troubleshooting: issue,
    ...("route" in guide ? { route: guide.route, label: guide.label } : {}),
  };
}

export const generateAssistantReply = (prompt: string) =>
  supportReply(prompt).text;
