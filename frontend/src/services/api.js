const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function tratarResposta(res) {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.title || data.message || `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function listarViaturas(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.marca) params.append('marca', filtros.marca);
  if (filtros.combustivel) params.append('combustivel', filtros.combustivel);
  if (filtros.estado) params.append('estado', filtros.estado);

  const query = params.toString();
  const res = await fetch(`${API_URL}/api/viaturas${query ? `?${query}` : ''}`);
  return tratarResposta(res);
}

export async function login(credenciais) {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credenciais),
  });
  return tratarResposta(res);
}

export async function registar(dados) {
  const res = await fetch(`${API_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  return tratarResposta(res);
}

export async function criarReserva(token, dados) {
  const res = await fetch(`${API_URL}/api/reservas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dados),
  });
  return tratarResposta(res);
}

export async function listarReservas(token) {
  const res = await fetch(`${API_URL}/api/reservas`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return tratarResposta(res);
}

export async function atualizarEstadoReserva(token, id, estado) {
  const res = await fetch(`${API_URL}/api/reservas/${id}/estado`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ estado }),
  });
  return tratarResposta(res);
}

export async function criarViatura(token, dados) {
  const res = await fetch(`${API_URL}/api/viaturas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(dados),
  });
  return tratarResposta(res);
}

export async function apagarViatura(token, id) {
  const res = await fetch(`${API_URL}/api/viaturas/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return tratarResposta(res);
}