import type { InstitutionalDocument, InstitutionalSlug } from "./institucionalTypes";

export const LAST_UPDATED_LABEL = "15 de dezembro de 2026";

export const INSTITUTIONAL_NAV: {
  slug: InstitutionalSlug;
  href: string;
  label: string;
  shortDesc: string;
}[] = [
  {
    slug: "ajuda",
    href: "/ajuda",
    label: "Central de Ajuda",
    shortDesc: "Guias rápidos, atalhos e solução de problemas de todos os módulos.",
  },
  {
    slug: "privacidade",
    href: "/privacidade",
    label: "Privacidade",
    shortDesc: "Como seus dados são tratados, protegidos e exportados sob a LGPD.",
  },
  {
    slug: "termos",
    href: "/termos",
    label: "Termos de Uso",
    shortDesc: "Regras de acesso, propriedade do conteúdo, limites e uso de IA.",
  },
  {
    slug: "cookies",
    href: "/cookies",
    label: "Cookies",
    shortDesc: "Cookie essencial de sessão e armazenamento local sem rastreamento.",
  },
  {
    slug: "seguranca",
    href: "/seguranca",
    label: "Segurança e Dados",
    shortDesc: "Cifragem em repouso, cópia offline AES-GCM, histórico e isolamento.",
  },
  {
    slug: "sobre",
    href: "/sobre",
    label: "Sobre o Caderno.",
    shortDesc: "Filosofia monocromática, seis papéis semânticos e propósito do projeto.",
  },
];

export const LEGAL_DOCUMENTS: Record<
  Exclude<InstitutionalSlug, "ajuda">,
  InstitutionalDocument
> = {
  privacidade: {
    slug: "privacidade",
    eyebrow: "Privacidade · LGPD",
    title: "Política de Privacidade",
    summary:
      "Explicamos de forma direta quais dados o Caderno. coleta, por que eles existem, como permanecem protegidos e como você exerce controle total sobre tudo o que escreve.",
    updatedAt: LAST_UPDATED_LABEL,
    highlights: [
      { label: "Anúncios e venda de dados", value: "Nenhum" },
      { label: "Textos do Diário na IA", value: "Isolados" },
      { label: "Exportação da conta", value: "JSON e Markdown" },
    ],
    sections: [
      {
        id: "principios",
        title: "1. Compromisso e coleta mínima",
        paragraphs: [
          "O Caderno. foi desenhado como um organizador pessoal calmo, guiado pela coleta mínima prevista na Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD). Não exibimos anúncios, não vendemos dados pessoais e não instalamos rastreadores comportamentais de terceiros.",
          "Cada dado tratado existe exclusivamente para autenticar sua conta, sincronizar sua rotina entre dispositivos e executar recursos opcionais que você ativar.",
        ],
      },
      {
        id: "dados-coletados",
        title: "2. Dados que tratamos",
        paragraphs: [
          "Ao criar uma conta e usar o aplicativo, tratamos apenas as informações abaixo:",
        ],
        table: {
          caption: "Categorias de dados tratados e finalidade",
          headers: ["Categoria", "Exemplos", "Finalidade"],
          rows: [
            [
              "Identificação e acesso",
              "Nome, e-mail, hash de senha (scrypt com salt único) e código de recuperação em hash",
              "Criar e autenticar sua conta, proteger contra abuso e permitir redefinição de senha",
            ],
            [
              "Conteúdo do seu caderno",
              "Tarefas, subtarefas, sessões de foco, hábitos, ideias, metas, diários, espaços, conversas e documentos anexados na Biblioteca (PDF, DOCX, MD, TXT)",
              "Armazenar, sincronizar, pesquisar e exportar sua rotina pessoal",
            ],
            [
              "Preferências e histórico",
              "Tema do painel, atalho de busca, histórico recente de revisões e itens na lixeira",
              "Personalizar a interface e permitir desfazer ou restaurar alterações",
            ],
            [
              "Integrações opcionais",
              "URL/chave de provedor de IA cadastrada por você, assinatura Web Push e tokens MCP emitidos em Configurações",
              "Executar recursos externos apenas quando configurados e autorizados explicitamente",
            ],
          ],
        },
      },
      {
        id: "diario-e-ia",
        title: "3. Isolamento do Diário e uso opcional de Inteligência Artificial",
        paragraphs: [
          "O uso de Inteligência Artificial no Caderno. é estritamente optativo. Por padrão, o Chat abre na Ajuda local, que funciona inteiramente no navegador sem enviar mensagens a servidores externos.",
          "Quando você cadastra um modelo próprio em Configurações → API e chaves, o envio de dados do seu caderno (como tarefas do dia ou um documento escolhido) só acontece quando você marca expressamente as opções de contexto para aquele envio. Os textos do Diário pessoal permanecem fora do contexto automático do assistente.",
        ],
        callout: {
          label: "Transparência sobre provedores externos",
          role: "habit",
          text: "Mensagens e trechos que você escolher enviar a um provedor de IA externo (ou termos enviados à busca acadêmica Crossref e conexões com o Google Calendar) passam a seguir a política de privacidade do respectivo serviço escolhido por você.",
        },
      },
      {
        id: "armazenamento-seguranca",
        title: "4. Armazenamento, cifragem e cópia offline",
        paragraphs: [
          "Sua sessão é mantida pelo cookie essencial caderno_session (HttpOnly, SameSite=Lax e Secure em HTTPS), com validade de 7 dias e armazenamento no banco apenas do resumo criptográfico SHA-256 do token.",
          "Quando a chave de cifragem do servidor (CADERNO_DATA_KEY) está habilitada na instância, o estado da conta, a memória do chat, os dados de push e os arquivos binários são gravados cifrados em repouso com AES-256-GCM.",
          "Se você ativar a área offline em Configurações → Aparência e offline, uma cópia local é gravada no IndexedDB do seu navegador cifrada com AES-GCM usando a senha própria que você escolher. Essa senha nunca é enviada ao servidor.",
        ],
      },
      {
        id: "direitos-lgpd",
        title: "5. Seus direitos como titular (art. 18 da LGPD)",
        paragraphs: [
          "Você tem controle direto sobre grande parte dos seus dados dentro de Configurações, sem precisar aguardar atendimento manual:",
        ],
        bullets: [
          "Portabilidade e acesso: baixe o backup completo da conta em JSON ou exporte folhas do Diário e documentos da Biblioteca em Markdown a qualquer momento.",
          "Correção e revogação: edite registros, apague a memória salva da IA, remova chaves de API, revogue tokens MCP, desative notificações push e limpe a cópia offline diretamente no aplicativo.",
          "Eliminação definitiva da conta: para solicitar exclusão integral do cadastro, confirmação de tratamento ou esclarecimentos sob a LGPD, entre em contato com o operador responsável pela instância do Caderno. em uso.",
        ],
      },
      {
        id: "atualizacoes",
        title: "6. Atualizações desta política",
        paragraphs: [
          "Sempre que adicionarmos um recurso que altere o tratamento de dados pessoais, atualizaremos esta página com a data revisada no topo. Em instâncias auto-hospedadas, o administrador local é o controlador dos dados armazenados no respectivo servidor.",
        ],
      },
    ],
  },

  termos: {
    slug: "termos",
    eyebrow: "Condições de uso",
    title: "Termos de Uso",
    summary:
      "Regras claras sobre o uso do Caderno., a propriedade integral das suas anotações, o funcionamento da recuperação de conta e o papel opcional das integrações.",
    updatedAt: LAST_UPDATED_LABEL,
    highlights: [
      { label: "Propriedade do conteúdo", value: "100% sua" },
      { label: "Exportação dos dados", value: "Livre e sem bloqueio" },
      { label: "Ações sugeridas por IA", value: "Sempre com confirmação" },
    ],
    sections: [
      {
        id: "objeto",
        title: "1. O que é o Caderno.",
        paragraphs: [
          "O Caderno. é uma aplicação web de organização pessoal que reúne painel diário (Hoje), Foco do Dia, Agenda 24h, Hábitos, Diário pautado, Ideias, Metas, Biblioteca com leitor e mapas mentais, Espaços customizados e Chat assistido.",
          "Ao criar uma conta ou utilizar o aplicativo, você concorda com estes Termos de Uso e com a nossa Política de Privacidade.",
        ],
      },
      {
        id: "conta-e-acesso",
        title: "2. Conta, senha e código de recuperação",
        paragraphs: [
          "Para salvar sua rotina na nuvem ou no servidor da instância, você informa um nome, um e-mail válido e uma senha com no mínimo 8 caracteres. Você é responsável por manter sua senha e seus dispositivos em segurança.",
          "O Caderno. não envia senhas por e-mail. Para redefinir a senha caso a esqueça, é necessário ter gerado previamente um código de recuperação em Configurações → Recuperação da conta e guardá-lo em local seguro.",
        ],
        callout: {
          label: "Importante sobre recuperação",
          role: "focus",
          text: "Gere e guarde seu código de recuperação logo após criar a conta. Sem a senha atual ou o código gerado previamente, o acesso não pode ser redefinido automaticamente na tela Entrar.",
        },
      },
      {
        id: "propriedade",
        title: "3. Propriedade dos seus conteúdos",
        paragraphs: [
          "Todo texto, tarefa, folha de diário, mapa mental, documento ou arquivo enviado por você permanece integralmente de sua propriedade. O Caderno. não reivindica direitos autorais nem licença comercial sobre o seu conteúdo.",
          "Você pode exportar seus dados em JSON ou Markdown sempre que desejar e encerrar o uso sem aprisionamento técnico.",
        ],
      },
      {
        id: "uso-aceitavel",
        title: "4. Uso aceitável e limites técnicos",
        paragraphs: [
          "Para manter o serviço estável e seguro para todas as contas, aplicam-se limites técnicos e regras básicas de convivência:",
        ],
        bullets: [
          "Não utilize o Caderno. para armazenar conteúdo ilícito, distribuir malware, violar direitos de terceiros ou tentar contornar controles de autenticação e limitação de taxa.",
          "Anexos individuais na Biblioteca (PDF, DOCX, Markdown e TXT) respeitam o limite técnico de até 15 MB por arquivo, e o estado estruturado da conta respeita o teto de 5 MB.",
          "Tentativas excessivas de acesso estão sujeitas a bloqueio temporário automático (rate limiting) para proteger as contas.",
        ],
      },
      {
        id: "ia-e-terceiros",
        title: "5. Inteligência Artificial e serviços de terceiros",
        paragraphs: [
          "Quando você conecta seus próprios provedores de IA, o Google Calendar ou clientes via protocolo MCP, as respostas geradas por modelos externos podem conter imprecisões e devem ser conferidas antes de uso crítico.",
          "O aplicativo nunca aplica propostas do Chat na sua Agenda ou em outros módulos sem a sua confirmação explícita no botão de ação. Custos, limites de cota e termos de uso de chaves de API externas cadastradas por você são de sua exclusiva responsabilidade.",
        ],
      },
      {
        id: "disponibilidade",
        title: "6. Disponibilidade e backups recomendados",
        paragraphs: [
          "Empregamos boas práticas de engenharia, controle de revisão e histórico automático de versões para proteger seu trabalho. Ainda assim, recomendamos manter cópias periódicas em Configurações → Backup do Caderno, especialmente antes de restaurações ou grandes mudanças.",
          "O aplicativo é oferecido no estado em que se encontra, podendo receber melhorias, ajustes técnicos ou alterações nestes termos mediante atualização da data nesta página.",
        ],
      },
    ],
  },

  cookies: {
    slug: "cookies",
    eyebrow: "Cookies & Armazenamento",
    title: "Política de Cookies e Armazenamento Local",
    summary:
      "Usamos apenas o estritamente necessário para manter você conectado, lembrar suas preferências visuais e sustentar a cópia offline opcional. Sem cookies publicitários.",
    updatedAt: LAST_UPDATED_LABEL,
    highlights: [
      { label: "Cookies de rastreamento", value: "Zero" },
      { label: "Cookies de publicidade", value: "Zero" },
      { label: "Cookie essencial de sessão", value: "1 (caderno_session)" },
    ],
    sections: [
      {
        id: "resumo",
        title: "1. Nenhum rastreador de terceiros",
        paragraphs: [
          "O Caderno. não utiliza cookies de anúncios, redes de retargeting ou scripts de analytics comportamentais de terceiros. Como utilizamos exclusivamente armazenamento essencial para o funcionamento solicitado por você, não exibimos banners invasivos de consentimento publicitário.",
        ],
      },
      {
        id: "inventario",
        title: "2. Inventário exato do que fica no seu navegador",
        paragraphs: [
          "A tabela abaixo lista todos os cookies e espaços de armazenamento local utilizados pela aplicação:",
        ],
        table: {
          caption: "Cookies e armazenamento local utilizados pelo Caderno.",
          headers: ["Mecanismo", "Nome / Área", "Duração", "Finalidade"],
          rows: [
            [
              "Cookie HTTP essencial",
              "caderno_session (HttpOnly, SameSite=Lax, Secure em HTTPS)",
              "7 dias ou até sair",
              "Manter sua sessão autenticada com segurança entre requisições",
            ],
            [
              "localStorage",
              "Preferências de interface (tema do painel, atalho de busca, módulo inicial, modelo preferido do Chat e layout do Hoje)",
              "Persistente até limpeza",
              "Lembrar suas escolhas visuais e de navegação neste navegador",
            ],
            [
              "sessionStorage / localStorage",
              "Estado do cronômetro de foco por conta",
              "Enquanto a sessão de foco estiver ativa",
              "Preservar o tempo restante do bloco de 25 min ao recarregar a página",
            ],
            [
              "IndexedDB + Service Worker",
              "Área offline opcional (/offline.html)",
              "Até você limpar em Configurações",
              "Guardar cópia cifrada com AES-GCM pela sua senha offline e rascunhos locais sem internet",
            ],
          ],
        },
      },
      {
        id: "como-gerenciar",
        title: "3. Como limpar ou desativar",
        paragraphs: [
          "Você pode remover esses dados a qualquer momento:",
        ],
        bullets: [
          "Clique em Sair no menu do aplicativo para revogar a sessão no servidor e apagar o cookie caderno_session imediatamente.",
          "Em Configurações → Aparência e offline, bloqueie ou remova a cópia offline local deste dispositivo.",
          "Você também pode limpar cookies e dados do site diretamente nas configurações do seu navegador. Observe que bloquear o cookie essencial caderno_session impede o login na conta.",
        ],
      },
    ],
  },

  seguranca: {
    slug: "seguranca",
    eyebrow: "Arquitetura & Confiança",
    title: "Segurança e Seus Dados",
    summary:
      "Um resumo honesto e verificável das proteções técnicas implementadas no Caderno. — da derivação de senha até a cifragem offline e o isolamento do Diário.",
    updatedAt: LAST_UPDATED_LABEL,
    highlights: [
      { label: "Hash de senha", value: "scrypt + salt único" },
      { label: "Cifragem em repouso", value: "AES-256-GCM" },
      { label: "Cópia offline", value: "AES-GCM por senha" },
    ],
    sections: [
      {
        id: "autenticacao",
        title: "1. Proteção de senhas e sessões",
        paragraphs: [
          "Senhas nunca são salvas em texto claro. Cada senha é derivada com scrypt (N=32768, r=8, p=3) usando um salt aleatório exclusivo por conta e comparada com timingSafeEqual para mitigar ataques de temporização.",
          "Cada sessão gera um token aleatório de 256 bits entregue em cookie HttpOnly e SameSite=Lax (com flag Secure em HTTPS). No banco de dados, apenas o hash SHA-256 do token é persistido. Tentativas repetidas de login são limitadas automaticamente (até 10 tentativas por janela de 10 minutos).",
        ],
      },
      {
        id: "cifragem",
        title: "2. Cifragem em repouso e no modo offline",
        paragraphs: [
          "Quando a variável de ambiente CADERNO_DATA_KEY está configurada no servidor, o estado serializado da conta, a memória do assistente, os dados de push e os arquivos binários passam por cifragem autenticada AES-256-GCM antes da gravação.",
          "No navegador, o modo offline opcional usa AES-GCM via Web Crypto API derivado de uma senha escolhida por você para o dispositivo, protegendo suas edições mesmo sem rede.",
        ],
        callout: {
          label: "Aviso sobre backups em JSON",
          role: "urgent",
          text: "O arquivo JSON exportado em Configurações → Backup do Caderno fica em texto legível para facilitar portabilidade e auditoria. Guarde esse arquivo em local privado e cifrado.",
        },
      },
      {
        id: "integridade",
        title: "3. Integridade, revisões e recuperação de erros",
        paragraphs: [
          "O aplicativo adota controle otimista de revisão para evitar sobrescrita silenciosa entre abas ou após edições offline. Em caso de edição concorrente, o Caderno. preserva campos independentes e pede confirmação explícita para qualquer conflito.",
        ],
        bullets: [
          "Desfazer imediato por 15 segundos ao excluir tarefas, subtarefas, hábitos, metas ou ideias.",
          "Lixeira recuperável e histórico automático de versões acessíveis em Configurações → Lixeira e backup.",
          "Validação rigorosa de formato antes de restaurar qualquer backup JSON.",
        ],
      },
      {
        id: "ia-mcp",
        title: "4. Fronteiras de IA, MCP e cabeçalhos HTTP",
        paragraphs: [
          "O servidor aplica cabeçalhos de proteção em todas as rotas, incluindo Content-Security-Policy, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy e Strict-Transport-Security, além de verificação de origem (sec-fetch-site) em mutações.",
          "O acesso via MCP é desabilitado por padrão e exige emissão explícita por senha em Configurações → MCP, com revogação instantânea e controle de revisão. No Chat IA, nenhum documento ou dado do dia segue para provedores externos sem a sua seleção explícita.",
        ],
      },
    ],
  },

  sobre: {
    slug: "sobre",
    eyebrow: "Manifesto do produto",
    title: "Sobre o Caderno.",
    summary:
      "Base monocromática com seis papéis semânticos. Nenhuma cor aparece por enfeite — um organizador pessoal construído para devolver silêncio e clareza ao dia.",
    updatedAt: LAST_UPDATED_LABEL,
    highlights: [
      { label: "Papéis semânticos", value: "Exatamente 6" },
      { label: "Modelo", value: "Gratuito e sem anúncios" },
      { label: "Formato aberto", value: "JSON e Markdown" },
    ],
    sections: [
      {
        id: "porque-existe",
        title: "1. Por que o Caderno. existe",
        paragraphs: [
          "A maioria das ferramentas de produtividade compete pela sua atenção com dezenas de cores decorativas, notificações urgentes falsas e fluxos quebrados entre quatro ou cinco aplicativos diferentes.",
          "O Caderno. reúne o essencial do dia — prioridade única em blocos de 25 minutos, agenda 24h, hábitos leves, diário em folhas pautadas, ideias, metas e biblioteca de estudos — sobre uma superfície calma onde cada elemento visual cumpre uma função exata.",
        ],
      },
      {
        id: "filosofia-visual",
        title: "2. Dois contextos e seis papéis de cor",
        paragraphs: [
          "Na entrada e nas páginas editoriais, o contraste entre papel quente e tinta preta destaca leitura e descanso visual. Dentro do aplicativo, o espaço de trabalho escuro reduz fadiga em sessões longas (com temas claro, preto e alto contraste disponíveis em Configurações).",
          "Sobre essa base monocromática, apenas seis cores podem aparecer: Âmbar para Foco do Dia, Azul para Trabalho, Violeta para Pessoal, Celeste para Hábitos, Grafite para Concluído e Carmesim estritamente para Urgente.",
        ],
      },
      {
        id: "seus-dados-sao-seus",
        title: "3. Seus dados continuam sendo seus",
        paragraphs: [
          "Um caderno pessoal precisa durar anos e respeitar quem escreve nele. Por isso, o Caderno. oferece exportação completa em JSON e Markdown, cópia offline cifrada no navegador, Diário isolado da IA e uso transparente de provedores escolhidos por você.",
        ],
      },
    ],
  },
};
