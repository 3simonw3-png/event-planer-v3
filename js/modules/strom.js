/**
 * strom.js – Stromplanung Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

const GEWERK_OPTIONS = ['Rigging', 'Audio/PA', 'Licht', 'Video/LED', 'Bühne', 'Catering', 'Dekoration', 'Sonstiges'];

function consumerFormHtml(item = {}) {
    return `
        <div class="form-group">
            <label>Bezeichnung</label>
            <input type="text" class="form-control" id="modal-strom-name" value="${item.name || ''}" placeholder="z.B. Moving Head" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Gewerk</label>
                <select class="form-control" id="modal-strom-gewerk">
                    ${GEWERK_OPTIONS.map(g => `<option value="${g}" ${item.gewerk === g ? 'selected' : ''}>${g}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Leistung (W)</label>
                <input type="number" class="form-control" id="modal-strom-power" value="${item.power || 0}" min="0" />
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Anzahl</label>
                <input type="number" class="form-control" id="modal-strom-qty" value="${item.quantity || 1}" min="1" />
            </div>
            <div class="form-group">
                <label>Gleichzeitigkeitsfaktor (0–1)</label>
                <input type="number" class="form-control" id="modal-strom-factor" value="${item.simultaneityFactor ?? 1}" min="0" max="1" step="0.1" />
            </div>
        </div>
    `;
}

function readConsumerData(overlay) {
    return {
        name: overlay.querySelector('#modal-strom-name').value.trim(),
        gewerk: overlay.querySelector('#modal-strom-gewerk').value,
        power: parseFloat(overlay.querySelector('#modal-strom-power').value) || 0,
        quantity: parseInt(overlay.querySelector('#modal-strom-qty').value) || 1,
        simultaneityFactor: parseFloat(overlay.querySelector('#modal-strom-factor').value) ?? 1
    };
}

function calcTotals(data) {
    const consumers = data.consumers || [];
    const total = consumers.reduce((s, c) => s + (c.power || 0) * (c.quantity || 1) * (c.simultaneityFactor ?? 1), 0);
    const reserve = data.reservePercent || 20;
    const withReserve = total * (1 + reserve / 100);
    const amperage = withReserve / (400 * Math.sqrt(3));
    return { total, withReserve, amperage, reserve };
}

export default {
    id: 'strom',
    label: 'Strom',

    render(container, event, level) {
        const data = event.modules.strom;
        const consumers = data.consumers || [];
        const { total, withReserve, amperage, reserve } = calcTotals(data);
        const isAggregat = data.aggregatType === 'aggregat';

        const rows = consumers.map(c => {
            const cPower = (c.power || 0) * (c.quantity || 1) * (c.simultaneityFactor ?? 1);
            return `
                <tr class="clickable-row" data-id="${c.id}">
                    <td><strong>${c.name}</strong></td>
                    <td>${c.gewerk || '–'}</td>
                    <td>${(c.power || 0).toLocaleString('de-DE')} W</td>
                    <td>${c.quantity}</td>
                    <td>${c.simultaneityFactor ?? 1}</td>
                    <td><strong>${cPower.toLocaleString('de-DE')} W</strong></td>
                    <td><button class="btn btn-ghost btn-sm btn-delete-consumer" data-id="${c.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
                </tr>
            `;
        }).join('');

        container.innerHTML = `
            ${sectionHeader('Stromplanung', 'Verbraucher und Leistungsbedarf',
                `<button class="btn btn-primary btn-add" id="btn-new-consumer">${icon('plus', 'inline-icon')} Verbraucher hinzufügen</button>`
            )}
            <div class="grid-3 mb-4">
                <div class="card">
                    <p class="text-muted text-sm">Gesamtleistung</p>
                    <h2>${(total / 1000).toFixed(1)} kW</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Mit Sicherheitsreserve (${reserve}%)</p>
                    <h2>${(withReserve / 1000).toFixed(1)} kW</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Empfohlene Absicherung (400V)</p>
                    <h2>${amperage.toFixed(0)} A</h2>
                </div>
            </div>
            <div class="card mb-4">
                <div class="form-row">
                    <div class="form-group">
                        <label>Stromversorgung</label>
                        <div class="flex gap-4">
                            <label><input type="radio" name="strom-type" value="hausanschluss" ${!isAggregat ? 'checked' : ''} /> Hausanschluss</label>
                            <label><input type="radio" name="strom-type" value="aggregat" ${isAggregat ? 'checked' : ''} /> Aggregat</label>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Sicherheitsreserve (%)</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="strom-reserve" value="${reserve}" min="0" max="100" />
                            <span class="unit-append">%</span>
                        </div>
                    </div>
                </div>
            </div>
            ${consumers.length === 0 ? emptyState(icon('zap', 'empty-icon'), 'Keine Verbraucher', 'Fügen Sie Stromverbraucher hinzu.') : `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Bezeichnung</th>
                                <th>Gewerk</th>
                                <th>Leistung</th>
                                <th>Anzahl</th>
                                <th>GZF</th>
                                <th>Gesamt</th>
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
        const data = event.modules.strom;

        // Type toggle
        container.querySelectorAll('input[name="strom-type"]').forEach(r => {
            r.addEventListener('change', () => {
                data.aggregatType = r.value;
                AppState.save();
            });
        });

        // Reserve input
        container.querySelector('#strom-reserve')?.addEventListener('input', (e) => {
            data.reservePercent = parseFloat(e.target.value) || 0;
            AppState.save();
            this.render(container, event, level);
            this.init(container, event, level);
        });

        // New consumer
        container.querySelector('#btn-new-consumer')?.addEventListener('click', () => {
            showModal('Verbraucher hinzufügen', consumerFormHtml(), (overlay) => {
                const vals = readConsumerData(overlay);
                if (!vals.name) { showToast('Bitte Bezeichnung eingeben', 'error'); return; }
                if (!data.consumers) data.consumers = [];
                data.consumers.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Verbraucher hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        // Edit consumer
        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-consumer')) return;
                const id = row.dataset.id;
                const consumer = data.consumers.find(c => c.id === id);
                if (!consumer) return;
                showModal('Verbraucher bearbeiten', consumerFormHtml(consumer), (overlay) => {
                    Object.assign(consumer, readConsumerData(overlay));
                    AppState.save();
                    showToast('Verbraucher aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        // Delete consumer
        container.querySelectorAll('.btn-delete-consumer').forEach(btn => {
            btn.addEventListener('click', () => {
                data.consumers = data.consumers.filter(c => c.id !== btn.dataset.id);
                AppState.save();
                showToast('Verbraucher entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
