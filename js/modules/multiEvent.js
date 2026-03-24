/**
 * multiEvent.js – F4: Multi-Event-Vergleich
 */
import AppState from '../state.js';
import { formatEur, formatDate, sectionHeader, emptyState } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';

export default {
    id: 'multiEvent',
    label: 'Multi-Event-Vergleich',

    render(container) {
        const events = AppState.events;

        if (events.length < 2) {
            container.innerHTML = `
                ${sectionHeader('Multi-Event-Vergleich', 'Kennzahlen über mehrere Events vergleichen')}
                ${emptyState('📊', 'Mindestens 2 Events nötig', 'Erstelle weitere Events, um Vergleiche zu ziehen.')}
            `;
            return;
        }

        const comparisons = events.map(evt => {
            const computed = calculateEconomics(evt);
            const health = getHealthScore(computed, evt);
            return { evt, computed, health };
        });

        container.innerHTML = `
            ${sectionHeader('Multi-Event-Vergleich', `${events.length} Events im Vergleich`)}

            <div class="card">
                <div style="overflow-x:auto;">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Kennzahl</th>
                                ${comparisons.map(c => `<th>${c.evt.name}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            <tr><td><strong>Typ</strong></td>${comparisons.map(c => `<td>${c.evt.type}</td>`).join('')}</tr>
                            <tr><td><strong>Datum</strong></td>${comparisons.map(c => `<td>${formatDate(c.evt.date)}</td>`).join('')}</tr>
                            <tr><td><strong>Status</strong></td>${comparisons.map(c => `<td>${c.evt.status}</td>`).join('')}</tr>
                            <tr><td><strong>Kapazität</strong></td>${comparisons.map(c => `<td>${c.evt.maxCapacity} Pax</td>`).join('')}</tr>
                            <tr><td><strong>Geplante Pax</strong></td>${comparisons.map(c => `<td>${c.computed?.baseTotalTickets || 0}</td>`).join('')}</tr>
                            <tr><td><strong>Score</strong></td>${comparisons.map(c => `<td><span class="${c.health.colorClass}" style="font-weight:700;font-size:1.2rem;">${c.health.score}</span></td>`).join('')}</tr>
                            <tr><td><strong>Ergebnis</strong></td>${comparisons.map(c => `<td class="${c.computed?.isProfitable ? 'text-green' : 'text-red'}"><strong>${formatEur(c.computed?.ergebnis)}</strong></td>`).join('')}</tr>
                            <tr><td><strong>Erlöse</strong></td>${comparisons.map(c => `<td>${formatEur(c.computed?.totalErloese)}</td>`).join('')}</tr>
                            <tr><td><strong>Kosten</strong></td>${comparisons.map(c => `<td>${formatEur(c.computed?.totalKosten)}</td>`).join('')}</tr>
                            <tr><td><strong>Break-Even</strong></td>${comparisons.map(c => `<td>${c.computed?.bePax || '–'} Pax</td>`).join('')}</tr>
                            <tr><td><strong>DB/Pax</strong></td>${comparisons.map(c => `<td>${formatEur(c.computed?.deckungsbeitragPerPax)}</td>`).join('')}</tr>
                            <tr><td><strong>Ø Ticketpreis</strong></td>${comparisons.map(c => `<td>${formatEur(c.computed?.baseAvgTicketPrice)}</td>`).join('')}</tr>
                            <tr><td><strong>Fixkosten</strong></td>${comparisons.map(c => `<td>${formatEur(c.computed?.fixkosten)}</td>`).join('')}</tr>
                            <tr><td><strong>Aufgaben</strong></td>${comparisons.map(c => {
                                const tasks = c.evt.modules?.tasks?.items || [];
                                const done = tasks.filter(t => t.status === 'done').length;
                                return `<td>${done}/${tasks.length}</td>`;
                            }).join('')}</tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    init() {}
};
