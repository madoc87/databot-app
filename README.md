# Databot App (frontend)

Interface web do Databot para:

- **Campanhas**: cadastro, edição e dashboard com gráficos de resultados.
- **Cadastro de vendas**: registro das vendas do dia e controle do lançamento delas no ERP.
- **Configurações**: opções exibidas no menu "Marcar venda como lançada".

Feito em React (Create React App) com Material UI. Os dados ficam no backend
[databot-server](https://github.com/madoc87/databot-server), que precisa estar rodando.

## Requisitos

- Node.js 20+
- Backend `databot-server` rodando (por padrão em `http://localhost:5008`)

## Como rodar em desenvolvimento

```bash
npm install
npm start
```

A aplicação abre em [http://localhost:3008](http://localhost:3008).

As configurações de desenvolvimento ficam em `.env.development`:

| Variável            | Padrão                  | Descrição                       |
| ------------------- | ----------------------- | ------------------------------- |
| `PORT`              | `3008`                  | Porta do servidor de desenvolvimento |
| `REACT_APP_API_URL` | `http://localhost:5008` | Endereço do backend             |

Para valores só da sua máquina, crie um `.env.development.local` (ignorado pelo git).

## Build de produção

```bash
REACT_APP_API_URL=https://seu-backend npm run build
```

Os arquivos ficam na pasta `build/`. O `Dockerfile` gera essa build e a serve com Nginx na porta 80.
Defina `REACT_APP_API_URL` no momento do build, pois o valor é embutido nos arquivos gerados.

## Cadastro de vendas

- **Vendas do dia**: por padrão mostra as vendas da data selecionada (formato dd/mm/aaaa).
- **Ver vendas agrupadas**: todas as vendas, mais recentes primeiro, 30 por vez ("Carregar mais"),
  com filtro por datas específicas ou por período (De/Até).
- **Busca**: o campo ao lado de "Vendas Cadastradas" procura apenas no dia ou nas datas exibidas.
- **CPF/CNPJ**: aceita só números ou com pontuação. O CPF é salvo mascarado (`000.###.###-00`);
  é verificada apenas a quantidade de dígitos (11 para CPF, 14 para CNPJ).
- **E-mail**: obrigatório, a menos que "Não informado" esteja marcado.
- **Observação**: o texto "Autorizado por <primeiro nome do cliente>" é adicionado ao final automaticamente.
- **Cliente repetido**: se o cliente já foi cadastrado na data, o sistema pede confirmação.
- **PA**: campo opcional para o número da venda no ERP.

### Etapas de cada venda

| Pagamento                    | Etapas                                                      |
| ---------------------------- | ----------------------------------------------------------- |
| Na instalação (padrão)       | Lançada no sistema                                          |
| Antecipado                   | Lançada no sistema → Pagamento validado → Comprovante anexado |

Etapas pendentes aparecem em laranja; a venda fica riscada quando todas são concluídas.
Ao marcar como lançada, o nome escolhido no menu fica gravado na venda até ela ser desmarcada,
mesmo que a opção seja removida depois na tela de Configurações.

## Estrutura

```
src/
  App.js                 Rotas e menu superior
  api.js                 Cliente HTTP (axios) e mensagens de erro
  theme.js, ThemeContext.js  Temas claro/escuro
  components/VendaCard.js    Card de uma venda com as etapas
  pages/
    CampanhasList.js     Lista de campanhas
    FormCampanha.js      Cadastro/edição de campanha
    Dashboard.js         Gráficos da campanha
    CadastroVendas.js    Cadastro e listagem de vendas
    Configuracoes.js     Opções do menu de lançamento
  utils/vendas.js        Datas, máscara de CPF/CNPJ, etapas, textos
```
