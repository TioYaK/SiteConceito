import { NextResponse } from 'next/server';
import { getDb, mutateDb, Agendamento, TransacaoCaixa } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(db.agendamentos, {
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

    const novoAgendamento = await mutateDb((db) => {
      const servico = db.servicos.find(s => s.id === body.servicoId);
      const valorTotal = servico ? servico.precoTotal : Number(body.valorTotal || 0);
      const valorSinal = servico ? servico.valorSinal : Number(body.valorSinal || 30);

      const item: Agendamento = {
        id: `ag-${Date.now()}`,
        clienteNome: String(body.clienteNome).trim(),
        clienteTelefone: body.clienteTelefone || '',
        servicoId: body.servicoId || 'custom',
        servicoNome: servico ? servico.nome : (body.servicoNome || 'Atendimento'),
        data: body.data,
        horario: body.horario,
        duracaoMinutos: servico ? servico.duracaoMinutos : 60,
        valorTotal,
        valorSinal,
        sinalPago: body.sinalPago || false,
        status: body.sinalPago ? 'confirmado' : 'aguardando_sinal',
        pixCodigo: `00020126360014BR.GOV.BCB.PIX0111${db.configuracoes.chavePix}5204000053039865405${valorSinal.toFixed(2)}5802BR5925${db.configuracoes.nomeEmpresa.substring(0, 25)}6009CIDADE62070503***6304${Math.floor(1000 + Math.random() * 9000)}`,
        criadoVia: body.criadoVia || 'manual',
        observacoes: body.observacoes || '',
        createdAt: new Date().toISOString()
      };

      db.agendamentos.push(item);

      if (item.sinalPago) {
        const transacao: TransacaoCaixa = {
          id: `tx-${Date.now()}`,
          tipo: 'entrada',
          descricao: `Sinal recebido - ${item.clienteNome} (${item.servicoNome})`,
          valor: item.valorSinal,
          categoria: 'sinal_pix',
          formaPagamento: 'pix',
          data: new Date().toISOString(),
          agendamentoId: item.id
        };
        db.caixa.push(transacao);
      }

      return { result: item };
    });

    return NextResponse.json(novoAgendamento, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao criar agendamento' }, { status: 500 });
  }
}
