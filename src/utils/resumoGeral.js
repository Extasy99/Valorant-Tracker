export function calcularResumoGeral(partidas) {
  let vitorias = 0;
  let abates = 0;
  let mortes = 0;
  let assistencias = 0;
  let rounds = 0;
  let dano = 0;
  let headshots = 0;
  let tirosTotais = 0;

  partidas.forEach((partida) => {
    if (partida.vitoria) vitorias++;
    abates += partida.abatesPartida;
    mortes += partida.mortesPartida;
    assistencias += partida.assistenciasPartida;

    partida.rounds.forEach((round) => {
      rounds++;
      dano += round.dano;
      headshots += round.headshots;
      tirosTotais += round.headshots + round.bodyshots + round.legshots;
    });
  });

  const total = partidas.length;

  return {
    total,
    vitorias,
    derrotas: total - vitorias,
    taxaVitoria: total ? (vitorias / total) * 100 : 0,
    abates,
    mortes,
    assistencias,
    kd: mortes ? abates / mortes : abates,
    danoPorRound: rounds ? dano / rounds : 0,
    hsPercentual: tirosTotais ? (headshots / tirosTotais) * 100 : 0,
  };
}