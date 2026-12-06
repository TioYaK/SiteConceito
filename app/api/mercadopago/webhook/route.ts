import { NextResponse } from 'next/server';
import { getDb, mutateDb } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  return handleWebhook(request);
}

export async function POST(request: Request) {
  return handleWebhook(request);
}

async function handleWebhook(request: Request) {
  try {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    let paymentId = searchParams.get('data.id') || searchParams.get('id');

    if (!paymentId && request.method === 'POST') {
      try {
        const body = await request.json();
        paymentId = body.data?.id || body.id;
      } catch (_) {}
    }

    if (!paymentId) {
      return NextResponse.json({ ok: true, message: 'Nenhum paymentId recebido' });
    }

    const dbSnapshot = await getDb();
    const token = dbSnapshot.configuracoes.mercadoPagoAccessToken || process.env.MERCADO_PAGO_ACCESS_TOKEN;

    if (!token) {
      return NextResponse.json({ ok: false, error: 'Token Mercado Pago não configurado' }, { status: 400 });
    }

    const resMp = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: {
        'Authorization': `Bearer ${token.trim()}`
      }
    });

    if (!resMp.ok) {
      console.warn(`Webhook MP: Pagamento ${paymentId} não encontrado ou token inválido`);
      return NextResponse.json({ ok: true });
    }

    const payment = await resMp.json();
    const status = payment.status;
    const externalRef = payment.external_reference;
    const valorPago = payment.transaction_amount || 0;
    const metodoPagamento = payment.payment_method_id || 'cartao';

    console.log(`🔔 Webhook Mercado Pago: Pagamento ${paymentId} status: ${status}, ref: ${externalRef}, valor: R$ ${valorPago}`);

    if (status === 'approved' && externalRef) {
      await mutateDb((db) => {
        let alterado = false;
        const hojeStr = new Date().toISOString().split('T')[0];

        if (externalRef.startsWith('ag-')) {
          const ag = (db.agendamentos || []).find(a => a.id === externalRef);
          if (ag && (!ag.sinalPago || ag.status === 'aguardando_sinal')) {
            ag.sinalPago = true;
            ag.status = 'confirmado';
            alterado = true;

            if (!db.caixa) db.caixa = [];
            db.caixa.unshift({
              id: `cx-${Date.now()}`,
              tipo: 'entrada',
              descricao: `Sinal Confirmado (Mercado Pago) - ${ag.servicoNome} (${ag.clienteNome})`,
              valor: ag.valorSinal,
              categoria: 'sinal_pix',
              formaPagamento: metodoPagamento.includes('pix') ? 'pix' : 'cartao_credito',
              data: hojeStr,
              agendamentoId: ag.id
            });
          }
        }

        if (externalRef.startsWith('ped-')) {
          const ped = (db.pedidos || []).find(p => p.id === externalRef);
          if (ped && (!ped.pago || ped.status === 'aguardando_pix')) {
            ped.pago = true;
            ped.status = 'preparando';
            alterado = true;

            if (!db.caixa) db.caixa = [];
            db.caixa.unshift({
              id: `cx-${Date.now()}`,
              tipo: 'entrada',
              descricao: `Venda de Produtos (Mercado Pago) - Pedido #${ped.id.slice(-4)} (${ped.clienteNome})`,
              valor: ped.valorTotal,
              categoria: 'produto',
              formaPagamento: metodoPagamento.includes('pix') ? 'pix' : 'cartao_credito',
              data: hojeStr
            });
          }
        }

        return { result: alterado, changed: alterado };
      });
    }

    return NextResponse.json({ ok: true, status });
  } catch (err: any) {
    console.error('Erro no processamento do Webhook Mercado Pago:', err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
