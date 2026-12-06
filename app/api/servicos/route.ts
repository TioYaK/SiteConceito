import { NextResponse } from 'next/server';
import { getDb, mutateDb, Servico } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(db.servicos, {
    headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
  });
}

export async function POST(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    if (body.action === 'excluir' && body.id) {
      await mutateDb((db) => {
        db.servicos = db.servicos.filter(s => s.id !== body.id);
        return { result: true };
      });
      return NextResponse.json({ sucesso: true, mensagem: 'Serviço excluído' });
    }

    if ((body.action === 'editar' || body.id) && body.action !== 'novo') {
      const updated = await mutateDb((db) => {
        const index = db.servicos.findIndex(s => s.id === body.id);
        if (index === -1) return { result: null, changed: false };
        db.servicos[index] = {
          ...db.servicos[index],
          nome: body.nome ?? db.servicos[index].nome,
          descricao: body.descricao ?? db.servicos[index].descricao,
          duracaoMinutos: body.duracaoMinutos !== undefined ? Number(body.duracaoMinutos) : db.servicos[index].duracaoMinutos,
          precoTotal: body.precoTotal !== undefined ? Number(body.precoTotal) : db.servicos[index].precoTotal,
          valorSinal: body.valorSinal !== undefined ? Number(body.valorSinal) : db.servicos[index].valorSinal,
          categoria: body.categoria ?? db.servicos[index].categoria,
          ativo: body.ativo !== undefined ? body.ativo : db.servicos[index].ativo,
          imagemUrl: body.imagemUrl !== undefined ? body.imagemUrl : db.servicos[index].imagemUrl
        };
        return { result: db.servicos[index] };
      });
      if (updated) return NextResponse.json(updated);
    }

    if (!body?.nome || !String(body.nome).trim()) {
      return NextResponse.json({ error: 'Informe o nome do procedimento.' }, { status: 400 });
    }

    const novoServico: Servico = {
      id: `srv-${Date.now()}`,
      nome: String(body.nome).trim(),
      descricao: body.descricao || '',
      duracaoMinutos: Number(body.duracaoMinutos || 60),
      precoTotal: Number(body.precoTotal || 0),
      valorSinal: Number(body.valorSinal || 0),
      categoria: body.categoria || 'Geral',
      ativo: body.ativo !== false,
      imagemUrl: body.imagemUrl || ''
    };

    await mutateDb((db) => {
      db.servicos.push(novoServico);
      return { result: novoServico };
    });

    return NextResponse.json(novoServico, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao gerenciar serviços' }, { status: 500 });
  }
}
