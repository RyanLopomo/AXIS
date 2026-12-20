import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { Pool } from 'pg';
import { createHash } from 'node:crypto';

const fixture=JSON.parse(readFileSync('../.cache/axis-commerce-recovery-20261204/e2e-fixture.json','utf8'));
async function enter(page:Page){
  // Synthetic credentials exist only in this isolated local schema.
  await page.goto('/admin');await expect(page.getByRole('heading',{name:'Acesso administrativo'})).toBeVisible();
  await page.getByLabel('E-mail',{exact:true}).fill(fixture.email);await page.getByLabel('Senha',{exact:true}).fill(fixture.password);
  await expect(page.locator('input[name="code"]')).toHaveCount(0);await page.getByRole('button',{name:'Entrar no painel'}).click();
  await expect(page.getByRole('heading',{name:'Visão geral',exact:true})).toBeVisible();
}
test.describe.configure({mode:'serial'});
test('unauthenticated admin and APIs remain private',async({page,request})=>{
  await page.goto('/admin');await expect(page.getByRole('heading',{name:'Acesso administrativo'})).toBeVisible();
  for(const path of ['dashboard','products','settings','orders','payments','media','audit']){const response=await request.get('/api/admin/'+path);expect(response.status()).toBe(401);expect(response.headers()['cache-control']).toContain('no-store');}
  await page.screenshot({path:'docs/evidence/admin-login.png',fullPage:true});
});
test('owner manages draft publication, media errors, settings and sessions',async({page,request})=>{
  test.setTimeout(90000);
  await enter(page);await expect(page.getByText('Nenhum registro neste período.').first()).toBeVisible();await page.screenshot({path:'docs/evidence/admin-dashboard.png',fullPage:true});
  const violations=(await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()).violations;expect(violations).toEqual([]);
  await page.getByRole('button',{name:'Produtos',exact:true}).click();await expect(page.getByRole('heading',{name:'ASTOCK',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Adicionar produto'}).click();await page.getByLabel('Nome',{exact:true}).fill('Produto sintético de teste');await page.getByLabel('Slug (endereço)').fill('produto-sintetico');
  await page.getByLabel('Descrição curta · pt-BR').fill('Descrição pública de teste.');await page.getByLabel('Descrição completa · pt-BR').fill('Conteúdo sintético. <script>alert(1)</script>');
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByRole('status')).toContainText('Rascunho salvo.');
  expect((await request.get('/produtos/produto-sintetico')).status()).toBe(404);
  await page.getByRole('button',{name:'Prévia',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('<script>alert(1)</script>');await page.getByRole('button',{name:'Fechar prévia'}).click();
  await page.getByRole('button',{name:'Publicar produto',exact:true}).click();await expect(page.getByRole('status')).toContainText('Produto publicado.');
  expect((await request.get('/produtos/produto-sintetico')).status()).toBe(200);
  await page.getByLabel('Nome',{exact:true}).fill('Rascunho preservado após expiração');
  const session=(await page.context().cookies()).find(cookie=>cookie.name==='axis_session')!;
  const pool=new Pool({connectionString:fixture.databaseUrl});
  await pool.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1",[createHash('sha256').update(session.value).digest('hex')]);await pool.end();
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByRole('heading',{name:'Renovar sessão'})).toBeVisible();
  const renewal=page.getByRole('dialog');await renewal.getByLabel('E-mail',{exact:true}).fill(fixture.email);await renewal.getByLabel('Senha',{exact:true}).fill(fixture.password);await expect(renewal.locator('input[name="code"]')).toHaveCount(0);await renewal.getByRole('button',{name:'Entrar no painel'}).click();
  await expect(renewal).not.toBeVisible();await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Rascunho preservado após expiração');
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByRole('status')).toContainText('Rascunho salvo.');
  await page.getByRole('button',{name:'Voltar aos produtos'}).click();await page.screenshot({path:'docs/evidence/admin-products.png',fullPage:true});
  const original=page.locator('.product-list li').filter({has:page.getByRole('heading',{name:'ASTOCK',exact:true})});
  await original.getByRole('button',{name:'Editar',exact:true}).click();await page.getByRole('button',{name:'Despublicar',exact:true}).click();await expect(original.getByText('Rascunho',{exact:true})).toBeVisible();expect((await request.get('/astock')).status()).toBe(404);
  await original.getByRole('button',{name:'Editar',exact:true}).click();await page.getByRole('button',{name:'Publicar produto',exact:true}).click();await expect(page.getByRole('status')).toContainText('Produto publicado.');await page.getByRole('button',{name:'Voltar aos produtos'}).click();expect((await request.get('/astock')).status()).toBe(200);
  await page.getByRole('button',{name:'Biblioteca',exact:true}).click();await expect(page.getByText('Configure o bucket privado R2')).toBeVisible();await expect(page.getByRole('button',{name:'Validar e enviar arquivos'})).toBeDisabled();
  await page.getByRole('button',{name:'Conteúdo',exact:true}).click();await page.getByLabel('Aviso principal',{exact:true}).fill('Aviso sintético para teste de publicação.');await page.getByRole('button',{name:'Publicar alterações'}).click();await expect(page.getByRole('status')).toContainText('Configuração publicada.');
  const publicPage=await page.context().newPage();await publicPage.goto('/');await expect(publicPage.getByText('Aviso sintético para teste de publicação.')).toBeAttached();await publicPage.close();
  await page.getByRole('button',{name:'Pagamentos',exact:true}).click();await expect(page.getByText('Configuração pendente').first()).toBeVisible();await page.screenshot({path:'docs/evidence/admin-payments.png',fullPage:true});
  await page.getByRole('button',{name:'Pedidos',exact:true}).click();await expect(page.getByText('Nenhum pedido encontrado.')).toBeVisible();
  for(const width of [320,375,390,768,1024,1366,1920,2560]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);}
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'docs/evidence/admin-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Alternar tema'}).click();await expect(page.locator('.admin-frame')).toHaveAttribute('data-admin-theme','light');
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()).violations).toEqual([]);
  await page.getByRole('button',{name:'Segurança',exact:true}).click();await expect(page.locator('input[name="code"]')).toHaveCount(0);await page.getByLabel('Senha',{exact:true}).fill(fixture.password);await page.getByRole('button',{name:'Confirmar identidade'}).click();await expect(page.getByRole('status')).toContainText('Identidade confirmada.');
  await page.getByRole('button',{name:'Sair',exact:true}).click();await expect(page.getByRole('heading',{name:'Acesso administrativo'})).toBeVisible();
});
test('public purchase, recovery and unavailable services fail safely',async({page,request})=>{
  await page.goto('/produtos/produto-sintetico');await expect(page.getByRole('heading',{name:'Produto sintético de teste'})).toBeVisible();await expect(page.getByText('<script>alert(1)</script>',{exact:false})).toBeVisible();
  await page.goto('/recuperar');await page.getByLabel('E-mail da compra').fill('synthetic@example.invalid');await page.getByRole('button',{name:'Enviar link de recuperação'}).click();await expect(page.getByRole('status')).toContainText('ainda não configurada');
  const response=await request.post('/api/checkout',{headers:{Origin:'http://127.0.0.1:3418'},data:{productId:'00000000-0000-4000-a000-000000000000',email:'synthetic@example.invalid',provider:'stripe',price:1,idempotencyKey:'00000000-0000-4000-a000-000000000001'}});expect(response.status()).toBe(400);
  expect((await request.get('/api/maintenance')).status()).toBe(401);
  await page.screenshot({path:'docs/evidence/recovery-unconfigured.png',fullPage:true});
});
