import './index.css';
import {
  carregarMapaDeArmas,
  carregarMapaDeAgentes,
  carregarMapaDeMapas,
} from './services/valorantAssets.js';
import { buscarPartidasDoJogador, USAR_MOCK } from './services/matchProvider.js';
import {
  calcularEstatisticasArmas,
  calcularEstatisticasAgentes,
  calcularEstatisticasMapas,
} from './utils/statsCalculator.js';
import { calcularResumoGeral } from './utils/resumoGeral.js';


const PAGINAS = ['inicio', 'estatisticas', 'armas', 'agentes-mapas'];

const SUGESTOES = ['Extasy#Ias', 'Extasy#cwb', 'lazaro#pro1'];

const estado = {
  paginaAtiva: PAGINAS.includes(window.location.hash.slice(1))
  ? window.location.hash.slice(1)
  : 'inicio',
  mapaArmas: null,
  mapaAgentes: null,
  mapaMapas: null,
  riotId: 'Extasy#ias',
  jogador: null,
  partidas: [],
  armasStats: [],
  agentesStats: [],
  mapasStats: [],
  resumo: null,
  categoriaAtiva: 'Todas',
  ordenacao: 'abates',
  filtroNome: '',
  
};

// Referências do DOM
const elSearchForm = document.getElementById('search-form');
const elSearchInput = document.getElementById('search-input');
const elSearchBtn = document.getElementById('search-btn');
const elModeBadge = document.getElementById('mode-badge');
const elModeBadgeText = document.getElementById('mode-badge-text');
const elSuggestionsBar = document.getElementById('suggestions-bar');
const elInfoBanner = document.getElementById('info-banner');
const elErrorBanner = document.getElementById('error-banner');
const elLoadingState = document.getElementById('loading-state');
const elDashboard = document.getElementById('dashboard-content');
const elStatsResumo = document.getElementById('stats-resumo');
const elStatsPartidas = document.getElementById('stats-partidas');
const elPlayerBannerSection = document.getElementById('player-banner-section');
const elSummarySection = document.getElementById('summary-section');
const elCategoryTabs = document.getElementById('category-tabs');
const elFilterName = document.getElementById('filter-name');
const elSortSelect = document.getElementById('sort-select');
const elTableContainer = document.getElementById('table-container');
const elAgentsGrid = document.getElementById('agents-grid');
const elMapsGrid = document.getElementById('maps-grid');
const elModal = document.getElementById('weapon-modal');
const elPageArmas = document.getElementById('page-armas');
const elPageAgentesMapas = document.getElementById('page-agentes-mapas');
const elNavBtns = document.querySelectorAll('.nav-btn');

function inicializarInterface() {
  elModeBadge.className = `mode-badge ${USAR_MOCK ? 'mock' : 'live'}`;
  elModeBadgeText.textContent = USAR_MOCK ? 'Modo Mock' : 'API Real';
  if (USAR_MOCK) elInfoBanner.classList.remove('hidden');

  renderizarSugestoes();
  atualizarNavegacao();

  elNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      estado.paginaAtiva = btn.dataset.page;
      window.location.hash = estado.paginaAtiva;
      atualizarNavegacao();
    });
  });

    // cards da página Início: levam para a aba indicada em data-ir
  document.querySelectorAll('[data-ir]').forEach((card) => {
    card.addEventListener('click', () => {
      // sem busca feita, não há dados para mostrar
      if (!estado.resumo) {
        mostrarErro('Busque um jogador primeiro para ver essa página.');
        elSearchInput.focus();
        return;
      }

      estado.paginaAtiva = card.dataset.ir;
      window.location.hash = estado.paginaAtiva;
      atualizarNavegacao();
    });
  });

  elSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const valor = elSearchInput.value.trim();
    if (!valor) return;
    const riotIdFormatado = valor.includes('#') ? valor : `${valor}#BR1`;
    elSearchInput.value = riotIdFormatado;
    carregarJogador(riotIdFormatado);
  });

  elFilterName.addEventListener('input', (e) => {
    estado.filtroNome = e.target.value;
    renderizarTabela();
  });

  elSortSelect.addEventListener('change', (e) => {
    estado.ordenacao = e.target.value;
    renderizarTabela();
  });

  elModal.addEventListener('click', (e) => {
    if (e.target === elModal) fecharModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecharModal();
  });
}

function atualizarNavegacao() {
  elNavBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.page === estado.paginaAtiva);
  });

  // mostra só a página ativa e esconde as outras
  PAGINAS.forEach((nome) => {
    const pagina = document.getElementById('page-' + nome);
    pagina.classList.toggle('hidden', nome !== estado.paginaAtiva);
  });
    // o painel de dados só aparece fora do Início e depois de uma busca
  const semDados = !estado.resumo;
  elDashboard.classList.toggle('hidden', estado.paginaAtiva === 'inicio' || semDados);
}

function renderizarSugestoes() {
  elSuggestionsBar.querySelectorAll('.chip').forEach((b) => b.remove());

  SUGESTOES.forEach((id) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip ${estado.riotId.toLowerCase() === id.toLowerCase() ? 'active' : ''}`;
    btn.textContent = id;
    btn.addEventListener('click', () => {
      elSearchInput.value = id;
      carregarJogador(id);
    });
    elSuggestionsBar.appendChild(btn);
  });
}

function mostrarErro(mensagem) {
  if (!mensagem) {
    elErrorBanner.classList.add('hidden');
    elErrorBanner.textContent = '';
    return;
  }
  elErrorBanner.textContent = mensagem;
  elErrorBanner.classList.remove('hidden');
}

function definirCarregando(carregando) {
  elSearchBtn.disabled = carregando;
  elSearchBtn.textContent = carregando ? 'Buscando...' : 'Analisar';
  if (carregando && !estado.resumo) {
    elLoadingState.classList.remove('hidden');
    elDashboard.classList.add('hidden');
  } else {
    elLoadingState.classList.add('hidden');
  }
}

async function carregarJogador(riotId) {
  if (!estado.mapaArmas) return;

  estado.riotId = riotId;
  renderizarSugestoes();
  mostrarErro('');
  definirCarregando(true);

  try {
    const resultado = await buscarPartidasDoJogador(riotId, estado.mapaArmas);
    const { armas, resumo } = calcularEstatisticasArmas(resultado.partidas, estado.mapaArmas);
    const agentes = calcularEstatisticasAgentes(resultado.partidas, estado.mapaAgentes);
    const mapas = calcularEstatisticasMapas(resultado.partidas, estado.mapaMapas);

    estado.jogador = resultado.jogador;
    estado.partidas = resultado.partidas;
    estado.armasStats = armas;
    estado.agentesStats = agentes;
    estado.mapasStats = mapas;
    estado.resumo = resumo;
    estado.categoriaAtiva = 'Todas';

    elDashboard.classList.remove('hidden');
    renderizarBannerJogador();
    renderizarResumo();
    renderizarCategorias();
    renderizarTabela();
    renderizarAgentes();
    renderizarMapas();
    renderizarEstatisticas();
     // depois de buscar, vai direto para a aba de Estatísticas
    estado.paginaAtiva = 'estatisticas';
    window.location.hash = 'estatisticas';
    atualizarNavegacao();
  } catch (err) {
    mostrarErro(err.message || 'Erro ao buscar estatísticas do jogador.');
  } finally {
    definirCarregando(false);
  }
}

function renderizarBannerJogador() {
  const { jogador, resumo } = estado;
  if (!jogador || !resumo) return;

  elPlayerBannerSection.innerHTML = `
    <div class="player-banner">
      <div>
        <span class="player-region">${jogador.regiao}</span>
        <h1 class="player-name">${jogador.riotId}</h1>
      </div>
      <div class="player-meta">
        <span>${jogador.partidasAnalisadas} partidas analisadas</span>
        <span>•</span>
        <span>${resumo.totalRounds} rounds</span>
      </div>
    </div>
  `;
}

function renderizarResumo() {
  const { resumo } = estado;
  if (!resumo) return;

  const favorita = resumo.armaFavorita
    ? `
      <div class="featured-weapon">
        <div>
          <div class="stat-card-value">${resumo.armaFavorita.nome}</div>
          <div class="stat-card-sub">
            ${resumo.armaFavorita.abates} abates • ${resumo.armaFavorita.hsPercent}% HS
          </div>
        </div>
        <img src="${resumo.armaFavorita.icone}" alt="${resumo.armaFavorita.nome}" class="featured-weapon-img" />
      </div>
    `
    : '<div class="stat-card-sub">Sem dados</div>';

  elSummarySection.innerHTML = `
    <div class="summary-grid">
      <div class="stat-card">
        <div class="stat-card-header"><span>Total de Abates</span></div>
        <div class="stat-card-value">${resumo.totalAbates.toLocaleString('pt-BR')}</div>
        <div class="stat-card-sub">Em todas as categorias</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Headshot Médio</span></div>
        <div class="stat-card-value accent-cyan">${resumo.hsMedio}%</div>
        <div class="stat-card-sub">Precisão de tiros na cabeça</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Dano / Round</span></div>
        <div class="stat-card-value accent-gold">${resumo.danoMedioRound}</div>
        <div class="stat-card-sub">${resumo.totalDano.toLocaleString('pt-BR')} de dano total</div>
      </div>

      <div class="stat-card stat-card-featured">
        <div class="stat-card-header"><span>Arma Principal</span></div>
        ${favorita}
      </div>
    </div>
  `;
}

function renderizarEstatisticas() {
  const r = calcularResumoGeral(estado.partidas);
  const ag = estado.agentesStats[0];
  const mp = estado.mapasStats[0];


  elStatsResumo.innerHTML = `
    <div class="summary-grid">
      <div class="stat-card">
        <div class="stat-card-header"><span>Taxa de Vitória</span></div>
        <div class="stat-card-value accent-cyan">${r.taxaVitoria.toFixed(0)}%</div>
        <div class="stat-card-sub">${r.vitorias}V - ${r.derrotas}D em ${r.total} partidas</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>K/D</span></div>
        <div class="stat-card-value">${r.kd.toFixed(2)}</div>
        <div class="stat-card-sub">${r.abates} abates • ${r.mortes} mortes • ${r.assistencias} assist.</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Headshot</span></div>
        <div class="stat-card-value accent-cyan">${r.hsPercentual.toFixed(1)}%</div>
        <div class="stat-card-sub">Tiros na cabeça</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Dano / Round</span></div>
        <div class="stat-card-value accent-gold">${r.danoPorRound.toFixed(0)}</div>
        <div class="stat-card-sub">Média das últimas partidas</div>
      </div>
        <div class="stat-card">
        <div class="stat-card-header"><span>Abates / Partida</span></div>
        <div class="stat-card-value accent-cyan">${r.abatesPorPartida.toFixed(1)}</div>
        <div class="stat-card-sub">Melhor partida: ${r.melhorPartida} abates</div>
      </div>

        <div class="stat-card">
        <div class="stat-card-header"><span>Mortes / Partidas </span></div>
        <div class="stat-card-value accent-cyan">${r.mortesPartida.toFixed(1)}</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Assistências / Partida</span></div>
        <div class="stat-card-value">${r.assistenciasPorPartida.toFixed(1)}</div>
        <div class="stat-card-sub">${r.assistencias} assistências no total</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Agente Mais Jogado</span></div>
        <div class="stat-card-value accent-gold">${ag ? ag.nome : '-'}</div>
        <div class="stat-card-sub">${ag ? `${ag.partidas} partidas • ${ag.winrate}% de vitória` : 'Sem dados'}</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-header"><span>Mapa Mais Jogado</span></div>
        <div class="stat-card-value accent-gold">${mp ? mp.nome : '-'}</div>
        <div class="stat-card-sub">${mp ? `${mp.partidas} partidas • ${mp.winrate}% de vitória` : 'Sem dados'}</div>
      </div>
    </div>
  `;

    const cards = estado.partidas
    .map((p) => {
      // acha o mapa pelo nome (em minúsculo, igual o seu amigo fez)
      const info = estado.mapaMapas[p.mapa.toLowerCase()];

      // se achou a imagem, põe de fundo com um degradê escuro por cima
      const fundo = info?.banner
        ? `background-image: linear-gradient(90deg, rgba(11,17,23,0.92) 35%, rgba(11,17,23,0.55) 100%), url('${info.banner}')`
        : '';

      return `
        <div class="map-card" style="${fundo}">
          <div class="map-card-info">
            <div class="map-name">${p.mapa}</div>
            <div class="map-record">${p.agente}</div>
          </div>
          <div class="map-card-metrics">
            <div class="map-metric">
              <span>Resultado</span>
              <strong class="${p.vitoria ? 'accent-cyan' : 'accent-red'}">
                ${p.vitoria ? 'Vitória' : 'Derrota'}
              </strong>
            </div>
            <div class="map-metric">
              <span>K / D / A</span>
              <strong>${p.abatesPartida} / ${p.mortesPartida} / ${p.assistenciasPartida}</strong>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  elStatsPartidas.innerHTML = `
    <h2>Últimas partidas</h2>
    <div class="maps-grid">${cards}</div>
  `;
}

function renderizarCategorias() {
  const categorias = ['Todas', ...Array.from(new Set(estado.armasStats.map((a) => a.categoria))).sort()];
  elCategoryTabs.innerHTML = '';

  categorias.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-btn ${estado.categoriaAtiva === cat ? 'active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      estado.categoriaAtiva = cat;
      renderizarCategorias();
      renderizarTabela();
    });
    elCategoryTabs.appendChild(btn);
  });
}

function renderizarTabela() {
  const filtradas = estado.armasStats
    .filter((arma) => {
      if (estado.categoriaAtiva !== 'Todas' && arma.categoria !== estado.categoriaAtiva) return false;
      if (estado.filtroNome && !arma.nome.toLowerCase().includes(estado.filtroNome.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => b[estado.ordenacao] - a[estado.ordenacao]);

  if (!filtradas.length) {
    elTableContainer.innerHTML = '<div class="empty-state">Nenhuma arma encontrada com os filtros atuais.</div>';
    return;
  }

  const linhas = filtradas
    .map(
      (arma) => `
      <tr class="weapon-row" data-uuid="${arma.uuid}" title="Clique para ver a ficha técnica completa">
        <td>
          <div class="weapon-cell">
            <div class="weapon-img-box">
              <img src="${arma.icone}" alt="${arma.nome}" loading="lazy" />
            </div>
            <div>
              <div class="weapon-name">${arma.nome}</div>
              <div class="weapon-cost">
                ${arma.custo > 0 ? `${arma.custo.toLocaleString('pt-BR')} créd.` : 'Grátis'}
              </div>
            </div>
          </div>
        </td>
        <td><span class="category-pill">${arma.categoria}</span></td>
        <td class="num strong">${arma.abates}</td>
        <td class="num">${arma.abatesPorRound.toFixed(2)}</td>
        <td class="num">${arma.danoPorRound}</td>
        <td>
          <div class="accuracy-bar-wrap">
            <div class="accuracy-bar">
              <div class="bar-hs" style="width: ${arma.hsPercent}%"></div>
              <div class="bar-body" style="width: ${arma.bodyPercent}%"></div>
              <div class="bar-leg" style="width: ${arma.legPercent}%"></div>
            </div>
            <div class="accuracy-legend">
              <span class="dot-hs">${arma.hsPercent}%</span>
              <span class="dot-body">${arma.bodyPercent}%</span>
              <span class="dot-leg">${arma.legPercent}%</span>
            </div>
          </div>
        </td>
        <td class="num">
          <span class="hs-badge ${arma.hsPercent >= 30 ? 'high' : ''}">${arma.hsPercent}%</span>
        </td>
      </tr>
    `
    )
    .join('');

  elTableContainer.innerHTML = `
    <div class="table-wrapper">
      <table class="weapon-table">
        <thead>
          <tr>
            <th>Arma</th>
            <th>Categoria</th>
            <th class="num">Abates</th>
            <th class="num">Abates / Rd</th>
            <th class="num">Dano / Rd</th>
            <th>Precisão (Cabeça / Corpo / Perna)</th>
            <th class="num">HS%</th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>
  `;

  elTableContainer.querySelectorAll('.weapon-row').forEach((row) => {
    row.addEventListener('click', () => {
      const arma = filtradas.find((a) => a.uuid === row.dataset.uuid);
      if (arma) abrirModal(arma);
    });
  });
}

function renderizarAgentes() {
  if (!estado.agentesStats.length) {
    elAgentsGrid.innerHTML = '<div class="empty-state">Nenhum agente encontrado nas partidas.</div>';
    return;
  }

  elAgentsGrid.innerHTML = estado.agentesStats
    .map(
      (ag) => `
      <div class="agent-card">
        <div class="agent-card-top">
          ${ag.icone ? `<img src="${ag.icone}" alt="${ag.nome}" class="agent-avatar" />` : '<div class="agent-avatar-placeholder">?</div>'}
          <div>
            <div class="agent-name">${ag.nome}</div>
            <span class="category-pill">${ag.funcao}</span>
          </div>
          <div class="winrate-badge ${ag.winrate >= 50 ? 'good' : 'low'}">
            ${ag.winrate}% WR
          </div>
        </div>

        <div class="agent-stats-row">
          <div>
            <span>Partidas</span>
            <strong>${ag.partidas} (${ag.vitorias}V - ${ag.derrotas}D)</strong>
          </div>
          <div>
            <span>K/D</span>
            <strong class="${ag.kd >= 1 ? 'accent-cyan' : ''}">${ag.kd}</strong>
          </div>
          <div>
            <span>Abates / Partida</span>
            <strong>${ag.abatesPorPartida}</strong>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderizarMapas() {
  if (!estado.mapasStats.length) {
    elMapsGrid.innerHTML = '<div class="empty-state">Nenhum mapa encontrado nas partidas.</div>';
    return;
  }

  elMapsGrid.innerHTML = estado.mapasStats
    .map(
      (mp) => `
      <div class="map-card" style="${mp.banner ? `background-image: linear-gradient(90deg, rgba(11,17,23,0.92) 35%, rgba(11,17,23,0.55) 100%), url('${mp.banner}')` : ''}">
        <div class="map-card-info">
          <div class="map-name">${mp.nome}</div>
          <div class="map-record">${mp.partidas} partidas • ${mp.vitorias}V - ${mp.derrotas}D</div>
        </div>
        <div class="map-card-metrics">
          <div class="map-metric">
            <span>Winrate</span>
            <strong class="${mp.winrate >= 50 ? 'accent-cyan' : 'accent-red'}">${mp.winrate}%</strong>
          </div>
          <div class="map-metric">
            <span>K/D</span>
            <strong>${mp.kd}</strong>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function abrirModal(arma) {
  const { fichaTecnica } = arma;

  const tabelaDano = fichaTecnica.faixasDano.length
    ? `
      <table class="damage-table">
        <thead>
          <tr>
            <th>Distância</th>
            <th>Cabeça</th>
            <th>Corpo</th>
            <th>Perna</th>
          </tr>
        </thead>
        <tbody>
          ${fichaTecnica.faixasDano
            .map(
              (f) => `
            <tr>
              <td>${f.inicio}m – ${f.fim}m</td>
              <td class="accent-red">${f.cabeca}</td>
              <td>${f.corpo}</td>
              <td>${f.perna}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `
    : '';

  elModal.innerHTML = `
    <div class="modal-card">
      <button type="button" id="modal-close-btn" class="modal-close" aria-label="Fechar">✕</button>

      <div class="modal-header">
        <span class="category-pill">${arma.categoria}</span>
        <h2>${arma.nome}</h2>
        <p class="modal-cost">
          Custo na loja: <strong>${arma.custo > 0 ? `${arma.custo} créditos` : 'Grátis'}</strong>
        </p>
      </div>

      <div class="modal-hero">
        <img src="${arma.icone}" alt="${arma.nome}" />
      </div>

      <div class="modal-section">
        <h3>Desempenho do Jogador</h3>
        <div class="modal-stats-grid">
          <div class="mini-stat"><span>Abates</span><strong>${arma.abates}</strong></div>
          <div class="mini-stat"><span>Headshot %</span><strong class="accent-cyan">${arma.hsPercent}%</strong></div>
          <div class="mini-stat"><span>Dano / Round</span><strong>${arma.danoPorRound}</strong></div>
          <div class="mini-stat"><span>Rounds Usada</span><strong>${arma.roundsUsada}</strong></div>
        </div>
      </div>

      <div class="modal-section">
        <h3>Ficha Técnica (valorant-api.com)</h3>
        <div class="specs-grid">
          <div><span>Cadência</span><strong>${fichaTecnica.cadenciaTiro ? `${fichaTecnica.cadenciaTiro} tiros/s` : 'N/A'}</strong></div>
          <div><span>Pente</span><strong>${fichaTecnica.tamanhoPente ?? 'N/A'}</strong></div>
          <div><span>Recarga</span><strong>${fichaTecnica.tempoRecarga ? `${fichaTecnica.tempoRecarga}s` : 'N/A'}</strong></div>
          <div><span>Penetração</span><strong>${fichaTecnica.penetracaoParede}</strong></div>
        </div>
        ${tabelaDano}
      </div>
    </div>
  `;

  elModal.classList.remove('hidden');
  document.getElementById('modal-close-btn').addEventListener('click', fecharModal);
}

function fecharModal() {
  elModal.classList.add('hidden');
  elModal.innerHTML = '';
}

async function iniciar() {
  inicializarInterface();
  definirCarregando(true);
  try {
    const [armas, agentes, mapas] = await Promise.all([
      carregarMapaDeArmas(),
      carregarMapaDeAgentes(),
      carregarMapaDeMapas(),
    ]);
    estado.mapaArmas = armas;
    estado.mapaAgentes = agentes;
    estado.mapaMapas = mapas;

    definirCarregando(false);
  } catch (err) {
    mostrarErro(err.message || 'Erro ao carregar dados da valorant-api.com');
    definirCarregando(false);
  }
}



iniciar();
