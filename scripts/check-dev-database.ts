import { loadEnvConfig } from '@next/env';
import { Client } from 'pg';

class DevDatabaseError extends Error {}

async function main() {
  // Match next dev's .env file precedence, including development overrides.
  loadEnvConfig(process.cwd(), true);
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.log('[AXIS] DATABASE_URL ausente; usando o conteúdo estático do site.');
    return;
  }

  let url: URL;
  try {
    url = new URL(connectionString);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new DevDatabaseError('DATABASE_URL inválida. Confira a configuração privada do ambiente.');
  }

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 4000,
    query_timeout: 4000,
    statement_timeout: 4000,
    application_name: 'axis-site-dev-check',
  });
  try {
    await client.connect();
    // Check the published catalog's schema and permissions without reading its data.
    await client.query('SELECT id, published_data, archived_at, position FROM products LIMIT 0');
    await client.query('SELECT key, published FROM site_settings LIMIT 0');
    console.log('[AXIS] PostgreSQL e catálogo publicado disponíveis.');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === '42P01' || code === '42703') {
      throw new DevDatabaseError('O catálogo do banco precisa de migrations. Confira o banco de destino e docs/DEPLOYMENT.md antes de executar db:migrate.');
    }
    if (['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === '55432' &&
        url.pathname === '/axis_site' && ['ECONNREFUSED', 'ETIMEDOUT'].includes(code || '')) {
      throw new DevDatabaseError('PostgreSQL local indisponível. Abra o Docker Desktop, aguarde a inicialização e execute "docker start axis-site-commerce-dev". Aguarde o banco ficar pronto e repita "npm.cmd run dev".');
    }
    throw new DevDatabaseError('Não foi possível acessar o catálogo PostgreSQL. Confira o serviço, DATABASE_URL e as permissões do banco antes de repetir npm.cmd run dev.');
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((error: unknown) => {
  // Raw driver errors can include credentials or private connection details.
  console.error('[AXIS] ' + (error instanceof DevDatabaseError ? error.message : 'Falha na verificação do banco. Confira a configuração privada do ambiente.'));
  process.exitCode = 1;
});
