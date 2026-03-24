/**
 * budget.js – Budget-Tracking Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';
import { getLinkedBudgetItems } from '../interconnections.js';

const CATEGORIES = ['Technik', 'Location', 'Personal', 'Gastro', 'Marketing', 'Sonstiges'];

function getStatusBadge(status) {
    const map = {
        'Bezahlt': '',
        'Offen': 'badge-warning',
        'Überfällig': 'badge-danger'
    };
    const cls = map[status] ?? 'badge-secondary';
    return `<span class="badge ${cls}">${status}</span>`;
}

function ensureBudgetModule(event) {
    if (!event.modules) event.modules = {};
    if (!event.modules.budget) event.modules.budget = { transactions: [] };
    if (!event.modules.budget.transactions) event.modules.budget.transactions = [];
}

export default {
    id: 'budget',
    label: 'Budget',

    render(container, event, level) {
        if (!event) {
            container.innerHTML = emptyState(icon('dollar-sign'), 'Kein Event ausgewählt', 'Bitte wähle zuerst ein Event aus.', `<a href="#events" class="btn btn-primary">Zur Übersicht</a>`);
            return;
        }

        ensureBudgetModule(event);
        const transactions = event.modules.budget.transactions;

        const totalAmount = transactions.reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
        const paidAmount = transactions.filter(t => t.status === 'Bezahlt').reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
        const openAmount = transactions.filter(t => t.status !== 'Bezahlt').reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
        const progressPct = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 100) : 0;

        const rows = transactions.map(t => `
            <tr data-id="${t.id}">
                <td>${formatDate(t.date)}</td>
                <td>${t.description}</td>
                <td>${t.category}</td>
                <td class="text-right">${formatEur(t.amount)}</td>
                <td>${getStatusBadge(t.status)}</td>
                <td>
                    <button class="btn btn-ghost btn-sm btn-edit-tx" data-id="${t.id}" title="Bearbeiten">${icon('edit', 'inline-icon')}</button>
                    <button class="btn btn-ghost btn-sm btn-delete-tx" data-id="${t.id}" title="Löschen">${icon('trash-2', 'inline-icon')}</button>
                </td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Budget', event.name, `<button class="btn btn-primary" id="btn-new-tx">${icon('plus', 'inline-icon')} Neue Buchung</button>`)}

            <div class="summary-grid grid-3 mb-4">
                <div class="card">
                    <p class="text-sm text-muted">Gesamtbudget</p>
                    <p class="kpi-value">${formatEur(totalAmount)}</p>
                </div>
                <div class="card">
                    <p class="text-sm text-muted">Bezahlt</p>
                    <p class="kpi-value text-green">${formatEur(paidAmount)}</p>
                </div>
                <div class="card">
                    <p class="text-sm text-muted">Offen</p>
                    <p class="kpi-value text-orange">${formatEur(openAmount)}</p>
                </div>
            </div>

            <div class="card mb-4">
                <div class="flex justify-between items-center mb-4">
                    <span class="text-sm text-muted">Zahlungsfortschritt</span>
                    <span class="text-sm">${progressPct}%</span>
                </div>
                <div style="background:var(--bg-secondary, #eee); border-radius:4px; height:8px; overflow:hidden;">
                    <div style="background:var(--primary, #4f46e5); height:100%; width:${progressPct}%; border-radius:4px; transition:width 0.3s;"></div>
                </div>
            </div>

            ${transactions.length === 0
                ? emptyState(icon('dollar-sign'), 'Keine Buchungen', 'Erstelle deine erste Buchung, um das Budget zu verfolgen.')
                : `<div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Datum</th>
                                <th>Beschreibung</th>
                                <th>Kategorie</th>
                                <th>Betrag</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>`
            }

            ${(() => {
                const linked = getLinkedBudgetItems(event);
                if (linked.length === 0) return '';
                const linkedTotal = linked.reduce((s, l) => s + l.amount, 0);
                return `
                <div class="card mt-4" style="border-left:4px solid var(--info);">
                    <div class="card-header">
                        <h3>Verknüpfte Kosten aus anderen Modulen</h3>
                        <span class="badge badge-info">${formatEur(linkedTotal)}</span>
                    </div>
                    <p class="text-sm text-muted mb-4">Diese Positionen werden automatisch aus Dienstleister-, Equipment- und Vertragsmodulen übernommen.</p>
                    <table class="data-table">
                        <thead><tr><th>Quelle</th><th>Beschreibung</th><th>Kategorie</th><th>Betrag</th></tr></thead>
                        <tbody>
                            ${linked.map(l => `
                                <tr>
                                    <td><span class="badge badge-secondary">${l.sourceLabel}</span></td>
                                    <td>${l.description}</td>
                                    <td>${l.category}</td>
                                    <td class="text-right">${formatEur(l.amount)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>`;
            })()}
        `;
    },

    init(container, event, level) {
        if (!event) return;
        ensureBudgetModule(event);

        const rerender = () => {
            this.render(container, event, level);
            this.init(container, event, level);
        };

        // New transaction
        container.querySelector('#btn-new-tx')?.addEventListener('click', () => {
            openTransactionModal(null, (tx) => {
                event.modules.budget.transactions.push(tx);
                AppState.save();
                showToast('Buchung erstellt');
                rerender();
            });
        });

        // Edit transaction
        container.querySelectorAll('.btn-edit-tx').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                const tx = event.modules.budget.transactions.find(t => t.id === id);
                if (!tx) return;
                openTransactionModal(tx, (updated) => {
                    Object.assign(tx, updated);
                    AppState.save();
                    showToast('Buchung aktualisiert');
                    rerender();
                });
            });
        });

        // Delete transaction
        container.querySelectorAll('.btn-delete-tx').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                event.modules.budget.transactions = event.modules.budget.transactions.filter(t => t.id !== id);
                AppState.save();
                showToast('Buchung gelöscht');
                rerender();
            });
        });
    }
};

function openTransactionModal(existing, onSave) {
    const isEdit = !!existing;
    const tx = existing || { id: '', date: new Date().toISOString().split('T')[0], description: '', category: 'Sonstiges', amount: 0, status: 'Offen' };

    const html = `
        <div class="form-group">
            <label>Datum</label>
            <input type="date" class="form-control" id="modal-tx-date" value="${tx.date || ''}" />
        </div>
        <div class="form-group">
            <label>Beschreibung</label>
            <input type="text" class="form-control" id="modal-tx-desc" value="${tx.description || ''}" placeholder="z.B. Bühnenmiete" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Kategorie</label>
                <select class="form-control" id="modal-tx-cat">
                    ${CATEGORIES.map(c => `<option value="${c}" ${tx.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Betrag (€)</label>
                <input type="number" class="form-control" id="modal-tx-amount" value="${tx.amount || 0}" min="0" step="0.01" />
            </div>
        </div>
        <div class="form-group">
            <label>Status</label>
            <select class="form-control" id="modal-tx-status">
                <option value="Offen" ${tx.status === 'Offen' ? 'selected' : ''}>Offen</option>
                <option value="Bezahlt" ${tx.status === 'Bezahlt' ? 'selected' : ''}>Bezahlt</option>
                <option value="Überfällig" ${tx.status === 'Überfällig' ? 'selected' : ''}>Überfällig</option>
            </select>
        </div>
    `;

    showModal(isEdit ? 'Buchung bearbeiten' : 'Neue Buchung', html, (overlay) => {
        const result = {
            id: tx.id || generateItemId(),
            date: overlay.querySelector('#modal-tx-date').value,
            description: overlay.querySelector('#modal-tx-desc').value.trim(),
            category: overlay.querySelector('#modal-tx-cat').value,
            amount: parseFloat(overlay.querySelector('#modal-tx-amount').value) || 0,
            status: overlay.querySelector('#modal-tx-status').value
        };
        onSave(result);
    });
}
