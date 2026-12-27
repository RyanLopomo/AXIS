import { NextResponse, type NextRequest } from 'next/server';

// Só na máquina local: SITE_URL em 127.0.0.1 aberta como "localhost" é outra origem para
// o navegador, e login e jogo seriam recusados. Leva para o endereço configurado.
// Usa Refresh porque o Next troca 127.0.0.1 por localhost no Location (laço infinito).
function localAddress(request:NextRequest){
  if(!process.env.SITE_URL)return null;
  const site=new URL(process.env.SITE_URL);
  if(site.hostname!=='127.0.0.1'||request.headers.get('host')!=='localhost:'+site.port)return null;
  site.pathname=request.nextUrl.pathname;site.search=request.nextUrl.search;return site;
}
export function proxy(request:NextRequest){
  const local=localAddress(request);if(local)return new NextResponse(null,{headers:{Refresh:'0;url='+local.href,'Cache-Control':'no-store'}});
  const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
  const csp=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV==='development'?" 'unsafe-eval'":''}`,
    "style-src 'self' 'unsafe-inline'","img-src 'self' data: blob: https:","font-src 'self'","media-src 'self' blob: https:",
    "connect-src 'self'","object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'",
    ...(process.env.SITE_URL?.startsWith('https:')?['upgrade-insecure-requests']:[])].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',csp);
  const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',csp);return response;
}
export const config={matcher:['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)']};
