import { useState } from 'react';
import { Plus, Eye, Pencil, Archive, Trash2, Package, FolderOpen, Truck, UsersRound, SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, url, useDebounced, useResource } from './api';
import { Heading, Panel, SearchField, Filter, Result, Table, PageNav, StockBadge, Modal, Field, FormFooter, number, money, roleLabels, Empty } from './components';

const pageLimit = 12;
const stockOptions = [['', 'Todos os estoques'], ['healthy', 'Em estoque'], ['near', 'Perto do mínimo'], ['low', 'Estoque baixo'], ['out', 'Sem estoque']];
const sorts = [['nome:asc', 'Nome A–Z'], ['nome:desc', 'Nome Z–A'], ['quantidade:asc', 'Menor estoque'], ['quantidade:desc', 'Maior estoque'], ['criado:desc', 'Mais recentes'], ['sku:asc', 'SKU'], ['preco:asc', 'Menor preço']];

function Entity({ icon: Icon, title, detail, onClick }) {
  return <button className="entity" onClick={onClick}><span className="entity-icon"><Icon size={18} strokeWidth={1.7} aria-hidden="true" /></span>
    <span><strong>{title}</strong>{detail && <small>{detail}</small>}</span></button>;
}

function Actions({ name, edit, view, remove, archive }) {
  return <div className="row-actions">
    <button className="icon-button" title="Ver detalhes" aria-label={`Ver detalhes de ${name}`} onClick={view}><Eye size={17} /></button>
    {edit && <button className="icon-button" title="Editar" aria-label={`Editar ${name}`} onClick={edit}><Pencil size={16} /></button>}
    {remove && <button className="icon-button" title={archive ? 'Arquivar' : 'Excluir'} aria-label={`${archive ? 'Arquivar' : 'Excluir'} ${name}`} onClick={remove}>
      {archive ? <Archive size={16} /> : <Trash2 size={16} />}</button>}
  </div>;
}

function RecordDialog({ dialog, close, title, path, children, saved, getBody, archive = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const item = dialog.item;
  const deleting = dialog.mode === 'remove';
  const creating = dialog.mode === 'create';
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api(creating ? path : `${path}/${item.id}`, {
        method: deleting ? 'DELETE' : creating ? 'POST' : 'PUT',
        body: deleting ? undefined : getBody(form),
      });
      saved(deleting ? (archive ? 'Produto arquivado.' : 'Registro excluído.') : 'Registro salvo.', deleting);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={title} close={close} busy={busy}>
    <form className="modal-body" onSubmit={submit}>
      {deleting ? <p className="confirm-text">{archive ? 'Arquivar' : 'Excluir'} <strong>{item.nome}</strong>?
        {archive && ' O produto permanecerá no histórico e poderá ser reativado.'}</p> : children}
      {error && <div className="inline-error" role="alert">{error.message}</div>}
      <FormFooter busy={busy} close={close} label={deleting ? (archive ? 'Arquivar' : 'Excluir') : 'Salvar'} danger={deleting} />
    </form>
  </Modal>;
}

export function Products(props) {
  const [params] = useSearchParams();
  return <ProductList key={params.toString()} initialSearch={params.get('q') || ''} initialStock={params.get('estoque') || ''} {...props} />;
}

function ProductList({ isAdmin, notify, initialSearch, initialStock }) {
  const [filters, setFilters] = useState({ q: initialSearch, estoque: initialStock, categoria_id: '', fornecedor_id: '', ativo: 'true', order: 'nome:asc', page: 1 });
  const [revision, reload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const search = useDebounced(filters.q);
  const [sort, direction] = filters.order.split(':');
  const products = useResource(url('/produtos', { ...filters, order: undefined, q: search, sort, direction, limit: pageLimit }), revision);
  const categories = useResource('/categorias?sort=nome');
  const suppliers = useResource('/fornecedores?sort=nome');
  const linked = useResource(dialog?.item && dialog.mode !== 'remove' ? `/produtos/${dialog.item.id}/fornecedores` : null, revision);
  const close = () => setDialog(null);
  const change = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  const changePage = (page) => setFilters((current) => ({ ...current, page }));
  const saved = (message, removed) => {
    if (removed && products.data?.items.length === 1 && filters.page > 1) changePage(filters.page - 1);
    reload((value) => value + 1); notify(message); close();
  };
  const options = (items, first) => [['', first], ...(items || []).map((item) => [item.id, item.nome])];
  const select = (key, label, items) => <Filter label={label} options={items} value={filters[key]} onChange={(value) => change(key, value)} />;

  return <>
    <Heading title="Produtos" description="Consulte saldos, preços e vínculos do seu catálogo.">
      {isAdmin && <button className="button primary" onClick={() => setDialog({ mode: 'create' })}><Plus size={18} /> Novo produto</button>}
    </Heading>
    <Panel>
      <div className="filters">
        <SearchField label="Buscar produtos" placeholder="Nome ou SKU…" value={filters.q} onChange={(value) => change('q', value)} />
        {select('categoria_id', 'Categoria', options(categories.data, 'Todas as categorias'))}
        {select('fornecedor_id', 'Fornecedor', options(suppliers.data, 'Todos os fornecedores'))}
        {select('estoque', 'Status do estoque', stockOptions)}
        {select('ativo', 'Status do produto', [['true', 'Ativos'], ['false', 'Inativos'], ['', 'Todos os produtos']])}
        {select('order', 'Ordenar por', sorts)}
      </div>
      {(categories.error || suppliers.error) && <div className="inline-error" role="alert">Os filtros de categorias ou fornecedores não puderam ser carregados.
        <button className="text-button" onClick={() => { categories.retry(); suppliers.retry(); }}>Tentar novamente</button></div>}
      <Result resource={products}>{(data) => <>
        <Table headers={['Produto', 'Categoria', 'Estoque', 'Preço de venda', 'Status', '']} items={data.items} render={(item) => <>
          <td><Entity icon={Package} title={item.nome} detail={item.sku} onClick={() => setDialog({ mode: 'view', item })} /></td>
          <td>{item.categoria_nome}</td><td><strong>{number(item.quantidade_estoque)}</strong><small className="cell-note">Mín. {number(item.estoque_minimo)}</small></td>
          <td className="numeric">{money(item.preco)}</td><td><StockBadge item={item} /></td>
          <td><Actions name={item.nome} view={() => setDialog({ mode: 'view', item })}
            edit={isAdmin && (() => setDialog({ mode: 'edit', item }))}
            remove={isAdmin && item.ativo && (() => setDialog({ mode: 'remove', item }))} archive /></td>
        </>} />
        <PageNav data={data} change={changePage} />
      </>}</Result>
    </Panel>
    {dialog?.mode === 'view' && <Modal title={dialog.item.nome} close={close}>
      <div className="modal-body"><dl className="details-grid">
        <div><dt>SKU</dt><dd>{dialog.item.sku}</dd></div><div><dt>Categoria</dt><dd>{dialog.item.categoria_nome}</dd></div>
        <div><dt>Saldo / mínimo</dt><dd>{number(dialog.item.quantidade_estoque)} / {number(dialog.item.estoque_minimo)}</dd></div>
        <div><dt>Status</dt><dd><StockBadge item={dialog.item} /></dd></div>
        <div><dt>Custo unitário</dt><dd>{money(dialog.item.custo_unitario)}</dd></div><div><dt>Preço de venda</dt><dd>{money(dialog.item.preco)}</dd></div>
        <div className="wide"><dt>Descrição</dt><dd>{dialog.item.descricao || '—'}</dd></div>
      </dl><h3>Fornecedores</h3><Result resource={linked}>{(items) => items.length ? <ul className="simple-list">{items.map((item) => <li key={item.id}>{item.nome}</li>)}</ul> : <p>Sem fornecedores vinculados.</p>}</Result></div>
    </Modal>}
    {dialog?.mode === 'remove' && <RecordDialog dialog={dialog} close={close} path="/produtos" title="Arquivar produto" saved={saved} archive />}
    {['create', 'edit'].includes(dialog?.mode) && <ProductEditor dialog={dialog} close={close} saved={saved} categories={categories} suppliers={suppliers} linked={linked} />}
  </>;
}

function ProductEditor({ dialog, close, saved, categories, suppliers, linked }) {
  const item = dialog.item;
  const title = item ? 'Editar produto' : 'Novo produto';
  const blocked = [categories, suppliers, ...(item ? [linked] : [])].find((resource) => !resource.data);
  if (blocked) return <Modal title={title} close={close}><Result resource={blocked}>{() => null}</Result></Modal>;
  if (!categories.data.length) return <Modal title={title} close={close}><Empty title="Cadastre uma categoria primeiro" detail="O produto precisa pertencer a uma categoria." /></Modal>;
  const initialLinks = new Set(linked.data?.map((supplier) => supplier.id));
  const getBody = (form) => {
    const data = Object.fromEntries(form);
    data.fornecedor_ids = form.getAll('fornecedor_ids');
    data.ativo = data.ativo === 'true';
    if (!data.sku || (item && data.sku === item.sku)) delete data.sku;
    return data;
  };

  return <RecordDialog dialog={dialog} close={close} title={title} path="/produtos" saved={saved} getBody={getBody}>
    <div className="form-grid">
      <Field label="Nome do produto" wide><input name="nome" required maxLength={160} defaultValue={item?.nome} /></Field>
      <Field label="SKU"><input name="sku" maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9._\-]*" defaultValue={item?.sku} placeholder="Gerado se ficar vazio" /></Field>
      <Field label="Categoria"><select name="categoria_id" required defaultValue={item?.categoria_id ?? ''}>
        <option value="" disabled>Selecione</option>{categories.data.map((category) => <option value={category.id} key={category.id}>{category.nome}</option>)}</select></Field>
      <Field label="Preço de venda (R$)"><input name="preco" type="number" required min="0" max="9999999999.99" step=".01" defaultValue={item?.preco} /></Field>
      <Field label="Custo unitário (R$)"><input name="custo_unitario" type="number" min="0" max="9999999999.99" step=".01" defaultValue={item?.custo_unitario ?? ''} /></Field>
      <Field label="Estoque mínimo"><input name="estoque_minimo" type="number" required min="0" max="2147483647" defaultValue={item?.estoque_minimo ?? 0} /></Field>
      {item
        ? <Field label="Status"><select name="ativo" defaultValue={String(item.ativo)}><option value="true">Ativo</option><option value="false">Inativo</option></select></Field>
        : <><input type="hidden" name="ativo" value="true" /><Field label="Estoque inicial"><input name="quantidade_estoque" type="number" required min="0" max="2147483647" defaultValue={0} /></Field></>}
      <Field label="Descrição" wide><textarea name="descricao" rows={2} maxLength={4000} defaultValue={item?.descricao ?? ''} /></Field>
      <fieldset className="wide check-field"><legend>Fornecedores</legend>
        {suppliers.data.length ? suppliers.data.map((supplier) => <label key={supplier.id}><input type="checkbox" name="fornecedor_ids"
          value={supplier.id} defaultChecked={initialLinks.has(supplier.id)} /> {supplier.nome}</label>) : <span>Sem fornecedores cadastrados.</span>}
      </fieldset>
    </div>
  </RecordDialog>;
}

const config = {
  categorias: { title: 'Categorias', singular: 'categoria', description: 'Organize os produtos por tipo e acompanhe os vínculos do catálogo.', icon: FolderOpen, columns: ['Categoria', 'Descrição', 'Produtos', ''] },
  fornecedores: { title: 'Fornecedores', singular: 'fornecedor', description: 'Consulte contatos, cadastre parceiros e acompanhe os produtos fornecidos.', icon: Truck, columns: ['Fornecedor', 'CNPJ', 'Contato', 'Produtos', ''] },
  usuarios: { title: 'Usuários', singular: 'usuário', description: 'Gerencie as contas e as permissões de acesso ao GestorIQ.', icon: UsersRound, columns: ['Nome', 'Email', 'Perfil', ''] },
};

export function CatalogPage({ kind, isAdmin, notify }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [direction, setDirection] = useState('asc');
  const [revision, reload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const search = useDebounced(q);
  const path = '/' + kind;
  const records = useResource(url(path, { q: search, page, limit: pageLimit, sort: 'nome', direction }), revision);
  const isCategory = kind === 'categorias';
  const isSupplier = kind === 'fornecedores';
  const isUser = kind === 'usuarios';
  const info = config[kind];
  const item = dialog?.item;
  const associations = useResource(isSupplier && dialog?.mode === 'view' ? `${path}/${item.id}/produtos` : null);
  const close = () => setDialog(null);
  const saved = (message, removed) => {
    if (removed && records.data?.items.length === 1 && page > 1) setPage(page - 1);
    reload((value) => value + 1);
    notify(message); close();
  };
  const values = (form) => {
    const data = Object.fromEntries(form);
    if (isUser && item && !data.senha) delete data.senha;
    return data;
  };

  return <>
    <Heading title={info.title} description={info.description}>
      {isAdmin && <button className="button primary" onClick={() => setDialog({ mode: 'create' })}><Plus size={18} /> {isCategory ? 'Nova' : 'Novo'} {info.singular}</button>}
    </Heading>
    <Panel>
      <div className="filters"><SearchField label={`Buscar ${info.title.toLowerCase()}`} placeholder="Buscar por nome…" value={q} onChange={(value) => { setQ(value); setPage(1); }} />
        <Filter label="Ordenar por nome" value={direction} onChange={(value) => { setDirection(value); setPage(1); }} options={[[ 'asc', 'Nome A–Z'], ['desc', 'Nome Z–A']]} />
        <span className="filter-caption"><SlidersHorizontal size={16} aria-hidden="true" /> {info.title}</span></div>
      <Result resource={records}>{(data) => <>
        <Table headers={info.columns} items={data.items} render={(record) => <>
          <td><Entity icon={info.icon} title={record.nome} onClick={() => setDialog({ mode: 'view', item: record })} /></td>
          {isCategory && <td className="wrap-cell">{record.descricao || '—'}</td>}
          {isSupplier && <><td>{record.cnpj}</td><td>{record.email || '—'}<small className="cell-note">{record.telefone}</small></td></>}
          {isUser && <><td>{record.email}</td><td><span className="badge info">{roleLabels[record.role]}</span></td></>}
          {!isUser && <td>{number(record.total_produtos)}</td>}
          <td><Actions name={record.nome} view={() => setDialog({ mode: 'view', item: record })}
            edit={isAdmin && (() => setDialog({ mode: 'edit', item: record }))}
            remove={isAdmin && (() => setDialog({ mode: 'remove', item: record }))} /></td>
        </>} /><PageNav data={data} change={setPage} />
      </>}</Result>
    </Panel>
    {dialog?.mode === 'view' && <Modal title={item.nome} close={close}><div className="modal-body">
      <dl className="details-grid">
        {isCategory && <div className="wide"><dt>Descrição</dt><dd>{item.descricao || '—'}</dd></div>}
        {isSupplier && <><div><dt>CNPJ</dt><dd>{item.cnpj}</dd></div><div><dt>Telefone</dt><dd>{item.telefone || '—'}</dd></div></>}
        {!isCategory && <div><dt>Email</dt><dd>{item.email || '—'}</dd></div>}
        {isUser ? <div><dt>Perfil</dt><dd>{roleLabels[item.role]}</dd></div> :
          <div><dt>Produtos vinculados</dt><dd>{number(item.total_produtos)}</dd></div>}
      </dl>
      {isSupplier && <Result resource={associations}>{(items) => items.length ? <ul className="simple-list">{items.map((product) => <li key={product.id}>{product.nome} · {product.sku}</li>)}</ul> : <p>Sem produtos vinculados.</p>}</Result>}
    </div></Modal>}
    {dialog && dialog.mode !== 'view' && <RecordDialog dialog={dialog} title={`${{ create: 'Cadastrar', edit: 'Editar', remove: 'Excluir' }[dialog.mode]} ${info.singular}`}
      close={close} path={path} saved={saved} getBody={values}>
      <div className="form-grid">
        <Field label="Nome" wide><input name="nome" required maxLength={isSupplier ? 160 : 120} defaultValue={item?.nome} /></Field>
        {isCategory && <Field label="Descrição" wide><textarea name="descricao" rows={3} maxLength={4000} defaultValue={item?.descricao ?? ''} /></Field>}
        {isSupplier && <><Field label="CNPJ"><input name="cnpj" required maxLength={24} defaultValue={item?.cnpj} /></Field>
          <Field label="Telefone"><input name="telefone" type="tel" maxLength={40} defaultValue={item?.telefone ?? ''} /></Field></>}
        {!isCategory && <Field label="Email" wide><input name="email" type="email" maxLength={160} required={isUser} defaultValue={item?.email ?? ''} /></Field>}
        {isUser && <><Field label={item ? 'Nova senha (opcional)' : 'Senha'}><input type="password" name="senha" required={!item} minLength={12} maxLength={128} autoComplete="new-password" /></Field>
          <Field label="Perfil"><select name="role" defaultValue={item?.role ?? 'viewer'}>{Object.entries(roleLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Field></>}
      </div>
    </RecordDialog>}
  </>;
}
