import { endpoint, HttpError, originCheck, respond } from '../../../../src/server/security';
import { transaction } from '../../../../src/server/db';
import { claimPrize, clearCookie, currentCustomer } from '../../../../src/server/customers';
import { claimCookie, claimToken } from '../../../../src/server/game';

export const runtime = 'nodejs';

// Cliente já conectado: guarda o prêmio na conta sem passar pelo Google de novo.
export async function POST(request: Request) {
  return endpoint(async () => {
    originCheck(request);
    const customer = await currentCustomer(request);
    if (!customer) throw new HttpError(401, 'Entre com Google para resgatar.');
    const prize = claimToken(request);
    if (!prize) throw new HttpError(404, 'Nenhum prêmio pendente neste aparelho.');
    const outcome = await transaction((client) => claimPrize(client, customer.id, prize));
    const response = respond({ outcome });
    response.headers.append('Set-Cookie', clearCookie(claimCookie));
    return response;
  });
}
