// Adicione aqui apenas trabalhos reais e confirmados pela AXIS.
// Cada item usa: { title, description, fullDescription, image, href }, com textos { "pt-BR", en }.
// `description` é a frase curta da home; `fullDescription`, o texto completo.
// `image` deve apontar para uma captura otimizada em /public/portfolio/;
// `href` deve ser a URL pública real do projeto.
import { clipesImagesByTheme } from "./portfolioImageSets";
import { softwareScreenshots } from "./softwareScreenshots";

export const portfolioItems = [
  {
    title: "CrisOn Imóveis",
    category: { "pt-BR": "Site imobiliário", en: "Real estate website" },
    description: {
      "pt-BR": "Site de imobiliária com fotos grandes, informação direta e contato com o corretor pelo WhatsApp.",
      en: "A real estate website with large photos, clear details, and WhatsApp contact with an agent.",
    },
    fullDescription: {
      "pt-BR": "Site de uma imobiliária, pensado para quem procura imóvel pelo celular. Os imóveis aparecem com fotos grandes e informações diretas, e o visitante fala com um corretor pelo formulário ou pelo WhatsApp sem sair da página.",
      en: "A real estate website built for people house-hunting on their phones. Listings come with large photos and straight-to-the-point details, and visitors reach an agent through the form or WhatsApp without leaving the page.",
    },
    image: "/portfolio/crison-capture.png",
    href: "https://crisonimoveis.vercel.app",
  },
  {
    title: "Pizza Fire",
    category: { "pt-BR": "Gastronomia", en: "Food & hospitality" },
    description: {
      "pt-BR": "Site de pizzaria com cardápio digital. O pedido chega pronto no WhatsApp da loja.",
      en: "A pizzeria website with a digital menu. Orders arrive ready in the shop's WhatsApp.",
    },
    fullDescription: {
      "pt-BR": "Site de uma pizzaria com cardápio digital e fotos dos sabores. O cliente escolhe a pizza e o pedido chega pronto no WhatsApp da loja, sem precisar ligar nem esperar alguém atender.",
      en: "A pizzeria website with a digital menu and photos of every flavor. Customers pick their pizza and the order lands in the shop's WhatsApp, with no phone call or waiting on hold.",
    },
    image: "/portfolio/pizzafire.jpg",
    href: "https://pizza-fire.vercel.app",
  },
  {
    title: "CLIPES",
    category: { "pt-BR": "Vídeo e inteligência artificial", en: "Video & artificial intelligence" },
    description: {
      "pt-BR": "Aplicativo em desenvolvimento que transforma vídeos longos em cortes curtos com inteligência artificial.",
      en: "An app in development that turns long videos into short clips with artificial intelligence.",
    },
    fullDescription: {
      "pt-BR": "Aplicativo em desenvolvimento para quem produz vídeos longos, como podcasts e lives. A inteligência artificial encontra os melhores trechos e gera cortes verticais prontos para publicar nas redes.",
      en: "An app in development for people who record long videos, such as podcasts and live streams. AI finds the best moments and produces vertical clips ready to post on social media.",
    },
    image: "/Dark/01_dark.png",
    imagesByTheme: clipesImagesByTheme,
    href: "/axisclipes",
    transitionName: "axis-clipes-cover",
  },
  {
    title: "ASTOCK",
    category: { "pt-BR": "Gestão de estoque", en: "Stock management" },
    description: {
      "pt-BR": "Sistema de estoque para controlar produtos, entradas e validades sem depender de planilha.",
      en: "A stock system to track products, receipts, and expiry dates without spreadsheets.",
    },
    fullDescription: {
      "pt-BR": "Sistema de estoque para pequenos e médios negócios. Cadastro de produtos com código de barras, entrada de mercadorias, controle de lotes e validades e inventário físico, sem depender de planilha.",
      en: "Stock management for small and mid-sized businesses. Barcode product records, goods receipts, batch and expiry tracking, and physical inventory counts, with no spreadsheets involved.",
    },
    image: softwareScreenshots.astock[0].src,
    href: "/astock",
    transitionName: "astock-cover",
  },
];
