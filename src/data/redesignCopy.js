// Textos e imagens do novo esqueleto da home (inspirado no layout do Canva).
// As fotos em /photos/*.webp são imagens ilustrativas geradas por IA, com capturas
// reais dos apps da AXIS encaixadas nas telas. As pessoas não são clientes reais.
// Para usar foto ou vídeo definitivo, troque o caminho aqui.
// As seções existentes (portfólio, serviços, contato) continuam lendo
// `translations.js`, para que as edições feitas pelo painel admin valham.

export const redesignImages = {
  heroDark: "/photos/hero-dark.webp",
  heroLight: "/photos/hero-light.webp",
  about: "/photos/about.webp",
  proposal: "/photos/proposal.webp",
  services: "/photos/services.webp",
  // Colagens: apenas capturas de trabalhos reais da AXIS.
  collage: [
    { src: "/portfolio/crison-card.webp", alt: "CrisOn Imóveis" },
    { src: "/portfolio/pizzafire-card.webp", alt: "Pizza Fire" },
    { src: "/portfolio/clipes-card.webp", alt: "AXIS CLIPES" },
    { src: "/Astock/web/01-dashboard.webp", alt: "ASTOCK" },
  ],
};

// Fotos que trocam de tempo em tempo nas molduras de Sobre, Proposta e Serviços.
// A primeira de cada lista é a arte da seção; as demais são capturas reais de projetos.
const office = (src, pt, en) => ({ src, alt: { "pt-BR": pt, en } });
export const rotatingPhotos = {
  about: [
    { ...office("/photos/about.webp", "Imagem ilustrativa: lojista mostrando a tela de produtos do ASTOCK no tablet", "Illustrative image: a shop owner showing the ASTOCK products screen on a tablet"), position: "50% 50%" },
    office("/portfolio/crison-card.webp", "Site da CrisOn Imóveis desenvolvido pela AXIS", "CrisOn Imóveis website built by AXIS"),
    office("/Astock/web/03-produtos.webp", "Tela de produtos do ASTOCK", "ASTOCK products screen"),
  ],
  proposal: [
    { ...office("/photos/proposal.webp", "Imagem ilustrativa: duas pessoas revisando o site da CrisOn Imóveis no notebook", "Illustrative image: two people reviewing the CrisOn Imóveis website on a laptop"), position: "47% 50%" },
    office("/Astock/web/01-dashboard.webp", "Painel do ASTOCK com visão geral do estoque", "ASTOCK dashboard with a stock overview"),
    office("/portfolio/pizzafire-card.webp", "Site da Pizza Fire desenvolvido pela AXIS", "Pizza Fire website built by AXIS"),
  ],
  services: [
    { ...office("/photos/services.webp", "Imagem ilustrativa: pessoa usando o AXIS CLIPES no notebook", "Illustrative image: a person using AXIS CLIPES on a laptop"), position: "48% 50%" },
    office("/portfolio/clipes-card.webp", "Tela do aplicativo AXIS CLIPES", "AXIS CLIPES app screen"),
    office("/Astock/web/02-dashboard-validades.webp", "Controle de validades no ASTOCK", "Expiry tracking in ASTOCK"),
  ],
};

export function localizePhotos(list, language) {
  return list.map((photo) => ({ src: photo.src, alt: photo.alt[language] || photo.alt["pt-BR"], position: photo.position }));
}

// Funil de contato (2 etapas curtas e a tela de recompensa). Para ativar o jogo, basta preencher `minigameUrl`
// (ex.: "/jogo" ou "https://..."). Enquanto estiver vazio, a etapa 3 avisa que o link
// chega pelo WhatsApp. `discountLabel` aparece na etapa 3 quando preenchido
// (ex.: "até 15% de desconto"); só use um desconto que a AXIS vai honrar.
export const leadFunnel = {
  minigameUrl: "",
  discountLabel: "",
};

// Cores de destaque por projeto na vitrine (o fundo muda conforme o projeto em foco).
// A chave é o título ou o slug do projeto, em minúsculas.
export const projectAccents = {
  "crison imóveis": "#b8893b",
  "pizza fire": "#d9451f",
  clipes: "#2563eb",
  axisclipes: "#2563eb",
  astock: "#ea6a12",
};
export const fallbackAccents = ["#0891b2", "#7c3aed", "#db2777", "#16a34a"];

// Feedbacks reais de clientes, exibidos na seção depois de Serviços.
// Formato: { name, project, role: { "pt-BR", en }, text: { "pt-BR", en }, rating: 5, image: "/caminho.webp" (opcional) }
export const testimonials = [];

// Exemplos SÓ para visualizar o layout em desenvolvimento (npm run dev).
// Nunca aparecem no site publicado.
export const sampleTestimonials = [
  {
    name: "Nome do cliente",
    project: "Projeto - Astock",
    role: { "pt-BR": "Cargo / empresa", en: "Role / company" },
    text: { "pt-BR": "Texto de exemplo do feedback do cliente sobre o projeto.", en: "Sample client feedback about the project." },
    rating: 5,
  },
  {
    name: "Outro cliente",
    project: "Projeto - Site institucional",
    role: { "pt-BR": "Cargo / empresa", en: "Role / company" },
    text: { "pt-BR": "Mais um texto de exemplo para mostrar o cartão espelhado.", en: "Another sample text to show the mirrored card." },
    rating: 5,
  },
];

export const redesignCopy = {
  "pt-BR": {
    hero: {
      eyebrow: "Sites, sistemas e aplicativos em Jundiaí e região",
      lines: ["Ganhe", "tempo."],
      // A segunda linha alterna entre estas palavras; a primeira é a de repouso.
      words: ["tempo.", "dinheiro.", "sucesso.", "clientes."],
      // Frase completa lida por leitores de tela no lugar da animação.
      spoken: "Ganhe tempo, dinheiro, sucesso e clientes.",
      tail: "Tenha resultado.",
      caption: "Fig. 01 — Imagem ilustrativa: o ASTOCK, sistema de estoque da AXIS, na rotina de trabalho.",
      text: "Criamos sites, sistemas e aplicativos para a sua empresa vender mais e perder menos tempo.",
      primary: "Pedir orçamento grátis",
      secondary: "Ver projetos",
    },
    about: {
      eyebrow: "Sobre a AXIS",
      title: "O que é a AXIS?",
      paragraphs: [
        "A AXIS é uma empresa de tecnologia de Jundiaí, SP. Criamos sites, sistemas e aplicativos para negócios que estão crescendo e já não dão conta de tudo no improviso.",
        "Tudo começa com uma conversa sobre a sua rotina. Depois você recebe uma proposta dizendo o que será feito, em quanto tempo e por quanto. Só começamos quando você aprovar, e você acompanha cada etapa até a entrega.",
      ],
      imageAlt: "Mesa de trabalho com notebook em escritório",
    },
    proposal: {
      eyebrow: "Nossa proposta",
      title: "O que propomos?",
      paragraphs: [
        "Muita empresa perde horas por semana com planilha, mensagem respondida uma a uma e informação espalhada em vários lugares. A nossa proposta é colocar isso dentro de um sistema que trabalha por você.",
        "Olhamos como o seu time trabalha hoje, apontamos o que dá para automatizar e entregamos em partes, para você já usar o que ficou pronto enquanto o resto é construído. Depois da entrega, seguimos por perto para ajustar o que for preciso.",
      ],
      chips: ["Entendemos a sua rotina", "Entregas em etapas", "Suporte depois da entrega"],
      imageAlt: "Escritório iluminado à noite",
    },
    showcase: {
      eyebrow: "Projetos",
      learnMore: "Saiba mais",
      title: "Projetos da AXIS",
      next: "Role para o próximo projeto",
      goTo: "Ir para o projeto",
    },
    testimonials: {
      eyebrow: "Feedbacks",
      title: "O que dizem os nossos clientes",
      empty: "Em breve, os feedbacks dos nossos clientes aparecerão aqui.",
      cta: "Deixe seu feedback",
      feedbackMessage: "Olá, quero deixar um feedback sobre o meu projeto com a AXIS.",
      sampleFlag: "Exemplo",
    },
    services: {
      imageAlt: "Ambiente de trabalho da AXIS",
      cta: "Falar sobre este serviço no WhatsApp",
      freeQuote: "Orçamento gratuito",
      freeQuoteText: "Conte o que você precisa e receba uma proposta com preço e prazo, sem compromisso.",
      freeQuoteLink: "Pedir orçamento",
      message: "Olá, vim pelo site da AXIS e tenho interesse em: ",
    },
    contact: {
      eyebrow: "Contato",
      title: "Qual é o seu desafio hoje?",
      lead: "Dois passos, menos de um minuto. O orçamento é gratuito e sem compromisso.",
      stepLabel: (step, total) => `Etapa ${step} de ${total}`,
      goalsTitle: "O que você quer criar?",
      goals: [
        { label: "Um site", hint: "Para ser encontrado e receber pedidos" },
        { label: "Um sistema", hint: "Para organizar estoque, pedidos e clientes" },
        { label: "Um aplicativo", hint: "Para usar no celular ou no computador" },
        { label: "Inteligência artificial", hint: "Para atender e fazer tarefas repetitivas" },
        { label: "Ainda não sei", hint: "Ajudamos você a descobrir" },
      ],
      goalLabel: "Preciso de",
      back: "Voltar",
      contactTitle: "Só falta o seu nome.",
      nameLabel: "Seu nome",
      problemsTitle: "O que mais atrapalha hoje? (opcional)",
      problems: [
        "Falta de tempo",
        "Muito trabalho manual",
        "Poucas vendas",
        "Pouca presença online",
        "Atendimento demorado",
        "Informação espalhada",
      ],
      problemsLabel: "Desafios",
      submit: "Receber meu orçamento grátis",
      errors: {
        name: "Informe seu nome.",
      },
      rewardEyebrow: "Mensagem pronta no WhatsApp",
      rewardTitle: "Você ganhou uma jogada valendo desconto real.",
      rewardText: "Obrigado por contar sobre o seu projeto. Jogue e use o desconto quando fechar com a AXIS.",
      rewardDiscount: (label) => `Prêmio: ${label} no seu projeto.`,
      rewardPlay: "Jogar agora",
      rewardSoon: "O jogo está quase pronto: enviaremos o link pelo WhatsApp junto com a sua proposta.",
      rewardRestart: "Enviar outro contato",
      termsLabel: "Termos",
    },
    closing: {
      title: "Ganhe tempo. Tenha resultado.",
      text: "Fale direto com a AXIS e receba uma proposta com preço e prazo.",
      cta: "Falar no WhatsApp",
    },
  },
  en: {
    hero: {
      eyebrow: "Websites, systems, and apps in Jundiaí, Brazil",
      lines: ["Save", "time."],
      words: ["time.", "money.", "success.", "clients."],
      spoken: "Gain time, money, success and clients.",
      tail: "Get results.",
      caption: "Fig. 01 — Illustrative image: ASTOCK, the AXIS inventory system, in a daily work routine.",
      text: "We build websites, systems, and apps so your business sells more and wastes less time.",
      primary: "Get a free quote",
      secondary: "See projects",
    },
    about: {
      eyebrow: "About AXIS",
      title: "What is AXIS?",
      paragraphs: [
        "AXIS is a technology company based in Jundiaí, Brazil. We build websites, systems, and apps for growing businesses that can no longer get by on improvised tools.",
        "Everything starts with a conversation about how you work. Then you get a proposal saying what will be done, how long it takes, and how much it costs. We only start once you approve, and you follow each step until delivery.",
      ],
      imageAlt: "Desk with a laptop in an office",
    },
    proposal: {
      eyebrow: "Our proposal",
      title: "What do we propose?",
      paragraphs: [
        "Many companies lose hours every week to spreadsheets, messages answered one by one, and information scattered across different places. Our proposal is to move that into a system that works for you.",
        "We look at how your team works today, point out what can be automated, and deliver in parts, so you can use what is ready while the rest is being built. After delivery, we stay close to adjust whatever is needed.",
      ],
      chips: ["We learn how you work", "Delivery in stages", "Support after delivery"],
      imageAlt: "Office lit at night",
    },
    showcase: {
      eyebrow: "Projects",
      learnMore: "Learn more",
      title: "AXIS projects",
      next: "Scroll to the next project",
      goTo: "Go to project",
    },
    testimonials: {
      eyebrow: "Feedback",
      title: "What our clients say",
      empty: "Client feedback will appear here soon.",
      cta: "Leave your feedback",
      feedbackMessage: "Hello, I would like to leave feedback about my project with AXIS.",
      sampleFlag: "Sample",
    },
    services: {
      imageAlt: "AXIS workspace",
      cta: "Talk about this service on WhatsApp",
      freeQuote: "Free quote",
      freeQuoteText: "Tell us what you need and get a proposal with price and timeline, with no commitment.",
      freeQuoteLink: "Ask for a quote",
      message: "Hello, I came from the AXIS website and I am interested in: ",
    },
    contact: {
      eyebrow: "Contact",
      title: "What is your biggest challenge today?",
      lead: "Two steps, under a minute. The quote is free and with no commitment.",
      stepLabel: (step, total) => `Step ${step} of ${total}`,
      goalsTitle: "What do you want to create?",
      goals: [
        { label: "A website", hint: "To be found and get orders" },
        { label: "A system", hint: "To organize stock, orders, and customers" },
        { label: "An app", hint: "To use on a phone or computer" },
        { label: "Artificial intelligence", hint: "To answer customers and handle repetitive tasks" },
        { label: "Not sure yet", hint: "We help you figure it out" },
      ],
      goalLabel: "I need",
      back: "Back",
      contactTitle: "We just need your name.",
      nameLabel: "Your name",
      problemsTitle: "What gets in the way today? (optional)",
      problems: [
        "Lack of time",
        "Too much manual work",
        "Low sales",
        "Weak online presence",
        "Slow customer service",
        "Scattered information",
      ],
      problemsLabel: "Challenges",
      submit: "Get my free quote",
      errors: {
        name: "Enter your name.",
      },
      rewardEyebrow: "Message ready in WhatsApp",
      rewardTitle: "You won a play worth a real discount.",
      rewardText: "Thanks for telling us about your project. Play and use the discount when you close with AXIS.",
      rewardDiscount: (label) => `Prize: ${label} on your project.`,
      rewardPlay: "Play now",
      rewardSoon: "The game is almost ready: we will send the link on WhatsApp together with your proposal.",
      rewardRestart: "Send another contact",
      termsLabel: "Terms",
    },
    closing: {
      title: "Save time. Get results.",
      text: "Talk directly to AXIS and get a proposal with price and timeline.",
      cta: "Chat on WhatsApp",
    },
  },
};

export function getRedesignCopy(language) {
  return redesignCopy[language] || redesignCopy["pt-BR"];
}
