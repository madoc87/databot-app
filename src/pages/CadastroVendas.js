import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  InputAdornment,
  LinearProgress,
  ListSubheader,
  Menu,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Snackbar,
  Stack,
  TextField,
  ToggleButton,
  Typography
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import api, { mensagemErro } from '../api';
import VendaCard from '../components/VendaCard';
import {
  adicionarAutorizacao,
  documentoCompleto,
  formatarDataBR,
  hojeISO,
  mascararDocumento,
  normalizarTexto,
  proximoNumeroCliente,
  separarCliente,
  textoParaCopiar
} from '../utils/vendas';

const OPCOES_STATUS = [
  'Vendido por IA',
  'Vendido Manualmente',
  'Conf Dados',
  'Conf Dia/Periodo',
  'Conf Pagamento',
  'Trocar depois',
  'Já Trocou'
];
const OPCOES_PAGAMENTO = ['Dinheiro', 'PIX', 'Debito', 'Cartão 1x', 'Cartão 2x', 'Cartão 3x', 'Outro'];
const OPCOES_LANCAMENTO_PADRAO = ['Lançado no sistema', 'Env para Jessica', 'Env para Bruna', 'Env para Ana', 'Env para outro'];
const PASSO_PAGINA = 30;

const FORM_INICIAL = {
  status: '',
  cliente: '',
  telefone: '',
  dia: '',
  periodo: '',
  pagamento: '',
  antecipado: false,
  end: '',
  cpf: '',
  email: '',
  sem_email: false,
  pa: '',
  observacao: ''
};

// Estilo compacto para os grupos de radio
const radioGroupSx = {
  '& .MuiFormControlLabel-root': { mr: 1.5 },
  '& .MuiFormControlLabel-label': { fontSize: 14, color: 'text.primary' },
  '& .MuiRadio-root': { p: 0.5 }
};

// Grupo de opções (radios) com borda e rótulo no mesmo estilo de um TextField "outlined" pequeno,
// para ficar alinhado aos demais campos da linha
const CampoOpcoes = ({ rotulo, required, erro, children }) => (
  <Box
    component="fieldset"
    sx={(theme) => ({
      m: 0,
      px: 1.25,
      py: 0,
      minHeight: 40,
      display: 'flex',
      alignItems: 'center',
      borderRadius: 1,
      border: '1px solid',
      borderColor: erro ? theme.palette.error.main : alpha(theme.palette.text.primary, 0.23),
      '&:hover': { borderColor: erro ? theme.palette.error.main : theme.palette.text.primary }
    })}
  >
    <Box
      component="legend"
      sx={{ px: 0.5, ml: -0.5, fontSize: 12, lineHeight: 1, color: erro ? 'error.main' : 'text.secondary' }}
    >
      {rotulo}{required ? ' *' : ''}
    </Box>
    {children}
  </Box>
);

// Filtro de busca local (mesmos campos usados no backend)
const vendaCorrespondeBusca = (venda, termo) => {
  if (!termo) return true;
  const alvo = normalizarTexto(
    [venda.cliente, venda.telefone, venda.cpf, venda.email, venda.end, venda.observacao,
    venda.pa, venda.status, venda.pagamento, venda.mensagem, venda.dia].join(' ')
  );
  return alvo.includes(normalizarTexto(termo));
};

const CadastroVendas = () => {
  // --- Data do formulário / visão do dia
  const [dataVenda, setDataVenda] = useState(hojeISO());
  const [vendasDoDia, setVendasDoDia] = useState([]);
  const [carregandoDia, setCarregandoDia] = useState(false);

  // --- Visão agrupada (todas as vendas, paginadas)
  const [modoAgrupado, setModoAgrupado] = useState(false);
  const [datasDisponiveis, setDatasDisponiveis] = useState([]);
  const [datasSelecionadas, setDatasSelecionadas] = useState([]);
  const [dataDe, setDataDe] = useState('');
  const [dataAte, setDataAte] = useState('');
  const [limite, setLimite] = useState(PASSO_PAGINA);
  const [agrupado, setAgrupado] = useState({ items: [], total: 0 });
  const [carregandoAgrupado, setCarregandoAgrupado] = useState(false);
  const [versaoAgrupado, setVersaoAgrupado] = useState(0);

  // --- Busca
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');

  // --- Formulário
  const [form, setForm] = useState(FORM_INICIAL);
  const [editando, setEditando] = useState(null); // venda em edição
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [duplicado, setDuplicado] = useState(null); // { payload, existente }

  // --- Lançamento / etapas
  const [opcoesLancamento, setOpcoesLancamento] = useState(OPCOES_LANCAMENTO_PADRAO);
  const [menu, setMenu] = useState({ anchor: null, venda: null });
  const [salvandoIds, setSalvandoIds] = useState([]);

  // --- Feedback
  const [aviso, setAviso] = useState({ msg: '', tipo: 'success', aberto: false });
  const avisar = useCallback((msg, tipo = 'success') => setAviso({ msg, tipo, aberto: true }), []);
  const fecharAviso = () => setAviso((prev) => ({ ...prev, aberto: false }));

  // Carrega as opções do menu "Marcar venda como lançada"
  useEffect(() => {
    api.get('/api/configuracoes')
      .then(({ data }) => {
        if (Array.isArray(data?.opcoes_lancamento) && data.opcoes_lancamento.length) {
          setOpcoesLancamento(data.opcoes_lancamento);
        }
      })
      .catch((err) => console.error('Erro ao carregar configurações:', err));
  }, []);

  // Vendas do dia selecionado (sempre carregadas: usadas na numeração e na checagem de duplicidade)
  const carregarDia = useCallback((data) => {
    if (!data) {
      setVendasDoDia([]);
      return () => { };
    }
    let ativo = true;
    setCarregandoDia(true);
    api.get('/api/vendas', { params: { data } })
      .then(({ data: rows }) => { if (ativo) setVendasDoDia(rows); })
      .catch((err) => { if (ativo) avisar(mensagemErro(err, 'Erro ao carregar as vendas do dia.'), 'error'); })
      .finally(() => { if (ativo) setCarregandoDia(false); });
    return () => { ativo = false; };
  }, [avisar]);

  useEffect(() => carregarDia(dataVenda), [dataVenda, carregarDia]);

  // Aplica a busca com um pequeno atraso para não consultar o servidor a cada tecla
  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300);
    return () => clearTimeout(t);
  }, [busca]);

  // Datas disponíveis para o filtro da visão agrupada
  const carregarDatas = useCallback(() => {
    api.get('/api/vendas/datas')
      .then(({ data }) => setDatasDisponiveis(data))
      .catch((err) => console.error('Erro ao carregar datas:', err));
  }, []);

  useEffect(() => {
    if (modoAgrupado) carregarDatas();
  }, [modoAgrupado, versaoAgrupado, carregarDatas]);

  // Visão agrupada paginada
  useEffect(() => {
    if (!modoAgrupado) return undefined;
    let ativo = true;
    setCarregandoAgrupado(true);
    const params = { limit: limite, offset: 0 };
    if (datasSelecionadas.length) params.datas = datasSelecionadas.join(',');
    if (dataDe) params.de = dataDe;
    if (dataAte) params.ate = dataAte;
    if (buscaAplicada) params.busca = buscaAplicada;
    api.get('/api/vendas', { params })
      .then(({ data }) => { if (ativo) setAgrupado({ items: data.items, total: data.total }); })
      .catch((err) => { if (ativo) avisar(mensagemErro(err, 'Erro ao carregar as vendas.'), 'error'); })
      .finally(() => { if (ativo) setCarregandoAgrupado(false); });
    return () => { ativo = false; };
  }, [modoAgrupado, limite, datasSelecionadas, dataDe, dataAte, buscaAplicada, versaoAgrupado, avisar]);

  // Volta para a primeira página quando os filtros mudam
  useEffect(() => {
    setLimite(PASSO_PAGINA);
  }, [datasSelecionadas, dataDe, dataAte, buscaAplicada]);

  // Atualiza uma venda em todas as listas locais com o registro devolvido pelo servidor
  const substituirVenda = useCallback((venda) => {
    setVendasDoDia((prev) => prev.map((v) => (v.id === venda.id ? venda : v)));
    setAgrupado((prev) => ({ ...prev, items: prev.items.map((v) => (v.id === venda.id ? venda : v)) }));
  }, []);

  const marcarSalvando = (id, ativo) =>
    setSalvandoIds((prev) => (ativo ? [...prev, id] : prev.filter((x) => x !== id)));

  // ------------------------------------------------------------------------
  // Formulário
  // ------------------------------------------------------------------------

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (erros[name]) setErros((prev) => ({ ...prev, [name]: undefined }));
  };

  // "2302" -> "23/02"
  const handleDiaBlur = () => {
    const d = form.dia.trim();
    if (/^\d{4}$/.test(d)) setForm((prev) => ({ ...prev, dia: `${d.slice(0, 2)}/${d.slice(2)}` }));
  };

  // Mascara o CPF assim que o campo perde o foco, para o usuário ver o que será salvo
  const handleCpfBlur = () => {
    if (!form.cpf) return;
    if (!documentoCompleto(form.cpf)) {
      setErros((prev) => ({ ...prev, cpf: 'CPF/CNPJ incompleto (11 ou 14 dígitos).' }));
      return;
    }
    setForm((prev) => ({ ...prev, cpf: mascararDocumento(prev.cpf) }));
  };

  const handleSemEmail = (e) => {
    const { checked } = e.target;
    setForm((prev) => ({ ...prev, sem_email: checked, email: checked ? '' : prev.email }));
    setErros((prev) => ({ ...prev, email: undefined }));
  };

  const limparFormulario = () => {
    setForm(FORM_INICIAL);
    setEditando(null);
    setErros({});
  };

  const validar = () => {
    const novos = {};
    if (!documentoCompleto(form.cpf)) novos.cpf = 'CPF/CNPJ incompleto (11 ou 14 dígitos).';
    if (!form.sem_email && !form.email.trim()) novos.email = 'Informe o e-mail ou marque "Não informado".';
    if (!form.periodo) novos.periodo = 'Selecione o período.';
    if (!form.pagamento) novos.pagamento = 'Selecione a forma de pagamento.';
    setErros(novos);
    return Object.keys(novos).length === 0;
  };

  const montarPayload = () => {
    const nome = form.cliente.replace(/\s+/g, ' ').trim();
    const numero = editando
      ? separarCliente(editando.cliente).numero || proximoNumeroCliente(vendasDoDia)
      : proximoNumeroCliente(vendasDoDia);
    return {
      status: form.status,
      cliente: `Cliente ${numero}: ${nome}`,
      telefone: form.telefone.trim(),
      dia: form.dia.trim(),
      periodo: form.periodo,
      pagamento: form.pagamento,
      antecipado: form.antecipado,
      end: form.end.trim(),
      cpf: mascararDocumento(form.cpf),
      email: form.sem_email ? '' : form.email.trim(),
      sem_email: form.sem_email,
      pa: form.pa.trim(),
      observacao: adicionarAutorizacao(form.observacao, nome),
      // Na edição a venda continua na data original dela
      data_venda: editando ? editando.data_venda : dataVenda
    };
  };

  const salvar = async (payload) => {
    setEnviando(true);
    try {
      if (editando) {
        const { data: venda } = await api.put(`/api/vendas/${editando.id}`, payload);
        substituirVenda(venda);
        avisar('Venda atualizada.');
      } else {
        const { data: venda } = await api.post('/api/vendas', payload);
        if (venda.data_venda === dataVenda) setVendasDoDia((prev) => [...prev, venda]);
        if (modoAgrupado) setVersaoAgrupado((v) => v + 1);
        avisar('Venda cadastrada.');
      }
      limparFormulario();
    } catch (err) {
      avisar(mensagemErro(err, 'Erro ao salvar a venda.'), 'error');
    } finally {
      setEnviando(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (enviando) return;
    if (!dataVenda) {
      avisar('Selecione a data da venda primeiro.', 'warning');
      return;
    }
    if (!validar()) return;

    const payload = montarPayload();

    // Avisa se o mesmo cliente já foi cadastrado no dia
    if (!editando) {
      const nomeNovo = normalizarTexto(form.cliente);
      const existente = vendasDoDia.find((v) => normalizarTexto(separarCliente(v.cliente).nome) === nomeNovo);
      if (existente) {
        setDuplicado({ payload, existente });
        return;
      }
    }
    salvar(payload);
  };

  const confirmarDuplicado = () => {
    const { payload } = duplicado;
    setDuplicado(null);
    salvar(payload);
  };

  const handleEditar = useCallback((venda) => {
    setEditando(venda);
    setErros({});
    setForm({
      ...FORM_INICIAL,
      status: venda.status || '',
      cliente: separarCliente(venda.cliente).nome,
      telefone: venda.telefone || '',
      dia: venda.dia || '',
      periodo: venda.periodo || '',
      pagamento: venda.pagamento || '',
      antecipado: !!venda.antecipado,
      end: venda.end || '',
      cpf: venda.cpf || '',
      email: venda.email || '',
      sem_email: !!venda.sem_email,
      pa: venda.pa || '',
      observacao: venda.observacao || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // ------------------------------------------------------------------------
  // Etapas (lançada / pagamento validado / comprovante)
  // ------------------------------------------------------------------------

  const alterarEtapa = useCallback(async (venda, etapa, valor, mensagem) => {
    marcarSalvando(venda.id, true);
    try {
      const { data } = await api.patch(`/api/vendas/${venda.id}/etapa`, { etapa, valor, mensagem });
      substituirVenda(data);
    } catch (err) {
      avisar(mensagemErro(err, 'Erro ao atualizar a etapa da venda.'), 'error');
    } finally {
      marcarSalvando(venda.id, false);
    }
  }, [avisar, substituirVenda]);

  const abrirMenuLancamento = useCallback((venda, anchor) => setMenu({ anchor, venda }), []);
  const fecharMenu = () => setMenu({ anchor: null, venda: null });

  const selecionarOpcao = (opcao) => {
    const { venda } = menu;
    fecharMenu();
    if (venda) alterarEtapa(venda, 'lancado', true, opcao);
  };

  const desmarcarLancada = () => {
    const { venda } = menu;
    fecharMenu();
    if (venda) alterarEtapa(venda, 'lancado', false);
  };

  const handleCopiar = useCallback((venda) => {
    navigator.clipboard.writeText(textoParaCopiar(venda))
      .then(() => avisar('Dados copiados para a área de transferência!'))
      .catch(() => avisar('Não foi possível copiar os dados.', 'error'));
  }, [avisar]);

  // ------------------------------------------------------------------------
  // Listas exibidas
  // ------------------------------------------------------------------------

  const vendasDoDiaFiltradas = useMemo(
    () => vendasDoDia.filter((v) => vendaCorrespondeBusca(v, busca.trim())),
    [vendasDoDia, busca]
  );

  // Agrupa preservando a ordem do servidor (datas e vendas mais recentes primeiro)
  const grupos = useMemo(() => {
    const mapa = new Map();
    agrupado.items.forEach((v) => {
      if (!mapa.has(v.data_venda)) mapa.set(v.data_venda, []);
      mapa.get(v.data_venda).push(v);
    });
    return [...mapa.entries()];
  }, [agrupado.items]);

  const proximoNumero = editando
    ? separarCliente(editando.cliente).numero
    : proximoNumeroCliente(vendasDoDia);

  const renderCard = (venda) => (
    <VendaCard
      key={venda.id}
      venda={venda}
      salvando={salvandoIds.includes(venda.id)}
      onEditar={handleEditar}
      onMarcarLancada={abrirMenuLancamento}
      onToggleEtapa={alterarEtapa}
      onCopiar={handleCopiar}
    />
  );

  const carregando = modoAgrupado ? carregandoAgrupado : carregandoDia;

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: 2, py: 2 }}>
      <Typography variant="h6" color="text.primary" sx={{ mb: 1.5 }}>
        Vendas do dia: {formatarDataBR(dataVenda)}
      </Typography>

      {/* ------------------------------ Formulário ------------------------------ */}
      <Paper variant="outlined" component="form" onSubmit={handleSubmit} sx={{ p: 1.5 }}>
        {editando && (
          <Alert severity="info" sx={{ mb: 1.5, py: 0 }}>
            Editando {editando.cliente} de {formatarDataBR(editando.data_venda)}
          </Alert>
        )}
        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={4} md={2}>
            <TextField
              label="Data da venda"
              type="date"
              size="small"
              value={dataVenda}
              onChange={(e) => setDataVenda(e.target.value)}
              InputLabelProps={{ shrink: true }}
              fullWidth
              disabled={!!editando}
              helperText={editando ? 'Mantida na edição' : null}
            />
          </Grid>
          <Grid item xs={12} sm={8} md={4}>
            <TextField
              label={`Cliente ${proximoNumero || ''}`}
              name="cliente"
              size="small"
              value={form.cliente}
              onChange={handleChange}
              fullWidth
              required
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Telefone"
              name="telefone"
              size="small"
              value={form.telefone}
              onChange={handleChange}
              fullWidth
              required
              placeholder="+55..."
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField select label="Status" name="status" size="small" value={form.status} onChange={handleChange} fullWidth required>
              {OPCOES_STATUS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
          </Grid>

          <Grid item xs={12} sm={4} md={2}>
            <TextField
              label="Dia"
              name="dia"
              size="small"
              value={form.dia}
              onChange={handleChange}
              onBlur={handleDiaBlur}
              fullWidth
              required
              placeholder="Ex: 2302"
            />
          </Grid>
          <Grid item xs={12} sm={8} md={3}>
            <CampoOpcoes rotulo="Período" required erro={erros.periodo}>
              <RadioGroup row name="periodo" value={form.periodo} onChange={handleChange} sx={radioGroupSx}>
                {['Manhã', 'Tarde'].map((p) => (
                  <FormControlLabel key={p} value={p} control={<Radio size="small" />} label={p} />
                ))}
              </RadioGroup>
            </CampoOpcoes>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="CPF/CNPJ"
              name="cpf"
              size="small"
              value={form.cpf}
              onChange={handleChange}
              onBlur={handleCpfBlur}
              fullWidth
              required
              error={!!erros.cpf}
              helperText={erros.cpf || 'Será salvo mascarado: 000.###.###-00'}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={4}>
            <TextField
              label="E-mail"
              name="email"
              type="email"
              size="small"
              value={form.email}
              onChange={handleChange}
              fullWidth
              required={!form.sem_email}
              disabled={form.sem_email}
              error={!!erros.email}
              helperText={erros.email}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <FormControlLabel
                      sx={{ mr: 0, '& .MuiFormControlLabel-label': { fontSize: 12 } }}
                      control={<Checkbox size="small" checked={form.sem_email} onChange={handleSemEmail} sx={{ p: 0.5 }} />}
                      label="Não informado"
                    />
                  </InputAdornment>
                )
              }}
            />
          </Grid>

          <Grid item xs={12} md={7}>
            <CampoOpcoes rotulo="Pagamento" required erro={erros.pagamento}>
              <RadioGroup row name="pagamento" value={form.pagamento} onChange={handleChange} sx={radioGroupSx}>
                {OPCOES_PAGAMENTO.map((p) => (
                  <FormControlLabel key={p} value={p} control={<Radio size="small" />} label={p} />
                ))}
              </RadioGroup>
            </CampoOpcoes>
          </Grid>
          <Grid item xs={12} sm={6} md={2.5}>
            <ToggleButton
              value="antecipado"
              selected={form.antecipado}
              onChange={() => setForm((prev) => ({ ...prev, antecipado: !prev.antecipado }))}
              color="warning"
              size="small"
              fullWidth
              sx={{ height: 40, textTransform: 'none', gap: 0.75, lineHeight: 1.2, whiteSpace: 'nowrap' }}
            >
              {form.antecipado ? <CheckBoxIcon fontSize="small" /> : <CheckBoxOutlineBlankIcon fontSize="small" />}
              Pagamento antecipado
            </ToggleButton>
          </Grid>
          <Grid item xs={12} sm={6} md={2.5}>
            <TextField
              label="PA (opcional)"
              name="pa"
              size="small"
              value={form.pa}
              onChange={handleChange}
              fullWidth
              placeholder="Nº da venda no ERP"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField label="Endereço" name="end" size="small" value={form.end} onChange={handleChange} fullWidth required />
          </Grid>
          <Grid item xs={12} md={6}>
            <TextField
              label="Observação"
              name="observacao"
              size="small"
              value={form.observacao}
              onChange={handleChange}
              fullWidth
              helperText={form.cliente.trim() && !/autorizado por/i.test(form.observacao)
                ? `"${adicionarAutorizacao('', form.cliente)}" será adicionado ao final`
                : null}
            />
          </Grid>

          <Grid item xs={12}>
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" size="small" disabled={enviando}>
                {editando ? 'Atualizar venda' : 'Adicionar venda'}
              </Button>
              <Button variant="text" size="small" onClick={limparFormulario} disabled={enviando}>
                {editando ? 'Cancelar edição' : 'Limpar'}
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Paper>

      {/* ------------------------------ Lista ------------------------------ */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        spacing={1.5}
        sx={{ mt: 2.5, mb: 1 }}
      >
        <Typography variant="h6" color="text.primary" sx={{ whiteSpace: 'nowrap' }}>
          Vendas Cadastradas
        </Typography>
        <TextField
          size="small"
          placeholder={modoAgrupado ? 'Buscar nas datas selecionadas' : `Buscar em ${formatarDataBR(dataVenda)}`}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          sx={{ flex: 1, maxWidth: 420 }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" size="small" onClick={() => setModoAgrupado((v) => !v)}>
          {modoAgrupado ? 'Ver vendas do dia selecionado' : 'Ver vendas agrupadas'}
        </Button>
      </Stack>

      {modoAgrupado && (
        <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
          <Grid container spacing={1.5} alignItems="center">
            <Grid item xs={12} md={6}>
              <Autocomplete
                multiple
                size="small"
                options={datasDisponiveis.map((d) => d.data_venda)}
                value={datasSelecionadas}
                onChange={(_, valor) => setDatasSelecionadas(valor)}
                onOpen={carregarDatas}
                noOptionsText="Nenhuma data encontrada"
                getOptionLabel={(iso) => {
                  const info = datasDisponiveis.find((d) => d.data_venda === iso);
                  return `${formatarDataBR(iso)}${info ? ` (${info.total})` : ''}`;
                }}
                renderInput={(params) => (
                  <TextField {...params} label="Datas" placeholder={datasSelecionadas.length ? '' : 'Todas as datas'} />
                )}
                disableCloseOnSelect
                limitTags={4}
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <TextField label="De" type="date" size="small" value={dataDe} onChange={(e) => setDataDe(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
            </Grid>
            <Grid item xs={6} md={2}>
              <TextField label="Até" type="date" size="small" value={dataAte} onChange={(e) => setDataAte(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
            </Grid>
            <Grid item xs={12} md={2}>
              <Button
                size="small"
                fullWidth
                onClick={() => { setDatasSelecionadas([]); setDataDe(''); setDataAte(''); }}
                disabled={!datasSelecionadas.length && !dataDe && !dataAte}
              >
                Limpar filtros
              </Button>
            </Grid>
          </Grid>
        </Paper>
      )}

      <Box sx={{ height: 4 }}>{carregando && <LinearProgress />}</Box>

      {modoAgrupado ? (
        <>
          {!carregandoAgrupado && agrupado.items.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Nenhuma venda encontrada.
            </Typography>
          )}
          {grupos.map(([data, vendas]) => (
            <Box key={data} sx={{ mb: 2 }}>
              <ListSubheader disableSticky sx={{ px: 0, lineHeight: '32px', bgcolor: 'transparent', fontWeight: 700, color: 'text.primary' }}>
                {formatarDataBR(data)}
              </ListSubheader>
              <Divider />
              {vendas.map(renderCard)}
            </Box>
          ))}
          {agrupado.total > 0 && (
            <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center" sx={{ my: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Exibindo {agrupado.items.length} de {agrupado.total}
              </Typography>
              {agrupado.items.length < agrupado.total && (
                <Button size="small" variant="outlined" disabled={carregandoAgrupado} onClick={() => setLimite((l) => l + PASSO_PAGINA)}>
                  Carregar mais {Math.min(PASSO_PAGINA, agrupado.total - agrupado.items.length)}
                </Button>
              )}
            </Stack>
          )}
        </>
      ) : (
        <>
          {!carregandoDia && vendasDoDiaFiltradas.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {busca.trim() ? 'Nenhuma venda encontrada para a busca.' : 'Nenhuma venda cadastrada ainda.'}
            </Typography>
          )}
          {vendasDoDiaFiltradas.map(renderCard)}
        </>
      )}

      {/* Menu "Marcar venda como lançada" */}
      <Menu anchorEl={menu.anchor} open={Boolean(menu.anchor)} onClose={fecharMenu}>
        {menu.venda?.riscado ? (
          [
            <ListSubheader key="atual" sx={{ lineHeight: '28px' }}>Lançada: {menu.venda.mensagem || '—'}</ListSubheader>,
            <MenuItem key="desmarcar" onClick={desmarcarLancada}>Desmarcar venda lançada</MenuItem>
          ]
        ) : (
          [
            <ListSubheader key="titulo" sx={{ lineHeight: '28px' }}>Marcar venda como lançada</ListSubheader>,
            ...opcoesLancamento.map((opcao) => (
              <MenuItem key={opcao} onClick={() => selecionarOpcao(opcao)}>{opcao}</MenuItem>
            ))
          ]
        )}
      </Menu>

      {/* Confirmação de cliente já cadastrado no dia */}
      <Dialog open={!!duplicado} onClose={() => setDuplicado(null)}>
        <DialogTitle>
          {duplicado?.existente.data_venda === hojeISO() ? 'Cliente já cadastrado hoje' : 'Cliente já cadastrado nesta data'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {duplicado && (
              <>
                <strong>{separarCliente(duplicado.existente.cliente).nome}</strong> já foi cadastrado em{' '}
                {formatarDataBR(duplicado.existente.data_venda)} ({duplicado.existente.cliente.split(':')[0]}).
                Tem certeza que deseja cadastrar novamente?
              </>
            )}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDuplicado(null)}>Não, cancelar</Button>
          <Button onClick={confirmarDuplicado} variant="contained" autoFocus>Sim, cadastrar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={aviso.aberto}
        autoHideDuration={aviso.tipo === 'error' ? 6000 : 3000}
        onClose={fecharAviso}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity={aviso.tipo} variant="filled" onClose={fecharAviso} sx={{ width: '100%' }}>
          {aviso.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CadastroVendas;
