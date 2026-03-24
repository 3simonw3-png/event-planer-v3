/**
 * risiko.js – Risikobewertung Modul
 * Event-Planer V3
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, formatDate, sumArray, showToast, showModal, renderDynamicList, sectionHeader, emptyState, statusBadge, icon } from '../ui.js';

function riskScore(prob, impact) {
    return (prob || 1) * (impact || 1);
}

function riskLevel(score) {
    if (score >= 15) return { label: 'Kritisch', cls: 'badge-danger' };
    if (score >= 10) return { label: 'Hoch', cls: 'badge-warning' };
    if (score >= 5) return { label: 'Mittel', cls: 'badge-info' };
    return { label: 'Niedrig', cls: '' };
}

function riskCellColor(score) {
    if (score >= 15) return '#e74c3c';
    if (score >= 10) return '#e67e22';
    if (score >= 5) return '#f1c40f';
    return '#2ecc71';
}

function riskFormHtml(risk = {}) {
    const probOptions = [1,2,3,4,5].map(v => `<option value="${v}" ${(risk.probability || 1) == v ? 'selected' : ''}>${v}</option>`).join('');
    const impactOptions = [1,2,3,4,5].map(v => `<option value="${v}" ${(risk.impact || 1) == v ? 'selected' : ''}>${v}</option>`).join('');

    return `
        <div class="form-group">
            <label>Risiko</label>
            <input type="text" class="form-control" id="modal-risk-name" value="${risk.name || ''}" placeholder="z.B. Schlechtwetter" />
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Eintrittswahrscheinlichkeit (1–5)</label>
                <select class="form-control" id="modal-risk-prob">${probOptions}</select>
            </div>
            <div class="form-group">
                <label>Auswirkung (1–5)</label>
                <select class="form-control" id="modal-risk-impact">${impactOptions}</select>
            </div>
        </div>
        <div class="form-group">
            <label>Gegenmaßnahme</label>
            <textarea class="form-control" id="modal-risk-counter" rows="2" placeholder="Beschreibung der Maßnahme...">${risk.countermeasure || ''}</textarea>
        </div>
        <div class="form-group">
            <label>Verantwortlich</label>
            <input type="text" class="form-control" id="modal-risk-owner" value="${risk.owner || ''}" placeholder="Name" />
        </div>
    `;
}

function readRiskData(overlay) {
    return {
        name: overlay.querySelector('#modal-risk-name').value.trim(),
        probability: parseInt(overlay.querySelector('#modal-risk-prob').value) || 1,
        impact: parseInt(overlay.querySelector('#modal-risk-impact').value) || 1,
        countermeasure: overlay.querySelector('#modal-risk-counter').value.trim(),
        owner: overlay.querySelector('#modal-risk-owner').value.trim()
    };
}

function renderMatrix(risks) {
    // 5x5 grid: y-axis = Auswirkung (5 top, 1 bottom), x-axis = Wahrscheinlichkeit (1 left, 5 right)
    let cells = '';
    for (let impact = 5; impact >= 1; impact--) {
        for (let prob = 1; prob <= 5; prob++) {
            const score = prob * impact;
            const color = riskCellColor(score);
            const dotsInCell = risks.filter(r => r.probability === prob && r.impact === impact);
            const dots = dotsInCell.map(r => `<span title="${r.name}" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid #333;margin:1px;"></span>`).join('');
            cells += `<div class="risk-cell" style="background:${color};opacity:0.7;" title="W:${prob} A:${impact} = ${score}">${dots}</div>`;
        }
    }

    return `
        <div class="card mb-4">
            <h3 class="mb-4">Risikomatrix</h3>
            <div style="display:flex;align-items:flex-end;gap:8px;">
                <div style="writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-size:0.8rem;" class="text-muted">Auswirkung \u2192</div>
                <div>
                    <div class="risk-matrix" style="display:grid;grid-template-columns:repeat(5,1fr);gap:2px;width:280px;">
                        ${cells}
                    </div>
                    <div style="text-align:center;font-size:0.8rem;margin-top:4px;" class="text-muted">Wahrscheinlichkeit \u2192</div>
                </div>
            </div>
        </div>
    `;
}

export default {
    id: 'risiko',
    label: 'Risiko',

    render(container, event, level) {
        const data = event.modules.risiko;
        const risks = data.risks || [];

        const critical = risks.filter(r => riskScore(r.probability, r.impact) >= 15).length;
        const high = risks.filter(r => { const s = riskScore(r.probability, r.impact); return s >= 10 && s < 15; }).length;
        const medium = risks.filter(r => { const s = riskScore(r.probability, r.impact); return s >= 5 && s < 10; }).length;

        const rows = risks.map(r => {
            const score = riskScore(r.probability, r.impact);
            const lvl = riskLevel(score);
            return `
                <tr class="clickable-row" data-id="${r.id}">
                    <td><strong>${r.name}</strong></td>
                    <td>${r.probability}</td>
                    <td>${r.impact}</td>
                    <td><span class="badge ${lvl.cls}">${score} – ${lvl.label}</span></td>
                    <td class="text-sm">${r.countermeasure || '–'}</td>
                    <td>${r.owner || '–'}</td>
                    <td><button class="btn btn-ghost btn-sm btn-delete-risk" data-id="${r.id}" title="Entfernen">${icon('trash-2', 'inline-icon')}</button></td>
                </tr>
            `;
        }).join('');

        container.innerHTML = `
            ${sectionHeader('Risikobewertung', 'Risiken identifizieren und bewerten',
                `<button class="btn btn-primary btn-add" id="btn-new-risk">${icon('plus', 'inline-icon')} Neues Risiko</button>`
            )}
            <div class="grid-3 mb-4" style="grid-template-columns: repeat(4, 1fr);">
                <div class="card">
                    <p class="text-muted text-sm">Gesamt Risiken</p>
                    <h2>${risks.length}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Kritisch (\u2265 15)</p>
                    <h2 style="color:#e74c3c">${critical}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Hoch (10–14)</p>
                    <h2 style="color:#e67e22">${high}</h2>
                </div>
                <div class="card">
                    <p class="text-muted text-sm">Mittel (5–9)</p>
                    <h2 style="color:#f1c40f">${medium}</h2>
                </div>
            </div>
            ${renderMatrix(risks)}
            ${risks.length === 0 ? emptyState(icon('alert-triangle', 'empty-icon'), 'Keine Risiken', 'Erfassen Sie potenzielle Risiken f\u00fcr Ihr Event.') : `
                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Risiko</th>
                                <th>Wahrsch.</th>
                                <th>Auswirkung</th>
                                <th>Risikostufe</th>
                                <th>Gegenma\u00dfnahme</th>
                                <th>Verantwortlich</th>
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
        const data = event.modules.risiko;

        container.querySelector('#btn-new-risk')?.addEventListener('click', () => {
            showModal('Neues Risiko', riskFormHtml(), (overlay) => {
                const vals = readRiskData(overlay);
                if (!vals.name) { showToast('Bitte Risiko eingeben', 'error'); return; }
                data.risks.push({ id: generateItemId(), ...vals });
                AppState.save();
                showToast('Risiko hinzugefügt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });

        container.querySelectorAll('.clickable-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('.btn-delete-risk')) return;
                const id = row.dataset.id;
                const risk = data.risks.find(r => r.id === id);
                if (!risk) return;
                showModal('Risiko bearbeiten', riskFormHtml(risk), (overlay) => {
                    Object.assign(risk, readRiskData(overlay));
                    AppState.save();
                    showToast('Risiko aktualisiert');
                    this.render(container, event, level);
                    this.init(container, event, level);
                });
            });
        });

        container.querySelectorAll('.btn-delete-risk').forEach(btn => {
            btn.addEventListener('click', () => {
                data.risks = data.risks.filter(r => r.id !== btn.dataset.id);
                AppState.save();
                showToast('Risiko entfernt');
                this.render(container, event, level);
                this.init(container, event, level);
            });
        });
    }
};
