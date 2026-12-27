const readline = require('readline');
const WebSocket = require('ws');

const API_URL = process.env.API_URL || 'http://localhost:3000';
const WS_URL = process.env.WS_URL || 'ws://localhost:3000/ws';

let token = null;
let currentUser = null;
let wsClient = null;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function perguntar(texto) {
  return new Promise((resolve) => rl.question(texto, resolve));
}

function iniciarWebSocket() {
  wsClient = new WebSocket(WS_URL);

  wsClient.on('open', () => {
    console.log('\n[WS] Ligado às notificações em tempo real.');
  });

  wsClient.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      console.log(`\n[WS NOTIFICAÇÃO - ${msg.tipo}]`, msg.mensagem || JSON.stringify(msg.payload));
    } catch {
      console.log('\n[WS]', data.toString());
    }
  });

  wsClient.on('error', () => {
    console.log('\n[WS] Não foi possível ligar ao servidor WebSocket (verifica se o backend está a correr).');
  });
}

async function graphqlQuery(query, variables = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}/graphql`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(json.errors[0].message);
  }
  return json.data;
}

async function listarViaturasGraphQL() {
  const marca = (await perguntar('Filtrar por marca (Enter para todas): ')).trim();
  const query = `
    query ($marca: String) {
      viaturas(marca: $marca) {
        id
        marca
        modelo
        ano
        preco
        combustivel
        estado
      }
    }
  `;
  const data = await graphqlQuery(query, marca ? { marca } : {});
  console.log('\n--- Catálogo de Viaturas (via GraphQL) ---');
  if (data.viaturas.length === 0) {
    console.log('Nenhuma viatura encontrada.');
    return;
  }
  for (const v of data.viaturas) {
    console.log(`#${v.id} | ${v.marca} ${v.modelo} (${v.ano}) | ${v.preco}€ | ${v.combustivel} | ${v.estado}`);
  }
}

async function fazerLogin() {
  const email = (await perguntar('Email: ')).trim();
  const password = (await perguntar('Password: ')).trim();

  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.title || `Erro HTTP ${res.status}`);
  }
  token = data.token;
  currentUser = data.user;
  console.log(`\nLogin efetuado com sucesso! Olá, ${currentUser.nome} (${currentUser.role}).`);
}

async function criarReserva() {
  if (!token) throw new Error('Tens de fazer login primeiro.');
  const viaturaId = Number((await perguntar('ID da viatura: ')).trim());
  const dataHoraInput = (await perguntar('Data e hora (ex: 2027-01-15T10:30:00Z): ')).trim();
  const observacoes = (await perguntar('Observações (opcional): ')).trim();

  const res = await fetch(`${API_URL}/api/reservas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      viaturaId,
      dataHora: dataHoraInput || new Date(Date.now() + 86400000).toISOString(),
      observacoes: observacoes || undefined,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.title || `Erro HTTP ${res.status}`);
  }
  console.log(`\nReserva #${data.id} criada com sucesso para ${data.viatura.marca} ${data.viatura.modelo} (${data.estado}).`);
}

async function verMinhasReservasGraphQL() {
  const query = `
    query {
      minhasReservas {
        id
        dataHora
        estado
        observacoes
        viatura {
          id
          marca
          modelo
        }
      }
    }
  `;
  const data = await graphqlQuery(query);
  console.log('\n--- As Minhas Reservas (via GraphQL) ---');
  if (data.minhasReservas.length === 0) {
    console.log('Ainda não tens reservas.');
    return;
  }
  for (const r of data.minhasReservas) {
    console.log(`#${r.id} | ${r.viatura.marca} ${r.viatura.modelo} | ${r.dataHora} | Estado: ${r.estado}`);
  }
}

async function cancelarReserva() {
  if (!token) throw new Error('Tens de fazer login primeiro.');
  const reservaId = (await perguntar('ID da reserva a cancelar: ')).trim();

  const res = await fetch(`${API_URL}/api/reservas/${reservaId}/estado`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ estado: 'CANCELADA' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.title || `Erro HTTP ${res.status}`);
  }
  console.log(`\nReserva #${data.id} atualizada para ${data.estado}.`);
}

async function menu() {
  iniciarWebSocket();

  while (true) {
    console.log('\n=== AutoStand CLI (Cliente Independente) ===');
    console.log(`Sessão: ${currentUser ? `${currentUser.email} (${currentUser.role})` : 'Não autenticado'}`);
    console.log('1. Listar viaturas (GraphQL)');
    console.log('2. Fazer login (REST)');
    console.log('3. Criar reserva / test-drive (REST)');
    console.log('4. Ver as minhas reservas (GraphQL)');
    console.log('5. Cancelar reserva (REST)');
    console.log('0. Sair');

    const opcao = (await perguntar('Escolha uma opção: ')).trim();
    try {
      if (opcao === '1') await listarViaturasGraphQL();
      else if (opcao === '2') await fazerLogin();
      else if (opcao === '3') await criarReserva();
      else if (opcao === '4') await verMinhasReservasGraphQL();
      else if (opcao === '5') await cancelarReserva();
      else if (opcao === '0') {
        if (wsClient) wsClient.close();
        rl.close();
        console.log('A sair...');
        process.exit(0);
      } else {
        console.log('Opção inválida.');
      }
    } catch (err) {
      console.log(`\n[ERRO] ${err.message}`);
    }
  }
}

menu();