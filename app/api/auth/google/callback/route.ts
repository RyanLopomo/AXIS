import { finishGoogleLogin } from '../../../../../src/server/customers';

export const runtime = 'nodejs';

// Volta do Google: confere o login, cria a sessão e resgata o prêmio pendente.
export async function GET(request: Request) {
  try {
    const { next, prize, cookies } = await finishGoogleLogin(request);
    const headers = new Headers({ Location: new URL(`${next}?login=ok&premio=${prize}`, request.url).toString(), 'Cache-Control': 'no-store' });
    for (const value of cookies) headers.append('Set-Cookie', value);
    return new Response(null, { status: 302, headers });
  } catch {
    console.error('axis.customer.login_failed');
    return Response.redirect(new URL('/?login=erro', request.url), 302);
  }
}
