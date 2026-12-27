'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';

// ============================================================================
// MINIJOGO — painel admin
// Liga/desliga o jogo, cadastra prêmios e mostra resultados reais do banco.
// O servidor valida tudo de novo; aqui só evitamos envios obviamente inválidos.
// ============================================================================

const BLANK = { label: '', percent: 10, weight: 1, validDays: 7, color: '#22d3ee', active: true };
const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0) / 100);
const share = (weight, total) => (total > 0 ? `${((weight / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—');
const drawable = (prize) => prize.active && prize.weight > 0;

function validate(value) {
  if (!value.label.trim()) return 'Informe o nome do prêmio.';
  if (value.label.trim().length > 60) return 'Use até 60 caracteres no nome.';
  if (!Number.isInteger(value.percent) || value.percent < 1 || value.percent > 90) return 'O desconto vai de 1% a 90%.';
  if (!Number.isInteger(value.weight) || value.weight < 0 || value.weight > 1000000) return 'O peso vai de 0 a 1.000.000.';
  if (!Number.isInteger(value.validDays) || value.validDays < 1 || value.validDays > 365) return 'A validade vai de 1 a 365 dias.';
  return '';
}

export function GameAdmin({ data, api, run, busy, editingState }) {
  const [editing, setEditing] = useState(null);
  const [reauth, setReauth] = useState(false);
  const total = data.prizes.filter(drawable).reduce((sum, prize) => sum + prize.weight, 0);
  const next = !data.enabled;

  const open = (prize) => {
    if (editing && editingState.dirty && !window.confirm('Descartar alterações não salvas neste prêmio?')) return;
    editingState.mark(false);
    setEditing(prize);
  };
  const close = (force = false) => {
    if (!force && editingState.dirty && !window.confirm('Descartar alterações não salvas neste prêmio?')) return;
    editingState.mark(false);
    setEditing(null);
  };

  async function toggle(password) {
    if (!password && !window.confirm(next
      ? 'Ligar o jogo agora? O botão "Jogada grátis" aparece para todos os visitantes imediatamente.'
      : 'Desligar o jogo? O botão some do site. Prêmios já ganhos continuam valendo.')) return;
    let needsPassword = false;
    const ok = await run(async () => {
      if (password) await api('reauth', { password });
      try {
        await api('game-settings', { enabled: next, version: data.version });
      } catch (error) {
        needsPassword = /Confirme sua senha/.test(error.message);
        throw error;
      }
    }, next ? 'Jogo ligado.' : 'Jogo desligado.', true);
    // Senha errada também mantém o campo aberto para tentar de novo.
    setReauth((needsPassword || Boolean(password)) && !ok);
  }

  const remove = (prize) => {
    if (!window.confirm(`Excluir o prêmio "${prize.label}"? Esta ação não pode ser desfeita.`)) return;
    run(() => api('game-prize-delete', { id: prize.id, version: prize.version }), 'Prêmio excluído.', true);
  };

  return <>
    <section className="admin-panel" aria-labelledby="game-status-title">
      <h2 id="game-status-title">Situação do jogo</h2>
      <p className="game-status"><span className={`game-dot ${data.enabled ? 'on' : ''}`} aria-hidden="true" />{data.enabled ? 'Ligado: aparece para os visitantes do site.' : 'Desligado: ninguém vê o botão "Jogada grátis".'}</p>
      {!data.enabled && total === 0 && <p className="admin-muted">Para ligar, cadastre pelo menos um prêmio ativo com peso maior que zero.</p>}
      <p className="admin-muted">Resgate do prêmio com login Google: {data.googleLogin ? 'configurado' : 'pendente (sem isso, quem ganha não consegue guardar o desconto)'}.</p>
      <p className="admin-muted">Promoções com distribuição gratuita de prêmios podem ter exigências legais. Confirme com o jurídico antes de ligar em produção.</p>
      <div className="admin-actions">
        <button className={next ? 'primary' : 'danger'} disabled={busy || (next && total === 0)} onClick={() => toggle()}>{next ? 'Ligar jogo' : 'Desligar jogo'}</button>
      </div>
      {reauth && <form className="admin-form game-reauth" onSubmit={(event) => { event.preventDefault(); toggle(new FormData(event.currentTarget).get('password')); }}>
        <p>Por segurança, confirme a senha do painel para {next ? 'ligar' : 'desligar'} o jogo.</p>
        <label>Senha do painel<input name="password" type="password" autoComplete="current-password" required maxLength={128} autoFocus /></label>
        <div className="admin-actions"><button className="primary" disabled={busy}>{busy ? 'Verificando…' : 'Confirmar e continuar'}</button><button type="button" onClick={() => setReauth(false)}>Cancelar</button></div>
      </form>}
    </section>

    <div className="admin-stats">
      {[
        ['Jogadas', data.stats.plays],
        ['Jogadas nos últimos 7 dias', data.stats.playsWeek],
        ['Prêmios guardados na conta', data.stats.claimed],
        ['Prêmios não resgatados (expirados)', data.stats.claimExpired],
        ['Descontos usados em compras pagas (sem reembolso total)', data.stats.usedInPurchases],
        ['Total concedido em descontos', money(data.stats.discountGiven)],
      ].map(([label, value]) => <div className="admin-stat" key={label}><p>{label}</p><strong>{value}</strong></div>)}
    </div>

    <section className="admin-panel" aria-labelledby="game-prizes-title">
      <div className="admin-toolbar">
        <h2 id="game-prizes-title">Prêmios</h2>
        <button className="primary" disabled={busy} onClick={() => open({ ...BLANK })}><Plus size={18} aria-hidden="true" />Novo prêmio</button>
      </div>
      <p className="admin-muted">Toda jogada ganha um prêmio. Chance de cada um = peso ÷ soma dos pesos dos prêmios ativos. Peso 0 ou prêmio inativo não sai no sorteio.</p>
      {editing && !editing.id && <PrizeForm key="new" prize={editing} others={total} {...{ api, run, busy, editingState, close }} />}
      {!data.prizes.length ? <p className="admin-empty">Nenhum prêmio cadastrado.</p> : <div className="admin-table-wrap"><table>
        <thead><tr><th>Prêmio</th><th>Desconto</th><th>Peso</th><th>Chance</th><th>Validade</th><th>Situação</th><th>Sorteados</th><th><span className="sr-only">Ações</span></th></tr></thead>
        <tbody>{data.prizes.map((prize) => <tr key={prize.id}>
          <td><span className="game-swatch" style={{ background: prize.color }} aria-hidden="true" />{prize.label}</td>
          <td>{prize.percent}%</td>
          <td>{prize.weight}</td>
          <td>{drawable(prize) ? share(prize.weight, total) : '—'}</td>
          <td>{prize.validDays} {prize.validDays === 1 ? 'dia' : 'dias'}</td>
          <td>{prize.active ? 'Ativo' : 'Inativo'}</td>
          <td>{prize.plays}</td>
          <td><div className="admin-actions">
            <button disabled={busy} onClick={() => open(prize)} aria-label={`Editar ${prize.label}`}>Editar</button>
            {prize.plays === 0 && <button className="danger" disabled={busy} onClick={() => remove(prize)} aria-label={`Excluir ${prize.label}`}>Excluir</button>}
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      {editing?.id && <PrizeForm key={editing.id} prize={editing} latest={data.prizes.find((p) => p.id === editing.id) ?? null} others={total - (drawable(editing) ? editing.weight : 0)} {...{ api, run, busy, editingState, close }} />}
    </section>

    <section className="admin-panel" aria-labelledby="game-recent-title">
      <h2 id="game-recent-title">Jogadas por dia (últimos 14 dias)</h2>
      {!data.recent.length ? <p className="admin-empty">Nenhuma jogada neste período.</p> : <div className="admin-table-wrap"><table>
        <thead><tr><th>Dia</th><th>Jogadas</th></tr></thead>
        <tbody>{data.recent.map((row) => <tr key={row.day}><td>{row.day.split('-').reverse().join('/')}</td><td>{row.plays}</td></tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}

function PrizeForm({ prize, latest, others, api, run, busy, editingState, close }) {
  const [value, setValue] = useState(prize);
  const [error, setError] = useState('');
  const heading = useRef(null);
  // Leva o foco do teclado/leitor de tela para o formulário aberto.
  useEffect(() => { heading.current?.focus(); }, []);
  // Outra aba ou pessoa salvou este prêmio depois que ele foi aberto aqui.
  const changedElsewhere = Boolean(value.id) && (latest === null || (latest && latest.version !== value.version));
  const loadLatest = () => { editingState.mark(false); setValue({ ...latest }); setError(''); };
  const keepMine = () => setValue((current) => ({ ...current, version: latest.version }));
  const change = (patch) => { editingState.mark(true); setValue((current) => ({ ...current, ...patch })); };
  const number = (event) => (event.target.value === '' ? NaN : Number(event.target.value));
  const chance = drawable(value) ? share(value.weight, others + value.weight) : 'não sai no sorteio';
  const save = (event) => {
    event.preventDefault();
    const problem = validate(value);
    setError(problem);
    if (problem) return;
    const body = { label: value.label.trim(), percent: value.percent, weight: value.weight, validDays: value.validDays, color: value.color, active: value.active };
    run(async () => {
      await api('game-prize', value.id ? { id: value.id, version: value.version, ...body } : body);
      close(true);
    }, value.id ? 'Prêmio atualizado.' : 'Prêmio criado.', true);
  };
  return <form className="admin-form game-prize-form" onSubmit={save} aria-labelledby="prize-form-title" noValidate>
    <h3 id="prize-form-title" ref={heading} tabIndex={-1}>{value.id ? `Editar "${prize.label}"` : 'Novo prêmio'}</h3>
    {changedElsewhere && <div className="game-conflict" role="status">
      {latest === null
        ? <p>Este prêmio foi excluído em outra aba ou por outra pessoa. Cancele para voltar à lista.</p>
        : <><p>Este prêmio foi alterado em outra aba ou por outra pessoa depois que você o abriu.</p>
          <div className="admin-actions"><button type="button" onClick={loadLatest}>Carregar a versão atual</button><button type="button" onClick={keepMine}>Manter meus valores</button></div></>}
    </div>}
    {value.id && prize.plays > 0 && <p className="admin-muted">Quem já ganhou este prêmio mantém o desconto original. A mudança vale para as próximas jogadas.</p>}
    <label>Nome mostrado ao visitante<input value={value.label} maxLength={60} required onChange={(e) => change({ label: e.target.value })} placeholder="Ex.: 10% de desconto" /></label>
    <div className="game-form-grid">
      <label>Desconto (%)<input type="number" inputMode="numeric" min={1} max={90} step={1} required value={Number.isNaN(value.percent) ? '' : value.percent} onChange={(e) => change({ percent: number(e) })} /></label>
      <label>Peso<input type="number" inputMode="numeric" min={0} max={1000000} step={1} required value={Number.isNaN(value.weight) ? '' : value.weight} onChange={(e) => change({ weight: number(e) })} aria-describedby="prize-chance" /></label>
      <label>Validade do desconto (dias)<input type="number" inputMode="numeric" min={1} max={365} step={1} required value={Number.isNaN(value.validDays) ? '' : value.validDays} onChange={(e) => change({ validDays: number(e) })} /></label>
      <label>Cor da cápsula<input type="color" value={value.color} onChange={(e) => change({ color: e.target.value })} /></label>
    </div>
    <p id="prize-chance" className="admin-muted">Chance com este peso: <strong>{chance}</strong></p>
    <label className="check"><input type="checkbox" checked={value.active} onChange={(e) => change({ active: e.target.checked })} />Ativo (pode sair no sorteio)</label>
    {error && <p role="alert" className="game-error">{error}</p>}
    <div className="admin-actions">
      <button className="primary" disabled={busy || changedElsewhere}>{busy ? 'Salvando…' : value.id ? 'Salvar prêmio' : 'Criar prêmio'}</button>
      <button type="button" onClick={() => close()}>Cancelar</button>
    </div>
  </form>;
}
