import { useRef, useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, url, useDebounced, useResource } from './api';
import { Empty, Heading, Panel, Field, Filter, SearchField, Result, Table, PageNav, MovementBadge, Modal, FormFooter, number, when } from './components';

const types = [['entrada', 'Entrada'], ['saida', 'Saída'], ['ajuste', 'Ajuste']];
const headers = ['Produto', 'Tipo', 'Quantidade', 'Saldo após', 'Responsável', 'Data'];
const date = (event) => event.currentTarget.value;

export function MovementTable({ items, compact = false }) {
  return <Table headers={compact ? ['Produto', 'Tipo', 'Quantidade', 'Data'] : headers} items={items}
    empty={{ title: 'Nenhuma movimentação registrada', detail: 'As alterações de saldo aparecem aqui.' }}
    render={(item) => <>
      <td><strong>{item.produto_nome}</strong><small className="cell-note">{item.sku}{!compact && ` · ${item.motivo}`}</small></td>
      <td><MovementBadge type={item.tipo} /></td>
      <td>{item.tipo === 'entrada' ? '+' : item.tipo === 'saida' ? '−' : ''}{number(item.quantidade)}</td>
      {!compact && <><td>{number(item.saldo_atual)}</td><td>{item.usuario_nome || 'Conta removida'}</td></>}
      <td>{when(item.created_at)}</td>
    </>} />;
}

export function DateFilters({ filters, change }) {
  return <div className="date-filters">
    <Field label="De"><input type="date" max={filters.to || undefined} value={filters.from} onChange={(event) => change('from', date(event))} /></Field>
    <Field label="Até"><input type="date" min={filters.from || undefined} value={filters.to} onChange={(event) => change('to', date(event))} /></Field>
  </div>;
}

export function Movements({ canMove, notify }) {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ tipo: '', from: '', to: '', page: 1 });
  const [revision, reload] = useState(0);
  const history = useResource(url('/movimentacoes', { ...filters, limit: 15 }), revision);
  const change = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  const open = canMove && params.has('novo');
  const close = () => setParams({}, { replace: true });
  return <>
    <Heading title="Movimentações" description="Acompanhe entradas, saídas e ajustes no estoque.">
      {canMove && <button className="button primary" onClick={() => setParams({ novo: '1' })}><Plus size={18} /> Nova movimentação</button>}
    </Heading>
    <Panel>
      <div className="filters"><Filter label="Tipo de movimentação" value={filters.tipo} onChange={(value) => change('tipo', value)} options={[[ '', 'Todos os tipos'], ...types]} />
        <DateFilters filters={filters} change={change} />
        <button className="button secondary" onClick={() => setFilters({ tipo: '', from: '', to: '', page: 1 })}>Limpar filtros</button></div>
      <Result resource={history}>{(data) => <><MovementTable items={data.items} /><PageNav data={data} change={(page) => setFilters((current) => ({ ...current, page }))} /></>}</Result>
    </Panel>
    {open && <MovementForm close={close} saved={() => { close(); reload((value) => value + 1); notify('Movimentação registrada.'); }} />}
  </>;
}

function MovementForm({ close, saved }) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [type, setType] = useState('entrada');
  const [units, setUnits] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const request = useRef(null);
  const sending = useRef(false);
  const term = useDebounced(search);
  const matches = useResource(!selected ? url('/produtos', { q: term, ativo: 'true', page: 1, limit: 8, sort: 'nome' }) : null);
  const stock = selected?.quantidade_estoque;
  const numeric = units === '' ? NaN : Number(units);
  const resulting = type === 'entrada' ? stock + numeric : type === 'saida' ? stock - numeric : numeric;
  const invalid = !selected || !Number.isInteger(numeric) || numeric < (type === 'ajuste' ? 0 : 1) || resulting < 0 || resulting > 2147483647;

  async function submit(event) {
    event.preventDefault();
    if (invalid || sending.current) return;
    const data = new FormData(event.currentTarget);
    const body = { produto_id: selected.id, tipo: type, quantidade: numeric, motivo: data.get('motivo') };
    const fingerprint = JSON.stringify(body);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    sending.current = true; setBusy(true); setError(null);
    try {
      await api('/movimentacoes', { method: 'POST', body, requestKey: request.current.key });
      saved();
    } catch (error) {
      setError(error);
      if (error.status === 409) {
        try { setSelected(await api(`/produtos/${selected.id}`)); } catch { /* preserve existing form data */ }
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <Modal title="Nova movimentação" close={close} busy={busy}>
    <form className="modal-body" onSubmit={submit}>
      <div className="form-grid">
        <div className="wide product-picker">
          <strong>Produto</strong>
          {selected ? <div className="picked"><span><strong>{selected.nome}</strong> · {selected.sku}</span>
            <button type="button" className="text-button" disabled={busy} onClick={() => setSelected(null)}>Trocar</button></div> :
            <><SearchField value={search} onChange={setSearch} label="Buscar produto para movimentar" placeholder="Digite o nome ou SKU…" />
              <Result resource={matches}>{({ items }) => items.length ? <ul className="picker-results">{items.map((item) =>
                <li key={item.id}><button type="button" onClick={() => setSelected(item)}><strong>{item.nome}</strong><span>{item.sku} · {number(item.quantidade_estoque)} un.</span></button></li>)}</ul>
                : <Empty title="Nenhum produto ativo encontrado" detail="Busque outro produto ou cadastre um item no catálogo." />}</Result></>}
        </div>
        <Field label="Tipo"><select value={type} onChange={(event) => setType(event.target.value)} disabled={busy}>
          {types.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></Field>
        <Field label={type === 'ajuste' ? 'Novo saldo' : 'Quantidade'}><input type="number" min={type === 'ajuste' ? 0 : 1} max="2147483647" required value={units} disabled={busy} onChange={(event) => setUnits(event.target.value)} /></Field>
        <Field label="Motivo" wide><textarea name="motivo" required maxLength={240} rows={3} disabled={busy} placeholder="Descreva o motivo da movimentação" /></Field>
        {selected && <div className="stock-preview wide"><ArrowLeftRight size={19} aria-hidden="true" /><div><small>Estoque atual</small><strong>{number(stock)} un.</strong></div>
          <div><small>Saldo previsto</small><strong>{Number.isFinite(resulting) ? `${number(resulting)} un.` : '—'}</strong></div></div>}
      </div>
      {resulting < 0 && <div className="inline-error" role="alert">A saída supera o estoque atual.</div>}
      {error && <div className="inline-error" role="alert">{error.message}</div>}
      <FormFooter busy={busy} invalid={invalid} close={close} label="Registrar movimentação" />
    </form>
  </Modal>;
}
