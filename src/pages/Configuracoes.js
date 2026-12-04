import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import AddIcon from '@mui/icons-material/Add';
import api, { mensagemErro } from '../api';

const Configuracoes = () => {
  const [opcoes, setOpcoes] = useState([]);
  const [salvas, setSalvas] = useState([]);
  const [nova, setNova] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState({ msg: '', tipo: 'success', aberto: false });

  const avisar = (msg, tipo = 'success') => setAviso({ msg, tipo, aberto: true });

  useEffect(() => {
    api.get('/api/configuracoes')
      .then(({ data }) => {
        const lista = data.opcoes_lancamento || [];
        setOpcoes(lista);
        setSalvas(lista);
      })
      .catch((err) => avisar(mensagemErro(err, 'Erro ao carregar as configurações.'), 'error'))
      .finally(() => setCarregando(false));
  }, []);

  const alterado = JSON.stringify(opcoes) !== JSON.stringify(salvas);

  const adicionar = (e) => {
    e.preventDefault();
    const texto = nova.trim();
    if (!texto) return;
    if (opcoes.some((o) => o.toLowerCase() === texto.toLowerCase())) {
      avisar('Essa opção já existe.', 'warning');
      return;
    }
    setOpcoes((prev) => [...prev, texto]);
    setNova('');
  };

  const editar = (i, valor) => setOpcoes((prev) => prev.map((o, idx) => (idx === i ? valor : o)));
  const remover = (i) => setOpcoes((prev) => prev.filter((_, idx) => idx !== i));
  const mover = (i, delta) => setOpcoes((prev) => {
    const j = i + delta;
    if (j < 0 || j >= prev.length) return prev;
    const copia = [...prev];
    [copia[i], copia[j]] = [copia[j], copia[i]];
    return copia;
  });

  const salvar = async () => {
    const limpas = opcoes.map((o) => o.trim()).filter(Boolean);
    if (!limpas.length) {
      avisar('Mantenha ao menos uma opção.', 'warning');
      return;
    }
    setSalvando(true);
    try {
      const { data } = await api.put('/api/configuracoes/opcoes_lancamento', { valor: limpas });
      setOpcoes(data.opcoes_lancamento);
      setSalvas(data.opcoes_lancamento);
      avisar('Configurações salvas.');
    } catch (err) {
      avisar(mensagemErro(err, 'Erro ao salvar as configurações.'), 'error');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', px: 2, py: 2 }}>
      <Typography variant="h6" color="text.primary" sx={{ mb: 1.5 }}>
        Configurações
      </Typography>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" color="text.primary" sx={{ fontWeight: 700 }}>
          Opções de "Marcar venda como lançada"
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Essas opções aparecem no menu ao marcar uma venda como lançada. Remover uma opção daqui não altera as
          vendas já marcadas: elas continuam com o nome gravado até serem desmarcadas.
        </Typography>

        <Box sx={{ height: 4 }}>{carregando && <LinearProgress />}</Box>

        <List dense disablePadding>
          {opcoes.map((opcao, i) => (
            <ListItem key={i} disableGutters sx={{ gap: 0.5 }}>
              <TextField
                size="small"
                value={opcao}
                onChange={(e) => editar(i, e.target.value)}
                fullWidth
                error={!opcao.trim()}
              />
              <Tooltip title="Mover para cima">
                <span>
                  <IconButton size="small" onClick={() => mover(i, -1)} disabled={i === 0}>
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Mover para baixo">
                <span>
                  <IconButton size="small" onClick={() => mover(i, 1)} disabled={i === opcoes.length - 1}>
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Remover opção">
                <IconButton size="small" color="error" onClick={() => remover(i)}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </ListItem>
          ))}
        </List>

        <Stack component="form" direction="row" spacing={1} onSubmit={adicionar} sx={{ mt: 1.5 }}>
          <TextField
            size="small"
            label="Nova opção"
            placeholder="Ex: Env para Carla"
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            fullWidth
          />
          <Button type="submit" variant="outlined" size="small" startIcon={<AddIcon />} disabled={!nova.trim()}>
            Adicionar
          </Button>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <Button variant="contained" size="small" onClick={salvar} disabled={!alterado || salvando || carregando}>
            Salvar
          </Button>
          <Button size="small" onClick={() => setOpcoes(salvas)} disabled={!alterado || salvando}>
            Descartar alterações
          </Button>
        </Stack>
      </Paper>

      <Snackbar
        open={aviso.aberto}
        autoHideDuration={aviso.tipo === 'error' ? 6000 : 3000}
        onClose={() => setAviso((p) => ({ ...p, aberto: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity={aviso.tipo} variant="filled" onClose={() => setAviso((p) => ({ ...p, aberto: false }))}>
          {aviso.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Configuracoes;
