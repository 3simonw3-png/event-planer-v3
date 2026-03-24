/**
 * setup.js – Event-Setup Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';

const EVENT_TYPES = ['Konferenz', 'Messe', 'Festival', 'Konzert', 'Internes Event', 'Workshop', 'Sonstiges'];

let saveTimer = null;

function debouncedSave(container) {
    clearTimeout(saveTimer);
    const indicator = container.querySelector('#save-indicator');
    if (indicator) {
        indicator.textContent = 'Speichern...';
        indicator.classList.remove('hidden');
    }
    saveTimer = setTimeout(() => {
        AppState.save();
        if (indicator) {
            indicator.textContent = 'Gespeichert';
            setTimeout(() => indicator.classList.add('hidden'), 1500);
        }
    }, 500);
}

export default {
    id: 'setup',
    label: 'Setup',

    render(container, event, level) {
        if (!event) {
            container.innerHTML = emptyState(icon('settings'), 'Kein Event ausgewählt', 'Bitte wähle zuerst ein Event aus.', `<a href="#events" class="btn btn-primary">Zur Übersicht</a>`);
            return;
        }

        const am = event.activeModules || {};

        container.innerHTML = `
            ${sectionHeader('Event-Setup', event.name, `<span id="save-indicator" class="text-sm text-muted hidden">Gespeichert</span>`)}

            <div class="setup-grid">
                <!-- LEFT COLUMN -->
                <div>
                    <!-- Basisdaten -->
                    <div class="card">
                        <h3>Basisdaten</h3>
                        <div class="form-group">
                            <label>Eventname</label>
                            <input type="text" class="form-control" data-bind="name" value="${event.name || ''}" />
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Typ</label>
                                <select class="form-control" data-bind="type">
                                    ${EVENT_TYPES.map(t => `<option value="${t}" ${event.type === t ? 'selected' : ''}>${t}</option>`).join('')}
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Datum</label>
                                <input type="date" class="form-control" data-bind="date" value="${event.date || ''}" />
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Max. Kapazität</label>
                            <input type="number" class="form-control" data-bind="maxCapacity" value="${event.maxCapacity || 0}" min="0" />
                        </div>
                    </div>

                    <!-- Active Modules -->
                    <div class="card mt-4">
                        <h3>Aktive Module</h3>
                        ${renderModuleToggle('gastro', 'Gastronomie', am.gastro)}
                        ${renderModuleToggle('sponsoring', 'Sponsoring', am.sponsoring)}
                        ${renderModuleToggle('noShow', 'No-Show Kalkulation', am.noShow)}
                        ${renderModuleToggle('aussteller', 'Aussteller', am.aussteller)}
                        ${renderModuleToggle('foerderung', 'Förderungen', am.foerderung)}
                    </div>

                    <!-- Ticketing -->
                    <div class="card mt-4">
                        <h3>Ticketing</h3>
                        <div id="tickets-list"></div>
                        <button class="btn btn-add mt-4" id="btn-add-ticket">${icon('plus', 'inline-icon')} Ticket-Kategorie hinzufügen</button>
                    </div>

                    <!-- Weitere Erlöse -->
                    <div class="card mt-4">
                        <h3>Weitere Erlöse</h3>
                        <div id="erloese-gastro" class="${am.gastro ? '' : 'hidden'}">
                            <div class="form-group">
                                <label>Gastro-Erlös pro Teilnehmer</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="gastroPerPax" value="${event.gastroPerPax || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>

                        <div id="erloese-sponsoring" class="${am.sponsoring ? '' : 'hidden'}">
                            <label class="text-sm" style="font-weight:600; margin-bottom:0.5rem; display:block;">Sponsoren</label>
                            <div id="sponsors-list"></div>
                            <button class="btn btn-add mt-4" id="btn-add-sponsor">${icon('plus', 'inline-icon')} Sponsor hinzufügen</button>
                        </div>

                        <div id="erloese-foerderung" class="${am.foerderung ? '' : 'hidden'}">
                            <div class="form-group mt-4">
                                <label>Förderungen gesamt</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="foerderungTotal" value="${event.foerderungTotal || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>

                        <div id="erloese-aussteller" class="${am.aussteller ? '' : 'hidden'}">
                            <div class="form-group mt-4">
                                <label>Aussteller-Einnahmen gesamt</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="ausstellerTotal" value="${event.ausstellerTotal || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- RIGHT COLUMN -->
                <div>
                    <!-- Fixkosten -->
                    <div class="card">
                        <h3>Fixkosten</h3>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Location</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="locationCosts" value="${event.locationCosts || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                            <div class="form-group">
                                <label>Technik</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="techCosts" value="${event.techCosts || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>

                        <label class="text-sm" style="font-weight:600; margin-bottom:0.5rem; display:block;">Personal</label>
                        <div id="staff-list"></div>
                        <button class="btn btn-add mt-4" id="btn-add-staff">${icon('plus', 'inline-icon')} Personal hinzufügen</button>

                        <label class="text-sm mt-4" style="font-weight:600; margin-bottom:0.5rem; display:block;">Marketing</label>
                        <div id="marketing-list"></div>
                        <button class="btn btn-add mt-4" id="btn-add-marketing">${icon('plus', 'inline-icon')} Marketing hinzufügen</button>

                        <div class="form-row mt-4">
                            <div class="form-group">
                                <label>Sicherheit</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="securityFix" value="${event.securityFix || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                            <div class="form-group">
                                <label>Sonstiges</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="miscFix" value="${event.miscFix || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Variable Kosten -->
                    <div class="card mt-4">
                        <h3>Variable Kosten</h3>
                        <div id="var-catering" class="${am.gastro ? '' : 'hidden'}">
                            <div class="form-group">
                                <label>Catering pro Teilnehmer</label>
                                <div class="input-with-unit">
                                    <input type="number" class="form-control" data-bind="cateringVarPerPax" value="${event.cateringVarPerPax || 0}" min="0" step="0.01" />
                                    <span class="unit-append">€</span>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Material pro Teilnehmer</label>
                            <div class="input-with-unit">
                                <input type="number" class="form-control" data-bind="materialVarPerPax" value="${event.materialVarPerPax || 0}" min="0" step="0.01" />
                                <span class="unit-append">€</span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Sonstiges pro Teilnehmer</label>
                            <div class="input-with-unit">
                                <input type="number" class="form-control" data-bind="otherVarPerPax" value="${event.otherVarPerPax || 0}" min="0" step="0.01" />
                                <span class="unit-append">€</span>
                            </div>
                        </div>
                    </div>

                    <!-- No-Show -->
                    <div id="noshow-section" class="card mt-4 ${am.noShow ? '' : 'hidden'}">
                        <h3>No-Show Rate</h3>
                        <div class="form-group">
                            <label>Erwartete No-Show Rate</label>
                            <div class="input-with-unit">
                                <input type="number" class="form-control" data-bind="noShowRate" value="${event.noShowRate || 0}" min="0" max="100" />
                                <span class="unit-append">%</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    init(container, event, level) {
        if (!event) return;

        const onUpdate = () => debouncedSave(container);

        // Bind simple data-bind inputs
        container.querySelectorAll('[data-bind]').forEach(input => {
            input.addEventListener('input', (e) => {
                const field = e.target.getAttribute('data-bind');
                if (e.target.type === 'number') {
                    event[field] = parseFloat(e.target.value) || 0;
                } else {
                    event[field] = e.target.value;
                }
                onUpdate();
            });
        });

        // Module toggles
        container.querySelectorAll('.module-toggle').forEach(toggle => {
            toggle.addEventListener('change', (e) => {
                const mod = e.target.getAttribute('data-module');
                event.activeModules[mod] = e.target.checked;

                // Toggle visibility of dependent sections
                const visMap = {
                    gastro: ['#erloese-gastro', '#var-catering'],
                    sponsoring: ['#erloese-sponsoring'],
                    foerderung: ['#erloese-foerderung'],
                    aussteller: ['#erloese-aussteller'],
                    noShow: ['#noshow-section']
                };
                if (visMap[mod]) {
                    visMap[mod].forEach(sel => {
                        const el = container.querySelector(sel);
                        if (el) el.classList.toggle('hidden', !e.target.checked);
                    });
                }

                onUpdate();
            });
        });

        // Tickets dynamic list
        const ticketsList = container.querySelector('#tickets-list');
        if (ticketsList) {
            renderDynamicList(ticketsList, event.tickets, (item) => `
                <div class="form-row">
                    <div class="form-group">
                        <input type="text" class="form-control" data-field="name" value="${item.name || ''}" placeholder="Kategorie" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="amount" value="${item.amount || 0}" placeholder="Anzahl" min="0" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="price" value="${item.price || 0}" placeholder="Preis (€)" min="0" step="0.01" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="sold" value="${item.sold || 0}" placeholder="Verkauft" min="0" />
                    </div>
                    <button class="btn btn-ghost btn-sm btn-remove-item" title="Entfernen">${icon('trash-2', 'inline-icon')}</button>
                </div>
            `, onUpdate);
        }

        container.querySelector('#btn-add-ticket')?.addEventListener('click', () => {
            event.tickets.push({ id: generateItemId(), name: '', price: 0, amount: 0, sold: 0 });
            renderDynamicList(ticketsList, event.tickets, (item) => `
                <div class="form-row">
                    <div class="form-group">
                        <input type="text" class="form-control" data-field="name" value="${item.name || ''}" placeholder="Kategorie" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="amount" value="${item.amount || 0}" placeholder="Anzahl" min="0" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="price" value="${item.price || 0}" placeholder="Preis (€)" min="0" step="0.01" />
                    </div>
                    <div class="form-group">
                        <input type="number" class="form-control" data-field="sold" value="${item.sold || 0}" placeholder="Verkauft" min="0" />
                    </div>
                    <button class="btn btn-ghost btn-sm btn-remove-item" title="Entfernen">${icon('trash-2', 'inline-icon')}</button>
                </div>
            `, onUpdate);
            onUpdate();
        });

        // Sponsors dynamic list
        const sponsorsList = container.querySelector('#sponsors-list');
        const sponsorTemplate = (item) => `
            <div class="form-row">
                <div class="form-group">
                    <input type="text" class="form-control" data-field="name" value="${item.name || ''}" placeholder="Sponsorname" />
                </div>
                <div class="form-group">
                    <input type="number" class="form-control" data-field="value" value="${item.value || 0}" placeholder="Betrag (€)" min="0" step="0.01" />
                </div>
                <label class="flex items-center gap-4 text-sm">
                    <input type="checkbox" data-field="confirmed" ${item.confirmed ? 'checked' : ''} /> Bestätigt
                </label>
                <button class="btn btn-ghost btn-sm btn-remove-item" title="Entfernen">${icon('trash-2', 'inline-icon')}</button>
            </div>
        `;
        if (sponsorsList) {
            renderDynamicList(sponsorsList, event.sponsors, sponsorTemplate, onUpdate);
        }

        container.querySelector('#btn-add-sponsor')?.addEventListener('click', () => {
            event.sponsors.push({ id: generateItemId(), name: '', value: 0, confirmed: false });
            renderDynamicList(sponsorsList, event.sponsors, sponsorTemplate, onUpdate);
            onUpdate();
        });

        // Staff dynamic list
        const staffList = container.querySelector('#staff-list');
        const staffTemplate = (item) => `
            <div class="form-row">
                <div class="form-group">
                    <input type="text" class="form-control" data-field="name" value="${item.name || ''}" placeholder="Position" />
                </div>
                <div class="form-group">
                    <input type="number" class="form-control" data-field="cost" value="${item.cost || 0}" placeholder="Kosten (€)" min="0" step="0.01" />
                </div>
                <button class="btn btn-ghost btn-sm btn-remove-item" title="Entfernen">${icon('trash-2', 'inline-icon')}</button>
            </div>
        `;
        if (staffList) {
            renderDynamicList(staffList, event.staff, staffTemplate, onUpdate);
        }

        container.querySelector('#btn-add-staff')?.addEventListener('click', () => {
            event.staff.push({ id: generateItemId(), name: '', cost: 0 });
            renderDynamicList(staffList, event.staff, staffTemplate, onUpdate);
            onUpdate();
        });

        // Marketing dynamic list
        const marketingList = container.querySelector('#marketing-list');
        const marketingTemplate = (item) => `
            <div class="form-row">
                <div class="form-group">
                    <input type="text" class="form-control" data-field="name" value="${item.name || ''}" placeholder="Maßnahme" />
                </div>
                <div class="form-group">
                    <input type="number" class="form-control" data-field="cost" value="${item.cost || 0}" placeholder="Kosten (€)" min="0" step="0.01" />
                </div>
                <button class="btn btn-ghost btn-sm btn-remove-item" title="Entfernen">${icon('trash-2', 'inline-icon')}</button>
            </div>
        `;
        if (marketingList) {
            renderDynamicList(marketingList, event.marketing, marketingTemplate, onUpdate);
        }

        container.querySelector('#btn-add-marketing')?.addEventListener('click', () => {
            event.marketing.push({ id: generateItemId(), name: '', cost: 0 });
            renderDynamicList(marketingList, event.marketing, marketingTemplate, onUpdate);
            onUpdate();
        });
    }
};

function renderModuleToggle(key, label, checked) {
    return `
        <div class="toggle-item">
            <span>${label}</span>
            <label class="switch">
                <input type="checkbox" class="module-toggle" data-module="${key}" ${checked ? 'checked' : ''} />
                <span class="slider round"></span>
            </label>
        </div>
    `;
}
