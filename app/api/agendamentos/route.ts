import { NextResponse } from 'next/server';
import { getDb, mutateDb, Agendamento, TransacaoCaixa } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';
import { gerarPixCopiaECola, verificarConflitoHorario } from '@/lib/studioUtils';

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
    if (!body?.data || !body?.horario) {
      return NextResponse.json({ error: 'Informe data e horário do atendimento.' }, { status: 400 });
    }

    const outcome = await mutateDb<{
      conflict: boolean;
      error?: string;
      sugestoes?: string[];
      item?: Agendamento;
    }>((db) => {
      const servico = db.servicos.find(s => s.id === body.servicoId);
      const duracao = servico ? servico.duracaoMinutos : Number(body.duracaoMinutos || 60);
      const valorTotal = servico ? servico.precoTotal : Number(body.valorTotal || 0);
      const valorSinal = servico ? servico.valorSinal : Number(body.valorSinal || 30);

      if (!body.forcarSobreposicao) {
        const check = verificarConflitoHorario(
          db.agendamentos,
          body.data,
          body.horario,
          duracao,
          undefined,
          db.configuracoes.horarioAbertura,
          db.configuracoes.horarioFechamento
        );
        if (check.conflito && check.agendamento) {
          return {
            changed: false,
            result: {
              conflict: true,
              error: `Horário indisponível: ${check.agendamento.clienteNome} já está agendada das ${check.agendamento.horario} às ${check.fimExistente} (${check.agendamento.servicoNome}).`,
              sugestoes: check.sugestoes
            }
          };
        }
      }

      const pixCode = gerarPixCopiaECola(
        db.configuracoes.chavePix,
        db.configuracoes.nomeEmpresa,
        db.configuracoes.endereco?.cidade || 'Dourados',
        valorSinal
      );

      const item: Agendamento = {
        id: `ag-${Date.now()}`,
        clienteNome: String(body.clienteNome).trim(),
        clienteTelefone: body.clienteTelefone || '',
        servicoId: body.servicoId || 'custom',
        servicoNome: servico ? servico.nome : (body.servicoNome || 'Atendimento'),
        data: body.data,
        horario: body.horario,
        duracaoMinutos: duracao,
        valorTotal,
        valorSinal,
        sinalPago: body.sinalPago || false,
        status: body.sinalPago ? 'confirmado' : 'aguardando_sinal',
        pixCodigo: pixCode,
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

      return { result: { conflict: false, item } };
    });

    if (outcome.conflict) {
      return NextResponse.json(
        { error: outcome.error, sugestoes: outcome.sugestoes },
        { status: 409 }
      );
    }

    return NextResponse.json(outcome.item, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao criar agendamento' }, { status: 500 });
  }
}
