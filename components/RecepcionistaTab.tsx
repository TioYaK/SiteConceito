'use client';

import React, { useState } from 'react';
import { 
  Bot, 
  Sparkles, 
  Send, 
  Power, 
  QrCode, 
  MessageSquare, 
  ShieldCheck, 
  Check, 
  RefreshCw,
  X,
  Cpu,
  Eye,
  EyeOff,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Zap,
  CreditCard,
  Lock,
  MapPin,
  Compass,
  Navigation,
  Truck
} from 'lucide-react';
import { Configuracoes } from '@/lib/store';

interface RecepcionistaTabProps {
  configuracoes: Configuracoes;
  onToggleIa: () => Promise<{ ok: boolean; error?: string } | void> | void;
  onSalvarConfig: (config: Partial<Configuracoes>) => Promise<{ ok: boolean; error?: string } | void> | void;
  onMensagemSimuladaEnviada?: () => void;
}

interface MensagemChat {
  id: string;
  autor: 'cliente' | 'recepcionista';
  texto: string;
  horario: string;
}

export function RecepcionistaTab({
  configuracoes,
  onToggleIa,
  onSalvarConfig,
  onMensagemSimuladaEnviada
}: RecepcionistaTabProps) {
  const [chavePixInput, setChavePixInput] = useState(configuracoes.chavePix);
  const [sinalPadraoInput, setSinalPadraoInput] = useState(String(configuracoes.sinalPadrao));
  const [salvandoConfig, setSalvandoConfig] = useState(false);
  const [configSalvaComSucesso, setConfigSalvaComSucesso] = useState(false);
  const [modalQrAberto, setModalQrAberto] = useState(false);

  // Estados do Groq AI (Llama 3.3 70B & GPT-OSS 120B - 100% Gratuito)
  const [groqApiKeyInput, setGroqApiKeyInput] = useState(configuracoes.groqApiKey || '');
  const [modeloGroqInput, setModeloGroqInput] = useState(configuracoes.modeloGroq || 'openai/gpt-oss-120b');
  const [mostrarGroqKey, setMostrarGroqKey] = useState(false);
  const [testandoGroq, setTestandoGroq] = useState(false);
  const [resultadoTesteGroq, setResultadoTesteGroq] = useState<{ sucesso: boolean; mensagem?: string; erro?: string } | null>(null);

  // Estados do Google Gemini Pro
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState(configuracoes.geminiApiKey || '');
  const [modeloGeminiInput, setModeloGeminiInput] = useState(configuracoes.modeloGemini || 'gemini-3.8-flash');
  const [mostrarKey, setMostrarKey] = useState(false);
  const [testandoGemini, setTestandoGemini] = useState(false);
  const [resultadoTesteGemini, setResultadoTesteGemini] = useState<{ sucesso: boolean; mensagem?: string; erro?: string } | null>(null);
  const [motorAtivoNoChat, setMotorAtivoNoChat] = useState<string>(
    (configuracoes.groqApiKey || configuracoes.usandoGroq)
      ? 'groq_ia'
      : ((configuracoes.geminiApiKey || configuracoes.usandoGemini) ? 'google_gemini' : 'local')
  );

  // Estados do Mercado Pago
  const [mpAtivoInput, setMpAtivoInput] = useState(configuracoes.mercadoPagoAtivo ?? false);
  const [mpAccessTokenInput, setMpAccessTokenInput] = useState(configuracoes.mercadoPagoAccessToken || '');
  const [mpPublicKeyInput, setMpPublicKeyInput] = useState(configuracoes.mercadoPagoPublicKey || '');
  const [mostrarMpToken, setMostrarMpToken] = useState(false);
  const [testandoMp, setTestandoMp] = useState(false);
  const [resultadoTesteMp, setResultadoTesteMp] = useState<{ sucesso: boolean; mensagem?: string; erro?: string } | null>(null);
  const [salvandoMp, setSalvandoMp] = useState(false);

  // Estados do Endereço do Studio
  const [logradouroInput, setLogradouroInput] = useState(configuracoes.endereco?.logradouro || '');
  const [numeroInput, setNumeroInput] = useState(configuracoes.endereco?.numero || '');
  const [complementoInput, setComplementoInput] = useState(configuracoes.endereco?.complemento || '');
  const [bairroInput, setBairroInput] = useState(configuracoes.endereco?.bairro || '');
  const [cidadeInput, setCidadeInput] = useState(configuracoes.endereco?.cidade || '');
  const [estadoInput, setEstadoInput] = useState(configuracoes.endereco?.estado || '');
  const [cepInput, setCepInput] = useState(configuracoes.endereco?.cep || '');
  const [pontoReferenciaInput, setPontoReferenciaInput] = useState(configuracoes.endereco?.pontoReferencia || '');
  const [linkMapsInput, setLinkMapsInput] = useState(configuracoes.endereco?.linkMaps || '');
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  const [enderecoSalvoComSucesso, setEnderecoSalvoComSucesso] = useState(false);

  // Estados do Frete
  const [taxaMotoboyInput, setTaxaMotoboyInput] = useState(String(configuracoes.frete?.taxaMotoboy ?? 15));
  const [freteGratisAcimaDeInput, setFreteGratisAcimaDeInput] = useState(String(configuracoes.frete?.freteGratisAcimaDe ?? 150));

  // Chat Simulador
  const [mensagens, setMensagens] = useState<MensagemChat[]>([
    {
      id: 'msg-1',
      autor: 'recepcionista',
      texto: `Olá! Sou a Manu, recepcionista virtual do Studio ✨. Como posso te ajudar hoje? Posso te passar os valores de extensão de cílios, design de sobrancelhas, brow lamination, micropigmentação ou limpeza de pele!`,
      horario: '10:00'
    }
  ]);
  const [textoInput, setTextoInput] = useState('');
  const [carregandoResposta, setCarregandoResposta] = useState(false);

  const [qrCodeLive, setQrCodeLive] = useState<string>(configuracoes.qrCodeAtual || '');
  const [statusLive, setStatusLive] = useState<string>(configuracoes.statusWhatsApp || 'desconectado');
  const [telefoneLive, setTelefoneLive] = useState<string>(configuracoes.telefoneWhatsApp || '');
  const [buscandoQr, setBuscandoQr] = useState<boolean>(false);

  React.useEffect(() => {
    if (!modalQrAberto) return;
    setBuscandoQr(true);

    const checarStatus = async () => {
      try {
        const res = await fetch('/api/whatsapp');
        if (res.ok) {
          const data = await res.json();
          if (data.qrCodeAtual) setQrCodeLive(data.qrCodeAtual);
          if (data.status) setStatusLive(data.status);
          if (data.telefone) setTelefoneLive(data.telefone);
          if (data.status === 'conectado' && onMensagemSimuladaEnviada) {
            onMensagemSimuladaEnviada();
          }
        }
      } catch (_) {} finally {
        setBuscandoQr(false);
      }
    };

    checarStatus();
    const interval = setInterval(checarStatus, 2000);
    return () => clearInterval(interval);
  }, [modalQrAberto, onMensagemSimuladaEnviada]);

  const handleTestarGroq = async () => {
    if (!groqApiKeyInput.trim() && !configuracoes.usandoGroq) {
      setResultadoTesteGroq({ sucesso: false, erro: 'Digite ou cole sua chave de API do Groq antes de testar.' });
      return;
    }
    setTestandoGroq(true);
    setResultadoTesteGroq(null);
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'testar_groq',
          groqApiKey: groqApiKeyInput.trim() || undefined,
          modeloGroq: modeloGroqInput
        })
      });
      const data = await res.json();
      if (res.ok && data.sucesso) {
        setResultadoTesteGroq({ sucesso: true, mensagem: data.mensagem });
        setMotorAtivoNoChat('groq_ia');
        await onSalvarConfig({
          ...(groqApiKeyInput.trim() ? { groqApiKey: groqApiKeyInput.trim() } : {}),
          modeloGroq: modeloGroqInput
        });
      } else {
        setResultadoTesteGroq({ sucesso: false, erro: data.erro || 'Não foi possível validar a chave com o Groq.' });
      }
    } catch {
      setResultadoTesteGroq({ sucesso: false, erro: 'Erro de conexão com o servidor.' });
    } finally {
      setTestandoGroq(false);
    }
  };

  const handleSalvarGroq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onSalvarConfig({
      ...(groqApiKeyInput.trim() ? { groqApiKey: groqApiKeyInput.trim() } : {}),
      modeloGroq: modeloGroqInput
    });
    if (res && res.ok === false) {
      setResultadoTesteGroq({ sucesso: false, erro: res.error || 'Falha ao salvar configuração do Groq.' });
      return;
    }
    setMotorAtivoNoChat((groqApiKeyInput.trim() || configuracoes.usandoGroq) ? 'groq_ia' : ((geminiApiKeyInput.trim() || configuracoes.usandoGemini) ? 'google_gemini' : 'local'));
    setResultadoTesteGroq({ sucesso: true, mensagem: 'Configuração do Groq AI salva com sucesso!' });
    setTimeout(() => setResultadoTesteGroq(null), 3500);
  };

  const handleTestarGemini = async () => {
    if (!geminiApiKeyInput.trim() && !configuracoes.usandoGemini) {
      setResultadoTesteGemini({ sucesso: false, erro: 'Digite ou cole sua chave de API do Google Gemini antes de testar.' });
      return;
    }
    setTestandoGemini(true);
    setResultadoTesteGemini(null);
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'testar_gemini',
          geminiApiKey: geminiApiKeyInput.trim() || undefined,
          modeloGemini: modeloGeminiInput
        })
      });
      const data = await res.json();
      if (res.ok && data.sucesso) {
        setResultadoTesteGemini({ sucesso: true, mensagem: data.mensagem });
        setMotorAtivoNoChat('google_gemini');
        await onSalvarConfig({
          ...(geminiApiKeyInput.trim() ? { geminiApiKey: geminiApiKeyInput.trim() } : {}),
          modeloGemini: modeloGeminiInput
        });
      } else {
        setResultadoTesteGemini({ sucesso: false, erro: data.erro || 'Não foi possível validar a chave com o Google.' });
      }
    } catch {
      setResultadoTesteGemini({ sucesso: false, erro: 'Erro de conexão com o servidor local.' });
    } finally {
      setTestandoGemini(false);
    }
  };

  const handleSalvarGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onSalvarConfig({
      ...(geminiApiKeyInput.trim() ? { geminiApiKey: geminiApiKeyInput.trim() } : {}),
      modeloGemini: modeloGeminiInput
    });
    if (res && res.ok === false) {
      setResultadoTesteGemini({ sucesso: false, erro: res.error || 'Falha ao salvar configuração do Gemini.' });
      return;
    }
    setMotorAtivoNoChat((geminiApiKeyInput.trim() || configuracoes.usandoGemini) ? 'google_gemini' : 'local');
    setResultadoTesteGemini({ sucesso: true, mensagem: 'Configuração do Google Gemini salva com sucesso!' });
    setTimeout(() => setResultadoTesteGemini(null), 3500);
  };

  const handleTestarMp = async () => {
    if (!mpAccessTokenInput.trim() && !configuracoes.temMercadoPagoToken) {
      setResultadoTesteMp({ sucesso: false, erro: 'Informe o Access Token do Mercado Pago antes de testar.' });
      return;
    }
    setTestandoMp(true);
    setResultadoTesteMp(null);
    try {
      const res = await fetch('/api/mercadopago', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'testar_credenciais',
          accessToken: mpAccessTokenInput.trim() || undefined
        })
      });
      const data = await res.json();
      if (res.ok && data.sucesso) {
        setResultadoTesteMp({ sucesso: true, mensagem: data.mensagem });
      } else {
        setResultadoTesteMp({ sucesso: false, erro: data.erro || 'Token inválido ou não autorizado pelo Mercado Pago.' });
      }
    } catch {
      setResultadoTesteMp({ sucesso: false, erro: 'Falha de conexão com os servidores do Mercado Pago.' });
    } finally {
      setTestandoMp(false);
    }
  };

  const handleSalvarMp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoMp(true);
    setResultadoTesteMp(null);
    try {
      const res = await fetch('/api/mercadopago', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'salvar_credenciais',
          mercadoPagoAtivo: mpAtivoInput,
          mercadoPagoAccessToken: mpAccessTokenInput.trim(),
          mercadoPagoPublicKey: mpPublicKeyInput.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.sucesso) {
        onSalvarConfig({
          mercadoPagoAtivo: mpAtivoInput,
          mercadoPagoAccessToken: mpAccessTokenInput.trim(),
          mercadoPagoPublicKey: mpPublicKeyInput.trim()
        });
        setResultadoTesteMp({ sucesso: true, mensagem: 'Credenciais do Mercado Pago salvas com sucesso!' });
        setTimeout(() => setResultadoTesteMp(null), 3500);
      } else {
        setResultadoTesteMp({ sucesso: false, erro: data.erro || 'Erro ao salvar credenciais.' });
      }
    } catch {
      setResultadoTesteMp({ sucesso: false, erro: 'Erro ao salvar configurações do Mercado Pago.' });
    } finally {
      setSalvandoMp(false);
    }
  };

  const handleBuscarCepStudio = async () => {
    const clean = cepInput.replace(/\D/g, '');
    if (clean.length !== 8) {
      alert("Digite um CEP válido com 8 números.");
      return;
    }
    setBuscandoCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (!data.erro) {
        if (data.logradouro) setLogradouroInput(data.logradouro);
        if (data.bairro) setBairroInput(data.bairro);
        if (data.localidade) setCidadeInput(data.localidade);
        if (data.uf) setEstadoInput(data.uf);
        const queryMaps = encodeURIComponent(`${data.logradouro || ''}, ${data.bairro || ''}, ${data.localidade || ''} - ${data.uf || ''}`);
        setLinkMapsInput(`https://maps.google.com/?q=${queryMaps}`);
      } else {
        alert("CEP não encontrado.");
      }
    } catch {
      alert("Falha ao consultar o CEP.");
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleSalvarEndereco = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoEndereco(true);
    const taxaMoto = parseFloat(taxaMotoboyInput.replace(',', '.')) || 15;
    const freteGratis = parseFloat(freteGratisAcimaDeInput.replace(',', '.')) || 150;

    const queryMaps = linkMapsInput.trim() || `https://maps.google.com/?q=${encodeURIComponent(`${logradouroInput}, ${numeroInput} - ${bairroInput}, ${cidadeInput} - ${estadoInput}`)}`;

    const res = await onSalvarConfig({
      endereco: {
        logradouro: logradouroInput.trim(),
        numero: numeroInput.trim(),
        complemento: complementoInput.trim(),
        bairro: bairroInput.trim(),
        cidade: cidadeInput.trim(),
        estado: estadoInput.trim().toUpperCase(),
        cep: cepInput.trim(),
        pontoReferencia: pontoReferenciaInput.trim(),
        linkMaps: queryMaps
      },
      frete: {
        ...configuracoes.frete,
        taxaMotoboy: taxaMoto,
        freteGratisAcimaDe: freteGratis,
        cepOrigem: cepInput.trim(),
        cidadeOrigem: cidadeInput.trim(),
        estadoOrigem: estadoInput.trim().toUpperCase()
      }
    });

    setSalvandoEndereco(false);
    if (res && res.ok === false) {
      alert(res.error || 'Falha ao salvar endereço.');
      return;
    }
    setEnderecoSalvoComSucesso(true);
    setTimeout(() => setEnderecoSalvoComSucesso(false), 3000);
  };

  const handleEnviarMensagem = async (textoParaEnviar?: string) => {
    const texto = (textoParaEnviar || textoInput).trim();
    if (!texto || carregandoResposta) return;

    const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const novaMsgCliente: MensagemChat = {
      id: `msg-${Date.now()}`,
      autor: 'cliente',
      texto,
      horario: agora
    };

    setMensagens(prev => [...prev, novaMsgCliente]);
    setTextoInput('');
    setCarregandoResposta(true);

    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'simular_mensagem',
          mensagem: texto,
          clienteNome: 'Mariana (Teste)',
          clienteTelefone: '5511999998888'
        })
      });

      const data = await res.json();
      if (data.sucesso && data.respostaBot) {
        const msgsNovas: MensagemChat[] = [
          {
            id: `msg-bot-${Date.now()}`,
            autor: 'recepcionista',
            texto: data.respostaBot,
            horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
          }
        ];

        const pixCode = data.pixCopiaECola || data.agendamentoCriado?.pixCodigo || data.pedidoCriado?.pixCodigo;
        if (pixCode && typeof pixCode === 'string' && pixCode.startsWith('000201')) {
          msgsNovas.push({
            id: `msg-bot-pix-${Date.now() + 1}`,
            autor: 'recepcionista',
            texto: pixCode,
            horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
          });
        }

        setMensagens(prev => [...prev, ...msgsNovas]);

        if (onMensagemSimuladaEnviada) {
          onMensagemSimuladaEnviada();
        }
      }
    } catch (error) {
      console.error("Erro no simulador:", error);
    } finally {
      setCarregandoResposta(false);
    }
  };

  const handleSalvarPix = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoConfig(true);
    const res = await onSalvarConfig({
      chavePix: chavePixInput,
      sinalPadrao: parseFloat(sinalPadraoInput.replace(',', '.')) || 30
    });
    setSalvandoConfig(false);
    if (res && res.ok === false) {
      alert(res.error || 'Falha ao salvar PIX.');
      return;
    }
    setConfigSalvaComSucesso(true);
    setTimeout(() => setConfigSalvaComSucesso(false), 2500);
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Card do Status do Bot */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
              configuracoes.iaAtiva 
                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 shadow-sm' 
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}>
              <Bot className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-800 dark:text-white text-base">
                  Recepcionista do WhatsApp
                </h3>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  configuracoes.iaAtiva 
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300' 
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}>
                  {configuracoes.iaAtiva ? '🟢 ATENDIMENTO ATIVO' : '⏸️ PAUSADA'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Responde clientes 24h, tira dúvidas dos 5 serviços e cobra sinal PIX.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setModalQrAberto(true)}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Conectar Chip</span>
            </button>

            <button
              onClick={onToggleIa}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition cursor-pointer shadow-sm ${
                configuracoes.iaAtiva
                  ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-200 dark:shadow-none'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>{configuracoes.iaAtiva ? 'Pausar Atendente' : 'Ligar Atendente'}</span>
            </button>
          </div>
        </div>

        {/* Configurações da Chave PIX */}
        <form onSubmit={handleSalvarPix} className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Chave PIX que a cliente vai receber para pagar o sinal:
            </label>
            <input
              type="text"
              required
              placeholder="Ex: seu telefone, CPF ou e-mail"
              value={chavePixInput}
              onChange={(e) => setChavePixInput(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={salvandoConfig}
              className="w-full bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-xl transition cursor-pointer shadow flex items-center justify-center gap-1.5"
            >
              {configSalvaComSucesso ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Salvo!</span>
                </>
              ) : (
                <span>Salvar Chave PIX</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* CARD GROQ AI ENGINE (100% GRATUITO & ULTRA RÁPIDO) */}
      <div className="bg-gradient-to-br from-emerald-900/10 via-teal-900/5 to-cyan-900/10 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-cyan-950/30 rounded-3xl p-5 border border-emerald-200/60 dark:border-emerald-800/60 shadow-sm space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-cyan-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 flex-shrink-0">
              <Zap className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                  Groq AI (Llama 3.3 70B & GPT-OSS 120B)
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  configuracoes.groqApiKey 
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700' 
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                }`}>
                  {configuracoes.groqApiKey ? '⚡ Groq Ativo (100% Gratuito)' : '⚡ Disponível'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                IA de altíssima velocidade e inteligência para a Manu. 100% gratuita, sem cartão, sem recargas mínimas de R$ 200 e sem travas de faturamento!
              </p>
            </div>
          </div>

          <a
            href="https://console.groq.com/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>Gerar Chave Gratuita no Groq</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Formulário de Configuração do Groq */}
        <form onSubmit={handleSalvarGroq} className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Input da Chave */}
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Chave da API do Groq (API Key):
              </label>
              <div className="relative">
                <input
                  type={mostrarGroqKey ? "text" : "password"}
                  placeholder={configuracoes.usandoGroq ? "Chave protegida ativa no servidor (digite só para trocar)" : "gsk_... (cole sua chave do Groq aqui)"}
                  value={groqApiKeyInput}
                  onChange={(e) => setGroqApiKeyInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-3 pr-10 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setMostrarGroqKey(!mostrarGroqKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {mostrarGroqKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {configuracoes.usandoGroq && !groqApiKeyInput && (
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                  ✓ Chave Groq configurada e protegida no servidor
                </p>
              )}
            </div>

            {/* Seleção do Modelo */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Modelo do Groq:
              </label>
              <select
                value={modeloGroqInput}
                onChange={(e) => setModeloGroqInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="openai/gpt-oss-120b">GPT-OSS 120B (Recomendado - 120B Parâmetros 🏆)</option>
                <option value="qwen/qwen3.8-27b">Qwen 3.8 27B (Ultra Rápido & Conversacional ⚡)</option>
                <option value="openai/gpt-oss-20b">GPT-OSS 20B (Leve & Ágil 🚀)</option>
              </select>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 italic">
              O Groq responde em menos de 0.5s e oferece até 14.400 mensagens gratuitas por dia!
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestarGroq}
                disabled={testandoGroq}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testandoGroq ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Testando com o Groq...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Testar Conexão</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:opacity-95 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Salvar Chave Groq</span>
              </button>
            </div>
          </div>

          {/* Resultado do Teste */}
          {resultadoTesteGroq && (
            <div className={`p-3 rounded-2xl text-xs flex items-start gap-2.5 animate-fade-in ${
              resultadoTesteGroq.sucesso
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
            }`}>
              {resultadoTesteGroq.sucesso ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold">
                  {resultadoTesteGroq.sucesso ? 'Groq AI Conectado com Sucesso!' : 'Falha na Conexão com Groq:'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {resultadoTesteGroq.mensagem || resultadoTesteGroq.erro}
                </p>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* CARD GOOGLE GEMINI PRO AI ENGINE */}
      <div className="bg-gradient-to-br from-indigo-900/10 via-purple-900/5 to-blue-900/10 dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-blue-950/30 rounded-3xl p-5 border border-indigo-200/60 dark:border-indigo-800/60 shadow-sm space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 flex-shrink-0">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                  Google Gemini Pro AI
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  configuracoes.geminiApiKey 
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700' 
                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                }`}>
                  {configuracoes.geminiApiKey ? '✨ Gemini Ativo' : '⚡ Motor Local Ativo'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Conecte seu plano Google AI Pro para a Manu responder com inteligência humana, raciocínio avançado e simpatia.
              </p>
            </div>
          </div>

          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>Gerar Chave no Google AI Studio</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Formulário de Configuração do Gemini */}
        <form onSubmit={handleSalvarGemini} className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Input da Chave */}
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Chave da API do Google Gemini (API Key):
              </label>
              <div className="relative">
                <input
                  type={mostrarKey ? "text" : "password"}
                  placeholder={configuracoes.usandoGemini ? "Chave protegida ativa no servidor (digite só para trocar)" : "AIzaSy... (cole sua chave do Google AI aqui)"}
                  value={geminiApiKeyInput}
                  onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-3 pr-10 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setMostrarKey(!mostrarKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {mostrarKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {configuracoes.usandoGemini && !geminiApiKeyInput && (
                <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                  ✓ Chave Gemini configurada e protegida no servidor
                </p>
              )}
            </div>

            {/* Seleção do Modelo */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Modelo do Gemini:
              </label>
              <select
                value={modeloGeminiInput}
                onChange={(e) => setModeloGeminiInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="gemini-3.8-flash">Gemini 3.8 Flash (Recomendado - Ultra Rápido e Inteligente ⚡)</option>
                <option value="gemini-3.7-flash">Gemini 3.7 Flash (Excelente Raciocínio 🎯)</option>
                <option value="gemini-3.6-flash">Gemini 3.6 Flash (Alta Estabilidade 🚀)</option>
                <option value="gemini-flash-latest">Gemini Flash Latest (Última versão automática)</option>
              </select>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 italic">
              Se você não colocar uma chave agora, o sistema continua funcionando com o motor inteligente de regras!
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestarGemini}
                disabled={testandoGemini}
                className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testandoGemini ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Testando com o Google...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Testar Conexão</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Salvar Chave</span>
              </button>
            </div>
          </div>

          {/* Resultado do Teste */}
          {resultadoTesteGemini && (
            <div className={`p-3 rounded-2xl text-xs flex items-start gap-2.5 animate-fade-in ${
              resultadoTesteGemini.sucesso
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
            }`}>
              {resultadoTesteGemini.sucesso ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold">
                  {resultadoTesteGemini.sucesso ? 'Google Gemini Conectado com Sucesso!' : 'Falha na Conexão:'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {resultadoTesteGemini.mensagem || resultadoTesteGemini.erro}
                </p>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* CARD MERCADO PAGO • CHECKOUT PRO & CARTÃO 12X */}
      <div className="bg-gradient-to-br from-sky-900/10 via-cyan-900/5 to-blue-900/10 dark:from-sky-950/40 dark:via-cyan-950/20 dark:to-blue-950/30 rounded-3xl p-5 border border-sky-200/60 dark:border-sky-800/60 shadow-sm space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/20 flex-shrink-0">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                  Mercado Pago • Cartão em até 12x & PIX
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  mpAtivoInput && configuracoes.mercadoPagoAccessToken
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                }`}>
                  {mpAtivoInput && configuracoes.mercadoPagoAccessToken ? '💳 Ativo (Cartão 12x Liberado)' : '⏸️ Aguardando Configuração'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Venda produtos e cobre procedimentos parcelados em até 12x no cartão com taxas reduzidas e link oficial gerado pela Manu (IA).
              </p>
            </div>
          </div>

          <a
            href="https://www.mercadopago.com.br/developers/panel/app"
            target="_blank"
            rel="noopener noreferrer"
            className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>Obter Token no Mercado Pago</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Badges de recursos */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          <span className="px-2.5 py-1 rounded-lg bg-sky-100/70 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 font-semibold border border-sky-200/50 dark:border-sky-800">
            💳 Cartão de Crédito até 12x
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-200/50 dark:border-emerald-800">
            ⚡ PIX com Baixa Automática
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-100/70 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 font-semibold border border-indigo-200/50 dark:border-indigo-800">
            🔒 Checkout Pro Seguro
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-100/70 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-semibold border border-amber-200/50 dark:border-amber-800">
            🤖 Manu envia link no WhatsApp
          </span>
        </div>

        {/* Guia Rápido Passo a Passo para a Bruna */}
        <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 text-xs text-sky-900 dark:text-sky-200 space-y-1.5">
          <p className="font-bold flex items-center gap-1.5 text-sky-800 dark:text-sky-300">
            <span>💡 Como pegar a chave do Mercado Pago em 3 minutos:</span>
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
            <li>Clique no botão azul acima <strong>"Obter Token no Mercado Pago"</strong> (ou acesse <code className="bg-sky-100 dark:bg-sky-900 px-1 py-0.5 rounded text-sky-800 dark:text-sky-200">mercadopago.com.br/developers/panel/app</code>).</li>
            <li>Faça login na sua conta do Mercado Pago (onde você deseja receber os pagamentos).</li>
            <li>Vá em <strong>Suas integrações</strong> e abra sua aplicação (ou crie uma chamada <em>Studio Bruna Meireles</em>).</li>
            <li>No menu lateral, clique em <strong>Credenciais de produção</strong>.</li>
            <li>Copie o <strong>Access Token</strong> (começa com <code className="font-mono font-bold text-sky-700 dark:text-sky-300">APP_USR-...</code>) e cole no campo abaixo.</li>
            <li>Clique em <strong>Testar Conexão</strong> e depois em <strong>Salvar Configuração</strong>. Pronto! O dinheiro cai na sua conta Mercado Pago e o sistema confirma os pagamentos automaticamente.</li>
          </ol>
        </div>

        {/* Formulário de Configuração do Mercado Pago */}
        <form onSubmit={handleSalvarMp} className="space-y-3 pt-1">
          {/* Toggle Ativo */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-sky-100 dark:border-sky-900/50">
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-white block">
                Habilitar Cobrança com Mercado Pago
              </span>
              <span className="text-[11px] text-slate-400">
                Quando ativo, a recepcionista oferecerá a opção de parcelar em 12x no cartão além do PIX direto.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMpAtivoInput(!mpAtivoInput)}
              className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-200 ease-in-out ${
                mpAtivoInput ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                  mpAtivoInput ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Input Access Token */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Access Token de Produção (ou Teste):
              </label>
              <div className="relative">
                <input
                  type={mostrarMpToken ? "text" : "password"}
                  placeholder={configuracoes.temMercadoPagoToken ? "Token protegido ativo no servidor (digite só para trocar)" : "APP_USR-xxxxxx... ou TEST-xxxxxx..."}
                  value={mpAccessTokenInput}
                  onChange={(e) => setMpAccessTokenInput(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-3 pr-10 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setMostrarMpToken(!mostrarMpToken)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {mostrarMpToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {configuracoes.temMercadoPagoToken && !mpAccessTokenInput && (
                <p className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 mt-1">
                  ✓ Token Mercado Pago configurado e protegido no servidor
                </p>
              )}
            </div>

            {/* Input Public Key */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Public Key (Chave Pública - Opcional):
              </label>
              <input
                type="text"
                placeholder="APP_USR-xxxx ou TEST-xxxx"
                value={mpPublicKeyInput}
                onChange={(e) => setMpPublicKeyInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
              />
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 italic">
              Seu dinheiro cai na sua conta Mercado Pago imediatamente após aprovação!
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestarMp}
                disabled={testandoMp}
                className="px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testandoMp ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Testando no Mercado Pago...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Testar Credenciais</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                disabled={salvandoMp}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:opacity-95 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {salvandoMp ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Salvar Mercado Pago</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Feedback do Teste / Salvamento */}
          {resultadoTesteMp && (
            <div className={`p-3 rounded-2xl text-xs flex items-start gap-2.5 animate-fade-in ${
              resultadoTesteMp.sucesso
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
            }`}>
              {resultadoTesteMp.sucesso ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold">
                  {resultadoTesteMp.sucesso ? 'Mercado Pago Configurado com Sucesso!' : 'Atenção ao Configurar:'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {resultadoTesteMp.mensagem || resultadoTesteMp.erro}
                </p>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* CARD ENDEREÇO FÍSICO DO STUDIO & FRETE */}
      <div className="bg-gradient-to-br from-emerald-900/10 via-teal-900/5 to-slate-900/10 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-slate-950/30 rounded-3xl p-5 border border-emerald-200/60 dark:border-emerald-800/60 shadow-sm space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 flex-shrink-0">
              <MapPin className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                  Endereço Físico do Studio & Frete
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                  📍 Ativo no Catálogo e IA
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configuração da sua localização física para a Manu (IA) informar clientes e calcular entregas por motoboy e correios.
              </p>
            </div>
          </div>

          {linkMapsInput && (
            <a
              href={linkMapsInput}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50 dark:hover:bg-slate-700 transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
            >
              <span>Abrir no Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {/* Formulário de Endereço e Frete */}
        <form onSubmit={handleSalvarEndereco} className="space-y-3.5 pt-1">
          {/* Linha 1: CEP e Busca Automática */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                CEP do Studio:
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="00000-000"
                  value={cepInput}
                  onChange={(e) => setCepInput(e.target.value)}
                  className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleBuscarCepStudio}
                  disabled={buscandoCep}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                  title="Preencher rua e bairro automaticamente pelo CEP"
                >
                  {buscandoCep ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Rua / Avenida (Logradouro):
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Rua Augusta"
                value={logradouroInput}
                onChange={(e) => setLogradouroInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Linha 2: Número, Complemento e Bairro */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Número:
              </label>
              <input
                type="text"
                required
                placeholder="Ex: 1500"
                value={numeroInput}
                onChange={(e) => setNumeroInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Complemento (opcional):
              </label>
              <input
                type="text"
                placeholder="Ex: Sala 32, 3º andar"
                value={complementoInput}
                onChange={(e) => setComplementoInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Bairro:
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Consolação"
                value={bairroInput}
                onChange={(e) => setBairroInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Cidade - UF:
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="Cidade"
                  value={cidadeInput}
                  onChange={(e) => setCidadeInput(e.target.value)}
                  className="w-3/4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="text"
                  required
                  maxLength={2}
                  placeholder="UF"
                  value={estadoInput}
                  onChange={(e) => setEstadoInput(e.target.value.toUpperCase())}
                  className="w-1/4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2 text-xs sm:text-sm text-center uppercase font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Linha 3: Ponto de Referência e Link do Google Maps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Ponto de Referência (para a IA explicar):
              </label>
              <input
                type="text"
                placeholder="Ex: Próximo ao Metrô Consolação / Em frente à farmácia"
                value={pontoReferenciaInput}
                onChange={(e) => setPontoReferenciaInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Link do Google Maps / Waze:
              </label>
              <input
                type="text"
                placeholder="https://maps.google.com/?q=..."
                value={linkMapsInput}
                onChange={(e) => setLinkMapsInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
          </div>

          {/* Linha 4: Taxas de Frete */}
          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-emerald-100 dark:border-emerald-900/50 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                🛵 Taxa Fixa de Motoboy Express (R$):
              </label>
              <input
                type="text"
                placeholder="15,00"
                value={taxaMotoboyInput}
                onChange={(e) => setTaxaMotoboyInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Valor cobrado para entregas no mesmo dia na sua cidade.
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                ✨ Frete Grátis em Compras Acima de (R$):
              </label>
              <input
                type="text"
                placeholder="150,00"
                value={freteGratisAcimaDeInput}
                onChange={(e) => setFreteGratisAcimaDeInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Incentivo para aumentar o ticket médio nas compras do catálogo.
              </span>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 italic">
              O endereço atualiza automaticamente no Catálogo da Bio e nas respostas da Manu no WhatsApp!
            </span>

            <button
              type="submit"
              disabled={salvandoEndereco}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {salvandoEndereco ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Salvando Endereço...</span>
                </>
              ) : enderecoSalvoComSucesso ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-100">Endereço Salvo com Sucesso!</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Salvar Endereço &amp; Frete</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Simulador ao Vivo do WhatsApp */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
        {/* Barra Superior WhatsApp */}
        <div className="bg-[#075E54] dark:bg-emerald-950 text-white p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-emerald-400 text-slate-900 flex items-center justify-center font-bold text-sm">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm leading-none">Manu • Recepcionista Virtual</h4>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded font-semibold text-emerald-100 flex items-center gap-1">
                  {motorAtivoNoChat.startsWith('groq') ? '⚡ Groq AI (Ultra Rápido)' : motorAtivoNoChat.startsWith('google') ? '✨ Gemini Pro' : '⚡ Motor Inteligente'}
                </span>
              </div>
              <span className="text-[10px] text-emerald-200 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Online agora (atendendo WhatsApp)
              </span>
            </div>
          </div>

          <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-semibold text-emerald-100">
            Simulador Interativo
          </span>
        </div>

        {/* Mensagens */}
        <div className="p-4 bg-[#E5DDD5] dark:bg-slate-950 min-h-[300px] max-h-[420px] overflow-y-auto space-y-3">
          {mensagens.map((msg) => {
            const isCliente = msg.autor === 'cliente';

            return (
              <div
                key={msg.id}
                className={`flex ${isCliente ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-3 shadow-sm text-xs leading-relaxed ${
                    isCliente
                      ? 'bg-[#DCF8C6] dark:bg-emerald-900 text-slate-900 dark:text-emerald-50 rounded-tr-none'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-tl-none border border-transparent dark:border-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.texto}</p>
                  <span className="text-[9px] text-slate-400 dark:text-slate-500 text-right block mt-1 font-medium">
                    {msg.horario}
                  </span>
                </div>
              </div>
            );
          })}

          {carregandoResposta && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-slate-900 rounded-2xl rounded-tl-none p-3 shadow-sm text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 border border-transparent dark:border-slate-800">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span>Manu está digitando...</span>
              </div>
            </div>
          )}
        </div>

        {/* Sugestões Rápidas */}
        <div className="bg-slate-100 dark:bg-slate-950 p-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto text-xs transition-colors scrollbar-none">
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase whitespace-nowrap pl-1">
            Testar:
          </span>
          <button
            onClick={() => handleEnviarMensagem('Onde fica o estúdio de vocês? Qual o endereço?')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm font-semibold text-emerald-700 dark:text-emerald-300"
          >
            "📍 Onde fica o estúdio?"
          </button>
          <button
            onClick={() => handleEnviarMensagem('quanto sai brow e micro e limpeza de pele')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm"
          >
            "quanto sai brow e micro"
          </button>
          <button
            onClick={() => handleEnviarMensagem('Quero marcar a micro amanhã às 14h')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm"
          >
            "Quero marcar a micro amanhã às 14h"
          </button>
          <button
            onClick={() => handleEnviarMensagem('Quanto é o frete pro CEP 01304-001?')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm"
          >
            "🛵 Quanto é o frete pro CEP 01304-001?"
          </button>
          <button
            onClick={() => handleEnviarMensagem('Vocês vendem espuma de cílios?')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm"
          >
            "🛍️ Vocês vendem espuma de cílios?"
          </button>
          <button
            onClick={() => handleEnviarMensagem('Quero comprar a espuma e receber por motoboy hoje')}
            className="whitespace-nowrap bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-[11px] px-3 py-1.5 rounded-full transition cursor-pointer shadow-sm"
          >
            "⚡ Quero a espuma por motoboy hoje"
          </button>
        </div>

        {/* Campo de Digitação */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleEnviarMensagem();
          }}
          className="p-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder="Digite como se fosse uma cliente..."
            value={textoInput}
            onChange={(e) => setTextoInput(e.target.value)}
            disabled={carregandoResposta}
            className="flex-1 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={!textoInput.trim() || carregandoResposta}
            className="w-10 h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer flex-shrink-0 shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Modal de Conexão WhatsApp / QR Code Real */}
      {modalQrAberto && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800 text-center">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-800 dark:text-white text-base">
                {configuracoes.statusWhatsApp === 'conectado' ? 'WhatsApp Conectado' : 'Conectar Celular do Studio'}
              </h3>
              <button
                onClick={() => setModalQrAberto(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(statusLive === 'conectado' || configuracoes.statusWhatsApp === 'conectado') ? (
              <div className="space-y-4 py-2">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">
                    Celular Conectado com Sucesso! 🎉
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Número: <strong>{telefoneLive || configuracoes.telefoneWhatsApp}</strong>
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-2 flex items-center justify-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    Manu IA ativa e atendendo clientes 24/7
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await fetch('/api/whatsapp', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'desconectar_whatsapp' })
                    });
                    setStatusLive('desconectado');
                    setQrCodeLive('');
                    if (onMensagemSimuladaEnviada) onMensagemSimuladaEnviada();
                  }}
                  className="w-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold text-xs py-2.5 rounded-xl hover:bg-rose-100 transition cursor-pointer"
                >
                  Desconectar WhatsApp
                </button>
              </div>
            ) : (qrCodeLive || configuracoes.qrCodeAtual) ? (
              <div className="space-y-3">
                <div className="p-3 bg-white rounded-2xl inline-block border-2 border-emerald-500 shadow-xl">
                  <img
                    src={qrCodeLive || configuracoes.qrCodeAtual}
                    alt="QR Code WhatsApp Oficial"
                    className="w-60 h-60 mx-auto"
                  />
                </div>
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 text-left bg-emerald-50/70 dark:bg-emerald-950/40 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 text-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    Aponte a câmera do WhatsApp agora:
                  </p>
                  <p>1. No celular da Bruna, abra o <strong>WhatsApp</strong></p>
                  <p>2. Vá em <strong>Aparelhos conectados &gt; Conectar um aparelho</strong></p>
                  <p>3. Aponte a câmera para o QR Code acima</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-6 text-center">
                <div className="w-12 h-12 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin mx-auto"></div>
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-800 dark:text-white text-sm">
                    Carregando QR Code Oficial...
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                    Conectando com o host local. O QR Code oficial aparecerá aqui na tela para a Bruna escanear em instantes.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
