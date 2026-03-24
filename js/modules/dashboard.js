/**
 * dashboard.js – F2: KPI-Dashboard (Echtzeit-Übersicht)
 * Stufe 1: Vereinfacht (Countdown, Budget, Tasks, Checklisten)
 * Stufe 3: Voll (+ Score, Crew, Meilensteine, Kennzahlen)
 */
import AppState from '../state.js';
import { formatEur, formatDate, sumArray, sectionHeader } from '../ui.js';
import { calculateEconomics, getHealthScore } from '../economics.js';
import { getPlausibilityWarnings, getLinkedMilestones } from '../interconnections.js';

export default {
    id: 'dashboard',
    label: 'KPI-Dashboard',

    render(container, event, level) {
        const computed = calculateEconomics(event);
        const health = getHealthScore(computed, event);
        const tasks = event.modules?.tasks?.items || [];
        const openTasks = tasks.filter(t => t.status === 'todo' || t.status === 'in-progress').length;
        const doneTasks = tasks.filter(t => t.status === 'done').length;
        const milestones = event.modules?.milestones?.items || [];
        const overdueMilestones = milestones.filter(m => m.status !== 'erledigt' && m.date && new Date(m.date) < new Date()).length;
        const nextMilestone = milestones.filter(m => m.status !== 'erledigt' && m.date).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
        const crew = event.modules?.crew?.shifts || [];
        const uniqueCrew = new Set(crew.map(c => c.person)).size;
        const checklists = event.modules?.checklists?.lists || [];
        const totalCheckItems = checklists.reduce((s, l) => s + l.items.length, 0);
        const checkedItems = checklists.reduce((s, l) => s + l.items.filter(i => i.checked).length, 0);
        const guests = event.modules?.gaeste?.guests || [];
        const guestsConfirmed = guests.filter(g => g.status === 'Zugesagt' || g.status === 'Eingecheckt').length;

        // Countdown
        let countdownText = '–';
        let countdownSub = 'Kein Datum gesetzt';
        if (event.date) {
            const diff = Math.ceil((new Date(event.date) - new Date()) / (1000 * 60 * 60 * 24));
            if (diff > 0) { countdownText = `${diff} Tage`; countdownSub = formatDate(event.date); }
            else if (diff === 0) { countdownText = 'Heute!'; countdownSub = 'Dein Event ist heute'; }
            else { countdownText = `${Math.abs(diff)} Tage her`; countdownSub = formatDate(event.date); }
        }

        // --- Plausibilitätswarnungen (zentral + lokal) ---
        const warnings = [];
        // Zentrale Plausibilitätsprüfungen aus interconnections.js
        const centralWarnings = getPlausibilityWarnings(event, level);
        warnings.push(...centralWarnings);

        // Lokale Dashboard-spezifische Warnungen
        if (computed) {
            if (computed.sicherheitsabstand < 0) {
                warnings.push({ type: 'warning', text: `Aktuell ${Math.abs(computed.sicherheitsabstand)} Teilnehmer unter Break-Even. Das Event ist defizitär geplant.` });
            }
            const marginPct = computed.totalErloese > 0 ? (computed.ergebnis / computed.totalErloese) * 100 : 0;
            if (marginPct > 0 && marginPct < 8) {
                warnings.push({ type: 'warning', text: `Sicherheitsabstand zum Break-Even beträgt nur ${marginPct.toFixed(1)} %. Wenig Puffer für unerwartete Kosten.` });
            }
        }
        if (!event.date) warnings.push({ type: 'info', text: 'Kein Eventdatum gesetzt.' });
        if (openTasks > 5) warnings.push({ type: 'warning', text: `${openTasks} offene Aufgaben. Prüfe Prioritäten.` });
        if (overdueMilestones > 0) warnings.push({ type: 'danger', text: `${overdueMilestones} überfällige Meilensteine!` });

        // Verknüpfte überfällige Fristen
        const linkedMS = getLinkedMilestones(event);
        const linkedOverdue = linkedMS.filter(m => m.status === 'überfällig');
        if (linkedOverdue.length > 0) {
            warnings.push({ type: 'danger', text: `${linkedOverdue.length} überfällige Frist(en) aus Genehmigungen/Verträgen!` });
        }

        // Fehlende-Bereiche-Check ("Hab ich was vergessen?")
        const missingChecks = [];
        if ((event.modules?.venue?.venueName || '') === '') missingChecks.push('Venue noch nicht eingetragen');
        if (event.tickets.length === 0 || sumArray(event.tickets, 'amount') === 0) missingChecks.push('Keine Tickets/Teilnehmer geplant');
        if (event.locationCosts === 0 && event.techCosts === 0) missingChecks.push('Keine Kosten eingetragen');
        if (checklists.length === 0) missingChecks.push('Keine Checklisten angelegt');
        if (level >= 2 && milestones.length === 0) missingChecks.push('Keine Meilensteine definiert');
        if (level >= 2 && (event.modules?.genehmigungen?.items || []).length === 0) missingChecks.push('Keine Genehmigungen geprüft');
        if (level >= 3 && computed?.baseTotalTickets > 200 && (event.modules?.sicherheit?.maxPersonen || 0) === 0) missingChecks.push('Sicherheitskonzept fehlt (>200 Pax)');

        container.innerHTML = `
            ${sectionHeader('Dein Event auf einen Blick', event.name)}

            ${warnings.length > 0 ? `
            <div class="mb-6">
                ${warnings.map(w => `
                    <div class="card mb-2" style="border-left:4px solid var(--${w.type === 'danger' ? 'danger' : w.type === 'warning' ? 'warning' : 'info'});padding:12px 16px;">
                        <span class="text-sm">${w.type === 'danger' ? '🚨' : w.type === 'warning' ? '⚠️' : 'ℹ️'} ${w.text}</span>
                    </div>
                `).join('')}
            </div>` : ''}

            <div class="grid-${level >= 3 ? '4' : '3'} mb-6">
                <div class="card" style="border-left:4px solid var(--primary)">
                    <div class="text-sm text-muted">Countdown</div>
                    <div class="kpi-value">${countdownText}</div>
                    <div class="kpi-meta">${countdownSub}</div>
                </div>
                <div class="card" style="border-left:4px solid ${computed?.isProfitable ? 'var(--success)' : 'var(--danger)'}">
                    <div class="text-sm text-muted">Budget-Status</div>
                    <div class="kpi-value ${computed?.isProfitable ? 'text-green' : 'text-red'}">${formatEur(computed?.ergebnis)}</div>
                    <div class="kpi-meta">Erlöse: ${formatEur(computed?.totalErloese)} | Kosten: ${formatEur(computed?.totalKosten)}</div>
                </div>
                <div class="card" style="border-left:4px solid var(--info)">
                    <div class="text-sm text-muted">Aufgaben</div>
                    <div class="kpi-value">${doneTasks}/${tasks.length}</div>
                    <div class="kpi-meta">${openTasks} offen</div>
                    <div class="progress-wrapper mt-2">
                        <div class="progress-bar-container">
                            <div class="progress-bar-fill" style="width:${tasks.length > 0 ? (doneTasks / tasks.length) * 100 : 0}%;background:var(--success)"></div>
                        </div>
                    </div>
                </div>
                ${level >= 3 ? `
                <div class="card" style="border-left:4px solid ${health.colorClass === 'text-green' ? 'var(--success)' : health.colorClass === 'text-orange' ? 'var(--warning)' : 'var(--danger)'}">
                    <div class="text-sm text-muted">Score</div>
                    <div class="kpi-value ${health.colorClass}">${health.score}</div>
                    <div class="kpi-meta">${health.risk} Risiko</div>
                </div>` : ''}
            </div>

            <div class="grid-${level >= 2 ? '3' : '2'} mb-6">
                <div class="card">
                    <h3>Checklisten</h3>
                    <div style="margin-top:12px;">
                        <div class="kpi-value">${checkedItems}/${totalCheckItems}</div>
                        <div class="kpi-meta">${checklists.length} Listen</div>
                        <div class="progress-wrapper mt-2">
                            <div class="progress-bar-container">
                                <div class="progress-bar-fill" style="width:${totalCheckItems > 0 ? (checkedItems / totalCheckItems) * 100 : 0}%;background:var(--success)"></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <h3>Gäste</h3>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
                        <div><span class="text-sm text-muted">Eingeladen</span><br><strong>${guests.length}</strong></div>
                        <div><span class="text-sm text-muted">Zugesagt</span><br><strong class="text-green">${guestsConfirmed}</strong></div>
                    </div>
                </div>
                ${level >= 2 ? `
                <div class="card">
                    <h3>Termine</h3>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
                        <div><span class="text-sm text-muted">Meilensteine</span><br><strong>${milestones.length}</strong></div>
                        <div><span class="text-sm text-muted">Überfällig</span><br><strong class="${overdueMilestones > 0 ? 'text-red' : ''}">${overdueMilestones}</strong></div>
                    </div>
                    ${nextMilestone ? `<div class="text-sm text-muted mt-2">Nächster: ${nextMilestone.title} (${formatDate(nextMilestone.date)})</div>` : ''}
                </div>` : ''}
            </div>

            ${level >= 3 ? `
            <div class="grid-3 mb-6">
                <div class="card">
                    <h3>Finanzkennzahlen</h3>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
                        <div><span class="text-sm text-muted">BEP</span><br><strong>${computed?.bePax || '–'} Pax</strong></div>
                        <div><span class="text-sm text-muted">DB/Pax</span><br><strong>${formatEur(computed?.deckungsbeitragPerPax)}</strong></div>
                        <div><span class="text-sm text-muted">Auslastung</span><br><strong>${event.maxCapacity > 0 ? Math.round(((computed?.baseTotalTickets || 0) / event.maxCapacity) * 100) : 0}%</strong></div>
                        <div><span class="text-sm text-muted">Ø Ticket</span><br><strong>${formatEur(computed?.baseAvgTicketPrice)}</strong></div>
                    </div>
                </div>
                <div class="card">
                    <h3>Team</h3>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
                        <div><span class="text-sm text-muted">Crew</span><br><strong>${uniqueCrew} Personen</strong></div>
                        <div><span class="text-sm text-muted">Schichten</span><br><strong>${crew.length}</strong></div>
                    </div>
                </div>
                <div class="card">
                    <h3>Kostendeckung</h3>
                    <div class="kpi-value mt-2">${computed?.totalKosten > 0 ? Math.round((computed.totalErloese / computed.totalKosten) * 100) : 0}%</div>
                    <div class="progress-wrapper mt-2">
                        <div class="progress-bar-container">
                            <div class="progress-bar-fill" style="width:${computed?.totalKosten > 0 ? Math.min(100, (computed.totalErloese / computed.totalKosten) * 100) : 0}%;background:${computed?.isProfitable ? 'var(--success)' : 'var(--danger)'}"></div>
                        </div>
                    </div>
                </div>
            </div>` : ''}

            ${missingChecks.length > 0 ? `
            <div class="card" style="border-left:4px solid var(--warning)">
                <h3>Hab ich was vergessen?</h3>
                <p class="text-sm text-muted mb-4">Diese Bereiche sind noch nicht ausgefüllt:</p>
                <ul style="list-style:none;">
                    ${missingChecks.map(c => `<li class="text-sm" style="padding:4px 0;">⚠️ ${c}</li>`).join('')}
                </ul>
            </div>` : `
            <div class="card" style="border-left:4px solid var(--success)">
                <h3>Alles im Griff ✓</h3>
                <p class="text-sm text-muted">Alle wichtigen Bereiche sind ausgefüllt.</p>
            </div>`}
        `;
    },

    init() {}
};
