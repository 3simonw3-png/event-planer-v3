/**
 * postEvent.js – F3: Post-Event-Analyse
 */
import AppState from '../state.js';
import { formatEur, sectionHeader, showToast } from '../ui.js';
import { calculateEconomics } from '../economics.js';

export default {
    id: 'postEvent',
    label: 'Post-Event-Analyse',

    render(container, event) {
        const computed = calculateEconomics(event);
        const pe = event.modules?.postEvent || { actualAttendees: 0, actualRevenue: 0, actualCosts: 0, lessonsLearned: '', keepList: '', changeList: '', rating: 3 };

        const plannedProfit = computed?.ergebnis || 0;
        const actualProfit = (pe.actualRevenue || 0) - (pe.actualCosts || 0);

        container.innerHTML = `
            ${sectionHeader('Post-Event-Analyse', 'Soll/Ist-Vergleich, Lessons Learned, Bewertung')}

            <div class="grid-2 mb-6">
                <div class="card">
                    <h3 class="mb-4">Ist-Werte eintragen</h3>
                    <div class="form-group">
                        <label>Tatsächliche Teilnehmer</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="pe-attendees" value="${pe.actualAttendees}">
                            <span class="unit-append">Pax</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Tatsächliche Erlöse</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="pe-revenue" value="${pe.actualRevenue}">
                            <span class="unit-append">€</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Tatsächliche Kosten</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="pe-costs" value="${pe.actualCosts}">
                            <span class="unit-append">€</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Gesamtbewertung (1-5)</label>
                        <select class="form-control" id="pe-rating">
                            ${[1,2,3,4,5].map(n => `<option value="${n}" ${n === pe.rating ? 'selected' : ''}>${n} ${'★'.repeat(n)}${'☆'.repeat(5-n)}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div class="card">
                    <h3 class="mb-4">Soll/Ist-Vergleich</h3>
                    <table class="data-table">
                        <thead><tr><th>Kennzahl</th><th>Geplant (Soll)</th><th>Tatsächlich (Ist)</th><th>Δ</th></tr></thead>
                        <tbody>
                            <tr>
                                <td>Teilnehmer</td>
                                <td>${computed?.baseTotalTickets || 0}</td>
                                <td>${pe.actualAttendees || '–'}</td>
                                <td class="${(pe.actualAttendees || 0) >= (computed?.baseTotalTickets || 0) ? 'text-green' : 'text-red'}">
                                    ${pe.actualAttendees ? ((pe.actualAttendees - (computed?.baseTotalTickets || 0)) > 0 ? '+' : '') + (pe.actualAttendees - (computed?.baseTotalTickets || 0)) : '–'}
                                </td>
                            </tr>
                            <tr>
                                <td>Erlöse</td>
                                <td>${formatEur(computed?.totalErloese)}</td>
                                <td>${pe.actualRevenue ? formatEur(pe.actualRevenue) : '–'}</td>
                                <td class="${(pe.actualRevenue || 0) >= (computed?.totalErloese || 0) ? 'text-green' : 'text-red'}">
                                    ${pe.actualRevenue ? formatEur(pe.actualRevenue - (computed?.totalErloese || 0)) : '–'}
                                </td>
                            </tr>
                            <tr>
                                <td>Kosten</td>
                                <td>${formatEur(computed?.totalKosten)}</td>
                                <td>${pe.actualCosts ? formatEur(pe.actualCosts) : '–'}</td>
                                <td class="${(pe.actualCosts || 0) <= (computed?.totalKosten || 0) ? 'text-green' : 'text-red'}">
                                    ${pe.actualCosts ? formatEur(pe.actualCosts - (computed?.totalKosten || 0)) : '–'}
                                </td>
                            </tr>
                            <tr>
                                <td><strong>Ergebnis</strong></td>
                                <td><strong>${formatEur(plannedProfit)}</strong></td>
                                <td><strong>${pe.actualRevenue ? formatEur(actualProfit) : '–'}</strong></td>
                                <td class="${actualProfit >= plannedProfit ? 'text-green' : 'text-red'}">
                                    ${pe.actualRevenue ? formatEur(actualProfit - plannedProfit) : '–'}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="grid-2">
                <div class="card">
                    <h3 class="mb-4">Lessons Learned</h3>
                    <textarea class="form-control" id="pe-lessons" rows="5" placeholder="Was haben wir gelernt? Was lief gut, was nicht?">${pe.lessonsLearned || ''}</textarea>
                </div>
                <div class="card">
                    <div class="form-group">
                        <h3 class="mb-4">Was beibehalten?</h3>
                        <textarea class="form-control" id="pe-keep" rows="2" placeholder="Was hat gut funktioniert?">${pe.keepList || ''}</textarea>
                    </div>
                    <div class="form-group mt-4">
                        <h3 class="mb-4">Was ändern?</h3>
                        <textarea class="form-control" id="pe-change" rows="2" placeholder="Was soll beim nächsten Mal anders laufen?">${pe.changeList || ''}</textarea>
                    </div>
                </div>
            </div>
        `;
    },

    init(container, event) {
        if (!event.modules.postEvent) {
            event.modules.postEvent = { actualAttendees: 0, actualRevenue: 0, actualCosts: 0, lessonsLearned: '', keepList: '', changeList: '', rating: 3 };
        }
        const pe = event.modules.postEvent;

        const fields = {
            'pe-attendees': { key: 'actualAttendees', num: true },
            'pe-revenue': { key: 'actualRevenue', num: true },
            'pe-costs': { key: 'actualCosts', num: true },
            'pe-rating': { key: 'rating', num: true },
            'pe-lessons': { key: 'lessonsLearned', num: false },
            'pe-keep': { key: 'keepList', num: false },
            'pe-change': { key: 'changeList', num: false }
        };

        let saveTimer;
        for (const [elId, { key, num }] of Object.entries(fields)) {
            const el = container.querySelector(`#${elId}`);
            if (!el) continue;
            el.addEventListener('input', () => {
                pe[key] = num ? (parseFloat(el.value) || 0) : el.value;
                clearTimeout(saveTimer);
                saveTimer = setTimeout(() => {
                    AppState.save();
                    showToast('Gespeichert');
                }, 1000);
            });
        }
    }
};
