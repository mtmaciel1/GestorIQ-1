import { cloneElement, useEffect, useId, useRef } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, ClipboardList, Loader2, Package, Search, SlidersHorizontal, X } from 'lucide-react';

export const number = (value) => new Intl.NumberFormat('pt-BR').format(value ?? 0);
export const money = (value) => value == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
export const when = (value) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export const roleLabels = { admin: 'Administrador', operator: 'Operador', viewer: 'Visualizador' };

export function Brand() {
  return <div className="brand"><span className="brand-icon"><Package size={21} aria-hidden="true" /></span>
    <span className="brand-name">Gestor<span>IQ</span></span></div>;
}

export function Heading({ title, description, children }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{children && <div className="actions">{children}</div>}</div>;
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`panel ${className}`}>
    {title && <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>}
    {children}
  </section>;
}

export function Loading() {
  return <div className="state" role="status"><Loader2 size={22} className="spin" aria-hidden="true" /> Carregando…</div>;
}

export function ErrorState({ error, retry }) {
  return <div className="state error-state" role="alert"><AlertCircle size={22} aria-hidden="true" />
    <span>{error.message}</span>{retry && <button className="button secondary" onClick={retry}>Tentar novamente</button>}</div>;
}

export function Empty({ title = 'Nenhum registro encontrado', detail = 'Experimente ajustar a busca ou os filtros.' }) {
  return <div className="state empty"><span className="empty-icon"><ClipboardList size={23} aria-hidden="true" /></span>
    <strong>{title}</strong><span>{detail}</span></div>;
}

export function Result({ resource, children }) {
  if (resource.loading) return <Loading />;
  if (resource.error) return <ErrorState error={resource.error} retry={resource.retry} />;
  return resource.data == null ? null : children(resource.data);
}

export function SearchField({ label = 'Buscar', value, onChange, placeholder }) {
  return <label className="search-field"><span className="sr-only">{label}</span><Search size={17} aria-hidden="true" />
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  </label>;
}

export function Filter({ label, value, onChange, options }) {
  return <div className="filter"><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
    {options.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
  </select></div>;
}

export function PageNav({ data, change }) {
  const { page, total, limit } = data;
  return <footer className="table-footer">
    <span>{total ? `${number((page - 1) * limit + 1)}–${number(Math.min(page * limit, total))} de ${number(total)} registros` : '0 registros'}</span>
    <div><button type="button" className="icon-button" aria-label="Página anterior" onClick={() => change(page - 1)} disabled={page <= 1}><ChevronLeft size={17} /></button>
      <button type="button" className="icon-button" aria-label="Próxima página" onClick={() => change(page + 1)} disabled={page * limit >= total}><ChevronRight size={17} /></button></div>
  </footer>;
}

export function Table({ headers, items, render, empty }) {
  if (!items.length) return <Empty {...empty} />;
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={headers.filter(Boolean).join(', ')}>
    <table><thead><tr>{headers.map((header, index) => <th key={index} scope="col">{header || <span className="sr-only">Ações</span>}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr key={item.id}>{render(item)}</tr>)}</tbody></table>
  </div>;
}

export function StockBadge({ item }) {
  const units = item.quantidade_estoque;
  const min = item.estoque_minimo;
  const [label, color] = item.ativo === false ? ['Inativo', 'muted'] :
    units === 0 ? ['Sem estoque', 'danger'] :
    units <= min ? ['Estoque baixo', 'warning'] :
    units <= Math.ceil(min * 1.2) ? ['Perto do mínimo', 'info'] : ['Em estoque', 'success'];
  return <span className={`badge ${color}`}>{label}</span>;
}

const movementLabels = {
  entrada: ['Entrada', ArrowDownLeft, 'success'],
  saida: ['Saída', ArrowUpRight, 'warning'],
  ajuste: ['Ajuste', SlidersHorizontal, 'info'],
};

export function MovementBadge({ type }) {
  const [label, Icon, color] = movementLabels[type];
  return <span className={`badge ${color}`}><Icon size={14} aria-hidden="true" />{label}</span>;
}

export function Modal({ title, children, close, busy = false }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} className="modal" aria-labelledby="modal-title" onCancel={(event) => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <div className="modal-heading"><h2 id="modal-title">{title}</h2><button className="icon-button" aria-label="Fechar" disabled={busy} onClick={close}><X size={19} /></button></div>
    {children}
  </dialog>;
}

export function Field({ label, children, wide = false }) {
  const id = useId();
  return <div className={wide ? 'field wide' : 'field'}><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>;
}

export function FormFooter({ busy, close, label = 'Salvar', danger = false, invalid = false }) {
  return <div className="form-footer"><button type="button" className="button secondary" onClick={close} disabled={busy}>Cancelar</button>
    <button className={`button ${danger ? 'destructive' : 'primary'}`} type="submit" disabled={busy || invalid}>
      {busy && <Loader2 size={16} className="spin" aria-hidden="true" />}{busy ? 'Aguarde…' : label}
    </button></div>;
}
