import { useEffect, useState } from 'react';
import {
  listarViaturas,
  login,
  registar,
  criarReserva,
  listarReservas,
  atualizarEstadoReserva,
  criarViatura,
  apagarViatura,
} from './services/api';

function obterFotosViatura(v) {
  const texto = `${v.marca} ${v.modelo}`.toLowerCase();

  if (texto.includes('clio')) {
    return ['/carros/clio.jpg', '/carros/clio-2.jpg', '/carros/clio-3.jpg'];
  }
  if (texto.includes('tesla') || texto.includes('model 3')) {
    return ['/carros/tesla.jpg', '/carros/tesla-2.jpg', '/carros/tesla-3.jpg'];
  }
  if (texto.includes('golf')) {
    return ['/carros/golf.jpg', '/carros/golf-2.jpg', '/carros/golf-3.jpg'];
  }
  if (texto.includes('bmw') || texto.includes('320')) {
    return ['/carros/bmw.jpg', '/carros/bmw-2.jpg', '/carros/bmw-3.jpg'];
  }
  if (texto.includes('mercedes') || texto.includes('a180')) {
    return ['/carros/mercedes.jpg', '/carros/mercedes-2.jpg', '/carros/mercedes-3.jpg'];
  }
  if (texto.includes('audi') || texto.includes('a3')) {
    return ['/carros/audi.jpg', '/carros/audi-2.jpg', '/carros/audi-3.jpg'];
  }
  if (texto.includes('peugeot') || texto.includes('208')) {
    return ['/carros/peugeot.jpg', '/carros/peugeot-2.jpg', '/carros/peugeot-3.jpg'];
  }
  if (texto.includes('seat') || texto.includes('leon')) {
    return ['/carros/seat.jpg', '/carros/seat-2.jpg', '/carros/seat-3.jpg'];
  }
  if (texto.includes('mini')) {
    return ['/carros/mini.jpg', '/carros/mini-2.jpg', '/carros/mini-3.jpg'];
  }
  if (texto.includes('porsche') || texto.includes('911')) {
    return ['/carros/porsche.jpg', '/carros/porsche-2.jpg', '/carros/porsche-3.jpg'];
  }

  return ['/carros/porsche.jpg'];
}

function obterFotoViatura(v) {
  return obterFotosViatura(v)[0];
}

function obterCategoriaViatura(v) {
  const texto = `${v.marca} ${v.modelo}`.toLowerCase();
  if (texto.includes('porsche') || texto.includes('911')) return 'DESPORTIVO';
  if (texto.includes('touring')) return 'CARRINHA';
  if (texto.includes('tesla') || texto.includes('model 3')) return 'BERLINA';
  if (texto.includes('clio') || texto.includes('208') || texto.includes('mini')) return 'CITADINO';
  if (texto.includes('golf') || texto.includes('a3') || texto.includes('a180') || texto.includes('leon')) return 'HATCHBACK';
  return 'OUTROS';
}

const VENDIDOS_EXEMPLO = [
  {
    id: 'vendido-1',
    marca: 'Audi',
    modelo: 'A3 Sportback 35 TFSI',
    ano: 2021,
    quilometros: 41000,
    preco: 29900,
    combustivel: 'GASOLINA',
    estado: 'VENDIDA',
    descricao: 'Entregue ao cliente com revisão completa e garantia de 24 meses.',
  },
  {
    id: 'vendido-2',
    marca: 'BMW',
    modelo: '320d Touring Pack M',
    ano: 2020,
    quilometros: 68000,
    preco: 31800,
    combustivel: 'DIESEL',
    estado: 'VENDIDA',
    descricao: 'Histórico completo na marca. Vendida em menos de 10 dias.',
  },
];

const DEPOIMENTOS = [
  {
    nome: 'João Ferreira',
    carro: 'BMW 320d Touring',
    texto: 'Atendimento impecável do início ao fim. Fizeram uma avaliação super justa na minha retoma e entregaram o carro como novo.',
  },
  {
    nome: 'Mariana Costa',
    carro: 'Volkswagen Golf 1.5 eTSI',
    texto: 'Processo rápido, transparente e sem surpresas. Recomendo a 100% a quem procura qualidade e confiança.',
  },
  {
    nome: 'Ricardo Mendes',
    carro: 'Tesla Model 3 Long Range',
    texto: 'Agendei o test-drive online em segundos. A equipa esclareceu todas as dúvidas sobre carregamento elétrico.',
  },
];

function LogoAutoStand({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" fill="#121212" stroke="#c5a880" strokeWidth="2.5" />
      <path d="M12 41L19 25C20.2 22.4 22.7 21 25.5 21H38.5C41.3 21 43.8 22.4 45 25L52 41" stroke="#c5a880" strokeWidth="3" strokeLinecap="square" />
      <path d="M10 41H54" stroke="#f5f5f5" strokeWidth="3" strokeLinecap="square" />
      <circle cx="21" cy="43" r="4" fill="#c5a880" />
      <circle cx="43" cy="43" r="4" fill="#c5a880" />
    </svg>
  );
}

export default function App() {
  const [view, setView] = useState('home');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('autostand_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('autostand_token') || '');

  const [viaturas, setViaturas] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [filtros, setFiltros] = useState({
    marca: '',
    combustivel: '',
    estado: '',
    categoria: '',
    precoMax: 150000,
    kmMax: 150000,
  });
  const [slideIndex, setSlideIndex] = useState(0);

  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Auth
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ nome: '', email: '', password: '' });

  // Reserva modal
  const [viaturaReserva, setViaturaReserva] = useState(null);
  const [reservaForm, setReservaForm] = useState({ dataHora: '', observacoes: '' });

  // Galeria modal
  const [viaturaGaleria, setViaturaGaleria] = useState(null);
  const [fotoAtivaIndex, setFotoAtivaIndex] = useState(0);

  // Nova viatura
  const [novaViatura, setNovaViatura] = useState({
    marca: '',
    modelo: '',
    ano: 2024,
    quilometros: 0,
    preco: 25000,
    combustivel: 'GASOLINA',
    matricula: '',
    descricao: '',
  });

  // Formulário de contacto fictício
  const [contactoForm, setContactoForm] = useState({
    nome: '',
    email: '',
    telefone: '',
    assunto: 'Informação Geral',
    mensagem: '',
  });

  async function carregarViaturas() {
    try {
      setErro('');
      const data = await listarViaturas({
        marca: filtros.marca,
        combustivel: filtros.combustivel,
        estado: filtros.estado,
      });
      setViaturas(data.items || []);
    } catch (e) {
      setErro(e.message);
    }
  }

  async function carregarReservas() {
    if (!token) return;
    try {
      setErro('');
      const data = await listarReservas(token);
      setReservas(Array.isArray(data) ? data : data.items || []);
    } catch (e) {
      setErro(e.message);
    }
  }

  useEffect(() => {
    carregarViaturas();
  }, [filtros.marca, filtros.combustivel, filtros.estado]);

  useEffect(() => {
    if (view === 'reservas' && token) {
      carregarReservas();
    }
  }, [view, token]);

  useEffect(() => {
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws';
    let ws;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = () => {
        carregarViaturas();
        if (token) carregarReservas();
      };
    } catch {
      // Backend offline
    }
    return () => {
      if (ws) ws.close();
    };
  }, [token]);

  const destaques = viaturas.slice(0, 4);

  useEffect(() => {
    if (destaques.length === 0) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % destaques.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [destaques.length]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setErro('');
    setSucesso('');
    try {
      if (authMode === 'register') {
        await registar(authForm);
        setSucesso('Conta criada com sucesso! Podes agora iniciar sessão.');
        setAuthMode('login');
      } else {
        const data = await login({ email: authForm.email, password: authForm.password });
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('autostand_token', data.token);
        localStorage.setItem('autostand_user', JSON.stringify(data.user));
        setView('stock');
        setSucesso(`Bem-vindo, ${data.user.nome}!`);
      }
    } catch (err) {
      setErro(err.message);
    }
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    localStorage.removeItem('autostand_token');
    localStorage.removeItem('autostand_user');
    setView('home');
  }

  async function handleCriarReserva(e) {
    e.preventDefault();
    if (!token) {
      setViaturaReserva(null);
      setView('auth');
      return;
    }
    try {
      setErro('');
      await criarReserva(token, {
        viaturaId: viaturaReserva.id,
        dataHora: new Date(reservaForm.dataHora).toISOString(),
        observacoes: reservaForm.observacoes,
      });
      setSucesso(`Reserva criada para ${viaturaReserva.marca} ${viaturaReserva.modelo}!`);
      setViaturaReserva(null);
      setReservaForm({ dataHora: '', observacoes: '' });
      carregarReservas();
    } catch (err) {
      setErro(err.message);
    }
  }

  async function handleCancelarReserva(id) {
    try {
      setErro('');
      await atualizarEstadoReserva(token, id, 'CANCELADA');
      setSucesso('Reserva cancelada.');
      carregarReservas();
    } catch (err) {
      setErro(err.message);
    }
  }

  async function handleCriarViatura(e) {
    e.preventDefault();
    try {
      setErro('');
      await criarViatura(token, {
        ...novaViatura,
        ano: Number(novaViatura.ano),
        quilometros: Number(novaViatura.quilometros),
        preco: Number(novaViatura.preco),
      });
      setSucesso('Viatura adicionada ao stock!');
      setNovaViatura({
        marca: '',
        modelo: '',
        ano: 2024,
        quilometros: 0,
        preco: 25000,
        combustivel: 'GASOLINA',
        matricula: '',
        descricao: '',
      });
      carregarViaturas();
    } catch (err) {
      setErro(err.message);
    }
  }

  async function handleApagarViatura(id) {
    try {
      setErro('');
      await apagarViatura(token, id);
      setSucesso('Viatura removida.');
      carregarViaturas();
    } catch (err) {
      setErro(err.message);
    }
  }

  function handleContactoSubmit(e) {
    e.preventDefault();
    setSucesso('Mensagem enviada com sucesso! A nossa equipa entrará em contacto brevemente (envio simulado).');
    setContactoForm({
      nome: '',
      email: '',
      telefone: '',
      assunto: 'Informação Geral',
      mensagem: '',
    });
  }

  const podeGerir = user && (user.role === 'GESTOR' || user.role === 'ADMIN');

  const baseStock =
    filtros.estado === '' || filtros.estado === 'VENDIDA'
      ? [...viaturas, ...VENDIDOS_EXEMPLO]
      : viaturas;

  const stockParaMostrar = baseStock.filter((v) => {
    const matchMarca =
      !filtros.marca ||
      v.marca.toLowerCase().includes(filtros.marca.toLowerCase()) ||
      v.modelo.toLowerCase().includes(filtros.marca.toLowerCase());
    const matchComb = !filtros.combustivel || v.combustivel === filtros.combustivel;
    const matchEstado = !filtros.estado || v.estado === filtros.estado;
    const matchCategoria = !filtros.categoria || obterCategoriaViatura(v) === filtros.categoria;
    const matchPreco = Number(v.preco) <= Number(filtros.precoMax);
    const matchKm = Number(v.quilometros) <= Number(filtros.kmMax);

    return matchMarca && matchComb && matchEstado && matchCategoria && matchPreco && matchKm;
  });

  return (
    <div className="container">
      <header>
        <div className="brand" onClick={() => setView('home')}>
          <LogoAutoStand size={44} />
          <div>
            <h1>AutoStand Manager</h1>
            <p>LEI022 · Viaturas Selecionadas e Reservas em Tempo Real</p>
          </div>
        </div>
        <nav>
          <button
            className={view === 'home' ? '' : 'secondary'}
            onClick={() => setView('home')}
          >
            Início
          </button>
          <button
            className={view === 'stock' ? '' : 'secondary'}
            onClick={() => setView('stock')}
          >
            Stock
          </button>
          <button
            className={view === 'contactos' ? '' : 'secondary'}
            onClick={() => setView('contactos')}
          >
            Contactos
          </button>
          {user && (
            <button
              className={view === 'reservas' ? '' : 'secondary'}
              onClick={() => setView('reservas')}
            >
              Minhas Reservas
            </button>
          )}
          {podeGerir && (
            <button
              className={view === 'gestao' ? '' : 'secondary'}
              onClick={() => setView('gestao')}
            >
              Gestão
            </button>
          )}
          {!user ? (
            <button onClick={() => setView('auth')}>Entrar / Registar</button>
          ) : (
            <button className="danger" onClick={handleLogout}>
              Sair ({user.nome})
            </button>
          )}
        </nav>
      </header>

      {erro && <div className="alert error">{erro}</div>}
      {sucesso && <div className="alert success">{sucesso}</div>}

      {/* === PÁGINA PRINCIPAL === */}
      {view === 'home' && (
        <>
          <section className="hero-banner">
            <div className="hero-logo">
              <LogoAutoStand size={76} />
              <span className="badge">Stand Automóvel Premium</span>
            </div>
            <h2>
              O seu próximo carro espera na <span>AutoStand</span>
            </h2>
            <p>
              Viaturas selecionadas com histórico verificado, garantia incluída e agendamento de test-drive online em tempo real.
            </p>
            <div className="hero-actions">
              <button onClick={() => setView('stock')}>Ver Todo o Stock</button>
              <button className="secondary" onClick={() => setView('contactos')}>
                Falar Connosco
              </button>
            </div>
          </section>

          {/* Carrossel com os melhores carros */}
          {destaques.length > 0 && (
            <section className="card">
              <div className="carousel-header">
                <h2 style={{ marginBottom: 0 }}>Em Destaque no Stand</h2>
                <div className="carousel-controls">
                  <button
                    className="secondary"
                    onClick={() =>
                      setSlideIndex((prev) => (prev - 1 + destaques.length) % destaques.length)
                    }
                  >
                    ‹ Anterior
                  </button>
                  <button
                    className="secondary"
                    onClick={() => setSlideIndex((prev) => (prev + 1) % destaques.length)}
                  >
                    Seguinte ›
                  </button>
                </div>
              </div>

              {(() => {
                const atual = destaques[slideIndex % destaques.length];
                return (
                  <div className="carousel-slide">
                    <img
                      src={obterFotoViatura(atual)}
                      alt={`${atual.marca} ${atual.modelo}`}
                      className="carousel-image"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setViaturaGaleria(atual);
                        setFotoAtivaIndex(0);
                      }}
                    />
                    <div className="carousel-info">
                      <div className="badges">
                        <span className="badge">DESTAQUE</span>
                        <span className="badge">{atual.combustivel}</span>
                      </div>
                      <h3>
                        {atual.marca} {atual.modelo} ({atual.ano})
                      </h3>
                      <p className="price" style={{ fontSize: '1.8rem' }}>
                        {Number(atual.preco).toLocaleString('pt-PT')} €
                      </p>
                      <p className="car-desc">
                        {Number(atual.quilometros).toLocaleString('pt-PT')} km · {atual.descricao}
                      </p>
                      <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                        <button
                          onClick={() => {
                            if (!user) {
                              setView('auth');
                              return;
                            }
                            setViaturaReserva(atual);
                          }}
                        >
                          Agendar Test-Drive
                        </button>
                        <button className="secondary" onClick={() => setView('stock')}>
                          Ver Stock
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="carousel-dots">
                {destaques.map((_, idx) => (
                  <button
                    key={idx}
                    className={`dot ${idx === slideIndex % destaques.length ? 'active' : ''}`}
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Mini banner de retoma */}
          <section className="retoma-banner">
            <div>
              <h3>Aceitamos o seu carro como retoma!</h3>
              <p>
                Traga a sua viatura atual para uma avaliação rápida, gratuita e transparente na troca pelo seu próximo automóvel.
              </p>
            </div>
            <button onClick={() => setView('contactos')}>Pedir Avaliação</button>
          </section>

          {/* Depoimentos de clientes */}
          <section className="card">
            <h2>O que dizem os nossos clientes</h2>
            <div className="testimonials-grid">
              {DEPOIMENTOS.map((d, i) => (
                <div key={i} className="testimonial-card">
                  <div className="stars">★★★★★</div>
                  <p className="testimonial-text">"{d.texto}"</p>
                  <div>
                    <div className="testimonial-author">{d.nome}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Comprou: {d.carro}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* === PÁGINA STOCK === */}
      {view === 'stock' && (
        <section className="card">
          <h2>Stock de Viaturas</h2>
          <div className="filters">
            <label>
              Marca / Modelo
              <input
                placeholder="Ex: BMW, Golf..."
                value={filtros.marca}
                onChange={(e) => setFiltros({ ...filtros, marca: e.target.value })}
              />
            </label>

            <label>
              Categoria
              <select
                value={filtros.categoria}
                onChange={(e) => setFiltros({ ...filtros, categoria: e.target.value })}
              >
                <option value="">Todas</option>
                <option value="CITADINO">Citadino</option>
                <option value="HATCHBACK">Hatchback</option>
                <option value="BERLINA">Berlina</option>
                <option value="CARRINHA">Carrinha</option>
                <option value="DESPORTIVO">Desportivo</option>
              </select>
            </label>

            <label>
              Combustível
              <select
                value={filtros.combustivel}
                onChange={(e) => setFiltros({ ...filtros, combustivel: e.target.value })}
              >
                <option value="">Todos</option>
                <option value="GASOLINA">Gasolina</option>
                <option value="DIESEL">Diesel</option>
                <option value="HIBRIDO">Híbrido</option>
                <option value="ELETRICO">Elétrico</option>
              </select>
            </label>

            <label>
              Estado
              <select
                value={filtros.estado}
                onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}
              >
                <option value="">Todos</option>
                <option value="DISPONIVEL">Disponível</option>
                <option value="RESERVADA">Reservada</option>
                <option value="VENDIDA">Vendida</option>
              </select>
            </label>

            <label className="range-label">
              <span>
                Preço máx.: <strong>{Number(filtros.precoMax).toLocaleString('pt-PT')} €</strong>
              </span>
              <input
                type="range"
                min="10000"
                max="150000"
                step="1000"
                value={filtros.precoMax}
                onChange={(e) => setFiltros({ ...filtros, precoMax: e.target.value })}
              />
            </label>

            <label className="range-label">
              <span>
                KM máx.: <strong>{Number(filtros.kmMax).toLocaleString('pt-PT')} km</strong>
              </span>
              <input
                type="range"
                min="5000"
                max="150000"
                step="5000"
                value={filtros.kmMax}
                onChange={(e) => setFiltros({ ...filtros, kmMax: e.target.value })}
              />
            </label>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
            }}
          >
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {stockParaMostrar.length}{' '}
              {stockParaMostrar.length === 1 ? 'viatura encontrada' : 'viaturas encontradas'}
            </span>
            <button
              className="secondary"
              onClick={() =>
                setFiltros({
                  marca: '',
                  combustivel: '',
                  estado: '',
                  categoria: '',
                  precoMax: 150000,
                  kmMax: 150000,
                })
              }
            >
              Limpar Filtros
            </button>
          </div>

          <div className="grid">
            {stockParaMostrar.length === 0 ? (
              <p>Nenhuma viatura encontrada com os filtros selecionados.</p>
            ) : (
              stockParaMostrar.map((v) => {
                const vendida = v.estado === 'VENDIDA';
                return (
                  <div key={v.id} className={`car-card ${vendida ? 'sold' : ''}`}>
                    <div
                      className="car-image-wrapper clickable"
                      onClick={() => {
                        setViaturaGaleria(v);
                        setFotoAtivaIndex(0);
                      }}
                      title="Clique para ver todas as fotos"
                    >
                      <img
                        src={obterFotoViatura(v)}
                        alt={`${v.marca} ${v.modelo}`}
                        className="car-image"
                      />
                      {vendida && <span className="sold-overlay">VENDIDO</span>}
                      <span className="gallery-hint">Ver fotos</span>
                    </div>

                    <div className="car-info">
                      <div className="badges">
                        <span className={`badge ${vendida ? 'vendida' : ''}`}>{v.estado}</span>
                        <span className="badge">{v.combustivel}</span>
                        <span className="badge">{obterCategoriaViatura(v)}</span>
                      </div>
                      <h3>
                        {v.marca} {v.modelo} ({v.ano})
                      </h3>
                      <p className="price">
                        {Number(v.preco).toLocaleString('pt-PT')} € ·{' '}
                        {Number(v.quilometros).toLocaleString('pt-PT')} km
                      </p>
                      {v.descricao && <p className="car-desc">{v.descricao}</p>}
                    </div>

                    <div className="car-actions">
                      <button
                        disabled={vendida}
                        onClick={() => {
                          if (!user) {
                            setView('auth');
                            return;
                          }
                          setViaturaReserva(v);
                        }}
                      >
                        {vendida ? 'Viatura Vendida' : 'Reservar / Test-Drive'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* === PÁGINA CONTACTOS === */}
      {view === 'contactos' && (
        <section className="card">
          <h2>Contactos</h2>
          <div className="contact-layout">
            <div>
              <p className="car-desc">
                Visite-nos no nosso stand ou envie-nos uma mensagem para dúvidas, agendamento de visitas ou avaliação da sua retoma.
              </p>
              <div className="contact-info-list">
                <div className="contact-item">
                  <strong>Morada (Fictícia)</strong>
                  <span>Av. da Liberdade, nº 123, 2600-001 Castanheira do Ribatejo</span>
                </div>
                <div className="contact-item">
                  <strong>Telefone</strong>
                  <span>+351 210 000 000 · +351 910 000 000</span>
                </div>
                <div className="contact-item">
                  <strong>Email</strong>
                  <span>geral@autostand-manager.pt</span>
                </div>
                <div className="contact-item">
                  <strong>Horário</strong>
                  <span>Seg a Sex: 09h30 – 19h00 | Sáb: 10h00 – 18h00</span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleContactoSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <label>
                Nome Completo
                <input
                  required
                  placeholder="O seu nome"
                  value={contactoForm.nome}
                  onChange={(e) => setContactoForm({ ...contactoForm, nome: e.target.value })}
                />
              </label>
              <div className="grid-form" style={{ marginBottom: 0 }}>
                <label>
                  Email
                  <input
                    type="email"
                    required
                    placeholder="exemplo@email.pt"
                    value={contactoForm.email}
                    onChange={(e) => setContactoForm({ ...contactoForm, email: e.target.value })}
                  />
                </label>
                <label>
                  Telefone
                  <input
                    placeholder="910 000 000"
                    value={contactoForm.telefone}
                    onChange={(e) =>
                      setContactoForm({ ...contactoForm, telefone: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Assunto
                <select
                  value={contactoForm.assunto}
                  onChange={(e) => setContactoForm({ ...contactoForm, assunto: e.target.value })}
                >
                  <option>Informação Geral</option>
                  <option>Avaliação de Retoma</option>
                  <option>Financiamento</option>
                  <option>Agendamento de Test-Drive</option>
                </select>
              </label>
              <label>
                Mensagem
                <textarea
                  rows={4}
                  required
                  placeholder="Escreva aqui a sua mensagem..."
                  value={contactoForm.mensagem}
                  onChange={(e) =>
                    setContactoForm({ ...contactoForm, mensagem: e.target.value })
                  }
                />
              </label>
              <button type="submit">Enviar Mensagem</button>
            </form>
          </div>
        </section>
      )}

      {/* === AUTH === */}
      {view === 'auth' && (
        <section className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
          <h2>{authMode === 'login' ? 'Iniciar Sessão' : 'Criar Conta'}</h2>
          <form
            onSubmit={handleAuthSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            {authMode === 'register' && (
              <label>
                Nome
                <input
                  required
                  value={authForm.nome}
                  onChange={(e) => setAuthForm({ ...authForm, nome: e.target.value })}
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                required
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                required
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </label>
            <button type="submit">{authMode === 'login' ? 'Entrar' : 'Registar'}</button>
            <button
              type="button"
              className="secondary"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            >
              {authMode === 'login' ? 'Ainda não tenho conta' : 'Já tenho conta'}
            </button>
          </form>
        </section>
      )}

      {/* === MINHAS RESERVAS === */}
      {view === 'reservas' && user && (
        <section className="card">
          <h2>As Minhas Reservas</h2>
          <div className="grid">
            {reservas.length === 0 ? (
              <p>Ainda não tens reservas.</p>
            ) : (
              reservas.map((r) => (
                <div key={r.id} className="car-card">
                  <div className="car-info">
                    <div className="badges">
                      <span className="badge">{r.estado}</span>
                    </div>
                    <h3>
                      {r.viatura?.marca} {r.viatura?.modelo}
                    </h3>
                    <p className="car-desc">Data: {new Date(r.dataHora).toLocaleString('pt-PT')}</p>
                    {r.observacoes && <p className="car-desc">{r.observacoes}</p>}
                  </div>
                  <div className="car-actions">
                    {r.estado !== 'CANCELADA' && (
                      <button className="danger" onClick={() => handleCancelarReserva(r.id)}>
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* === GESTÃO === */}
      {view === 'gestao' && podeGerir && (
        <section className="card">
          <h2>Gestão de Viaturas</h2>
          <form onSubmit={handleCriarViatura} className="grid-form">
            <label>
              Marca
              <input
                required
                value={novaViatura.marca}
                onChange={(e) => setNovaViatura({ ...novaViatura, marca: e.target.value })}
              />
            </label>
            <label>
              Modelo
              <input
                required
                value={novaViatura.modelo}
                onChange={(e) => setNovaViatura({ ...novaViatura, modelo: e.target.value })}
              />
            </label>
            <label>
              Ano
              <input
                type="number"
                required
                value={novaViatura.ano}
                onChange={(e) => setNovaViatura({ ...novaViatura, ano: e.target.value })}
              />
            </label>
            <label>
              Quilómetros
              <input
                type="number"
                required
                value={novaViatura.quilometros}
                onChange={(e) => setNovaViatura({ ...novaViatura, quilometros: e.target.value })}
              />
            </label>
            <label>
              Preço (€)
              <input
                type="number"
                required
                value={novaViatura.preco}
                onChange={(e) => setNovaViatura({ ...novaViatura, preco: e.target.value })}
              />
            </label>
            <label>
              Combustível
              <select
                value={novaViatura.combustivel}
                onChange={(e) => setNovaViatura({ ...novaViatura, combustivel: e.target.value })}
              >
                <option value="GASOLINA">Gasolina</option>
                <option value="DIESEL">Diesel</option>
                <option value="HIBRIDO">Híbrido</option>
                <option value="ELETRICO">Elétrico</option>
              </select>
            </label>
            <label>
              Matrícula
              <input
                required
                placeholder="AA-00-AA"
                value={novaViatura.matricula}
                onChange={(e) => setNovaViatura({ ...novaViatura, matricula: e.target.value })}
              />
            </label>
            <label>
              Descrição
              <input
                value={novaViatura.descricao}
                onChange={(e) => setNovaViatura({ ...novaViatura, descricao: e.target.value })}
              />
            </label>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button type="submit" style={{ width: '100%' }}>
                Adicionar Viatura
              </button>
            </div>
          </form>

          <div className="grid">
            {viaturas.map((v) => (
              <div key={v.id} className="car-card">
                <img
                  src={obterFotoViatura(v)}
                  alt={`${v.marca} ${v.modelo}`}
                  className="car-image"
                />
                <div className="car-info">
                  <h3>
                    {v.marca} {v.modelo} ({v.ano})
                  </h3>
                  <p className="price">{Number(v.preco).toLocaleString('pt-PT')} €</p>
                </div>
                <div className="car-actions">
                  <button className="danger" onClick={() => handleApagarViatura(v.id)}>
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === MODAL DE RESERVA === */}
      {viaturaReserva && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>
              Reservar {viaturaReserva.marca} {viaturaReserva.modelo}
            </h3>
            <form
              onSubmit={handleCriarReserva}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <label>
                Data e Hora
                <input
                  type="datetime-local"
                  required
                  value={reservaForm.dataHora}
                  onChange={(e) => setReservaForm({ ...reservaForm, dataHora: e.target.value })}
                />
              </label>
              <label>
                Observações
                <textarea
                  rows={3}
                  value={reservaForm.observacoes}
                  onChange={(e) => setReservaForm({ ...reservaForm, observacoes: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="secondary" onClick={() => setViaturaReserva(null)}>
                  Cancelar
                </button>
                <button type="submit">Confirmar Reserva</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === MODAL DE GALERIA DE IMAGENS === */}
      {viaturaGaleria && (() => {
        const fotos = obterFotosViatura(viaturaGaleria);
        const fotoAtual = fotos[fotoAtivaIndex] || fotos[0];

        return (
          <div className="modal-overlay" onClick={() => setViaturaGaleria(null)}>
            <div className="modal modal-gallery" onClick={(e) => e.stopPropagation()}>
              <div className="gallery-header">
                <div>
                  <h3>
                    {viaturaGaleria.marca} {viaturaGaleria.modelo} ({viaturaGaleria.ano})
                  </h3>
                  <p className="car-desc">
                    {Number(viaturaGaleria.preco).toLocaleString('pt-PT')} € ·{' '}
                    {Number(viaturaGaleria.quilometros).toLocaleString('pt-PT')} km ·{' '}
                    {viaturaGaleria.combustivel}
                  </p>
                </div>
                <button className="secondary" onClick={() => setViaturaGaleria(null)}>
                  Fechar ✕
                </button>
              </div>

              <div className="gallery-main">
                <button
                  className="secondary gallery-nav"
                  onClick={() =>
                    setFotoAtivaIndex((prev) => (prev - 1 + fotos.length) % fotos.length)
                  }
                >
                  ‹
                </button>
                <img
                  src={fotoAtual}
                  alt={`${viaturaGaleria.marca} ${viaturaGaleria.modelo} - foto ${fotoAtivaIndex + 1}`}
                  className="gallery-main-image"
                  onError={(e) => {
                    e.target.src = fotos[0];
                  }}
                />
                <button
                  className="secondary gallery-nav"
                  onClick={() => setFotoAtivaIndex((prev) => (prev + 1) % fotos.length)}
                >
                  ›
                </button>
              </div>

              <div className="gallery-thumbs">
                {fotos.map((src, idx) => (
                  <img
                    key={src}
                    src={src}
                    alt={`Miniatura ${idx + 1}`}
                    className={`gallery-thumb ${idx === fotoAtivaIndex ? 'active' : ''}`}
                    onClick={() => setFotoAtivaIndex(idx)}
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                ))}
              </div>

              {viaturaGaleria.estado !== 'VENDIDA' && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                  <button
                    onClick={() => {
                      const v = viaturaGaleria;
                      setViaturaGaleria(null);
                      if (!user) {
                        setView('auth');
                        return;
                      }
                      setViaturaReserva(v);
                    }}
                  >
                    Reservar / Test-Drive
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <footer>
        © 2026 AutoStand Manager · Projeto LEI022 · Todos os direitos reservados
      </footer>
    </div>
  );
}