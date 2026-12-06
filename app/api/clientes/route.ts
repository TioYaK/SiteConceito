import { NextResponse } from 'next/server';
import { getDb, mutateDb, Cliente } from '@/lib/store';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(db.clientes || [], {
    headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
  });
}

export async function POST(request: Request) {
  const auth = requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();

    if (body.action === 'importar_lote' && Array.isArray(body.clientes)) {
      const batchRes = await mutateDb((db) => {
        if (!db.clientes) db.clientes = [];
        const novosCadastrados: Cliente[] = [];
        let duplicadosIgnorados = 0;
        const telefonesExistentes = new Set(
          db.clientes.map(c => c.telefone.replace(/\D/g, ''))
        );

        for (let i = 0; i < body.clientes.length; i++) {
          const item = body.clientes[i];
          if (!item.nome || !item.telefone) continue;

          let telLimpo = item.telefone.replace(/\D/g, '');
          if (telLimpo.length === 10 || telLimpo.length === 11) {
            telLimpo = `55${telLimpo}`;
          }

          if (telefonesExistentes.has(telLimpo)) {
            duplicadosIgnorados++;
            continue;
          }

          telefonesExistentes.add(telLimpo);

          const novo: Cliente = {
            id: `cli-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
            nome: item.nome.trim(),
            telefone: telLimpo,
            instagram: item.instagram?.trim() || '',
            dataNascimento: item.dataNascimento?.trim() || '',
            endereco: item.endereco?.trim() || '',
            cep: item.cep?.trim() || '',
            ultimaVisita: new Date().toISOString().split('T')[0],
            totalAtendimentos: 0,
            totalGasto: 0,
            curvaturaCilios: item.curvaturaCilios || 'D',
            espessuraFios: item.espessuraFios || '0.07',
            estiloMapping: item.estiloMapping || 'Volume Brasileiro',
            alergias: item.alergias || 'Nenhuma',
            observacoes: item.observacoes ? item.observacoes.trim() : 'Importado via lista WhatsApp'
          };

          db.clientes.push(novo);
          novosCadastrados.push(novo);
        }

        return {
          result: {
            sucesso: true,
            totalProcessados: body.clientes.length,
            importados: novosCadastrados.length,
            duplicadosIgnorados,
            clientes: novosCadastrados
          }
        };
      });

      return NextResponse.json(batchRes, { status: 201 });
    }

    if (body.id) {
      const updated = await mutateDb((db) => {
        if (!db.clientes) db.clientes = [];
        const idx = db.clientes.findIndex(c => c.id === body.id);
        if (idx === -1) return { result: null, changed: false };
        db.clientes[idx] = { ...db.clientes[idx], ...body };
        return { result: db.clientes[idx] };
      });
      if (updated) return NextResponse.json(updated);
    }

    if (!body?.nome || !String(body.nome).trim()) {
      return NextResponse.json({ error: 'Informe o nome da cliente.' }, { status: 400 });
    }

    let telLimpo = (body.telefone || '').replace(/\D/g, '');
    if (telLimpo.length === 10 || telLimpo.length === 11) {
      telLimpo = `55${telLimpo}`;
    }

    const novoCliente: Cliente = {
      id: `cli-${Date.now()}`,
      nome: String(body.nome).trim(),
      telefone: telLimpo || body.telefone || '',
      instagram: body.instagram || '',
      dataNascimento: body.dataNascimento || '',
      endereco: body.endereco || '',
      cep: body.cep || '',
      ultimaVisita: new Date().toISOString().split('T')[0],
      totalAtendimentos: 1,
      totalGasto: Number(body.totalGasto || 0),
      curvaturaCilios: body.curvaturaCilios || 'D',
      espessuraFios: body.espessuraFios || '0.07',
      estiloMapping: body.estiloMapping || 'Volume Brasileiro',
      alergias: body.alergias || 'Nenhuma',
      observacoes: body.observacoes || ''
    };

    await mutateDb((db) => {
      if (!db.clientes) db.clientes = [];
      db.clientes.push(novoCliente);
      return { result: novoCliente };
    });
    return NextResponse.json(novoCliente, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao salvar cliente' }, { status: 500 });
  }
}
