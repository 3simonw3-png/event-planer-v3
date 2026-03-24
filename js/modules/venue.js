/**
 * venue.js – Venue-Management-Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, priorityBadge, icon } from '../ui.js';

const INFRASTRUCTURE_ITEMS = [
    { key: 'strom',            label: 'Strom (400V)' },
    { key: 'wasser',           label: 'Wasseranschluss' },
    { key: 'internet',         label: 'Internet / WLAN' },
    { key: 'laderampe',        label: 'Laderampe' },
    { key: 'parkplaetze',      label: 'Parkplätze' },
    { key: 'barrierefreiheit', label: 'Barrierefreiheit' },
    { key: 'fluchtwege',       label: 'Fluchtwege markiert' },
    { key: 'sanitaer',         label: 'Sanitäranlagen' },
    { key: 'kuechenbereich',   label: 'Küchenbereich' },
    { key: 'lagerraum',        label: 'Lagerraum' }
];

function getData(event) {
    if (!event.modules.venue) {
        event.modules.venue = {
            venueName: '', address: '', contactPerson: '', contactPhone: '', contactEmail: '',
            capacity: 0, area: '', ceilingHeight: '', accessInfo: '',
            infrastructure: {
                strom: false, wasser: false, internet: false, laderampe: false,
                parkplaetze: false, barrierefreiheit: false, fluchtwege: false,
                sanitaer: false, kuechenbereich: false, lagerraum: false
            },
            notes: ''
        };
    }
    if (!event.modules.venue.infrastructure) {
        event.modules.venue.infrastructure = {
            strom: false, wasser: false, internet: false, laderampe: false,
            parkplaetze: false, barrierefreiheit: false, fluchtwege: false,
            sanitaer: false, kuechenbereich: false, lagerraum: false
        };
    }
    return event.modules.venue;
}

function save(event) {
    AppState.updateEvent(event.id, { modules: event.modules });
}

export default {
    id: 'venue',
    label: 'Venue-Management',

    render(container, event, level) {
        const data = getData(event);

        const infraHtml = INFRASTRUCTURE_ITEMS.map(item => `
            <div class="toggle-item">
                <span>${item.label}</span>
                <label class="switch">
                    <input type="checkbox" data-infra-key="${item.key}" ${data.infrastructure[item.key] ? 'checked' : ''}>
                    <span class="slider round"></span>
                </label>
            </div>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Venue-Management', 'Veranstaltungsort und Infrastruktur')}

            <div class="card mb-4">
                <h3 class="mb-4">Basisdaten</h3>
                <div class="setup-grid">
                    <div class="form-group">
                        <label>Name der Location</label>
                        <input type="text" class="form-control" data-field="venueName" value="${data.venueName || ''}" placeholder="z.B. Messehalle Wien">
                    </div>
                    <div class="form-group">
                        <label>Adresse</label>
                        <input type="text" class="form-control" data-field="address" value="${data.address || ''}" placeholder="Straße, PLZ, Ort">
                    </div>
                    <div class="form-group">
                        <label>Kapazität (Personen)</label>
                        <input type="number" class="form-control" data-field="capacity" value="${data.capacity || ''}" min="0" placeholder="0">
                    </div>
                    <div class="form-group">
                        <label>Fläche</label>
                        <div class="input-with-unit">
                            <input type="text" class="form-control" data-field="area" value="${data.area || ''}" placeholder="z.B. 500">
                            <span class="unit-append">m²</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Deckenhöhe</label>
                        <div class="input-with-unit">
                            <input type="text" class="form-control" data-field="ceilingHeight" value="${data.ceilingHeight || ''}" placeholder="z.B. 6">
                            <span class="unit-append">m</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Ansprechpartner</label>
                        <input type="text" class="form-control" data-field="contactPerson" value="${data.contactPerson || ''}" placeholder="Name">
                    </div>
                    <div class="form-group">
                        <label>Telefon</label>
                        <input type="tel" class="form-control" data-field="contactPhone" value="${data.contactPhone || ''}" placeholder="+43 ...">
                    </div>
                    <div class="form-group">
                        <label>E-Mail</label>
                        <input type="email" class="form-control" data-field="contactEmail" value="${data.contactEmail || ''}" placeholder="email@example.com">
                    </div>
                </div>
                <div class="form-group mt-4">
                    <label>Zugangs-Informationen</label>
                    <textarea class="form-control" data-field="accessInfo" rows="3" placeholder="z.B. Zufahrt über Tor 3, Schlüssel beim Hausmeister abholen">${data.accessInfo || ''}</textarea>
                </div>
            </div>

            <div class="card mb-4">
                <h3 class="mb-4">Infrastruktur-Checkliste</h3>
                ${infraHtml}
            </div>

            <div class="card mb-4">
                <h3 class="mb-4">Notizen</h3>
                <div class="form-group">
                    <textarea class="form-control" data-field="notes" rows="5" placeholder="Weitere Anmerkungen zur Location...">${data.notes || ''}</textarea>
                </div>
            </div>
        `;
    },

    init(container, event, level) {
        const data = getData(event);

        // Bind text/number/email/tel inputs and textareas
        container.querySelectorAll('input[data-field], textarea[data-field]').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const field = e.target.getAttribute('data-field');
                if (e.target.type === 'number') {
                    data[field] = parseFloat(e.target.value) || 0;
                } else {
                    data[field] = e.target.value;
                }
                save(event);
            });
        });

        // Bind infrastructure toggles
        container.querySelectorAll('input[data-infra-key]').forEach(cb => {
            cb.addEventListener('change', (e) => {
                const key = e.target.getAttribute('data-infra-key');
                data.infrastructure[key] = e.target.checked;
                save(event);
            });
        });
    }
};
