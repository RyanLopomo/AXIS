import { endpoint, originCheck, respond } from '../../../src/server/security';
import { claimCookie, demoMode, gameCookie, gameState, play, playerCookie } from '../../../src/server/game';
import { activeDiscount, currentCustomer } from '../../../src/server/customers';

export const runtime = 'nodejs';

// Estado público do jogo: ligado, já jogou neste aparelho e prêmios possíveis (sem as chances).
export async function GET(request: Request) {
  return endpoint(async () => {
    const { newPlayer, ...state } = await gameState(request);
    const customer = await currentCustomer(request);
    const discount = customer ? await activeDiscount(customer.id) : null;
    const response = respond({ ...state, customer: customer ? { email: customer.email } : null, discount });
    // O token vai só no cookie HttpOnly, nunca no corpo.
    if (newPlayer) response.headers.append('Set-Cookie', gameCookie(playerCookie, newPlayer, 60 * 60 * 24 * 365));
    return response;
  });
}

// Uma jogada. O resultado é decidido aqui; o navegador só anima.
export async function POST(request: Request) {
  return endpoint(async () => {
    // A demonstração local não grava nada; o modo real exige a origem do próprio site.
    if (!demoMode()) originCheck(request);
    const { outcome, player, claim } = await play(request);
    const response = respond(outcome);
    if (player) response.headers.append('Set-Cookie', gameCookie(playerCookie, player, 60 * 60 * 24 * 365));
    if (claim) response.headers.append('Set-Cookie', gameCookie(claimCookie, claim.token, claim.maxAge));
    return response;
  });
}
