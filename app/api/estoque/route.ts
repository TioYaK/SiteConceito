import { NextResponse } from 'next/server';
import { getDb, mutateDb, ItemEstoque } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(db.estoque, {
    headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
  });
}

export async function POST(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    if (body.action === 'ajustar_quantidade' && body.id) {
      const updated = await mutateDb((db) => {
        const item = db.estoque.find(e => e.id === body.id);
        if (!item) return { result: null, changed: false };
        item.quantidade = Math.max(0, item.quantidade + Number(body.delta || 0));
        return { result: item };
      });
      if (!updated) return NextResponse.json({ error: 'Item não encontrado' }, { status: 404 });
      return NextResponse.json(updated);
    }

    if (body.action === 'excluir' && body.id) {
      await mutateDb((db) => {
        db.estoque = db.estoque.filter(e => e.id !== body.id);
        return { result: true };
      });
      return NextResponse.json({ sucesso: true, mensagem: 'Item excluído do estoque' });
    }

    if ((body.action === 'editar' || body.id) && body.action !== 'novo') {
      const updated = await mutateDb((db) => {
        const index = db.estoque.findIndex(e => e.id === body.id);
        if (index === -1) return { result: null, changed: false };
        db.estoque[index] = {
          ...db.estoque[index],
          nome: body.nome ?? db.estoque[index].nome,
          quantidade: body.quantidade !== undefined ? Number(body.quantidade) : db.estoque[index].quantidade,
          minimoAlerta: body.minimoAlerta !== undefined ? Number(body.minimoAlerta) : db.estoque[index].minimoAlerta,
          custoUnitario: body.custoUnitario !== undefined ? Number(body.custoUnitario) : db.estoque[index].custoUnitario,
          precoVenda: body.precoVenda !== undefined ? (body.precoVenda ? Number(body.precoVenda) : undefined) : db.estoque[index].precoVenda,
          tipo: body.tipo ?? db.estoque[index].tipo,
          categoria: body.categoria ?? db.estoque[index].categoria,
          descricao: body.descricao ?? db.estoque[index].descricao,
          beneficios: body.beneficios ?? db.estoque[index].beneficios,
          modoUso: body.modoUso ?? db.estoque[index].modoUso,
          imagemUrl: body.imagemUrl !== undefined ? body.imagemUrl : db.estoque[index].imagemUrl
        };
        return { result: db.estoque[index] };
      });
      if (updated) return NextResponse.json(updated);
    }

    if (!body?.nome || !String(body.nome).trim()) {
      return NextResponse.json({ error: 'Informe o nome do item.' }, { status: 400 });
    }

    const novoItem: ItemEstoque = {
      id: `est-${Date.now()}`,
      nome: String(body.nome).trim(),
      quantidade: Number(body.quantidade || 0),
      minimoAlerta: Number(body.minimoAlerta || 2),
      custoUnitario: Number(body.custoUnitario || 0),
      precoVenda: body.precoVenda ? Number(body.precoVenda) : undefined,
      tipo: body.tipo || 'insumo_uso',
      categoria: body.categoria || undefined,
      descricao: body.descricao || undefined,
      beneficios: body.beneficios || undefined,
      modoUso: body.modoUso || undefined,
      imagemUrl: body.imagemUrl || undefined
    };

    await mutateDb((db) => {
      db.estoque.push(novoItem);
      return { result: novoItem };
    });
    return NextResponse.json(novoItem, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao gerenciar estoque' }, { status: 500 });
  }
}
