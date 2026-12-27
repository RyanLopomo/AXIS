-- Correções da auditoria de SEO de 27/12/2026 em bancos já importados.
-- Só altera valores ainda iguais aos do conteúdo inicial antigo; textos editados
-- no painel são preservados.
UPDATE site_settings SET
  draft=CASE WHEN draft->>'seoTitle'='AXIS' THEN jsonb_set(draft,'{seoTitle}','"AXIS | Sites, sistemas e aplicativos em Jundiaí"') ELSE draft END,
  published=CASE WHEN published->>'seoTitle'='AXIS' THEN jsonb_set(published,'{seoTitle}','"AXIS | Sites, sistemas e aplicativos em Jundiaí"') ELSE published END,
  revision=revision+1,updated_at=now()
WHERE key='content' AND 'AXIS' IN (draft->>'seoTitle',published->>'seoTitle');

UPDATE site_settings SET
  draft=CASE WHEN draft->>'seoDescription'='Experiências digitais premium para marcas modernas.' THEN jsonb_set(draft,'{seoDescription}','"Criação de sites, sistemas sob medida, aplicativos e soluções com inteligência artificial em Jundiaí e região. Orçamento grátis, com prazo e valor definidos."') ELSE draft END,
  published=CASE WHEN published->>'seoDescription'='Experiências digitais premium para marcas modernas.' THEN jsonb_set(published,'{seoDescription}','"Criação de sites, sistemas sob medida, aplicativos e soluções com inteligência artificial em Jundiaí e região. Orçamento grátis, com prazo e valor definidos."') ELSE published END,
  revision=revision+1,updated_at=now()
WHERE key='content' AND 'Experiências digitais premium para marcas modernas.' IN (draft->>'seoDescription',published->>'seoDescription');

-- O endereço gerado para "CrisOn Imóveis" tinha perdido o "ó".
UPDATE products SET slug='crison-imoveis',
  data=jsonb_set(data,'{slug}','"crison-imoveis"'),
  published_data=CASE WHEN published_data IS NULL THEN NULL ELSE jsonb_set(published_data,'{slug}','"crison-imoveis"') END,
  revision=revision+1,updated_at=now()
WHERE slug='crison-im-veis' AND NOT EXISTS (SELECT 1 FROM products WHERE slug='crison-imoveis');
