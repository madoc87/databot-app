import axios from 'axios';

const api = axios.create({
  // Em desenvolvimento, usa o backend local caso REACT_APP_API_URL não esteja definido
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5008',
  // Evita que a tela fique "carregando" para sempre se o backend não responder
  timeout: 15008,
});

// Extrai uma mensagem de erro legível de uma falha do axios
export const mensagemErro = (error, padrao = 'Erro ao comunicar com o servidor.') => {
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.code === 'ECONNABORTED') return 'O servidor demorou para responder. Tente novamente.';
  if (error?.request && !error?.response) return 'Não foi possível conectar ao servidor.';
  return padrao;
};

export default api;
