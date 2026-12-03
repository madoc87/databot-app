import React, { memo } from 'react';
import {
  Box,
  Card,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import EditIcon from '@mui/icons-material/Edit';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import FormatStrikethroughIcon from '@mui/icons-material/FormatStrikethrough';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { etapasDaVenda, formatarDataHoraBR, vendaConcluida } from '../utils/vendas';

// Linha "Rótulo: valor" com o rótulo em negrito
const Campo = ({ rotulo, children, sx }) => (
  <Typography variant="body2" color="text.primary" sx={{ lineHeight: 1.45, wordBreak: 'break-word', ...sx }}>
    <Box component="strong" sx={{ fontWeight: 700 }}>{rotulo}:</Box> {children}
  </Typography>
);

const VendaCard = ({ venda, salvando, onEditar, onMarcarLancada, onToggleEtapa, onCopiar }) => {
  const theme = useTheme();
  const etapas = etapasDaVenda(venda);
  const concluida = vendaConcluida(venda);
  const pendenteAntecipado = venda.antecipado && venda.riscado && !concluida;

  const corBorda = concluida
    ? theme.palette.success.main
    : pendenteAntecipado
      ? theme.palette.warning.main
      : 'transparent';

  const riscadoSx = concluida
    ? {
        textDecoration: 'line-through',
        '& .MuiTypography-root': { color: theme.palette.custom.strikethrough }
      }
    : {};

  return (
    <Card
      variant="outlined"
      sx={{ mt: 1, px: 1.5, py: 1, borderLeft: `4px solid ${corBorda}`, opacity: salvando ? 0.7 : 1 }}
    >
      {/* Cabeçalho: cliente, ações */}
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
        <Box sx={{ minWidth: 0, ...riscadoSx }}>
          <Typography variant="subtitle2" color="text.primary" sx={{ fontWeight: 700 }}>
            {venda.cliente}
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
          {salvando && <CircularProgress size={16} sx={{ mr: 0.5 }} />}
          <Tooltip title="Editar venda">
            <span>
              <IconButton size="small" onClick={() => onEditar(venda)} disabled={salvando}>
                <EditIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={venda.riscado ? 'Desmarcar venda lançada' : 'Marcar venda como lançada'}>
            <span>
              <IconButton
                size="small"
                color={venda.riscado ? 'success' : 'default'}
                onClick={(e) => onMarcarLancada(venda, e.currentTarget)}
                disabled={salvando}
              >
                <FormatStrikethroughIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Copiar dados da venda">
            <IconButton size="small" onClick={() => onCopiar(venda)}>
              <ContentCopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Etapas */}
      <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" sx={{ my: 0.5 }}>
        {venda.antecipado ? (
          <Chip size="small" color="info" variant="outlined" label="Pagamento antecipado" />
        ) : null}
        {etapas.map((etapa) => {
          const rotulo = etapa.chave === 'lancado' && etapa.feito && venda.mensagem
            ? venda.mensagem
            : etapa.rotulo;
          const dica = etapa.feito
            ? `${etapa.rotulo}${etapa.em ? ` em ${formatarDataHoraBR(etapa.em)}` : ''} — clique para desmarcar`
            : `Pendente: ${etapa.rotulo} — clique para marcar`;
          return (
            <Tooltip key={etapa.chave} title={dica}>
              <Chip
                size="small"
                icon={etapa.feito ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />}
                color={etapa.feito ? 'success' : 'warning'}
                variant={etapa.feito ? 'filled' : 'outlined'}
                label={etapa.feito ? rotulo : `${etapa.rotulo} pendente`}
                disabled={salvando}
                onClick={(e) =>
                  etapa.chave === 'lancado'
                    ? onMarcarLancada(venda, e.currentTarget)
                    : onToggleEtapa(venda, etapa.chave, !etapa.feito)
                }
              />
            </Tooltip>
          );
        })}
      </Stack>

      {/* Dados */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
          columnGap: 2,
          ...riscadoSx
        }}
      >
        <Campo rotulo="Status">{venda.status}</Campo>
        <Campo rotulo="Telefone">{venda.telefone}</Campo>
        <Campo rotulo="Dia">{venda.dia} – {venda.periodo}</Campo>
        <Campo rotulo="Pagamento">{venda.pagamento}</Campo>
        <Campo rotulo="CPF/CNPJ">{venda.cpf}</Campo>
        <Campo rotulo="E-mail">{venda.sem_email ? 'Não informado' : venda.email}</Campo>
        {venda.pa ? <Campo rotulo="PA">{venda.pa}</Campo> : null}
        <Campo rotulo="End" sx={{ gridColumn: '1 / -1' }}>{venda.end}</Campo>
        {venda.observacao ? (
          <Campo rotulo="Observação" sx={{ gridColumn: '1 / -1' }}>{venda.observacao}</Campo>
        ) : null}
      </Box>
    </Card>
  );
};

export default memo(VendaCard);
