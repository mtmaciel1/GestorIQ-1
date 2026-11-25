import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Bell, ChartNoAxesCombined, ChevronDown, ChevronsLeft, FolderOpen, LayoutDashboard, LogOut, Menu, Package, Search, ShieldCheck, Truck, UsersRound, X, Check } from 'lucide-react';
import { api, readSession, setSession } from './api';
import { Brand, ErrorState, Field, Loading, roleLabels } from './components';
import { Dashboard, Reports } from './overview';
import { CatalogPage, Products } from './catalog';
import { Movements } from './movements';
import './styles.css';

const modules = [
  ['/', 'Visão geral', LayoutDashboard], ['/produtos', 'Produtos', Package],
  ['/categorias', 'Categorias', FolderOpen], ['/fornecedores', 'Fornecedores', Truck],
  ['/movimentacoes', 'Movimentações', ArrowLeftRight], ['/relatorios', 'Relatórios', ChartNoAxesCombined],
];

function Login({ onLogin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    try { onLogin(await api('/auth/login', { method: 'POST', body })); }
    catch (error) { setError(error); }
    finally { setBusy(false); }
  }

  return <div className="login-shell">
    <aside className="login-brand">
      <Brand />
      <div className="login-intro"><div className="login-symbol"><Package size={44} strokeWidth={1.25} aria-hidden="true" /></div>
        <h1>Seu estoque,<br />em ordem.</h1>
        <p>Cadastre produtos, acompanhe saldos e registre movimentações em um só lugar.</p></div>
      <div className="login-caption"><ShieldCheck size={17} aria-hidden="true" /> Área de gestão de estoque</div>
    </aside>
    <main className="login-main"><section className="login-form">
      <h2>Entre no GestorIQ</h2><p>Use sua conta para acessar o painel.</p>
      <form onSubmit={submit}>
        <Field label="Email"><input name="email" type="email" required autoComplete="username" placeholder="voce@empresa.com" /></Field>
        <Field label="Senha"><input name="senha" type="password" required autoComplete="current-password" placeholder="Sua senha" /></Field>
        {error && <div className="inline-error" role="alert">{error.message}</div>}
        <button className="button primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </section></main>
  </div>;
}

function Shell({ session, logout, notify, notice }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const user = session;
  const isAdmin = user.role === 'admin';
  const canMove = isAdmin || user.role === 'operator';
  const items = isAdmin ? [...modules, ['/usuarios', 'Usuários', UsersRound]] : modules;
  const section = items.find(([path]) => path === location.pathname)?.[1] || 'Inventário';
  const closeMenu = () => setMobileOpen(false);

  return <div className={`workspace ${collapsed ? 'collapsed' : ''}`}>
    <a className="skip-link" href="#main">Ir para conteúdo</a>
    {mobileOpen && <button className="nav-overlay" aria-label="Fechar navegação" onClick={closeMenu} />}
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Navegação principal" onKeyDown={(event) => {
      if (event.key === 'Escape') closeMenu();
    }}>
      <div className="sidebar-top"><Link to="/" aria-label="GestorIQ — Visão geral" onClick={closeMenu}><Brand /></Link>
        <button className="icon-button mobile-close" onClick={closeMenu} aria-label="Fechar menu"><X size={19} /></button></div>
      <nav>
        <p className="nav-label">Operações</p>
        {items.map(([path, text, Icon]) => <NavLink end={path === '/'} to={path} key={path} title={text} onClick={closeMenu}>
          <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{text}</span></NavLink>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="collapse-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}>
          <ChevronsLeft size={18} aria-hidden="true" /><span>Recolher menu</span></button>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" type="button" aria-label="Abrir menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}><Menu size={22} /></button>
        <div className="breadcrumb"><span>Inventário</span><span className="crumb-slash">/</span><strong>{section}</strong></div>
        <form className="global-search search-field" onSubmit={(event) => {
          event.preventDefault();
          if (search.trim()) navigate('/produtos?q=' + encodeURIComponent(search.trim()));
        }}>
          <Search size={16} aria-hidden="true" /><input type="search" aria-label="Buscar produtos no catálogo" value={search}
            onChange={(event) => setSearch(event.target.value)} placeholder="Buscar produtos…" />
        </form>
        <Link className="icon-button top-alert" to="/produtos?estoque=low" aria-label="Ver produtos com estoque baixo" title="Estoque baixo"><Bell size={19} /></Link>
        <details className="profile">
          <summary role="button" aria-label="Menu do perfil"><span className="avatar">{user.nome.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
            <span className="profile-name"><strong>{user.nome}</strong><small>{roleLabels[user.role]}</small></span><ChevronDown size={15} aria-hidden="true" /></summary>
          <div className="profile-menu"><span title={user.email}>{user.email}</span>
            <button className="button secondary" onClick={logout}><LogOut size={16} /> Sair</button></div>
        </details>
      </header>
      <main id="main" className="content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Dashboard canMove={canMove} />} />
          <Route path="/produtos" element={<Products isAdmin={isAdmin} notify={notify} />} />
          <Route path="/categorias" element={<CatalogPage key="categorias" kind="categorias" isAdmin={isAdmin} notify={notify} />} />
          <Route path="/fornecedores" element={<CatalogPage key="fornecedores" kind="fornecedores" isAdmin={isAdmin} notify={notify} />} />
          <Route path="/movimentacoes" element={<Movements canMove={canMove} notify={notify} />} />
          <Route path="/relatorios" element={<Reports />} />
          {isAdmin && <Route path="/usuarios" element={<CatalogPage key="usuarios" kind="usuarios" isAdmin notify={notify} />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {notice && <div className="toast" role="status"><Check size={18} />{notice}</div>}
    </div>
  </div>;
}

function Application() {
  const [user, setUser] = useState(null);
  const [validating, setValidating] = useState(() => !!readSession());
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const expire = () => { setUser(null); setValidating(false); setError(null); };
    const controller = new AbortController();
    window.addEventListener('gestoriq:expired', expire);
    if (readSession()) {
      api('/auth/me', { signal: controller.signal }).then((user) => {
        setUser(user);
        setValidating(false);
      }, (error) => {
        if (!controller.signal.aborted && error.status !== 401) {
          setError(error);
          setValidating(false);
        }
      });
    }
    return () => { controller.abort(); window.removeEventListener('gestoriq:expired', expire); };
  }, [retry]);

  useEffect(() => {
    if (notice) {
      const timer = window.setTimeout(() => setNotice(''), 3600);
      return () => window.clearTimeout(timer);
    }
  }, [notice]);

  const logout = () => { setSession(null); setUser(null); setNotice(''); setError(null); };
  if (validating) return <div className="app-state"><Loading /></div>;
  if (error) return <div className="app-state"><ErrorState error={error} retry={() => {
    setValidating(true); setError(null); setRetry((value) => value + 1);
  }} /><button className="button secondary" onClick={logout}>Sair</button></div>;
  if (!user) return <Login onLogin={({ token, user }) => { setSession(token); setUser(user); }} />;
  return <Shell session={user} logout={logout} notify={setNotice} notice={notice} />;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><Application /></BrowserRouter>);
