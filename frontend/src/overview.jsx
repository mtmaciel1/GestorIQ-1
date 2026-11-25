import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowLeftRight, Boxes, CircleDollarSign, Layers3, Package, PackageX, Plus, Truck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { url, useResource } from './api';
import { Empty, Filter, Heading, Panel, Result, StockBadge, Table, money, number } from './components';
import { DateFilters, MovementTable } from './movements';

const emptyActivity = { title: 'Sem movimentações no período', detail: 'Selecione outro período ou registre uma movimentação.' };
const iso = (date) => date.toISOString().slice(0, 10);
const daysAgo = (days) => iso(new Date(Date.now() - days * 86400000));

function Metric({ icon: Icon, color, label, value, detail, to }) {
  const body = <><span className={`metric-icon ${color}`}><Icon size={20} strokeWidth={1.85} aria-hidden="true" /></span>
    <span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-detail">{detail}</span></>;
  return to ? <Link to={to} className="metric">{body}</Link> : <div className="metric">{body}</div>;
}

function Metrics({ data }) {
  return <div className="metrics">
    <Metric icon={Package} color="teal" label="Produtos ativos" value={number(data.produtos)} detail="Itens no catálogo" to="/produtos" />
    <Metric icon={Boxes} color="blue" label="Unidades em estoque" value={number(data.unidades)} detail="Saldo dos produtos ativos" />
    <Metric icon={AlertTriangle} color="amber" label="Estoque baixo" value={number(data.baixo)} detail={`${number(data.proximo)} perto do mínimo`} to="/produtos?estoque=low" />
    <Metric icon={PackageX} color="red" label="Sem estoque" value={number(data.esgotado)} detail="Produtos ativos com saldo zero" to="/produtos?estoque=out" />
  </div>;
}

function AxisDate(value) {
  return value.slice(8, 10) + '/' + value.slice(5, 7);
}

function ActivityChart({ rows }) {
  if (!rows.some((row) => Number(row.entradas) || Number(row.saidas) || Number(row.ajustes))) return <Empty {...emptyActivity} />;
  const chartData = rows.map((row) => ({ ...row, entradas: Number(row.entradas), saidas: Number(row.saidas) }));
  return <>
    <div className="chart-legend"><span><i /> Entradas</span><span><i /> Saídas</span></div>
    <div className="chart" role="group" aria-label="Gráfico de entradas e saídas por dia">
      <ResponsiveContainer width="100%" height={228} minWidth={0}>
        <BarChart data={chartData} margin={{ left: 0, right: 6, top: 8, bottom: 4 }} barGap={3}>
          <CartesianGrid vertical={false} stroke="#e8efec" strokeDasharray="4 4" />
          <XAxis dataKey="dia" tickFormatter={AxisDate} tickLine={false} axisLine={false} tick={{ fill: '#5c6e69', fontSize: 11 }} minTickGap={12} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={42} tick={{ fill: '#5c6e69', fontSize: 11 }} />
          <Tooltip labelFormatter={AxisDate} formatter={(value, name) => [number(value), name === 'entradas' ? 'Entradas' : 'Saídas']} cursor={{ fill: '#f2f6f5' }} />
          <Bar dataKey="entradas" fill="#218871" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          <Bar dataKey="saidas" fill="#a3bfb8" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </>;
}

function CategoriesChart({ rows }) {
  if (!rows.length) return <Empty title="Nenhuma categoria com produtos ativos" detail="Cadastre produtos para ver a distribuição." />;
  const max = Math.max(...rows.map((row) => Number(row.unidades)), 1);
  return <ul className="category-chart">{rows.map((row) =>
    <li key={row.nome}><div><span title={row.nome}>{row.nome}</span><strong>{number(row.unidades)} un.</strong></div>
      <div className="bar-track" aria-hidden="true"><i style={{ width: `${Number(row.unidades) / max * 100}%` }} /></div></li>)}</ul>;
}

function Alerts({ rows }) {
  if (!rows.length) return <Empty title="Nenhum alerta de estoque" detail="Os produtos ativos estão acima do mínimo." />;
  return <ul className="alerts">{rows.map((item) => <li key={item.id}>
    <Link to={'/produtos?q=' + encodeURIComponent(item.sku)}><strong>{item.nome}</strong>
      <small>{number(item.quantidade_estoque)} em estoque · mín. {number(item.estoque_minimo)}</small></Link>
    <StockBadge item={item} />
  </li>)}</ul>;
}

export function Dashboard({ canMove }) {
  const [period, setPeriod] = useState('14');
  const overview = useResource('/relatorios/resumo');
  const movements = useResource('/movimentacoes?page=1&limit=5');
  const activity = useResource(url('/relatorios/atividade', { from: daysAgo(Number(period) - 1), to: daysAgo(0) }));

  return <>
    <Heading title="Visão geral" description="Acompanhe os saldos, as movimentações recentes e os itens que precisam de reposição.">
      {canMove && <Link className="button primary" to="/movimentacoes?novo=1"><Plus size={18} /> Nova movimentação</Link>}
    </Heading>
    <Result resource={overview}>{(data) => <Metrics data={data} />}</Result>
    <div className="dashboard-grid">
      <Panel title="Movimentações de estoque" subtitle="Unidades que entraram e saíram por dia"
        action={<Filter label="Período do gráfico" value={period} onChange={setPeriod} options={[[ '7', 'Últimos 7 dias'], ['14', 'Últimos 14 dias'], ['30', 'Últimos 30 dias']]} />}>
        <Result resource={activity}>{(rows) => <ActivityChart rows={rows} />}</Result>
      </Panel>
      <Panel title="Estoque por categoria" subtitle="Categorias com mais unidades">
        <Result resource={overview}>{(data) => <CategoriesChart rows={data.categorias.slice(0, 6)} />}</Result>
      </Panel>
      <Panel title="Movimentações recentes" action={<Link to="/movimentacoes" className="text-link">Ver histórico</Link>}>
        <Result resource={movements}>{(data) => <MovementTable items={data.items} compact />}</Result>
      </Panel>
      <Panel title="Alertas de estoque" action={<Link to="/relatorios" className="text-link">Ver relatório</Link>}>
        <Result resource={overview}>{(data) => <Alerts rows={data.alertas.slice(0, 5)} />}</Result>
      </Panel>
    </div>
  </>;
}

export function Reports() {
  const [filters, setFilters] = useState({ from: daysAgo(13), to: daysAgo(0) });
  const overview = useResource('/relatorios/resumo');
  const activity = useResource(url('/relatorios/atividade', filters));
  const change = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));
  return <>
    <Heading title="Relatórios" description="Consulte a posição atual do inventário e analise a atividade por período." />
    <Result resource={overview}>{(data) => <div className="metrics">
      <Metric icon={CircleDollarSign} color="teal" label="Estoque a custo" value={money(data.valor_custo)} detail={`${number(data.produtos_com_custo)} de ${number(data.produtos)} produtos com custo informado`} />
      <Metric icon={Truck} color="blue" label="Fornecedores cadastrados" value={number(data.fornecedores)} detail="Total de parceiros" to="/fornecedores" />
      <Metric icon={Layers3} color="amber" label="Categorias com estoque catalogado" value={number(data.categorias.length)} detail="Com pelo menos um produto ativo" to="/categorias" />
      <Metric icon={Activity} color="red" label="Perto do estoque mínimo" value={number(data.proximo)} detail="Até 20% acima do mínimo, arredondado para cima" to="/produtos?estoque=near" />
    </div>}</Result>
    <div className="dashboard-grid">
      <Panel title="Atividade por período" subtitle="Até 366 dias · datas em UTC" action={<DateFilters filters={filters} change={change} />}>
        <Result resource={activity}>{(rows) => <>
          <ActivityChart rows={rows} />
          <details className="period-details"><summary><ArrowLeftRight size={16} aria-hidden="true" /> Consultar totais diários</summary>
            <Table headers={['Dia', 'Entradas', 'Saídas', 'Ajustes']} items={rows.map((row) => ({ ...row, id: row.dia }))}
              render={(row) => <><td>{AxisDate(row.dia)}</td><td>{number(row.entradas)}</td><td>{number(row.saidas)}</td><td>{number(row.ajustes)}</td></>} />
          </details>
        </>}</Result>
      </Panel>
      <Panel title="Distribuição por categoria" subtitle="Unidades dos produtos ativos">
        <Result resource={overview}>{(data) => <CategoriesChart rows={data.categorias} />}</Result>
      </Panel>
      <Panel title="Maiores saldos" subtitle="Produtos ativos com mais unidades em estoque">
        <Result resource={overview}>{(data) => <Table headers={['Produto', 'SKU', 'Unidades']} items={data.maiores_estoques} render={(item) =>
          <><td><Link className="text-link" to={'/produtos?q=' + encodeURIComponent(item.sku)}>{item.nome}</Link></td><td>{item.sku}</td><td>{number(item.quantidade_estoque)}</td></>} />}</Result>
      </Panel>
      <Panel title="Abaixo ou no mínimo" subtitle="Até oito itens com os menores saldos">
        <Result resource={overview}>{(data) => <Alerts rows={data.alertas} />}</Result>
      </Panel>
    </div>
  </>;
}
