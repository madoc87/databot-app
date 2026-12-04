// Funções auxiliares da tela de Cadastro de Vendas

// Data local no formato AAAA-MM-DD.
// (toISOString() usa UTC: no Brasil, depois das 21h ele já retorna o dia seguinte.)
export const hojeISO = () => {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
};

// "2026-12-02" -> "02/12/2026"
export const formatarDataBR = (iso) => {
  if (!iso) return '';
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso;
};

// "2026-12-02T19:40:18.808Z" -> "02/12/2026 16:40"
export const formatarDataHoraBR = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

// ---------------------------------------------------------------------------
// CPF / CNPJ
// ---------------------------------------------------------------------------

export const CPF_MASCARADO = /^\d{3}\.#{3}\.#{3}-\d{2}$/;
export const somenteDigitos = (v) => String(v || '').replace(/\D/g, '');

// Completo = CPF já mascarado, 11 dígitos (CPF) ou 14 dígitos (CNPJ). Não valida dígito verificador.
export const documentoCompleto = (v) => {
  const texto = String(v || '').trim();
  if (CPF_MASCARADO.test(texto)) return true;
  const n = somenteDigitos(texto).length;
  return n === 11 || n === 14;
};

// CPF -> 000.###.###-00 | CNPJ -> 00.000.000/0000-00 | outro -> sem alteração
export const mascararDocumento = (v) => {
  const texto = String(v || '').trim();
  if (CPF_MASCARADO.test(texto)) return texto;
  const d = somenteDigitos(texto);
  if (d.length === 11) return `${d.slice(0, 3)}.###.###-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return texto;
};

// ---------------------------------------------------------------------------
// Cliente / Observação
// ---------------------------------------------------------------------------

const PREFIXO_CLIENTE = /^Cliente\s+(\d+):\s*/i;

// "Cliente 3: Maria Silva" -> { numero: 3, nome: "Maria Silva" }
export const separarCliente = (cliente) => {
  const texto = String(cliente || '');
  const m = texto.match(PREFIXO_CLIENTE);
  return m ? { numero: Number(m[1]), nome: texto.slice(m[0].length) } : { numero: null, nome: texto };
};

// Próximo número "Cliente N" considerando as vendas já cadastradas no dia
export const proximoNumeroCliente = (vendasDoDia) => {
  const numeros = vendasDoDia.map((v) => separarCliente(v.cliente).numero).filter(Boolean);
  return Math.max(vendasDoDia.length, ...numeros, 0) + 1;
};

// Remove acentos, espaços extras e caixa para comparar nomes
export const normalizarTexto = (v) =>
  String(v || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const primeiroNome = (nomeCompleto) => {
  const nome = String(nomeCompleto || '').trim().split(/\s+/)[0] || '';
  return nome ? nome.charAt(0).toUpperCase() + nome.slice(1).toLowerCase() : '';
};

// Garante que a observação tenha "Autorizado por <primeiro nome>", mantendo o que o usuário digitou
export const adicionarAutorizacao = (observacao, nomeCliente) => {
  const obs = String(observacao || '').trim();
  const nome = primeiroNome(nomeCliente);
  if (!nome) return obs;
  if (/autorizado por/i.test(obs)) return obs;
  const texto = `Autorizado por ${nome}`;
  if (!obs) return texto;
  return /[.;,!?-]$/.test(obs) ? `${obs} ${texto}` : `${obs}. ${texto}`;
};

// ---------------------------------------------------------------------------
// Etapas da venda
// ---------------------------------------------------------------------------

// Lista de etapas de uma venda. Pagamento na instalação: só "lançada".
// Pagamento antecipado: lançada -> pagamento validado -> comprovante anexado.
export const etapasDaVenda = (venda) => {
  const etapas = [
    { chave: 'lancado', rotulo: 'Lançada no sistema', feito: !!venda.riscado, em: venda.lancado_em }
  ];
  if (venda.antecipado) {
    etapas.push(
      { chave: 'validado', rotulo: 'Pagamento validado', feito: !!venda.pagamento_validado, em: venda.validado_em },
      { chave: 'comprovante', rotulo: 'Comprovante anexado', feito: !!venda.comprovante_anexado, em: venda.comprovante_em }
    );
  }
  return etapas;
};

export const vendaConcluida = (venda) => etapasDaVenda(venda).every((e) => e.feito);

// Texto usado no botão "copiar dados"
export const textoParaCopiar = (venda) => {
  const linhas = [
    `Status: ${venda.status}`,
    venda.cliente,
    `Telefone: ${venda.telefone}`,
    `Dia: ${venda.dia}`,
    `Periodo: ${venda.periodo}`,
    `Pagamento: ${venda.pagamento}${venda.antecipado ? ' (antecipado)' : ''}`,
    `End: ${venda.end}`,
    `CPF: ${venda.cpf}`,
    `E-mail: ${venda.sem_email ? 'Não informado' : venda.email}`
  ];
  if (venda.pa) linhas.push(`PA: ${venda.pa}`);
  if (venda.observacao) linhas.push(`Observação: ${venda.observacao}`);
  return linhas.join('\n');
};
