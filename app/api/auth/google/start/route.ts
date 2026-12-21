import { startGoogleLogin, safeNext } from '../../../../../src/server/customers';

export const runtime = 'nodejs';

// Abre a tela de login do Google. Sem configuração, volta para a página com aviso.
export async function GET(request: Request) {
  try {
    const { url, cookie } = startGoogleLogin(request);
    return new Response(null, { status: 302, headers: { Location: url, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } });
  } catch {
    const next = safeNext(new URL(request.url).searchParams.get('next'));
    return Response.redirect(new URL(next + '?login=indisponivel', request.url), 302);
  }
}
