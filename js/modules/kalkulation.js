/**
 * kalkulation.js – A2: Event-Kalkulation (Wirtschaftslogik + Dashboard + Simulation)
 * Kombiniert V2 Screens 3-5 in einem Modul mit Tabs
 */

import AppState from '../state.js';
import { formatEur, sumArray, sectionHeader } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';
import { updateCostsChart, updateRevenuesChart, destroyCharts } from '../charts.js';

let simOverrides = null;

function renderLogicTab(event, computed) {
    const paxRevTotal = (event.activeModules?.gastro ? (event.gastroPerPax || 0) : 0) +
                        (event.activeModules?.merch ? (event.merchPerPax || 0) : 0);

    return `
        <div class="logic-grid">
            <div class="card col-span-2">
                <div class="card-header"><h3>Herleitung: Deckungsbeitragsmarge pro Ticket</h3></div>
                <div class="logic-flow">
                    <div class="flow-step green">
                        <div class="step-label">Ticketumsatz netto</div>
                        <div class="step-value">${formatEur(computed.baseAvgTicketPrice)}</div>
                    </div>
                    <div class="flow-operator">+</div>
                    <div class="flow-step green">
                        <div class="step-label">Optionale Pax-Erlöse ${event.activeModules?.noShow ? '(Abzgl. No-Show)' : ''}</div>
                        <div class="step-value">${formatEur(paxRevTotal)}</div>
                    </div>
                    <div class="flow-operator">-</div>
                    <div class="flow-step red">
                        <div class="step-label">Variable Kosten pro Pax (Ø)</div>
                        <div class="step-value">${formatEur(computed.varCostPerTicketSold)}</div>
                    </div>
                    <div class="flow-operator">=</div>
                    <div class="flow-step highlight">
                        <div class="step-label">Marge p.P. (Deckungsbeitrag)</div>
                        <div class="step-value">${formatEur(computed.deckungsbeitragPerPax)}</div>
                    </div>
                </div>
                <p class="text-sm text-muted mt-4">
                    <strong>Lesart:</strong> Jedes verkaufte Ticket deckt seine eigenen Kosten und trägt anschließend ${formatEur(computed.deckungsbeitragPerPax)} dazu bei, den Fixkostenblock abzuarbeiten.
                </p>
            </div>

            <div class="card col-span-2">
                <div class="card-header"><h3>Herleitung: Break-Even Point (BEP)</h3></div>
                <div class="logic-flow">
                    <div class="flow-step red">
                        <div class="step-label">Netto Fixkosten zu decken</div>
                        <div class="step-value">${formatEur(Math.max(0, computed.fixkosten - computed.fixedRevenues))}</div>
                        <div class="step-subtext">Fixkosten (${formatEur(computed.fixkosten)}) - Fixe Erlöse (${formatEur(computed.fixedRevenues)})</div>
                    </div>
                    <div class="flow-operator">÷</div>
                    <div class="flow-step highlight">
                        <div class="step-label">Marge p.P.</div>
                        <div class="step-value">${formatEur(computed.deckungsbeitragPerPax)}</div>
                    </div>
                    <div class="flow-operator">=</div>
                    <div class="flow-step primary-bg">
                        <div class="step-label">Break-Even</div>
                        <div class="step-value">${computed.bePax} Pax</div>
                    </div>
                </div>
                <p class="text-sm text-muted mt-4">
                    <strong>Lesart:</strong> Ab Teilnehmer Nr. ${computed.bePax + 1} macht das Event Gewinn.
                </p>
            </div>

            <div class="card info-card">
                <h4>Was ist der Sicherheitsabstand?</h4>
                <p>Die Differenz zwischen geplanten Ticketverkäufen und der minimal nötigen Anzahl (Break-Even). Ist er negativ, ist das Projekt aktuell unrentabel geplant.</p>
            </div>
            <div class="card info-card">
                <h4>Effekt des No-Shows</h4>
                <p>Teilnehmer die nicht erscheinen. Vorteil: kein Catering nötig. Nachteil: keine Gastro-Umsätze vor Ort.</p>
            </div>
        </div>
    `;
}

function renderDashboardTab(event, computed, health) {
    const max = event.maxCapacity || 500;
    const paxPct = Math.min(100, (computed.baseTotalTickets / max) * 100);
    const bePct = Math.min(100, (computed.bePax / max) * 100);
    const costsPerPax = computed.baseTotalTickets > 0 ? computed.totalKosten / computed.baseTotalTickets : 0;
    const revPerPax = computed.baseTotalTickets > 0 ? computed.totalErloese / computed.baseTotalTickets : 0;
    const fixShare = computed.totalKosten > 0 ? (computed.fixkosten / computed.totalKosten) * 100 : 0;

    return `
        <div class="summary-grid">
            <div class="card kpi-card highlight-card">
                <div class="card-header">
                    <h3>Ergebnis (Gewinn/Verlust)</h3>
                    <span class="badge ${computed.isProfitable ? '' : 'badge-danger'}">${computed.isProfitable ? 'Gewinnzone' : 'Verlust'}</span>
                </div>
                <div class="kpi-value ${health.colorClass}">${formatEur(computed.ergebnis)}</div>
                <div class="kpi-meta">Deckungsbeitrag Gesamt: <strong>${formatEur(computed.deckungsbeitragTotal)}</strong></div>
            </div>

            <div class="card kpi-card">
                <h3>Gesamterlöse</h3>
                <div class="kpi-value">${formatEur(computed.totalErloese)}</div>
                <div class="kpi-meta">Auslastung: <strong>${Math.round((computed.baseTotalTickets / max) * 100)}%</strong></div>
            </div>

            <div class="card kpi-card">
                <h3>Gesamtkosten</h3>
                <div class="kpi-value">${formatEur(computed.totalKosten)}</div>
                <div class="kpi-meta">Kostendeckung: <strong>${computed.totalKosten > 0 ? Math.round((computed.totalErloese / computed.totalKosten) * 100) : 0}%</strong></div>
            </div>

            <div class="card break-even-card col-span-2">
                <h3>Break-Even Analyse</h3>
                <div class="break-even-content">
                    <div class="be-item">
                        <span class="be-label">Break-Even</span>
                        <strong class="be-value">${computed.bePax} <span class="unit">Pax</span></strong>
                    </div>
                    <div class="be-divider"></div>
                    <div class="be-item">
                        <span class="be-label">Sicherheitsabstand</span>
                        <strong class="be-value ${computed.sicherheitsabstand >= 0 ? 'text-green' : 'text-red'}">${computed.sicherheitsabstand > 0 ? '+' : ''}${computed.sicherheitsabstand} <span class="unit">Pax</span></strong>
                    </div>
                    <div class="be-divider"></div>
                    <div class="be-item">
                        <span class="be-label">Mindest-Ticketpreis</span>
                        <strong class="be-value">${formatEur(computed.beTicketPrice)}</strong>
                    </div>
                </div>
                <div class="progress-wrapper mt-4">
                    <div class="progress-labels">
                        <span>0 Pax</span>
                        <span>BEP (${computed.bePax})</span>
                        <span>${max} Max</span>
                    </div>
                    <div class="progress-bar-container">
                        <div class="progress-bar-fill" style="width:${paxPct}%;background:${computed.isProfitable ? 'var(--success)' : 'var(--danger)'}"></div>
                        <div class="progress-bar-marker" style="left:${bePct}%"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <h3>Wirtschaftlichkeits-Score</h3>
                <div class="health-display">
                    <span class="health-score ${health.colorClass}">${health.score}</span>
                </div>
                <p class="health-desc">${health.text}</p>
            </div>

            <div class="card">
                <h3>Kennzahlen pro Teilnehmer</h3>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:12px;">
                    <div><span class="text-sm text-muted">Kosten/Pax</span><br><strong>${formatEur(costsPerPax)}</strong></div>
                    <div><span class="text-sm text-muted">Erlöse/Pax</span><br><strong>${formatEur(revPerPax)}</strong></div>
                    ${event.activeModules?.gastro ? `<div><span class="text-sm text-muted">Konsum/Pax</span><br><strong>${formatEur(event.gastroPerPax)}</strong></div>` : ''}
                    <div><span class="text-sm text-muted">DB/Pax</span><br><strong>${formatEur(computed.deckungsbeitragPerPax)}</strong></div>
                </div>
                <div class="mt-4 text-sm text-muted">
                    Fix: ${Math.round(fixShare)}% | Var: ${Math.round(100 - fixShare)}%
                </div>
            </div>

            <div class="card">
                <h3>Kostenverteilung</h3>
                <div class="chart-container"><canvas id="costsChart"></canvas></div>
            </div>

            <div class="card">
                <h3>Erlösquellen</h3>
                <div class="chart-container"><canvas id="revenuesChart"></canvas></div>
            </div>
        </div>
    `;
}

function renderSimulationTab(event, computed, health) {
    const max = event.maxCapacity || 500;
    const paxPct = Math.min(100, (computed.simAttendees / max) * 100);
    const bePct = Math.min(100, (computed.bePax / max) * 100);

    let insight1 = '', insight2 = '';
    if (event.type === 'Internes Event') {
        insight1 = 'Internes Event. Kein Gewinnziel kalkuliert.';
        insight2 = 'Kosten variieren stark durch Teilnehmerzahl.';
    } else if (computed.isProfitable) {
        insight1 = `Die Veranstaltung ist mit einem Puffer von ${computed.sicherheitsabstand} Pax <strong>wirtschaftlich tragfähig</strong>.`;
    } else {
        insight1 = `Die Veranstaltung ist <strong>defizitär</strong>. Es fehlen noch ${Math.abs(computed.sicherheitsabstand)} Teilnehmer zum Break-Even.`;
    }
    if (event.type !== 'Internes Event') {
        if (computed.deckungsbeitragPerPax < 0) {
            insight2 = `<strong>Achtung:</strong> Der Deckungsbeitrag pro Teilnehmer ist negativ! Mehr Teilnehmer vergrößern den Verlust.`;
        } else {
            insight2 = `Stärkster Hebel: Jeder weitere Teilnehmer bringt <strong>+${formatEur(computed.deckungsbeitragPerPax)}</strong> Deckungsbeitrag.`;
        }
    }

    return `
        <div class="sim-grid">
            <div class="card">
                <h3 class="mb-4">Parameter anpassen</h3>
                <div class="sim-slider-group">
                    <div class="sim-slider-header">
                        <span class="sim-slider-label">Teilnehmer</span>
                        <span class="sim-slider-value" id="val-sim-pax">${simOverrides?.attendees || computed.baseTotalTickets}</span>
                    </div>
                    <input type="range" class="sim-slider" id="sim-pax" min="0" max="${Math.round(max * 1.5)}" value="${simOverrides?.attendees || computed.baseTotalTickets}">
                    <div class="sim-warning" id="sim-warn-pax">Unterhalb fix verkaufter Tickets (<span id="warn-val-pax">${computed.baseSoldTickets}</span>)</div>
                </div>

                <div class="sim-slider-group">
                    <div class="sim-slider-header">
                        <span class="sim-slider-label">Ø Ticketpreis</span>
                        <span class="sim-slider-value" id="val-sim-ticket">${formatEur(simOverrides?.ticketPrice || computed.baseAvgTicketPrice)}</span>
                    </div>
                    <input type="range" class="sim-slider" id="sim-ticket" min="0" max="2000" value="${simOverrides?.ticketPrice || Math.round(computed.baseAvgTicketPrice)}">
                </div>

                ${event.activeModules?.sponsoring ? `
                <div class="sim-slider-group">
                    <div class="sim-slider-header">
                        <span class="sim-slider-label">Sponsoring</span>
                        <span class="sim-slider-value" id="val-sim-sponsoring">${formatEur(simOverrides?.sponsoringTotal || computed.baseSponsoringTotal)}</span>
                    </div>
                    <input type="range" class="sim-slider" id="sim-sponsoring" min="0" max="${Math.round(computed.baseSponsoringTotal * 3) || 100000}" value="${simOverrides?.sponsoringTotal || computed.baseSponsoringTotal}">
                    <div class="sim-warning" id="sim-warn-sponsoring">Unterhalb bestätigter Deals (<span id="warn-val-sponsoring">${formatEur(computed.baseSponsoringConfirmed)}</span>)</div>
                </div>` : ''}

                <div class="sim-slider-group">
                    <div class="sim-slider-header">
                        <span class="sim-slider-label">Location-Kosten</span>
                        <span class="sim-slider-value" id="val-sim-location">${formatEur(simOverrides?.locationCosts || event.locationCosts)}</span>
                    </div>
                    <input type="range" class="sim-slider" id="sim-location" min="0" max="${Math.round((event.locationCosts || 10000) * 3)}" value="${simOverrides?.locationCosts || event.locationCosts}">
                </div>

                <div class="sim-slider-group">
                    <div class="sim-slider-header">
                        <span class="sim-slider-label">Technik-Kosten</span>
                        <span class="sim-slider-value" id="val-sim-tech">${formatEur(simOverrides?.techCosts || event.techCosts)}</span>
                    </div>
                    <input type="range" class="sim-slider" id="sim-tech" min="0" max="${Math.round((event.techCosts || 10000) * 3)}" value="${simOverrides?.techCosts || event.techCosts}">
                </div>
            </div>

            <div class="card">
                <div class="sim-result-panel">
                    <h3>Simulationsergebnis</h3>
                    <div class="result-number ${health.colorClass}" id="sim-ergebnis" style="font-size:2.5rem;margin:16px 0;">${formatEur(computed.ergebnis)}</div>
                    <div class="sim-badges">
                        <span class="badge ${health.score === 'A' ? '' : health.score === 'B' ? 'badge-warning' : 'badge-danger'}" id="sim-badge-score">Score: ${health.score}</span>
                        <span class="badge ${health.riskClass}" id="sim-badge-risk">Risiko: ${health.risk}</span>
                    </div>
                    <div class="sim-kpis">
                        <div class="sim-kpi-item">
                            <div class="sim-kpi-label">BEP</div>
                            <div class="sim-kpi-value" id="sim-be-pax">${computed.bePax} Pax</div>
                        </div>
                        <div class="sim-kpi-item">
                            <div class="sim-kpi-label">DB/Pax</div>
                            <div class="sim-kpi-value" id="sim-db-pax">${formatEur(computed.deckungsbeitragPerPax)}</div>
                        </div>
                    </div>
                    <div class="progress-wrapper mt-4">
                        <div class="progress-bar-container">
                            <div class="progress-bar-fill" id="sim-be-bar" style="width:${paxPct}%;background:${computed.isProfitable ? 'var(--success)' : 'var(--danger)'}"></div>
                            <div class="progress-bar-marker" id="sim-be-marker" style="left:${bePct}%"></div>
                        </div>
                    </div>
                    <div class="sim-insights mt-6">
                        <div class="sim-insight" id="sim-insight-1">${insight1}</div>
                        <div class="sim-insight" id="sim-insight-2">${insight2}</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

export default {
    id: 'kalkulation',
    label: 'Event-Kalkulation',

    render(container, event, level) {
        const baseComputed = calculateEconomics(event);
        const health = getHealthScore(baseComputed, event);

        container.innerHTML = `
            ${sectionHeader('Event-Kalkulation', 'Wirtschaftslogik, Dashboard & Simulation')}
            <div class="tabs">
                <button class="tab active" data-tab="logik">Wirtschaftslogik</button>
                <button class="tab" data-tab="dashboard">Dashboard</button>
                <button class="tab" data-tab="simulation">Live-Simulation</button>
            </div>
            <div id="kalk-tab-content">
                ${renderLogicTab(event, baseComputed)}
            </div>
        `;
    },

    init(container, event, level) {
        const tabs = container.querySelectorAll('.tab');
        const content = container.querySelector('#kalk-tab-content');
        let activeTab = 'logik';

        function renderTab(tabId) {
            activeTab = tabId;
            destroyCharts();

            const computed = tabId === 'simulation' && simOverrides
                ? calculateEconomics(event, simOverrides)
                : calculateEconomics(event);
            const health = getHealthScore(computed, event);

            if (tabId === 'logik') {
                content.innerHTML = renderLogicTab(event, computed);
            } else if (tabId === 'dashboard') {
                content.innerHTML = renderDashboardTab(event, computed, health);
                // Init charts after DOM is ready
                requestAnimationFrame(() => {
                    updateCostsChart(computed.costBreakdown);
                    updateRevenuesChart(computed.revenueBreakdown);
                });
            } else if (tabId === 'simulation') {
                // Initialize overrides if needed
                if (!simOverrides) {
                    simOverrides = {
                        attendees: computed.baseTotalTickets,
                        ticketPrice: Math.round(computed.baseAvgTicketPrice),
                        sponsoringTotal: computed.baseSponsoringTotal,
                        locationCosts: event.locationCosts || 0,
                        techCosts: event.techCosts || 0
                    };
                }
                const simComputed = calculateEconomics(event, simOverrides);
                const simHealth = getHealthScore(simComputed, event);
                content.innerHTML = renderSimulationTab(event, simComputed, simHealth);
                bindSimSliders(event);
            }
        }

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                renderTab(tab.dataset.tab);
            });
        });

        function bindSimSliders(event) {
            const sliders = {
                'sim-pax': 'attendees',
                'sim-ticket': 'ticketPrice',
                'sim-sponsoring': 'sponsoringTotal',
                'sim-location': 'locationCosts',
                'sim-tech': 'techCosts'
            };

            for (const [id, key] of Object.entries(sliders)) {
                const slider = document.getElementById(id);
                if (!slider) continue;
                slider.addEventListener('input', () => {
                    simOverrides[key] = parseInt(slider.value, 10);
                    updateSimUI(event);
                });
            }
        }

        function updateSimUI(event) {
            const computed = calculateEconomics(event, simOverrides);
            const health = getHealthScore(computed, event);
            const max = event.maxCapacity || 500;
            const paxPct = Math.min(100, (computed.simAttendees / max) * 100);
            const bePct = Math.min(100, (computed.bePax / max) * 100);

            // Update values
            const el = (id) => document.getElementById(id);
            if (el('val-sim-pax')) el('val-sim-pax').textContent = simOverrides.attendees;
            if (el('val-sim-ticket')) el('val-sim-ticket').textContent = formatEur(simOverrides.ticketPrice);
            if (el('val-sim-sponsoring')) el('val-sim-sponsoring').textContent = formatEur(simOverrides.sponsoringTotal);
            if (el('val-sim-location')) el('val-sim-location').textContent = formatEur(simOverrides.locationCosts);
            if (el('val-sim-tech')) el('val-sim-tech').textContent = formatEur(simOverrides.techCosts);

            if (el('sim-ergebnis')) {
                el('sim-ergebnis').textContent = formatEur(computed.ergebnis);
                el('sim-ergebnis').className = `result-number ${health.colorClass}`;
            }
            if (el('sim-badge-score')) el('sim-badge-score').textContent = `Score: ${health.score}`;
            if (el('sim-badge-risk')) el('sim-badge-risk').textContent = `Risiko: ${health.risk}`;
            if (el('sim-be-pax')) el('sim-be-pax').textContent = `${computed.bePax} Pax`;
            if (el('sim-db-pax')) el('sim-db-pax').textContent = formatEur(computed.deckungsbeitragPerPax);

            if (el('sim-be-bar')) {
                el('sim-be-bar').style.width = `${paxPct}%`;
                el('sim-be-bar').style.backgroundColor = computed.isProfitable ? 'var(--success)' : 'var(--danger)';
            }
            if (el('sim-be-marker')) el('sim-be-marker').style.left = `${bePct}%`;

            // Threshold warnings
            const warnPax = el('sim-warn-pax');
            const sliderPax = el('sim-pax');
            if (warnPax && sliderPax) {
                if (computed.simAttendees < computed.baseSoldTickets) {
                    warnPax.classList.add('visible');
                    sliderPax.style.accentColor = 'var(--danger)';
                } else {
                    warnPax.classList.remove('visible');
                    sliderPax.style.accentColor = '';
                }
            }

            const warnSponsoring = el('sim-warn-sponsoring');
            const sliderSponsoring = el('sim-sponsoring');
            if (warnSponsoring && sliderSponsoring) {
                if (simOverrides.sponsoringTotal < computed.baseSponsoringConfirmed) {
                    warnSponsoring.classList.add('visible');
                    sliderSponsoring.style.accentColor = 'var(--danger)';
                } else {
                    warnSponsoring.classList.remove('visible');
                    sliderSponsoring.style.accentColor = '';
                }
            }

            // Insights
            if (el('sim-insight-1')) {
                if (event.type === 'Internes Event') {
                    el('sim-insight-1').innerHTML = 'Internes Event. Kein Gewinnziel kalkuliert.';
                } else if (computed.isProfitable) {
                    el('sim-insight-1').innerHTML = `Die Veranstaltung ist mit einem Puffer von ${computed.sicherheitsabstand} Pax <strong>wirtschaftlich tragfähig</strong>.`;
                } else {
                    el('sim-insight-1').innerHTML = `Die Veranstaltung ist <strong>defizitär</strong>. Es fehlen noch ${Math.abs(computed.sicherheitsabstand)} Teilnehmer zum Break-Even.`;
                }
            }
            if (el('sim-insight-2') && event.type !== 'Internes Event') {
                if (computed.deckungsbeitragPerPax < 0) {
                    el('sim-insight-2').innerHTML = `<strong>Achtung:</strong> Negativer Deckungsbeitrag! Mehr Teilnehmer = mehr Verlust.`;
                } else {
                    el('sim-insight-2').innerHTML = `Stärkster Hebel: Jeder weitere Teilnehmer bringt <strong>+${formatEur(computed.deckungsbeitragPerPax)}</strong> DB.`;
                }
            }
        }

        // Reset sim overrides when switching events
        AppState.on('activeEventChanged', () => { simOverrides = null; });
    }
};
