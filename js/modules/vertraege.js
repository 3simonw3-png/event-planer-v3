/**
 * vertraege.js – Vertrags-Tracker Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

const STATUS_OPTIONS = ['Entwurf', 'Aktiv', 'Gekündigt', 'Abgelaufen'];

function vertragStatusClass(status) {
    const map = { 'Entwurf': 'badge-secondary', 'Aktiv': '', 'Gekündigt': 'badge-warning', 'Abgelaufen': 'badge-danger' };
    return map[status] || 'badge-secondary';
}

function contractFormHtml(contract = {}) {
    return `
        <div class="form-row">
            <div class="form-group">
                <label>Vertragspartner</label>
                <input type="text" class="form-control" id="modal-vt-partner" value="${contract.partner || ''}" placeholder="Firma / Person" />
            </div>
            <div class="form-group">
                <label>Gegenstand</label>
                <input type="text" class="form-control" id="modal-vt-subject" value="${contract.subject || ''}" placeholder="z.B. Location-Miete" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Vertragssumme (\u20ac)</label>
                <div class="input-with-unit">
                    <input type="number" class="form-control" id="modal-vt-amount" value="${contract.amount || 0}" min="0" step="0.01" />
                    <span class="unit-append">\u20ac</span>
                </div>
            </div>
            <div class="form-group">
                <label>Status</label>
                <select class="form-control" id="modal-vt-status">
                    ${STATUS_OPTIONS.map(s => `<option value="${s}" ${contract.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Laufzeit bis</label>
                <input type="date" class="form-control" id="modal-vt-enddate" value="${contract.endDate || ''}" />
            </div>
            <div class="form-group">
                <label>Kündigungsfrist</label>
                <input type="text" class="form-control" id="modal-vt-notice" value="${contract.noticePeriod || ''}" placeholder="z.B. 4 Wochen" />
            </div>
        </div>
        <div class="form-group">
            <label>Stornobedingungen</label>
            <textarea class="form-control" id="modal-vt-cancel" rows="2" placeholder="Stornokosten, Fristen...">${contract.cancellationTerms || ''}</textarea>
        </div>
    `;
}

function readContractData(overlay) {
    return {
        partner: overlay.querySelector('#modal-vt-partner').value.trim(),
        subject: overlay.querySelector('#modal-vt-subject').value.trim(),
        amount: parseFloat(overlay.querySelector('#modal-vt-amount').value) || 0,
        status: overlay.querySelector('#modal-vt-status').value,
        endDate: overlay.querySelector('#modal-vt-enddate').value,
        noticePeriod: overlay.querySelector('#modal-vt-notice').value.trim(),
        cancellationTerms: overlay.querySelector('#modal-vt-cancel').value.trim()
    };
}

function findNextDeadline(contracts) {
    const today = new Date().toISOString().split('T')[0];
    const upcoming = contracts
        .filter(c => c.endDate && c.endDate >= today && c.status === 'Aktiv')
        .sort((a, b) => a.endDate.localeCompare(b.endDate));
    return upcoming.length > 0 ? upcoming[0].endDate : null;
}

export default {
    id: 'vertraege',
    label: 'Verträge',

    render(container, event, level) {
        const data = event.modules.vertraege;
        const contracts = data.contracts || [];
        const activeCount = contracts.filter(c => c.status === 'Aktiv').length;
        const totalVolume = contracts.reduce((s, c) => s + (c.amount || 0), 0);
        const nextDeadline = findNextDeadline(contracts);

        const rows = contracts.map(c => `
            <tr class="clickable-row" data-id="${c.id}">
                <td><strong>${c.partner}</strong></td>
                <td>${c.subject || '–'}</td>
                <td>${formatEur(c.amount)}</td>
                <td>${c.endDate ? formatDate(c.endDate) : '–'}</td>
                <td>${c.noticePeriod || '–'}</td>
                <td class="text-sm">${c.cancellationTerms ? c.cancellationTerms.substring(0, 30) + (c.cancellationTerms.length > 30 ? '...' : '') : '–'}</td>
                <td><span class="badge ${vertragStatusClass(c.status)}">${c.status}</span></td>
                <td><button class="btn btn-ghost btn-sm btn-delete-vt" data-id="${c.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Verträge', 'Vertrags\u00fcbersicht und Fristen',
                `<button class="btn btn-primary btn-add" id="btn-new-vt">${icon('plus', 'inline-icon')} Neuer Vertrag</button>`
            )}
            <div class="grid-3 mb-4" style="grid-template-columns: repeat(4, 1fr);">
                <div class="card">
                    <p class="text-muted text-sm">Gesamt Verträge</p>
                    <h2>${contracts.length}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Aktiv</p>
                    <h2>${activeCount}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Gesamtvolumen</p>
                    <h2>${formatEur(totalVolume)}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Nächste Frist</p>
                    <h2>${nextDeadline ? formatDate(nextDeadline) : '–'}</h2>
                </div>
            </div>
            ${contracts.length === 0 ? emptyState(icon('file-text', 'empty-icon'), 'Keine Verträge', 'Erfassen Sie Ihre Verträge und Fristen.') : `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Vertragspartner</th>
                                <th>Gegenstand</th>
                                <th>Summe</th>
                                <th>Laufzeit bis</th>
                                <th>Kündigungsfrist</th>
                                <th>Storno</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `}
        `;
    },

    init(container, event, level) {
        const data = event.modules.vertraege;

        container.querySelector('#btn-new-vt')?.addEventListener('click', () => {
            showModal('Neuer Vertrag', contractFormHtml(), (overlay) => {
                const vals = readContractData(overlay);
                if (!vals.partner) { showToast('Bitte Vertragspartner eingeben', 'error'); return; }
                data.contracts.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Vertrag hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-vt')) return;
                const id = row.dataset.id;
                const contract = data.contracts.find(c => c.id === id);
                if (!contract) return;
                showModal('Vertrag bearbeiten', contractFormHtml(contract), (overlay) => {
                    Object.assign(contract, readContractData(overlay));
                    AppState.save();
                    showToast('Vertrag aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        container.querySelectorAll('.btn-delete-vt').forEach(btn => {
            btn.addEventListener('click', () => {
                data.contracts = data.contracts.filter(c => c.id !== btn.dataset.id);
                AppState.save();
                showToast('Vertrag entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
