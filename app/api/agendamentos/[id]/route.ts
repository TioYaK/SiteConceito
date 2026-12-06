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
      const index = db.agendamentos.findIndex(a => a.id === id);
      if (index === -1) return { result: null, changed: false };

      const agendamento = db.agendamentos[index];

      if (body.action === 'confirmar_sinal' && !agendamento.sinalPago) {
        agendamento.sinalPago = true;
        agendamento.status = 'confirmado';

        const transacao: TransacaoCaixa = {
          id: `tx-${Date.now()}`,
          tipo: 'entrada',
          descricao: `Sinal PIX recebido - ${agendamento.clienteNome} (${agendamento.servicoNome})`,
          valor: agendamento.valorSinal,
          categoria: 'sinal_pix',
          formaPagamento: 'pix',
          data: new Date().toISOString(),
          agendamentoId: agendamento.id
        };
        db.caixa.push(transacao);
      } else if (body.action === 'concluir_atendimento') {
        agendamento.status = 'concluido';
        const valorRestante = Math.max(0, agendamento.valorTotal - (agendamento.sinalPago ? agendamento.valorSinal : 0));

        if (valorRestante > 0) {
          const transacao: TransacaoCaixa = {
            id: `tx-${Date.now()}`,
            tipo: 'entrada',
            descricao: `Restante no balcão - ${agendamento.clienteNome} (${agendamento.servicoNome})`,
            valor: valorRestante,
            categoria: 'servico_balcao',
            formaPagamento: body.formaPagamentoRestante || 'pix',
            data: new Date().toISOString(),
            agendamentoId: agendamento.id
          };
          db.caixa.push(transacao);
        }
      } else if (body.action === 'cancelar') {
        agendamento.status = 'cancelado';
        agendamento.observacoes = (agendamento.observacoes ? agendamento.observacoes + ' | ' : '') + 'Agendamento cancelado.';
      } else {
        Object.assign(agendamento, body);
      }

      return { result: agendamento };
    });

    if (!updated) {
      return NextResponse.json({ error: 'Agendamento não encontrado' }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao atualizar agendamento' }, { status: 500 });
  }
}
