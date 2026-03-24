/**
 * exportModule.js – F1: Export-Funktionen
 */
import AppState from '../state.js';
import { formatEur, formatDate, sumArray, sectionHeader, showToast } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';

export default {
    id: 'exportModule',
    label: 'Export-Funktionen',

    render(container, event) {
        container.innerHTML = `
            ${sectionHeader('Export-Funktionen', 'PDF-Reports, druckfertige Zusammenfassungen')}

            <div class="grid-3">
                <div class="card" style="text-align:center;padding:32px;">
                    <div style="font-size:2.5rem;margin-bottom:12px;">📊</div>
                    <h3>Finanz-Report</h3>
                    <p class="text-sm text-muted mb-4">Kalkulation, Budget, Break-Even – alle Finanzkennzahlen.</p>
                    <button class="btn btn-primary btn-export" data-type="finanzen">Druckansicht öffnen</button>
                </div>
                <div class="card" style="text-align:center;padding:32px;">
                    <div style="font-size:2.5rem;margin-bottom:12px;">📋</div>
                    <h3>Projekt-Übersicht</h3>
                    <p class="text-sm text-muted mb-4">Aufgaben, Meilensteine, Checklisten, Team-Status.</p>
                    <button class="btn btn-primary btn-export" data-type="projekt">Druckansicht öffnen</button>
                </div>
                <div class="card" style="text-align:center;padding:32px;">
                    <div style="font-size:2.5rem;margin-bottom:12px;">📄</div>
                    <h3>Gesamtbericht</h3>
                    <p class="text-sm text-muted mb-4">Alles in einem Dokument – für Stakeholder und Auftraggeber.</p>
                    <button class="btn btn-primary btn-export" data-type="gesamt">Druckansicht öffnen</button>
                </div>
            </div>
        `;
    },

    init(container, event) {
        container.querySelectorAll('.btn-export').forEach(btn => {
            btn.addEventListener('click', () => {
                const type = btn.dataset.type;
                const computed = calculateEconomics(event);
                const health = getHealthScore(computed, event);

                const printWindow = window.open('', '_blank');
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html lang="de">
                    <head>
                        <meta charset="UTF-8">
                        <title>${event.name} – ${type === 'finanzen' ? 'Finanz-Report' : type === 'projekt' ? 'Projekt-Übersicht' : 'Gesamtbericht'}</title>
                        <style>
                            body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 800px; margin: 40px auto; color: #1E293B; line-height: 1.6; }
                            h1 { font-size: 24px; border-bottom: 2px solid #2563EB; padding-bottom: 8px; }
                            h2 { font-size: 18px; margin-top: 32px; color: #2563EB; }
                            table { width: 100%; border-collapse: collapse; margin: 16px 0; }
                            th, td { padding: 8px 12px; border-bottom: 1px solid #E2E8F0; text-align: left; font-size: 14px; }
                            th { font-weight: 600; background: #F4F7F9; }
                            .kpi { display: inline-block; background: #F4F7F9; padding: 12px 20px; border-radius: 8px; margin: 4px; text-align: center; }
                            .kpi .label { font-size: 12px; color: #64748B; }
                            .kpi .value { font-size: 20px; font-weight: 700; }
                            .green { color: #10B981; } .red { color: #EF4444; } .orange { color: #F59E0B; }
                            .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #94A3B8; }
                            @media print { body { margin: 20px; } }
                        </style>
                    </head>
                    <body>
                        <h1>${event.name}</h1>
                        <p>${event.type} • ${formatDate(event.date)} • Status: ${event.status}</p>

                        ${type !== 'projekt' ? `
                        <h2>Finanzkennzahlen</h2>
                        <div>
                            <div class="kpi"><div class="label">Ergebnis</div><div class="value ${computed.isProfitable ? 'green' : 'red'}">${formatEur(computed.ergebnis)}</div></div>
                            <div class="kpi"><div class="label">Erlöse</div><div class="value">${formatEur(computed.totalErloese)}</div></div>
                            <div class="kpi"><div class="label">Kosten</div><div class="value">${formatEur(computed.totalKosten)}</div></div>
                            <div class="kpi"><div class="label">Break-Even</div><div class="value">${computed.bePax} Pax</div></div>
                            <div class="kpi"><div class="label">Score</div><div class="value">${health.score}</div></div>
                        </div>

                        <h2>Kostenaufstellung</h2>
                        <table>
                            <tr><th>Position</th><th>Betrag</th></tr>
                            ${Object.entries(computed.costBreakdown).map(([k, v]) => `<tr><td>${k}</td><td>${formatEur(v)}</td></tr>`).join('')}
                            <tr><th>Gesamt</th><th>${formatEur(computed.totalKosten)}</th></tr>
                        </table>

                        <h2>Erlösquellen</h2>
                        <table>
                            <tr><th>Quelle</th><th>Betrag</th></tr>
                            ${Object.entries(computed.revenueBreakdown).map(([k, v]) => `<tr><td>${k}</td><td>${formatEur(v)}</td></tr>`).join('')}
                            <tr><th>Gesamt</th><th>${formatEur(computed.totalErloese)}</th></tr>
                        </table>
                        ` : ''}

                        ${type !== 'finanzen' ? `
                        <h2>Aufgaben</h2>
                        <table>
                            <tr><th>Aufgabe</th><th>Status</th><th>Verantwortlich</th><th>Deadline</th></tr>
                            ${(event.modules?.tasks?.items || []).map(t => `<tr><td>${t.title}</td><td>${t.status}</td><td>${t.assignee || '–'}</td><td>${formatDate(t.deadline)}</td></tr>`).join('')}
                        </table>

                        <h2>Meilensteine</h2>
                        <table>
                            <tr><th>Meilenstein</th><th>Datum</th><th>Status</th></tr>
                            ${(event.modules?.milestones?.items || []).map(m => `<tr><td>${m.title}</td><td>${formatDate(m.date)}</td><td>${m.status}</td></tr>`).join('')}
                        </table>
                        ` : ''}

                        <div class="footer">
                            Erstellt am ${new Date().toLocaleDateString('de-DE')} • Event-Planer V3
                        </div>
                    </body>
                    </html>
                `);
                printWindow.document.close();
                showToast('Report geöffnet – über Strg+P drucken oder als PDF speichern');
            });
        });
    }
};
