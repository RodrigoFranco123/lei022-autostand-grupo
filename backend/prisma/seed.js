require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const adminHash = await bcrypt.hash('Admin1234!', 10);
  const gestorHash = await bcrypt.hash('Gestor1234!', 10);
  const clienteHash = await bcrypt.hash('Cliente1234!', 10);

  await prisma.user.upsert({
    where: { email: 'admin@autostand.pt' },
    update: {},
    create: {
      nome: 'Administrador AutoStand',
      email: 'admin@autostand.pt',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'gestor@autostand.pt' },
    update: {},
    create: {
      nome: 'Gestor de Stand',
      email: 'gestor@autostand.pt',
      passwordHash: gestorHash,
      role: 'GESTOR',
    },
  });

  const cliente = await prisma.user.upsert({
    where: { email: 'cliente@autostand.pt' },
    update: {},
    create: {
      nome: 'Rodrigo Cliente',
      email: 'cliente@autostand.pt',
      passwordHash: clienteHash,
      role: 'CLIENTE',
    },
  });

  const viaturasIniciais = [
    {
      marca: 'BMW',
      modelo: '320d Touring',
      ano: 2022,
      quilometros: 42000,
      preco: 34900.00,
      combustivel: 'DIESEL',
      matricula: 'AA-12-BB',
      estado: 'DISPONIVEL',
      descricao: 'Carrinha familiar bem equipada, histórico completo na marca.',
    },
    {
      marca: 'Volkswagen',
      modelo: 'Golf 1.5 eTSI',
      ano: 2023,
      quilometros: 18500,
      preco: 26500.00,
      combustivel: 'HIBRIDO',
      matricula: 'CC-34-DD',
      estado: 'DISPONIVEL',
      descricao: 'Mild-hybrid económico com caixa DSG e sensores 360.',
    },
    {
      marca: 'Tesla',
      modelo: 'Model 3 Long Range',
      ano: 2023,
      quilometros: 25000,
      preco: 39800.00,
      combustivel: 'ELETRICO',
      matricula: 'EE-56-FF',
      estado: 'DISPONIVEL',
      descricao: 'Autonomia elevada, autopilot incluído e garantia de bateria.',
    },
    {
      marca: 'Renault',
      modelo: 'Clio TCe 90',
      ano: 2021,
      quilometros: 55000,
      preco: 13900.00,
      combustivel: 'GASOLINA',
      matricula: 'GG-78-HH',
      estado: 'DISPONIVEL',
      descricao: 'Excelente citadino, revisões em dia.',
    },
  ];

  for (const v of viaturasIniciais) {
    await prisma.viatura.upsert({
      where: { matricula: v.matricula },
      update: {},
      create: v,
    });
  }

  const primeiraViatura = await prisma.viatura.findUnique({ where: { matricula: 'AA-12-BB' } });
  const reservasExistentes = await prisma.reserva.count({ where: { userId: cliente.id } });

  if (primeiraViatura && reservasExistentes === 0) {
    await prisma.reserva.create({
      data: {
        dataHora: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        observacoes: 'Interesse em test-drive ao final da tarde.',
        userId: cliente.id,
        viaturaId: primeiraViatura.id,
      },
    });
  }

  console.log('Seed AutoStand concluído com sucesso.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
