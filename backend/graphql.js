const { graphqlHTTP } = require('express-graphql');
const { buildSchema } = require('graphql');
const jwt = require('jsonwebtoken');

const schema = buildSchema(`
  type Viatura {
    id: ID!
    marca: String!
    modelo: String!
    ano: Int!
    quilometros: Int!
    preco: Float!
    combustivel: String!
    estado: String!
    descricao: String
  }

  type Reserva {
    id: ID!
    dataHora: String!
    observacoes: String
    estado: String!
    viatura: Viatura!
  }

  type Query {
    viaturas(marca: String, combustivel: String, estado: String): [Viatura!]!
    viatura(id: ID!): Viatura
    minhasReservas: [Reserva!]!
  }
`);

function extrairUtilizador(req, jwtSecret) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.slice(7).trim(), jwtSecret, { algorithms: ['HS256'] });
    const id = Number(decoded.sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return { id, email: decoded.email, role: decoded.role };
  } catch {
    return null;
  }
}

function createGraphqlMiddleware(prisma, jwtSecret) {
  return graphqlHTTP((req) => ({
    schema,
    graphiql: process.env.NODE_ENV !== 'production',
    context: { user: extrairUtilizador(req, jwtSecret) },
    customFormatErrorFn: (err) => ({ message: err.message }),
    rootValue: {
      viaturas: async ({ marca, combustivel, estado }) => {
        const where = {
          ...(marca ? { marca: { contains: String(marca).trim(), mode: 'insensitive' } } : {}),
          ...(combustivel ? { combustivel: String(combustivel).toUpperCase() } : {}),
          ...(estado ? { estado: String(estado).toUpperCase() } : {}),
        };
        const rows = await prisma.viatura.findMany({ where, orderBy: { id: 'desc' } });
        return rows.map((r) => ({ ...r, preco: Number(r.preco) }));
      },
      viatura: async ({ id }) => {
        const numId = Number(id);
        if (!Number.isInteger(numId) || numId <= 0) return null;
        const r = await prisma.viatura.findUnique({ where: { id: numId } });
        return r ? { ...r, preco: Number(r.preco) } : null;
      },
      minhasReservas: async (_args, context) => {
        if (!context.user) {
          throw new Error('Autenticação necessária para consultar reservas.');
        }
        const where = context.user.role === 'CLIENTE' ? { userId: context.user.id } : {};
        const rows = await prisma.reserva.findMany({
          where,
          include: { viatura: true },
          orderBy: { criadoEm: 'desc' },
        });
        return rows.map((r) => ({
          ...r,
          dataHora: r.dataHora.toISOString(),
          viatura: { ...r.viatura, preco: Number(r.viatura.preco) },
        }));
      },
    },
  }));
}

module.exports = { createGraphqlMiddleware };