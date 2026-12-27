const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const API_URL = process.env.API_URL || 'http://localhost:3000';

describe('AutoStand Manager — Testes de Integração e Segurança', () => {
  it('GET /api/viaturas responde 200 com paginação e lista de items', async () => {
    const res = await fetch(`${API_URL}/api/viaturas`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data.items));
    assert.equal(typeof data.total, 'number');
  });

  it('Acesso protegido sem token JWT responde 401', async () => {
    const res = await fetch(`${API_URL}/api/reservas`);
    assert.equal(res.status, 401);
  });

  it('Login com credenciais inválidas responde 401', async () => {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'naoexiste@autostand.pt', password: 'PasswordErrada123!' }),
    });
    assert.equal(res.status, 401);
  });

  it('GraphQL: consulta pública de viaturas funciona e minhasReservas exige autenticação', async () => {
    const pubRes = await fetch(`${API_URL}/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ viaturas { id marca modelo } }' }),
    });
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.ok(Array.isArray(pubJson.data.viaturas));

    const privRes = await fetch(`${API_URL}/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ minhasReservas { id estado } }' }),
    });
    const privJson = await privRes.json();
    assert.ok(Array.isArray(privJson.errors));
    assert.match(privJson.errors[0].message, /Autenticação necessária/);
  });

  it('Fluxo de Cliente: registo, login, RBAC (403 ao criar viatura), criar e cancelar reserva', async () => {
    const email = `teste_cli_${Date.now()}@autostand.pt`;
    const password = 'Password123!';

    const regRes = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: 'Cliente Teste', email, password }),
    });
    assert.equal(regRes.status, 201);

    const loginRes = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();
    assert.ok(token);

    const forbidRes = await fetch(`${API_URL}/api/viaturas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        marca: 'Audi',
        modelo: 'A3',
        ano: 2023,
        quilometros: 10000,
        preco: 25000,
        combustivel: 'GASOLINA',
        matricula: `ZZ-${Math.floor(Math.random() * 90 + 10)}-ZZ`,
      }),
    });
    assert.equal(forbidRes.status, 403);

    const listRes = await fetch(`${API_URL}/api/viaturas?estado=DISPONIVEL`);
    const listData = await listRes.json();
    if (listData.items.length > 0) {
      const viaturaId = listData.items[0].id;
      const createRes = await fetch(`${API_URL}/api/reservas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          viaturaId,
          dataHora: new Date(Date.now() + 86400000).toISOString(),
          observacoes: 'Teste automatizado CLI',
        }),
      });
      assert.equal(createRes.status, 201);
      const reserva = await createRes.json();

      const cancelRes = await fetch(`${API_URL}/api/reservas/${reserva.id}/estado`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ estado: 'CANCELADA' }),
      });
      assert.equal(cancelRes.status, 200);
      const cancelada = await cancelRes.json();
      assert.equal(cancelada.estado, 'CANCELADA');
    }
  });
});