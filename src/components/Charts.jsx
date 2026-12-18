import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { fmtDate } from '../services/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export const COLORS = { GIVEN: '#3fa27a', PENDING: '#e0a526', MISSED: '#c94a3d', SKIPPED: '#8a94a6' };
const ORDER = ['GIVEN', 'SKIPPED', 'MISSED', 'PENDING'];

/** Stacked bar chart: doses per day by status. days = [{date, GIVEN, MISSED, ...}] */
export function CompletionChart({ days, height = 260 }) {
  const data = {
    labels: days.map((d) => fmtDate(d.date).slice(0, 6)),
    datasets: ORDER.map((s) => ({
      label: s.charAt(0) + s.slice(1).toLowerCase(),
      data: days.map((d) => d[s] || 0),
      backgroundColor: COLORS[s],
      borderRadius: 4,
      stack: 'doses',
    })),
  };
  return (
    <div style={{ height }}>
      <Bar data={data} options={{
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } },
      }} />
    </div>
  );
}

/** Doughnut of today's (or a report's) dose statuses. counts = {GIVEN: n, ...} */
export function StatusDoughnut({ counts, height = 220 }) {
  const keys = ORDER.filter((k) => (counts[k] || 0) > 0);
  if (keys.length === 0) return <div className="empty">No doses in this period.</div>;
  return (
    <div style={{ height }}>
      <Doughnut data={{
        labels: keys.map((k) => k.charAt(0) + k.slice(1).toLowerCase()),
        datasets: [{ data: keys.map((k) => counts[k]), backgroundColor: keys.map((k) => COLORS[k]), borderWidth: 2 }],
      }} options={{ responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } }} />
    </div>
  );
}
