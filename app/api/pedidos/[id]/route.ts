import { NextResponse } from 'next/server';
import { mutateDb, TransacaoCaixa } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = params;
    const body = await request.json();

    const updated = await mutateDb((db) => {
      if (!db.pedidos) db.pedidos = [];
      const index = db.pedidos.findIndex(p => p.id === id);
      if (index === -1) return { result: null, changed: false };

      const pedido = db.pedidos[index];

      if (body.action === 'confirmar_pix' && !pedido.pago) {
        pedido.pago = true;
        pedido.status = 'preparando';

        const transacao: TransacaoCaixa = {
          id: `tx-${Date.now()}`,
          tipo: 'entrada',
          descricao: `Venda WhatsApp PIX (${pedido.itens.map(i => i.nome).join(', ')}) - ${pedido.clienteNome}`,
          valor: pedido.valorTotal,
          categoria: 'produto',
          formaPagamento: 'pix',
          data: new Date().toISOString()
        };
        db.caixa.push(transacao);
      } else if (body.status) {
        pedido.status = body.status;
        if (body.rastreio) pedido.rastreio = body.rastreio;
      } else {
        Object.assign(pedido, body);
      }

      return { result: pedido };
    });

    if (!updated) {
      return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao atualizar pedido' }, { status: 500 });
  }
}
