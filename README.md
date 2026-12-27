# LEI022 - Projeto Aplicado: AutoStand

Aplicação full-stack integrada para gestão de um **Stand Automóvel**, desenvolvida em grupo por 3 estudantes no âmbito da unidade curricular de Laboratório de Desenvolvimento de Software (2026/27).

## 1. Problema, Domínio e Utilizadores

A aplicação resolve a gestão centralizada de stock de viaturas, pedidos de test-drive/reserva e acompanhamento em tempo real do estado comercial de um stand automóvel.

### Papéis de Utilizador (RBAC)
- **`CLIENTE`**: Consulta o catálogo público, cria conta, submete reservas/pedidos de test-drive e consulta/cancela apenas as suas próprias reservas (Ownership).
- **`GESTOR`**: Gere o inventário de viaturas (criar, editar, alterar estado) e aprova/conclui reservas dos clientes.
- **`ADMIN`**: Acesso total ao sistema, incluindo gestão de utilizadores e papéis.

## 2. Divisão de Trabalho no Grupo (3 Elementos)

| Elemento | Branch sugerida | Responsabilidade | Pastas |
| :--- | :--- | :--- | :--- |
| **Elemento 1 (Rodrigo Franco)** | `feat/backend-core` | Repositório inicial, Base de dados PostgreSQL + Prisma ORM, `seed.js`, Autenticação JWT + bcrypt, RBAC/Ownership e API REST de `Viaturas` e `Reservas`. | `backend/prisma/`, `backend/server.js`, `backend/.env.example`, `.gitignore` |
| **Elemento 2 (Tomás Lopes)** | `feat/frontend-react` | Interface Web em React + Vite: catálogo público com filtros, login/registo, área de cliente (reservas) e painel de gestão de viaturas. | `frontend/` |
| **Elemento 3 (Miguel Silva)** | `feat/cli-realtime-tests` | Comunicação alternativa (GraphQL / WebSockets), programa cliente independente (`cliente-cli/`), testes (Postman/automatizados) e documentação final. | `backend/graphql.js`, `backend/ws.js`, `cliente-cli/`, `tests/` |

## 3. Instalação e Arranque (Parte 1 — Backend)

```bash
cd backend
npm install
# Copiar .env.example para .env e ajustar DATABASE_URL e JWT_SECRET
npx prisma migrate dev --name init_autostand
node prisma/seed.js
node server.js
```

### Contas de Teste (`seed.js`)
| Papel | Email | Password |
| :--- | :--- | :--- |
| `ADMIN` | `admin@autostand.pt` | `Admin1234!` |
| `GESTOR` | `gestor@autostand.pt` | `Gestor1234!` |
| `CLIENTE` | `cliente@autostand.pt` | `Cliente1234!` |

## 4. Endpoints REST Implementados (Base URL: `http://localhost:3000/api`)

### Autenticação
- `POST /api/auth/register` — Registo de novo cliente (papel atribuído pelo servidor: `CLIENTE`)
- `POST /api/auth/login` — Autenticação e emissão de JWT (`HS256`)
- `GET /api/auth/me` — Perfil do utilizador autenticado (requer JWT)
- `POST /api/auth/logout` — Terminação lógica da sessão (requer JWT)

### Viaturas
- `GET /api/viaturas` — Catálogo público paginado (filtros: `marca`, `combustivel`, `estado`, `page`, `limit`)
- `GET /api/viaturas/:id` — Detalhe público da viatura
- `POST /api/viaturas` — Criar viatura (`GESTOR` / `ADMIN`)
- `PUT /api/viaturas/:id` — Atualizar viatura (`GESTOR` / `ADMIN`)
- `DELETE /api/viaturas/:id` — Eliminar viatura (`GESTOR` / `ADMIN`)

### Reservas / Test-Drive (Ownership + RBAC)
- `GET /api/reservas` — `CLIENTE` vê apenas as suas; `GESTOR`/`ADMIN` veem todas
- `POST /api/reservas` — Criar pedido de reserva/test-drive (requer JWT)
- `PATCH /api/reservas/:id/estado` — Aprovar/cancelar/concluir reserva (`GESTOR`/`ADMIN`, ou `CLIENTE` para cancelar a própria)

### Administração
- `GET /api/admin/users` — Listar utilizadores (`ADMIN`)

## 5. Declaração de Utilização de IA
- Ferramenta: Gemini (Google)
- Finalidade: Apoio na estruturação inicial do repositório, esquema Prisma, seed de dados e servidor REST seguro.
