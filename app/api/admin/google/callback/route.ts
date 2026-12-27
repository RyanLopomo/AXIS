import { clearOauthCookie, finishAdminGoogle } from '../../../../../src/server/admin-google';
import { sessionCookie } from '../../../../../src/server/auth';
import { HttpError, privateHeaders } from '../../../../../src/server/security';

export const runtime = 'nodejs';

// Retorno do Google para o painel. O motivo de uma falha vai como código curto;
// a tela de login traduz para uma mensagem.
export async function GET(request: Request) {
  const headers = new Headers(privateHeaders);
  headers.append('Set-Cookie', clearOauthCookie());
  let target = '/admin';
  try {
    headers.append('Set-Cookie', sessionCookie(await finishAdminGoogle(request)));
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 0;
    const reason = new URL(request.url).searchParams.get('error') ? 'cancelado'
      : status === 403 ? 'recusado' : status === 429 ? 'limite' : status === 400 ? 'expirado' : 'erro';
    if (reason === 'erro') console.error('axis.admin.google_failed');
    target = '/admin?google=' + reason;
  }
  headers.set('Location', new URL(target, process.env.SITE_URL || request.url).toString());
  return new Response(null, { status: 302, headers });
}
