require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { createGraphqlMiddleware } = require('./graphql');
const { setupWebSocket } = require('./ws');

// 1. Fail-fast de segredos
const REQUIRED_ENV = ['DATABASE_URL', 'JWT_SECRET'];
const missingEnv = REQUIRED_ENV.filter((k) => !process.env[k] || !process.env[k].trim());
if (missingEnv.length > 0) {
  console.error(`[FATAL] Variáveis obrigatórias em falta: ${missingEnv.join(', ')}`);
  process.exit(1);
}

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const PORT = process.env.PORT || 3000;

const app = express();
const prisma = new PrismaClient();

// 2. CORS, limite de payload e Rate Limiting
app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '10kb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => sendProblem(res, 429, 'Demasiados pedidos', 'Tenta novamente mais tarde.'),
});

function sendProblem(res, status, title, detail) {
  return res.status(status).contentType('application/problem+json').json({ status, title, detail });
}

function parseId(param) {
  return /^[1-9]\d*$/.test(param) ? parseInt(param, 10) : null;
}

const FORBIDDEN_FIELDS = ['id', 'role', 'userId', 'passwordHash', 'criadoEm'];
function hasForbiddenFields(body) {
  return body && typeof body === 'object' && Object.keys(body).some((k) => FORBIDDEN_FIELDS.includes(k));
}

function handlePrismaError(res, err, recurso = 'registo') {
  if (err.code === 'P2002') return sendProblem(res, 409, 'Conflito', `Já existe um ${recurso} com este identificador único.`);
  if (err.code === 'P2025') return sendProblem(res, 404, 'Não encontrado', `O ${recurso} solicitado não existe.`);
  if (err.code === 'P2003') return sendProblem(res, 400, 'Referência inválida', 'A entidade associada não existe.');
  console.error('[DB_ERROR]', err.code || err.message);
  return sendProblem(res, 500, 'Erro interno', 'Ocorreu um erro inesperado no servidor.');
}

// 3. Middlewares de Autenticação e Autorização
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return sendProblem(res, 401, 'Não autenticado', 'Token JWT ausente ou inválido.');
  }
  try {
    const decoded = jwt.verify(header.slice(7).trim(), JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: Number(decoded.sub), email: decoded.email, role: decoded.role };
    return next();
  } catch {
    return sendProblem(res, 401, 'Sessão inválida', 'O token expirou ou é inválido.');
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendProblem(res, 403, 'Acesso recusado', 'Não tens permissão para executar esta operação.');
    }
    return next();
  };
}

// 4. Autenticação (/api/auth)
app.post('/api/auth/register', authLimiter, async (req, res) => {
  if (hasForbiddenFields(req.body)) {
    return sendProblem(res, 400, 'Campos não permitidos', 'Campos reservados são definidos pelo servidor.');
  }
  const { nome, email, password } = req.body || {};
  if (typeof nome !== 'string' || nome.trim().length < 2) {
    return sendProblem(res, 400, 'Nome inválido', 'Indica um nome com pelo menos 2 caracteres.');
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return sendProblem(res, 400, 'Email inválido', 'Indica um email válido.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    return sendProblem(res, 400, 'Password fraca', 'A password deve ter pelo menos 8 caracteres.');
  }
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { nome: nome.trim(), email: email.trim().toLowerCase(), passwordHash, role: 'CLIENTE' },
      select: { id: true, nome: true, email: true, role: true, criadoEm: true },
    });
    return res.status(201).json(user);
  } catch (err) {
    return handlePrismaError(res, err, 'utilizador');
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return sendProblem(res, 400, 'Campos obrigatórios', 'Indica email e password.');
  }
  try {
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendProblem(res, 401, 'Credenciais inválidas', 'Email ou password incorretos.');
    }
    const token = jwt.sign({ sub: String(user.id), email: user.email, role: user.role }, JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: JWT_EXPIRES_IN,
    });
    return res.status(200).json({
      token,
      user: { id: user.id, nome: user.nome, email: user.email, role: user.role },
    });
  } catch (err) {
    return handlePrismaError(res, err, 'utilizador');
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, nome: true, email: true, role: true, criadoEm: true },
    });
    if (!user) return sendProblem(res, 404, 'Não encontrado', 'Utilizador não encontrado.');
    return res.status(200).json(user);
  } catch (err) {
    return handlePrismaError(res, err, 'utilizador');
  }
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  return res.status(200).json({ message: 'Sessão terminada.' });
});

// 5. Viaturas (/api/viaturas)
const COMBUSTIVEIS = ['GASOLINA', 'DIESEL', 'HIBRIDO', 'ELETRICO'];
const ESTADOS_VIATURA = ['DISPONIVEL', 'RESERVADO', 'VENDIDO'];

app.get('/api/viaturas', async (req, res) => {
  try {
    const { marca, combustivel, estado } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const where = {
      ...(marca ? { marca: { contains: String(marca).trim(), mode: 'insensitive' } } : {}),
      ...(combustivel && COMBUSTIVEIS.includes(String(combustivel).toUpperCase())
        ? { combustivel: String(combustivel).toUpperCase() }
        : {}),
      ...(estado && ESTADOS_VIATURA.includes(String(estado).toUpperCase())
        ? { estado: String(estado).toUpperCase() }
        : {}),
    };
    const [total, items] = await Promise.all([
      prisma.viatura.count({ where }),
      prisma.viatura.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          marca: true,
          modelo: true,
          ano: true,
          quilometros: true,
          preco: true,
          combustivel: true,
          estado: true,
          descricao: true,
        },
      }),
    ]);
    return res.status(200).json({ page, limit, total, items });
  } catch (err) {
    return handlePrismaError(res, err, 'viatura');
  }
});

app.get('/api/viaturas/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendProblem(res, 400, 'ID inválido', 'Indica um ID inteiro positivo.');
  try {
    const viatura = await prisma.viatura.findUnique({ where: { id } });
    if (!viatura) return sendProblem(res, 404, 'Não encontrado', 'Viatura não encontrada.');
    return res.status(200).json(viatura);
  } catch (err) {
    return handlePrismaError(res, err, 'viatura');
  }
});

app.post('/api/viaturas', requireAuth, requireRole('GESTOR', 'ADMIN'), async (req, res) => {
  if (hasForbiddenFields(req.body)) return sendProblem(res, 400, 'Campos não permitidos', 'Campos reservados.');
  const { marca, modelo, ano, quilometros, preco, combustivel, matricula, descricao } = req.body || {};
  if (!marca || !modelo || !matricula || !COMBUSTIVEIS.includes(String(combustivel).toUpperCase())) {
    return sendProblem(res, 400, 'Dados inválidos', 'Verifica marca, modelo, matrícula e combustível.');
  }
  try {
    const viatura = await prisma.viatura.create({
      data: {
        marca: String(marca).trim(),
        modelo: String(modelo).trim(),
        ano: Number(ano),
        quilometros: Number(quilometros),
        preco: Number(preco),
        combustivel: String(combustivel).toUpperCase(),
        matricula: String(matricula).trim().toUpperCase(),
        descricao: descricao ? String(descricao).trim() : null,
      },
    });
    if (app.locals.broadcast) app.locals.broadcast('VIATURA_CRIADA', viatura);
    return res.status(201).json(viatura);
  } catch (err) {
    return handlePrismaError(res, err, 'viatura');
  }
});

app.put('/api/viaturas/:id', requireAuth, requireRole('GESTOR', 'ADMIN'), async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendProblem(res, 400, 'ID inválido', 'Indica um ID inteiro positivo.');
  if (hasForbiddenFields(req.body)) return sendProblem(res, 400, 'Campos não permitidos', 'Campos reservados.');
  const { marca, modelo, ano, quilometros, preco, combustivel, estado, descricao } = req.body || {};
  try {
    const data = {};
    if (marca) data.marca = String(marca).trim();
    if (modelo) data.modelo = String(modelo).trim();
    if (ano !== undefined) data.ano = Number(ano);
    if (quilometros !== undefined) data.quilometros = Number(quilometros);
    if (preco !== undefined) data.preco = Number(preco);
    if (combustivel && COMBUSTIVEIS.includes(String(combustivel).toUpperCase())) data.combustivel = String(combustivel).toUpperCase();
    if (estado && ESTADOS_VIATURA.includes(String(estado).toUpperCase())) data.estado = String(estado).toUpperCase();
    if (descricao !== undefined) data.descricao = descricao ? String(descricao).trim() : null;

    const viatura = await prisma.viatura.update({ where: { id }, data });
    if (app.locals.broadcast) app.locals.broadcast('VIATURA_ATUALIZADA', viatura);
    return res.status(200).json(viatura);
  } catch (err) {
    return handlePrismaError(res, err, 'viatura');
  }
});

app.delete('/api/viaturas/:id', requireAuth, requireRole('GESTOR', 'ADMIN'), async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return sendProblem(res, 400, 'ID inválido', 'Indica um ID inteiro positivo.');
  try {
    await prisma.viatura.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    return handlePrismaError(res, err, 'viatura');
  }
});

// 6. Reservas / Test-Drive (/api/reservas)
const ESTADOS_RESERVA = ['PENDENTE', 'CONFIRMADA', 'CANCELADA', 'CONCLUIDA'];

app.get('/api/reservas', requireAuth, async (req, res) => {
  try {
    const where = req.user.role === 'CLIENTE' ? { userId: req.user.id } : {};
    const reservas = await prisma.reserva.findMany({
      where,
      include: {
        viatura: { select: { id: true, marca: true, modelo: true, matricula: true, estado: true } },
        user: { select: { id: true, nome: true, email: true } },
      },
      orderBy: { criadoEm: 'desc' },
    });
    return res.status(200).json(reservas);
  } catch (err) {
    return handlePrismaError(res, err, 'reserva');
  }
});

app.post('/api/reservas', requireAuth, async (req, res) => {
  if (hasForbiddenFields(req.body)) return sendProblem(res, 400, 'Campos não permitidos', 'Campos reservados.');
  const { viaturaId, dataHora, observacoes } = req.body || {};
  if (!Number.isInteger(viaturaId) || !dataHora) {
    return sendProblem(res, 400, 'Dados inválidos', 'Indica viaturaId (inteiro) e dataHora válida.');
  }
  const parsedDate = new Date(dataHora);
  if (Number.isNaN(parsedDate.getTime())) {
    return sendProblem(res, 400, 'Data inválida', 'Formato de data/hora inválido.');
  }
  try {
    const viatura = await prisma.viatura.findUnique({ where: { id: viaturaId } });
    if (!viatura) return sendProblem(res, 404, 'Não encontrado', 'A viatura selecionada não existe.');
    if (viatura.estado === 'VENDIDO') return sendProblem(res, 409, 'Indisponível', 'Esta viatura já foi vendida.');

    const reserva = await prisma.reserva.create({
      data: {
        userId: req.user.id,
        viaturaId,
        dataHora: parsedDate,
        observacoes: observacoes ? String(observacoes).trim() : null,
      },
      include: { viatura: { select: { id: true, marca: true, modelo: true } } },
    });
    if (app.locals.broadcast) app.locals.broadcast('RESERVA_CRIADA', reserva);
    return res.status(201).json(reserva);
  } catch (err) {
    return handlePrismaError(res, err, 'reserva');
  }
});

app.patch('/api/reservas/:id/estado', requireAuth, async (req, res) => {
  const id = parseId(req.params.id);
  const { estado } = req.body || {};
  if (!id || !ESTADOS_RESERVA.includes(String(estado).toUpperCase())) {
    return sendProblem(res, 400, 'Pedido inválido', 'Indica um ID válido e um estado permitido.');
  }
  const novoEstado = String(estado).toUpperCase();
  try {
    const reserva = await prisma.reserva.findUnique({ where: { id } });
    if (!reserva) return sendProblem(res, 404, 'Não encontrado', 'Reserva não encontrada.');

    if (req.user.role === 'CLIENTE') {
      if (reserva.userId !== req.user.id || novoEstado !== 'CANCELADA') {
        return sendProblem(res, 403, 'Acesso recusado', 'Clientes apenas podem cancelar as suas próprias reservas.');
      }
    }

    const atualizada = await prisma.reserva.update({ where: { id }, data: { estado: novoEstado } });
    if (app.locals.broadcast) app.locals.broadcast('RESERVA_ATUALIZADA', atualizada);
    return res.status(200).json(atualizada);
  } catch (err) {
    return handlePrismaError(res, err, 'reserva');
  }
});

// 7. Administração (/api/admin)
app.get('/api/admin/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, nome: true, email: true, role: true, criadoEm: true, _count: { select: { reservas: true } } },
      orderBy: { id: 'asc' },
    });
    return res.status(200).json(users);
  } catch (err) {
    return handlePrismaError(res, err, 'utilizador');
  }
});

// 8. GraphQL (/graphql)
app.use('/graphql', createGraphqlMiddleware(prisma, JWT_SECRET));

app.use((req, res) => sendProblem(res, 404, 'Rota inexistente', `Rota '${req.originalUrl}' não encontrada.`));

const server = http.createServer(app);
const { broadcast } = setupWebSocket(server);
app.locals.broadcast = broadcast;

server.listen(PORT, () => {
  console.log(`AutoStand API (REST + GraphQL + WS) a executar em http://localhost:${PORT}`);
});