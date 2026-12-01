const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 horas

function lerCache(chave) {
  try {
    const raw = localStorage.getItem(chave);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.timestamp < CACHE_TTL_MS && parsed.data) {
      return parsed.data;
    }
  } catch {
    return null;
  }
  return null;
}

function salvarCache(chave, data) {
  try {
    localStorage.setItem(chave, JSON.stringify({ timestamp: Date.now(), data }));
  } catch {
    // Ignora se o localStorage estiver indisponível
  }
}

/**
 * Busca todas as armas na valorant-api.com (pt-BR)
 */
export async function carregarMapaDeArmas(forcarAtualizacao = false) {
  const CACHE_KEY = 'valtrack_weapons_cache_v1';
  if (!forcarAtualizacao) {
    const cached = lerCache(CACHE_KEY);
    if (cached) return cached;
  }

  const response = await fetch('https://valorant-api.com/v1/weapons?language=pt-BR');
  if (!response.ok) {
    throw new Error(`Falha ao buscar armas na valorant-api.com (HTTP ${response.status})`);
  }

  const json = await response.json();
  const mapaArmas = {};

  for (const arma of json.data || []) {
    const uuid = arma.uuid.toLowerCase();
    mapaArmas[uuid] = {
      uuid,
      nome: arma.displayName,
      icone: arma.displayIcon,
      killfeedIcon: arma.killStreamIcon || arma.displayIcon,
      categoria: arma.shopData?.categoryText || 'Corpo a corpo',
      custo: arma.shopData?.cost ?? 0,
      fichaTecnica: {
        cadenciaTiro: arma.weaponStats?.fireRate ?? null,
        tamanhoPente: arma.weaponStats?.magazineSize ?? null,
        tempoRecarga: arma.weaponStats?.reloadTimeSeconds ?? null,
        tempoEquipar: arma.weaponStats?.equipTimeSeconds ?? null,
        precisaoPrimeiroTiro: arma.weaponStats?.firstBulletAccuracy ?? null,
        penetracaoParede: traduzirPenetracao(arma.weaponStats?.wallPenetration),
        faixasDano: (arma.weaponStats?.damageRanges || []).map((faixa) => ({
          inicio: faixa.rangeStartMeters,
          fim: faixa.rangeEndMeters,
          cabeca: Math.round(faixa.headDamage),
          corpo: Math.round(faixa.bodyDamage),
          perna: Math.round(faixa.legDamage),
        })),
      },
    };
  }

  salvarCache(CACHE_KEY, mapaArmas);
  return mapaArmas;
}

/**
 * Busca todos os agentes jogáveis na valorant-api.com (pt-BR)
 * Indexados pelo nome em minúsculo (ex: "jett", "omen", "kay/o")
 */
export async function carregarMapaDeAgentes(forcarAtualizacao = false) {
  const CACHE_KEY = 'valtrack_agents_cache_v1';
  if (!forcarAtualizacao) {
    const cached = lerCache(CACHE_KEY);
    if (cached) return cached;
  }

  const response = await fetch('https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=pt-BR');
  if (!response.ok) {
    throw new Error(`Falha ao buscar agentes na valorant-api.com (HTTP ${response.status})`);
  }

  const json = await response.json();
  const mapaAgentes = {};

  for (const agente of json.data || []) {
    const chave = agente.displayName.toLowerCase();
    mapaAgentes[chave] = {
      uuid: agente.uuid,
      nome: agente.displayName,
      icone: agente.displayIcon,
      retrato: agente.fullPortrait || agente.displayIcon,
      funcao: agente.role?.displayName || 'Agente',
      iconeFuncao: agente.role?.displayIcon || '',
    };
  }

  salvarCache(CACHE_KEY, mapaAgentes);
  return mapaAgentes;
}

/**
 * Busca todos os mapas na valorant-api.com (pt-BR)
 * Indexados pelo nome em minúsculo (ex: "ascent", "haven")
 */
export async function carregarMapaDeMapas(forcarAtualizacao = false) {
  const CACHE_KEY = 'valtrack_maps_cache_v1';
  if (!forcarAtualizacao) {
    const cached = lerCache(CACHE_KEY);
    if (cached) return cached;
  }

  const response = await fetch('https://valorant-api.com/v1/maps?language=pt-BR');
  if (!response.ok) {
    throw new Error(`Falha ao buscar mapas na valorant-api.com (HTTP ${response.status})`);
  }

  const json = await response.json();
  const mapaMapas = {};

  for (const mapa of json.data || []) {
    const chave = mapa.displayName.toLowerCase();
    mapaMapas[chave] = {
      uuid: mapa.uuid,
      nome: mapa.displayName,
      banner: mapa.listViewIcon || mapa.splash,
      splash: mapa.splash,
    };
  }

  salvarCache(CACHE_KEY, mapaMapas);
  return mapaMapas;
}

function traduzirPenetracao(valor) {
  if (!valor) return 'N/A';
  if (valor.includes('High')) return 'Alta';
  if (valor.includes('Medium')) return 'Média';
  if (valor.includes('Low')) return 'Baixa';
  return 'N/A';
}
