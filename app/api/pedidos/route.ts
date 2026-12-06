import { NextResponse } from 'next/server';
import { getDb, mutateDb, Pedido, TransacaoCaixa } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';
import { gerarPixCopiaECola } from '@/lib/studioUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(db.pedidos || [], {
    headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
  });
}

export async function POST(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    if (!body?.clienteNome || !String(body.clienteNome).trim()) {
      return NextResponse.json({ error: 'Informe o nome da cliente.' }, { status: 400 });
    }

    const novoPedido = await mutateDb((db) => {
      if (!db.pedidos) db.pedidos = [];

      const valorItens = Number(body.valorItens || 0);
      const valorFrete = Number(body.valorFrete || 0);
      const valorTotal = valorItens + valorFrete;

      const pixCode = gerarPixCopiaECola(
        db.configuracoes.chavePix,
        db.configuracoes.nomeEmpresa,
        db.configuracoes.endereco?.cidade || 'Dourados',
        valorTotal
      );

      const pedido: Pedido = {
        id: `ped-${Date.now()}`,
        clienteNome: String(body.clienteNome).trim(),
        clienteTelefone: body.clienteTelefone || '',
        itens: body.itens || [],
        tipoEntrega: body.tipoEntrega || 'retirada',
        endereco: body.endereco || '',
        bairro: body.bairro || '',
        cidade: body.cidade || '',
        cep: body.cep || '',
        valorItens,
        valorFrete,
        valorTotal,
        status: body.pago ? 'preparando' : 'aguardando_pix',
        pixCodigo: pixCode,
        pago: body.pago || false,
        createdAt: new Date().toISOString()
      };

      if (Array.isArray(pedido.itens)) {
        pedido.itens.forEach(item => {
          const prod = db.estoque.find(e => e.id === item.produtoId);
          if (prod) {
            prod.quantidade = Math.max(0, prod.quantidade - item.quantidade);
          }
        });
      }

      if (pedido.pago) {
        const transacao: TransacaoCaixa = {
          id: `tx-${Date.now()}`,
          tipo: 'entrada',
          descricao: `Venda de Produtos (${pedido.itens.map(i => i.nome).join(', ')}) - ${pedido.clienteNome}`,
          valor: pedido.valorTotal,
          categoria: 'produto',
          formaPagamento: 'pix',
          data: new Date().toISOString()
        };
        db.caixa.push(transacao);
      }

      db.pedidos.unshift(pedido);
      return { result: pedido };
    });

    return NextResponse.json(novoPedido, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao criar pedido' }, { status: 500 });
  }
}
