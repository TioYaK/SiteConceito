import { NextResponse } from 'next/server';
import { mutateDb, TransacaoCaixa, Agendamento } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';
import { verificarConflitoHorario } from '@/lib/studioUtils';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface PatchAgendamentoOutcome {
  notFound?: boolean;
  deleted?: boolean;
  conflict?: boolean;
  error?: string;
  sugestoes?: string[];
  agendamento?: Agendamento;
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = params;
    const body = await request.json();

    const outcome = await mutateDb<PatchAgendamentoOutcome>((db) => {
      const index = db.agendamentos.findIndex(a => a.id === id);
      if (index === -1) return { result: { notFound: true }, changed: false };

      if (body.action === 'excluir') {
        db.agendamentos.splice(index, 1);
        return { result: { deleted: true } };
      }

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
      } else if (body.action === 'remarcar') {
        const novaData = body.data || agendamento.data;
        const novoHorario = body.horario || agendamento.horario;
        const duracao = agendamento.duracaoMinutos || 60;

        if (!body.forcarSobreposicao) {
          const check = verificarConflitoHorario(
            db.agendamentos,
            novaData,
            novoHorario,
            duracao,
            agendamento.id,
            db.configuracoes.horarioAbertura,
            db.configuracoes.horarioFechamento
          );
          if (check.conflito && check.agendamento) {
            return {
              changed: false,
              result: {
                conflict: true,
                error: `Horário indisponível: ${check.agendamento.clienteNome} já está agendada das ${check.agendamento.horario} às ${check.fimExistente}.`,
                sugestoes: check.sugestoes
              }
            };
          }
        }

        agendamento.data = novaData;
        agendamento.horario = novoHorario;
        if (body.observacoes !== undefined) agendamento.observacoes = body.observacoes;
      } else {
        Object.assign(agendamento, body);
      }

      return { result: { agendamento } };
    });

    if ((outcome as any).notFound) {
      return NextResponse.json({ error: 'Agendamento não encontrado' }, { status: 404 });
    }
    if ((outcome as any).conflict) {
      return NextResponse.json(
        { error: (outcome as any).error, sugestoes: (outcome as any).sugestoes },
        { status: 409 }
      );
    }
    if ((outcome as any).deleted) {
      return NextResponse.json({ sucesso: true });
    }
    return NextResponse.json((outcome as any).agendamento);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao atualizar agendamento' }, { status: 500 });
  }
}
