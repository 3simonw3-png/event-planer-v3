/**
 * ticketing.js – A3: Ticketing-Logik
 */
import AppState, { generateItemId } from '../state.js';
import { formatEur, sumArray, sectionHeader, emptyState, showToast } from '../ui.js';

export default {
    id: 'ticketing',
    label: 'Ticketing-Logik',

    render(container, event) {
        const tickets = event.tickets || [];
        const totalAmount = sumArray(tickets, 'amount');
        const totalSold = sumArray(tickets, 'sold');
        const totalRevenue = tickets.reduce((s, t) => s + (t.amount * t.price), 0);
        const avgPrice = totalAmount > 0 ? totalRevenue / totalAmount : 0;
        const utilization = event.maxCapacity > 0 ? Math.round((totalAmount / event.maxCapacity) * 100) : 0;

        container.innerHTML = `
            ${sectionHeader('Ticketing-Logik', 'Preisstufen, Kontingente & Erlösprognose')}
            <div class="grid-3 mb-6">
                <div class="card">
                    <div class="text-sm text-muted">Gesamt Kontingent</div>
                    <div class="kpi-value">${totalAmount} <span class="unit">Pax</span></div>
                    <div class="kpi-meta">Auslastung: ${utilization}%</div>
                </div>
                <div class="card">
                    <div class="text-sm text-muted">Bereits verkauft</div>
                    <div class="kpi-value text-green">${totalSold} <span class="unit">Pax</span></div>
                    <div class="kpi-meta">${totalAmount > 0 ? Math.round((totalSold / totalAmount) * 100) : 0}% des Kontingents</div>
                </div>
                <div class="card">
                    <div class="text-sm text-muted">Erlösprognose</div>
                    <div class="kpi-value">${formatEur(totalRevenue)}</div>
                    <div class="kpi-meta">Ø Ticketpreis: ${formatEur(avgPrice)}</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h3>Ticket-Kategorien</h3>
                    <button class="btn btn-primary btn-sm" id="btn-add-ticket-cat">+ Kategorie</button>
                </div>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Kategorie</th>
                            <th>Preis</th>
                            <th>Kontingent</th>
                            <th>Verkauft</th>
                            <th>Verfügbar</th>
                            <th>Erlös</th>
                            <th>Anteil</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tickets.map((t, i) => {
                            const avail = t.amount - t.sold;
                            const rev = t.amount * t.price;
                            const share = totalRevenue > 0 ? Math.round((rev / totalRevenue) * 100) : 0;
                            return `
                            <tr>
                                <td><strong>${t.name}</strong></td>
                                <td>${formatEur(t.price)}</td>
                                <td>${t.amount}</td>
                                <td>${t.sold}</td>
                                <td class="${avail <= 0 ? 'text-red' : ''}">${avail}</td>
                                <td>${formatEur(rev)}</td>
                                <td><span class="badge badge-info">${share}%</span></td>
                                <td class="cell-actions">
                                    <button class="btn btn-ghost btn-sm btn-delete-ticket" data-idx="${i}" title="Löschen">&times;</button>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
                ${tickets.length === 0 ? emptyState('🎫', 'Keine Ticket-Kategorien', 'Lege Ticket-Kategorien im Event-Setup an.') : ''}

                <div class="mt-6">
                    <div class="progress-wrapper">
                        <div class="progress-labels">
                            <span>0</span>
                            <span>Verkauft: ${totalSold}</span>
                            <span>${totalAmount} Kontingent</span>
                        </div>
                        <div class="progress-bar-container">
                            <div class="progress-bar-fill" style="width:${totalAmount > 0 ? (totalSold / totalAmount) * 100 : 0}%;background:var(--success)"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    init(container, event) {
        container.querySelector('#btn-add-ticket-cat')?.addEventListener('click', () => {
            event.tickets.push({ id: generateItemId(), name: 'Neue Kategorie', price: 0, amount: 0, sold: 0 });
            AppState.save();
            this.render(container, event);
            this.init(container, event);
            showToast('Ticket-Kategorie hinzugefügt');
        });

        container.querySelectorAll('.btn-delete-ticket').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.idx);
                event.tickets.splice(idx, 1);
                AppState.save();
                this.render(container, event);
                this.init(container, event);
            });
        });
    }
};
