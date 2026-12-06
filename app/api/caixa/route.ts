import { NextResponse } from 'next/server';
import { getDb, mutateDb, TransacaoCaixa } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();

  const totalEntradas = db.caixa
    .filter(t => t.tipo === 'entrada')
    .reduce((acc, curr) => acc + curr.valor, 0);

  const totalSaidas = db.caixa
    .filter(t => t.tipo === 'saida')
    .reduce((acc, curr) => acc + curr.valor, 0);

  const saldoLiquido = totalEntradas - totalSaidas;

  return NextResponse.json(
    {
      transacoes: db.caixa.slice().reverse(),
      resumo: {
        totalEntradas,
        totalSaidas,
        saldoLiquido
      }
    },
    { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
  );
}

export async function POST(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const valorNum = Number(body?.valor);
    if (!body?.descricao || !String(body.descricao).trim() || Number.isNaN(valorNum)) {
      return NextResponse.json({ error: 'Informe descrição e valor válidos.' }, { status: 400 });
    }

    const novaTransacao: TransacaoCaixa = {
      id: `tx-${Date.now()}`,
      tipo: body.tipo,
      descricao: String(body.descricao).trim(),
      valor: valorNum,
      categoria: body.categoria || (body.tipo === 'entrada' ? 'servico_balcao' : 'custo_insumos'),
      formaPagamento: body.formaPagamento || 'pix',
      data: new Date().toISOString()
    };

    await mutateDb((db) => {
      db.caixa.push(novaTransacao);
      return { result: novaTransacao };
    });

    return NextResponse.json(novaTransacao, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao registrar movimentação de caixa' }, { status: 500 });
  }
}
