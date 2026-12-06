import type { Agendamento } from './store';

/**
 * Gerador de Chave PIX Copia e Cola Oficial (Padrão Banco Central do Brasil / EMVCo)
 * Inclui cálculo matemático real de CRC16-CCITT (Polinômio 0x1021).
 */
export function gerarPixCopiaECola(
  chave: string,
  nomeRecebedor: string,
  cidade: string,
  valor: number,
  txid: string = '***'
): string {
  const chaveLimpa = (chave || '67996203089').trim();
  const nomeLimpo = (nomeRecebedor || 'Studio Bruna Meireles')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .substring(0, 25) || 'Studio Bruna Meireles';

  const cidadeLimpa = (cidade || 'Dourados')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .substring(0, 15) || 'Dourados';

  const valorFormatado = Math.max(0, Number(valor || 0)).toFixed(2);

  const tlv = (id: string, value: string) => {
    const len = value.length.toString().padStart(2, '0');
    return `${id}${len}${value}`;
  };

  const merchantAccountInfo =
    tlv('00', 'br.gov.bcb.pix') +
    tlv('01', chaveLimpa);

  const additionalData = tlv('05', txid || '***');

  const payloadSemCrc =
    tlv('00', '01') +
    tlv('26', merchantAccountInfo) +
    tlv('52', '0000') +
    tlv('53', '986') +
    tlv('54', valorFormatado) +
    tlv('58', 'BR') +
    tlv('59', nomeLimpo) +
    tlv('60', cidadeLimpa) +
    tlv('62', additionalData) +
    '6304';

  let crc = 0xFFFF;
  for (let i = 0; i < payloadSemCrc.length; i++) {
    crc ^= payloadSemCrc.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
      crc &= 0xFFFF;
    }
  }

  const crcHex = crc.toString(16).toUpperCase().padStart(4, '0');
  return `${payloadSemCrc}${crcHex}`;
}

export function detectarTipoChavePix(chave: string, tipoCadastrado?: string): string {
  const c = (chave || '').trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) {
    return 'Chave Aleatória';
  }
  if (/@/.test(c)) return 'E-mail';
  const digitos = c.replace(/\D/g, '');
  if (digitos.length === 14) return 'CNPJ';
  if (digitos.length === 11 && tipoCadastrado?.toLowerCase().includes('cpf')) {
    return 'CPF';
  }
  if (digitos.length >= 10 && digitos.length <= 13) return 'Telefone';
  if (tipoCadastrado?.toLowerCase() === 'aleatoria' || tipoCadastrado?.toLowerCase() === 'aleatória') return 'Chave Aleatória';
  return tipoCadastrado || 'Chave PIX';
}

export function horarioParaMinutos(horario: string): number {
  const m = String(horario || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return -1;
  return h * 60 + min;
}

export function minutosParaHorario(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function listarHorariosLivres(
  agendamentos: Agendamento[],
  data: string,
  duracaoMinutos = 60,
  abertura = '09:00',
  fechamento = '19:00',
  ignoreId?: string
): string[] {
  const openMin = Math.max(0, horarioParaMinutos(abertura));
  const closeMin = Math.max(openMin + 60, horarioParaMinutos(fechamento));
  const dur = Math.max(15, Number(duracaoMinutos || 60));

  const ativosDoDia = (agendamentos || [])
    .filter(a => a.data === data && a.status !== 'cancelado' && a.id !== ignoreId)
    .map(a => {
      const start = horarioParaMinutos(a.horario);
      const len = Math.max(15, Number(a.duracaoMinutos || 60));
      return { start, end: start + len };
    })
    .filter(x => x.start >= 0);

  const livres: string[] = [];
  for (let t = openMin; t + dur <= closeMin; t += 30) {
    const end = t + dur;
    const conflita = ativosDoDia.some(b => t < b.end && end > b.start);
    if (!conflita) {
      livres.push(minutosParaHorario(t));
    }
  }
  return livres;
}

export function verificarConflitoHorario(
  agendamentos: Agendamento[],
  data: string,
  horario: string,
  duracaoMinutos = 60,
  ignoreId?: string,
  abertura = '09:00',
  fechamento = '19:00'
): { conflito: boolean; agendamento?: Agendamento; fimExistente?: string; sugestoes: string[] } {
  const start = horarioParaMinutos(horario);
  if (start < 0 || !data) {
    return { conflito: false, sugestoes: [] };
  }
  const dur = Math.max(15, Number(duracaoMinutos || 60));
  const end = start + dur;

  const conflitante = (agendamentos || []).find(a => {
    if (a.data !== data || a.status === 'cancelado' || a.id === ignoreId) return false;
    const aStart = horarioParaMinutos(a.horario);
    if (aStart < 0) return false;
    const aEnd = aStart + Math.max(15, Number(a.duracaoMinutos || 60));
    return start < aEnd && end > aStart;
  });

  if (!conflitante) {
    return { conflito: false, sugestoes: [] };
  }

  const cStart = horarioParaMinutos(conflitante.horario);
  const cEnd = cStart + Math.max(15, Number(conflitante.duracaoMinutos || 60));
  const sugestoes = listarHorariosLivres(agendamentos, data, dur, abertura, fechamento, ignoreId);

  return {
    conflito: true,
    agendamento: conflitante,
    fimExistente: minutosParaHorario(cEnd),
    sugestoes
  };
}
