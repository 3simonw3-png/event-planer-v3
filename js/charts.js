/**
 * charts.js – Chart.js Integration (portiert aus V2)
 * Event-Planer V3
 */

const chartColors = {
    primary: '#2563EB',
    secondary: '#0F172A',
    tertiary: '#94A3B8',
    green: '#10B981',
    orange: '#F59E0B',
    red: '#EF4444',
    light: '#E2E8F0',
    darkblue: '#1E3A8A'
};

const currencyTooltipConfig = {
    callbacks: {
        label: function(context) {
            let label = context.dataset.label || context.label || '';
            if (label) label += ': ';
            const val = context.parsed.y ?? context.parsed;
            if (val !== null) {
                label += new Intl.NumberFormat('de-DE', {
                    style: 'currency', currency: 'EUR', maximumFractionDigits: 0
                }).format(val);
            }
            return label;
        }
    }
};

let costsChartInstance = null;
let revenuesChartInstance = null;

export function updateCostsChart(costData, canvasId = 'costsChart') {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const entries = Object.entries(costData).sort((a, b) => b[1] - a[1]);
    const labels = entries.map(e => e[0]);
    const data = entries.map(e => e[1]);

    const bgColors = [
        chartColors.secondary, chartColors.primary, chartColors.tertiary,
        '#64748B', '#CBD5E1', '#F1F5F9', '#9CA3AF'
    ];

    if (costsChartInstance) {
        costsChartInstance.data.labels = labels;
        costsChartInstance.data.datasets[0].data = data;
        costsChartInstance.update();
    } else {
        costsChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: bgColors,
                    borderWidth: 2,
                    borderColor: '#ffffff',
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { font: { family: 'Inter', size: 12 }, usePointStyle: true, padding: 16 }
                    },
                    tooltip: currencyTooltipConfig
                }
            }
        });
    }
}

export function updateRevenuesChart(revenueData, canvasId = 'revenuesChart') {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    const keys = Object.keys(revenueData);
    const colors = [chartColors.primary, chartColors.tertiary, chartColors.green, '#64748B', '#CBD5E1', '#F1F5F9'];

    const datasets = keys.map((key, i) => ({
        label: key,
        data: [revenueData[key]],
        backgroundColor: colors[i % colors.length],
        borderRadius: {
            topLeft: i === keys.length - 1 ? 4 : 0,
            topRight: i === keys.length - 1 ? 4 : 0,
            bottomLeft: i === 0 ? 4 : 0,
            bottomRight: i === 0 ? 4 : 0
        },
        barPercentage: 0.6
    }));

    if (revenuesChartInstance) {
        revenuesChartInstance.data.datasets = datasets;
        revenuesChartInstance.update();
    } else {
        revenuesChartInstance = new Chart(ctx, {
            type: 'bar',
            data: { labels: ['Erlöse Total'], datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                scales: {
                    x: { stacked: true, display: true, grid: { display: false } },
                    y: { stacked: true, display: false }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { font: { family: 'Inter', size: 12 }, usePointStyle: true, padding: 16 }
                    },
                    tooltip: currencyTooltipConfig
                }
            }
        });
    }
}

export function destroyCharts() {
    if (costsChartInstance) { costsChartInstance.destroy(); costsChartInstance = null; }
    if (revenuesChartInstance) { revenuesChartInstance.destroy(); revenuesChartInstance = null; }
}
