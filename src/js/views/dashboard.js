/**
 * Module dashboard.js
 * Tableau de bord analytique :
 * - 6 KPI calculés dynamiquement depuis localStorage
 * - 5 graphiques Chart.js : ligne, barres, circulaire (pie), anneau (doughnut), radar
 * - Filtres interactifs par période et catégorie
 */
import Chart from 'chart.js/auto';
import { t } from '../core/i18n.js';
import { getCollection } from '../core/storage.js';
import { escapeHtml, formatCurrency } from '../core/utils.js';

const dashboardState = {
  period: 'all', // 'all' | '90' | '30'
  category: 'all', // 'all' | 'Motos' | 'Accessoires'
};

let chartInstances = [];

export function destroyCharts() {
  for (const chart of chartInstances) {
    try {
      chart.destroy();
    } catch {
      // ignore destroy errors
    }
  }
  chartInstances = [];
}

export function setDashboardFilter(key, value) {
  dashboardState[key] = value;
}

function getFilteredOrders() {
  const commandes = getCollection('commandes');
  const now = new Date('2026-12-31T23:59:59');

  return commandes.filter((cmd) => {
    if (dashboardState.category !== 'all' && cmd.categorie !== dashboardState.category) {
      return false;
    }
    if (dashboardState.period !== 'all') {
      const days = Number(dashboardState.period);
      const cmdDate = new Date(cmd.date);
      const diffDays = (now - cmdDate) / (1000 * 60 * 60 * 24);
      if (diffDays > days) return false;
    }
    return true;
  });
}

function computeKpis(orders) {
  const motos = getCollection('motos');
  const clients = getCollection('clients');
  const employes = getCollection('employes');

  const validOrders = orders.filter((o) => o.statut !== 'Annulée');
  const revenue = validOrders.reduce((sum, o) => sum + (Number(o.montant) || 0), 0);
  const ordersCount = orders.length;
  const avgOrder = validOrders.length > 0 ? revenue / validOrders.length : 0;
  const motosStock = motos.reduce((sum, m) => sum + (Number(m.stock) || 0), 0);
  const activeClients = clients.filter((c) => c.statut === 'Actif' || c.statut === 'VIP').length;
  const activeEmployees = employes.filter((e) => e.statut === 'Actif').length;

  return { revenue, ordersCount, avgOrder, motosStock, activeClients, activeEmployees };
}

export function renderDashboardView() {
  const orders = getFilteredOrders();
  const kpi = computeKpis(orders);

  return `
    <div class="page-header">
      <div>
        <h1>${escapeHtml(t('dashboard.title'))}</h1>
        <p class="page-subtitle">${escapeHtml(t('dashboard.subtitle'))}</p>
      </div>
      <div class="page-actions">
        <select class="select filter-select" data-action="dashboard-filter" data-filter-key="period" aria-label="${escapeHtml(t('dashboard.periodLabel'))}">
          <option value="all" ${dashboardState.period === 'all' ? 'selected' : ''}>${escapeHtml(t('dashboard.periodAll'))}</option>
          <option value="90" ${dashboardState.period === '90' ? 'selected' : ''}>${escapeHtml(t('dashboard.period90'))}</option>
          <option value="30" ${dashboardState.period === '30' ? 'selected' : ''}>${escapeHtml(t('dashboard.period30'))}</option>
        </select>
        <select class="select filter-select" data-action="dashboard-filter" data-filter-key="category" aria-label="${escapeHtml(t('dashboard.categoryLabel'))}">
          <option value="all" ${dashboardState.category === 'all' ? 'selected' : ''}>${escapeHtml(t('dashboard.catAll'))}</option>
          <option value="Motos" ${dashboardState.category === 'Motos' ? 'selected' : ''}>${escapeHtml(t('dashboard.catMotos'))}</option>
          <option value="Accessoires" ${dashboardState.category === 'Accessoires' ? 'selected' : ''}>${escapeHtml(t('dashboard.catAccessoires'))}</option>
        </select>
      </div>
    </div>

    <section class="kpi-grid" aria-label="Indicateurs clés">
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiRevenue'))}</div>
        <div class="kpi-value">${escapeHtml(formatCurrency(kpi.revenue))}</div>
        <div class="kpi-meta">${escapeHtml(t('dashboard.catAll'))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiOrders'))}</div>
        <div class="kpi-value">${kpi.ordersCount}</div>
        <div class="kpi-meta">${escapeHtml(dashboardState.period === 'all' ? t('dashboard.periodAll') : `${dashboardState.period} j`)}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiAvgOrder'))}</div>
        <div class="kpi-value">${escapeHtml(formatCurrency(kpi.avgOrder))}</div>
        <div class="kpi-meta">${escapeHtml(t('nav.commandes'))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiMotosStock'))}</div>
        <div class="kpi-value">${kpi.motosStock}</div>
        <div class="kpi-meta">${escapeHtml(t('nav.motos'))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiClients'))}</div>
        <div class="kpi-value">${kpi.activeClients}</div>
        <div class="kpi-meta">${escapeHtml(t('nav.clients'))}</div>
      </article>
      <article class="kpi-card">
        <div class="kpi-label">${escapeHtml(t('dashboard.kpiEmployees'))}</div>
        <div class="kpi-value">${kpi.activeEmployees}</div>
        <div class="kpi-meta">${escapeHtml(t('nav.employes'))}</div>
      </article>
    </section>

    <section class="charts-grid-top">
      <article class="chart-card">
        <h3>${escapeHtml(t('dashboard.chartLine'))}</h3>
        <div class="chart-canvas-wrap"><canvas id="chart-line"></canvas></div>
      </article>
      <article class="chart-card">
        <h3>${escapeHtml(t('dashboard.chartBar'))}</h3>
        <div class="chart-canvas-wrap"><canvas id="chart-bar"></canvas></div>
      </article>
    </section>

    <section class="charts-grid-bottom">
      <article class="chart-card">
        <h3>${escapeHtml(t('dashboard.chartPie'))}</h3>
        <div class="chart-canvas-wrap"><canvas id="chart-pie"></canvas></div>
      </article>
      <article class="chart-card">
        <h3>${escapeHtml(t('dashboard.chartDoughnut'))}</h3>
        <div class="chart-canvas-wrap"><canvas id="chart-doughnut"></canvas></div>
      </article>
      <article class="chart-card">
        <h3>${escapeHtml(t('dashboard.chartRadar'))}</h3>
        <div class="chart-canvas-wrap"><canvas id="chart-radar"></canvas></div>
      </article>
    </section>
  `;
}

export function mountDashboardCharts(isDark) {
  destroyCharts();

  const textColor = isDark ? '#d4d4d8' : '#27272a';
  const gridColor = isDark ? 'rgba(161,161,170,0.16)' : 'rgba(11,11,13,0.08)';
  const palette = ['#e11d2e', '#27272a', '#52525b', '#b41620', '#71717a', '#991b1b'];

  const orders = getFilteredOrders();
  const motos = getCollection('motos');
  const clients = getCollection('clients');
  const employes = getCollection('employes');

  // 1. Line Chart — Chiffre d'affaires par mois
  const monthlyMap = {};
  for (const o of orders) {
    if (o.statut === 'Annulée') continue;
    const key = String(o.date || '').slice(0, 7) || '2026-01';
    monthlyMap[key] = (monthlyMap[key] || 0) + (Number(o.montant) || 0);
  }
  const monthLabels = Object.keys(monthlyMap).sort();
  const lineCtx = document.getElementById('chart-line');
  if (lineCtx) {
    chartInstances.push(
      new Chart(lineCtx, {
        type: 'line',
        data: {
          labels: monthLabels.length ? monthLabels : ['2026-12'],
          datasets: [
            {
              label: t('dashboard.kpiRevenue'),
              data: monthLabels.length ? monthLabels.map((m) => monthlyMap[m]) : [0],
              borderColor: '#c81e1e',
              backgroundColor: 'rgba(200,30,30,0.12)',
              tension: 0.32,
              fill: true,
              pointRadius: 4,
              pointBackgroundColor: '#c81e1e',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { ticks: { color: textColor }, grid: { color: gridColor } },
          },
        },
      })
    );
  }

  // 2. Bar Chart — Ventes par catégorie
  const barMap = {};
  for (const o of orders) {
    if (o.statut === 'Annulée') continue;
    barMap[o.categorie] = (barMap[o.categorie] || 0) + (Number(o.montant) || 0);
  }
  const barLabels = Object.keys(barMap);
  const barCtx = document.getElementById('chart-bar');
  if (barCtx) {
    chartInstances.push(
      new Chart(barCtx, {
        type: 'bar',
        data: {
          labels: barLabels.length ? barLabels : ['—'],
          datasets: [
            {
              label: t('dashboard.kpiRevenue'),
              data: barLabels.length ? barLabels.map((k) => barMap[k]) : [0],
              backgroundColor: ['#c81e1e', '#1d4ed8'],
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: { ticks: { color: textColor }, grid: { color: gridColor } },
          },
        },
      })
    );
  }

  // 3. Pie Chart — Stock motos par catégorie
  const stockMap = {};
  for (const m of motos) {
    stockMap[m.categorie] = (stockMap[m.categorie] || 0) + (Number(m.stock) || 0);
  }
  const pieLabels = Object.keys(stockMap);
  const pieCtx = document.getElementById('chart-pie');
  if (pieCtx) {
    chartInstances.push(
      new Chart(pieCtx, {
        type: 'pie',
        data: {
          labels: pieLabels,
          datasets: [
            {
              data: pieLabels.map((k) => stockMap[k]),
              backgroundColor: palette,
              borderColor: isDark ? '#111827' : '#ffffff',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12 } } },
        },
      })
    );
  }

  // 4. Doughnut Chart — Statut des commandes
  const statusMap = {};
  for (const o of orders) {
    statusMap[o.statut] = (statusMap[o.statut] || 0) + 1;
  }
  const dLabels = Object.keys(statusMap);
  const dCtx = document.getElementById('chart-doughnut');
  if (dCtx) {
    chartInstances.push(
      new Chart(dCtx, {
        type: 'doughnut',
        data: {
          labels: dLabels.length ? dLabels : ['—'],
          datasets: [
            {
              data: dLabels.length ? dLabels.map((k) => statusMap[k]) : [0],
              backgroundColor: ['#15803d', '#1d4ed8', '#d97706', '#b91c1c'],
              borderColor: isDark ? '#111827' : '#ffffff',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12 } } },
        },
      })
    );
  }

  // 5. Radar Chart — Performance opérationnelle
  const deliveredRate = orders.length
    ? Math.round((orders.filter((o) => o.statut === 'Livrée' || o.statut === 'Payée').length / orders.length) * 100)
    : 0;
  const stockHealth = motos.length
    ? Math.round((motos.filter((m) => m.stock > 0).length / motos.length) * 100)
    : 0;
  const vipRate = clients.length
    ? Math.min(100, Math.round((clients.filter((c) => c.statut === 'VIP' || c.statut === 'Actif').length / clients.length) * 100))
    : 0;
  const staffActiveRate = employes.length
    ? Math.round((employes.filter((e) => e.statut === 'Actif').length / employes.length) * 100)
    : 0;
  const avgScore = Math.min(100, Math.round((deliveredRate + stockHealth + vipRate + staffActiveRate) / 4));

  const radarCtx = document.getElementById('chart-radar');
  if (radarCtx) {
    chartInstances.push(
      new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: ['Stock', 'Livraisons', 'Clients', 'Équipe', 'Global'],
          datasets: [
            {
              label: 'Score (%)',
              data: [stockHealth, deliveredRate, vipRate, staffActiveRate, avgScore],
              borderColor: '#c81e1e',
              backgroundColor: 'rgba(200,30,30,0.18)',
              pointBackgroundColor: '#c81e1e',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            r: {
              min: 0,
              max: 100,
              angleLines: { color: gridColor },
              grid: { color: gridColor },
              pointLabels: { color: textColor, font: { size: 11 } },
              ticks: { display: false },
            },
          },
        },
      })
    );
  }
}
