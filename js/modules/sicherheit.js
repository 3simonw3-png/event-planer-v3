/**
 * sicherheit.js – Sicherheitskonzept-Assistent Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

function calcPersonenDichte(maxPersonen, flaeche) {
    if (!flaeche || flaeche <= 0) return 0;
    return maxPersonen / flaeche;
}

function calcFluchtwege(maxPersonen) {
    // Faustregel: 1.2m pro 200 Personen
    return Math.ceil(maxPersonen / 200) * 1.2;
}

function calcSanitaeter(maxPersonen) {
    // 1 pro 500 Gäste
    return Math.max(1, Math.ceil(maxPersonen / 500));
}

function calcSecurity(maxPersonen) {
    // 1 pro 100 Gäste
    return Math.max(1, Math.ceil(maxPersonen / 100));
}

function kontaktFormHtml(kontakt = {}) {
    return `
        <div class="form-row">
            <div class="form-group">
                <label>Name</label>
                <input type="text" class="form-control" id="modal-sk-name" value="${kontakt.name || ''}" placeholder="z.B. Rettungsdienst" />
            </div>
            <div class="form-group">
                <label>Telefon</label>
                <input type="tel" class="form-control" id="modal-sk-phone" value="${kontakt.phone || ''}" placeholder="+49 ..." />
            </div>
        </div>
        <div class="form-group">
            <label>Rolle</label>
            <input type="text" class="form-control" id="modal-sk-role" value="${kontakt.role || ''}" placeholder="z.B. Sanitätsdienst, Feuerwehr" />
        </div>
    `;
}

export default {
    id: 'sicherheit',
    label: 'Sicherheit',

    render(container, event, level) {
        const data = event.modules.sicherheit;
        const maxP = data.maxPersonen || 0;
        const flaeche = data.veranstaltungsflaeche || 0;
        const dichte = calcPersonenDichte(maxP, flaeche);
        const minFluchtBreite = calcFluchtwege(maxP);
        const anzahlFluchtwege = data.anzahlFluchtwege || 0;
        const fluchtBreite = data.fluchtwegBreite || 0;
        const totalFluchtBreite = anzahlFluchtwege * (fluchtBreite / 100); // cm to m
        const fluchtOk = totalFluchtBreite >= minFluchtBreite;

        const empSanitaeter = calcSanitaeter(maxP);
        const empSecurity = calcSecurity(maxP);

        const kontakte = data.notfallkontakte || [];
        const kontaktRows = kontakte.map((k, i) => `
            <tr>
                <td><strong>${k.name}</strong></td>
                <td>${k.phone || '–'}</td>
                <td>${k.role || '–'}</td>
                <td><button class="btn btn-ghost btn-sm btn-delete-kontakt" data-index="${i}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Sicherheitskonzept', 'Sicherheitsrelevante Parameter und Empfehlungen')}

            <!-- Card 1: Kapazität & Fläche -->
            <div class="card mb-4">
                <h3 class="mb-4">${icon('users', 'inline-icon')} Kapazität & Fläche</h3>
                <div class="form-row">
                    <div class="form-group">
                        <label>Max. Personen</label>
                        <input type="number" class="form-control sicherheit-input" data-field="maxPersonen" value="${maxP}" min="0" />
                    </div>
                    <div class="form-group">
                        <label>Veranstaltungsfläche</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control sicherheit-input" data-field="veranstaltungsflaeche" value="${flaeche}" min="0" step="1" />
                            <span class="unit-append">m\u00b2</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Personendichte</label>
                        <div class="input-with-unit">
                            <input type="text" class="form-control" value="${dichte.toFixed(2)}" disabled />
                            <span class="unit-append">P/m\u00b2</span>
                        </div>
                        ${dichte > 2 ? '<p class="text-sm" style="color:#e74c3c;margin-top:4px;">Achtung: Hohe Personendichte!</p>' : ''}
                    </div>
                </div>
            </div>

            <!-- Card 2: Fluchtwege -->
            <div class="card mb-4">
                <h3 class="mb-4">${icon('flag', 'inline-icon')} Fluchtwege</h3>
                <div class="form-row">
                    <div class="form-group">
                        <label>Anzahl Fluchtwege</label>
                        <input type="number" class="form-control sicherheit-input" data-field="anzahlFluchtwege" value="${anzahlFluchtwege}" min="0" />
                    </div>
                    <div class="form-group">
                        <label>Mindestbreite pro Fluchtweg</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control sicherheit-input" data-field="fluchtwegBreite" value="${fluchtBreite}" min="0" />
                            <span class="unit-append">cm</span>
                        </div>
                    </div>
                </div>
                <div class="mt-4">
                    <p class="text-sm">Gesamtbreite Fluchtwege: <strong>${totalFluchtBreite.toFixed(1)} m</strong></p>
                    <p class="text-sm">Empfohlene Mindestbreite (Faustregel 1,2 m pro 200 Pers.): <strong>${minFluchtBreite.toFixed(1)} m</strong></p>
                    <p class="text-sm mt-4">
                        ${fluchtOk
                            ? '<span class="badge">Ausreichend \u2713</span>'
                            : '<span class="badge badge-danger">Nicht ausreichend \u2717</span>'
                        }
                    </p>
                </div>
            </div>

            <!-- Card 3: Personal -->
            <div class="card mb-4">
                <h3 class="mb-4">${icon('user-check', 'inline-icon')} Personal</h3>
                <div class="form-row">
                    <div class="form-group">
                        <label>Sanitäter (geplant)</label>
                        <input type="number" class="form-control sicherheit-input" data-field="sanitaeterAnzahl" value="${data.sanitaeterAnzahl || 0}" min="0" />
                        <p class="text-sm text-muted mt-1">Empfehlung: ${empSanitaeter} (1 pro 500 Gäste)</p>
                        ${(data.sanitaeterAnzahl || 0) < empSanitaeter ? '<p class="text-sm" style="color:#e67e22;">Unter Empfehlung!</p>' : ''}
                    </div>
                    <div class="form-group">
                        <label>Security (geplant)</label>
                        <input type="number" class="form-control sicherheit-input" data-field="securityAnzahl" value="${data.securityAnzahl || 0}" min="0" />
                        <p class="text-sm text-muted mt-1">Empfehlung: ${empSecurity} (1 pro 100 Gäste)</p>
                        ${(data.securityAnzahl || 0) < empSecurity ? '<p class="text-sm" style="color:#e67e22;">Unter Empfehlung!</p>' : ''}
                    </div>
                </div>
            </div>

            <!-- Card 4: Notfallkontakte -->
            <div class="card mb-4">
                <h3 class="flex justify-between items-center mb-4">
                    ${icon('phone', 'inline-icon')} Notfallkontakte
                    <button class="btn btn-secondary btn-sm" id="btn-add-kontakt">${icon('plus', 'inline-icon')} Hinzufügen</button>
                </h3>
                ${kontakte.length === 0
                    ? '<p class="text-muted text-sm">Keine Notfallkontakte hinterlegt.</p>'
                    : `<table class="data-table">
                        <thead>
                            <tr><th>Name</th><th>Telefon</th><th>Rolle</th><th></th></tr>
                        </thead>
                        <tbody>${kontaktRows}</tbody>
                    </table>`
                }
            </div>

            <!-- Card 5: Notizen -->
            <div class="card mb-4">
                <h3 class="mb-4">${icon('file-text', 'inline-icon')} Notizen</h3>
                <div class="form-group">
                    <textarea class="form-control sicherheit-input" data-field="notes" rows="5" placeholder="Weitere Sicherheitshinweise, Besonderheiten...">${data.notes || ''}</textarea>
                </div>
            </div>
        `;
    },

    init(container, event, level) {
        const data = event.modules.sicherheit;

        // Bind all sicherheit inputs
        container.querySelectorAll('.sicherheit-input').forEach(inp => {
            inp.addEventListener('input', (e) => {
                const field = e.target.dataset.field;
                if (!field) return;
                if (e.target.type === 'number') {
                    data[field] = parseFloat(e.target.value) || 0;
                } else {
                    data[field] = e.target.value;
                }
                AppState.save();
                // Re-render to update calculations
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        // Add Notfallkontakt
        container.querySelector('#btn-add-kontakt')?.addEventListener('click', () => {
            showModal('Notfallkontakt hinzufügen', kontaktFormHtml(), (overlay) => {
                const name = overlay.querySelector('#modal-sk-name').value.trim();
                const phone = overlay.querySelector('#modal-sk-phone').value.trim();
                const role = overlay.querySelector('#modal-sk-role').value.trim();
                if (!name) { showToast('Bitte Name eingeben', 'error'); return; }
                if (!data.notfallkontakte) data.notfallkontakte = [];
                data.notfallkontakte.push({ name, phone, role });
                AppState.save();
                showToast('Kontakt hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        // Delete Notfallkontakt
        container.querySelectorAll('.btn-delete-kontakt').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index);
                data.notfallkontakte.splice(idx, 1);
                AppState.save();
                showToast('Kontakt entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
