/**
 * rigging.js – Rigging-Planer mit Durchlaufträger-Berechnung
 * Event-Planer V3
 *
 * Berechnet Auflagerkräfte an Motorpositionen mittels Drei-Momenten-Satz (Clapeyron).
 * KEIN Ersatz für eine statische Berechnung durch einen qualifizierten Rigger/Statiker.
 */

import AppState, { generateItemId } from '../state.js';
import { formatEur, sectionHeader, emptyState, showToast, showModal } from '../ui.js';

// ============================================
// EQUIPMENT-BIBLIOTHEK
// ============================================

export const TRUSS_TYPES = {
    'H30V': { label: 'Prolyte H30V', size: '290×290 mm', weightPerMeter: 6.3, maxSpan: 12, mainTube: '48.3×3 mm', diagonal: '16×2 mm', usage: 'Standard Licht / leicht-mittel' },
    'H40V': { label: 'Prolyte H40V', size: '400×400 mm', weightPerMeter: 10.1, maxSpan: 18, mainTube: '50×3 mm', diagonal: '20×2 mm', usage: 'Mittelschwer, PA, Video' },
    'S52SV': { label: 'Prolyte S52SV', size: '520×520 mm', weightPerMeter: 17.5, maxSpan: 25, mainTube: '50×4 mm', diagonal: '25×2.5 mm', usage: 'Schwerlast, große Spannweiten' }
};

export const TRUSS_LENGTHS = [0.25, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0];

export const MOTOR_TYPES = {
    'D8+125':  { label: 'D8+ 125 kg',  capacity: 125,  selfWeight: 14, chainWeight: 0.35 },
    'D8+250':  { label: 'D8+ 250 kg',  capacity: 250,  selfWeight: 16, chainWeight: 0.35 },
    'D8+500':  { label: 'D8+ 500 kg',  capacity: 500,  selfWeight: 20, chainWeight: 0.59 },
    'D8+1000': { label: 'D8+ 1000 kg', capacity: 1000, selfWeight: 37, chainWeight: 1.30 },
    'D8+2000': { label: 'D8+ 2000 kg', capacity: 2000, selfWeight: 54, chainWeight: 2.80 }
};

// ============================================
// DURCHLAUFTRÄGER-BERECHNUNG (CLAPEYRON / DREI-MOMENTEN-SATZ)
// ============================================

/**
 * Löst ein tridiagonales Gleichungssystem (Thomas-Algorithmus).
 * a[i]*x[i-1] + b[i]*x[i] + c[i]*x[i+1] = d[i]
 */
function solveTridiagonal(a, b, c, d) {
    const n = b.length;
    const cp = new Array(n);
    const dp = new Array(n);
    const x = new Array(n);

    // Forward sweep
    cp[0] = c[0] / b[0];
    dp[0] = d[0] / b[0];
    for (let i = 1; i < n; i++) {
        const m = b[i] - a[i] * cp[i - 1];
        cp[i] = c[i] / m;
        dp[i] = (d[i] - a[i] * dp[i - 1]) / m;
    }

    // Back substitution
    x[n - 1] = dp[n - 1];
    for (let i = n - 2; i >= 0; i--) {
        x[i] = dp[i] - cp[i] * x[i + 1];
    }
    return x;
}

/**
 * Berechnet für ein einzelnes Feld die Beiträge der Belastung zu den
 * Verdrehungen an den Feldenden (für den Drei-Momenten-Satz).
 *
 * Einzellast P an Position 'a' vom linken Auflager, Feldlänge L:
 *   θ_left  = P*a*(L² - a²) / (6*L)
 *   θ_right = P*a*(2*L*a - a² - L²) / (6*L)  ... Vorzeichen beachten
 *
 * Gleichlast q über gesamte Feldlänge L:
 *   θ = q*L³ / 24  (symmetrisch an beiden Seiten)
 */
function fieldLoadContributions(loads, udl, L) {
    let thetaLeft = 0;
    let thetaRight = 0;

    // Einzellasten
    for (const { pos, force } of loads) {
        const a = pos; // Position vom linken Auflager
        const b = L - a;
        if (a < 0 || a > L || L <= 0) continue;
        // Beitrag zur 6EI*θ (wir arbeiten mit 6*θ*EI, kürzt sich nachher)
        thetaLeft += force * b * (L * L - b * b) / (6 * L);
        thetaRight += force * a * (L * L - a * a) / (6 * L);
    }

    // Gleichmäßig verteilte Last (Traversengewicht)
    if (udl > 0 && L > 0) {
        const contrib = udl * L * L * L / 24;
        thetaLeft += contrib;
        thetaRight += contrib;
    }

    return { thetaLeft, thetaRight };
}

/**
 * Berechnet die Auflagerkräfte eines Durchlaufträgers.
 *
 * @param {number[]} supports - Positionen der Auflager (Motoren) in Metern, sortiert
 * @param {{ pos: number, force: number }[]} pointLoads - Einzellasten (Position, Kraft in kg)
 * @param {number} udl - Gleichmäßig verteilte Last in kg/m (Traversengewicht)
 * @param {number} totalLength - Gesamtlänge der Traverse in m
 * @returns {{ reactions: number[], moments: number[], maxMoment: number }}
 */
export function calculateContinuousBeam(supports, pointLoads, udl, totalLength) {
    const n = supports.length; // Anzahl Auflager

    if (n < 2) {
        return { reactions: [0], moments: [0], maxMoment: 0 };
    }

    // Spannweiten zwischen den Auflagern
    const spans = [];
    for (let i = 0; i < n - 1; i++) {
        spans.push(supports[i + 1] - supports[i]);
    }

    // Cantilever-Lasten links (vor erstem Auflager)
    let cantileverLeftMoment = 0;
    let cantileverLeftShear = 0;
    const leftOverhang = supports[0];
    if (leftOverhang > 0) {
        // UDL auf Überhang
        cantileverLeftMoment += udl * leftOverhang * leftOverhang / 2;
        cantileverLeftShear += udl * leftOverhang;
        // Einzellasten auf Überhang
        for (const load of pointLoads) {
            if (load.pos < supports[0]) {
                const dist = supports[0] - load.pos;
                cantileverLeftMoment += load.force * dist;
                cantileverLeftShear += load.force;
            }
        }
    }

    // Cantilever-Lasten rechts (nach letztem Auflager)
    let cantileverRightMoment = 0;
    let cantileverRightShear = 0;
    const rightOverhang = totalLength - supports[n - 1];
    if (rightOverhang > 0) {
        cantileverRightMoment += udl * rightOverhang * rightOverhang / 2;
        cantileverRightShear += udl * rightOverhang;
        for (const load of pointLoads) {
            if (load.pos > supports[n - 1]) {
                const dist = load.pos - supports[n - 1];
                cantileverRightMoment += load.force * dist;
                cantileverRightShear += load.force;
            }
        }
    }

    // Stützmomente: M[0] = -cantileverLeftMoment, M[n-1] = -cantileverRightMoment
    // Innere Stützmomente M[1]...M[n-2] über Drei-Momenten-Satz bestimmen

    const nInner = n - 2; // Anzahl innerer Auflager

    if (nInner === 0) {
        // Einfeldträger (2 Auflager) – direkt berechenbar
        const L = spans[0];
        const M0 = -cantileverLeftMoment;
        const Mn = -cantileverRightMoment;

        // Auflagerkräfte aus Gleichgewicht
        let R0 = 0, R1 = 0;

        // UDL-Anteil
        R0 += udl * L / 2;
        R1 += udl * L / 2;

        // Einzellasten im Feld
        for (const load of pointLoads) {
            if (load.pos >= supports[0] && load.pos <= supports[1]) {
                const a = load.pos - supports[0];
                const b = L - a;
                R0 += load.force * b / L;
                R1 += load.force * a / L;
            }
        }

        // Momentenbeitrag
        R0 += (M0 - Mn) / L;
        R1 += (Mn - M0) / L;

        // Cantilever-Lasten
        R0 += cantileverLeftShear;
        R1 += cantileverRightShear;

        const maxMoment = Math.max(Math.abs(M0), Math.abs(Mn));

        return {
            reactions: [R0, R1],
            moments: [M0, Mn],
            maxMoment
        };
    }

    // Mehrfeldträger – Drei-Momenten-Gleichungssystem aufstellen
    // Für jeden inneren Auflagerpunkt i (1 bis n-2):
    // L[i-1]*M[i-1] + 2*(L[i-1]+L[i])*M[i] + L[i]*M[i+1] = -6*(θR[i-1]/L[i-1] + θL[i]/L[i])

    // Lasten pro Feld aufteilen
    const fieldLoads = [];
    for (let i = 0; i < spans.length; i++) {
        const left = supports[i];
        const right = supports[i + 1];
        const loads = pointLoads
            .filter(l => l.pos >= left && l.pos <= right)
            .map(l => ({ pos: l.pos - left, force: l.force }));
        fieldLoads.push(loads);
    }

    // Verdrehungsbeiträge pro Feld
    const thetas = fieldLoads.map((loads, i) =>
        fieldLoadContributions(loads, udl, spans[i])
    );

    // Gleichungssystem aufstellen
    const aCoeff = new Array(nInner); // untere Diagonale
    const bCoeff = new Array(nInner); // Hauptdiagonale
    const cCoeff = new Array(nInner); // obere Diagonale
    const dCoeff = new Array(nInner); // rechte Seite

    for (let i = 0; i < nInner; i++) {
        const fieldIdx = i; // Feld links vom inneren Auflager i+1
        const Li = spans[fieldIdx];
        const Li1 = spans[fieldIdx + 1];

        aCoeff[i] = Li;
        bCoeff[i] = 2 * (Li + Li1);
        cCoeff[i] = Li1;

        // Rechte Seite
        dCoeff[i] = -6 * (thetas[fieldIdx].thetaRight / Li + thetas[fieldIdx + 1].thetaLeft / Li1);

        // Randbedingungen einarbeiten
        if (i === 0) {
            // M[0] = -cantileverLeftMoment (bekannt)
            dCoeff[i] -= aCoeff[i] * (-cantileverLeftMoment);
            aCoeff[i] = 0;
        }
        if (i === nInner - 1) {
            // M[n-1] = -cantileverRightMoment (bekannt)
            dCoeff[i] -= cCoeff[i] * (-cantileverRightMoment);
            cCoeff[i] = 0;
        }
    }

    // Lösen
    const innerMoments = solveTridiagonal(aCoeff, bCoeff, cCoeff, dCoeff);

    // Alle Stützmomente zusammensetzen
    const moments = new Array(n);
    moments[0] = -cantileverLeftMoment;
    moments[n - 1] = -cantileverRightMoment;
    for (let i = 0; i < nInner; i++) {
        moments[i + 1] = innerMoments[i];
    }

    // Auflagerkräfte berechnen
    const reactions = new Array(n).fill(0);

    for (let i = 0; i < spans.length; i++) {
        const L = spans[i];
        if (L <= 0) continue;

        // UDL-Anteil
        reactions[i] += udl * L / 2;
        reactions[i + 1] += udl * L / 2;

        // Einzellasten im Feld
        for (const load of fieldLoads[i]) {
            const a = load.pos;
            const b = L - a;
            reactions[i] += load.force * b / L;
            reactions[i + 1] += load.force * a / L;
        }

        // Momentenbeitrag
        reactions[i] += (moments[i] - moments[i + 1]) / L;
        reactions[i + 1] += (moments[i + 1] - moments[i]) / L;
    }

    // Cantilever-Lasten addieren
    reactions[0] += cantileverLeftShear;
    reactions[n - 1] += cantileverRightShear;

    const maxMoment = Math.max(...moments.map(Math.abs));

    return { reactions, moments, maxMoment };
}

// ============================================
// RIGGING-PLAN DATEN
// ============================================

function getDefaultRiggingPlan() {
    return {
        id: generateItemId(),
        name: 'Neuer Rigging-Plan',
        truss: { type: 'H30V', totalLength: 12, segments: [] },
        motors: [],
        loads: [],
        chainLength: 10,
        results: null
    };
}

function ensureRiggingModule(event) {
    if (!event.modules.rigging) event.modules.rigging = { plans: [] };
    return event.modules.rigging;
}

// ============================================
// BERECHNUNG DURCHFÜHREN
// ============================================

function computeRiggingPlan(plan) {
    const trussType = TRUSS_TYPES[plan.truss.type];
    const udl = trussType ? trussType.weightPerMeter : 6.3;
    const totalLength = plan.truss.totalLength || 12;
    const chainLen = plan.chainLength || 10;

    // Motorpositionen sortieren
    const sortedMotors = [...plan.motors].sort((a, b) => a.position - b.position);
    const supports = sortedMotors.map(m => m.position);

    // Einzellasten aus Geräteliste
    const pointLoads = plan.loads.map(l => ({
        pos: l.position,
        force: l.weight
    }));

    if (supports.length < 2) {
        return {
            motorReactions: sortedMotors.map(m => ({
                motorId: m.id,
                position: m.position,
                force_kg: 0,
                utilization_pct: 0,
                model: m.model,
                capacity: MOTOR_TYPES[m.model]?.capacity || 0
            })),
            totalLoadOnTruss: 0,
            trussWeight: 0,
            totalEquipmentWeight: 0,
            warnings: ['Mindestens 2 Motoren erforderlich.'],
            isSafe: false,
            maxMoment: 0
        };
    }

    // Berechnung
    const result = calculateContinuousBeam(supports, pointLoads, udl, totalLength);

    // Ergebnis aufbereiten
    const trussWeight = udl * totalLength;
    const totalEquipment = plan.loads.reduce((s, l) => s + l.weight, 0);
    const totalLoadOnTruss = trussWeight + totalEquipment;
    const warnings = [];

    const motorReactions = sortedMotors.map((motor, i) => {
        const motorType = MOTOR_TYPES[motor.model] || MOTOR_TYPES['D8+500'];
        const chainWeight = motorType.chainWeight * chainLen;
        const totalAtHook = result.reactions[i] + motorType.selfWeight + chainWeight;
        const capacity = motorType.capacity;
        const utilization = capacity > 0 ? (totalAtHook / capacity) * 100 : 0;

        if (utilization > 100) {
            warnings.push(`Motor ${i + 1} (${motorType.label}) bei ${motor.position.toFixed(1)}m ist ÜBERLASTET: ${totalAtHook.toFixed(0)} kg / ${capacity} kg (${utilization.toFixed(0)}%)`);
        } else if (utilization > 80) {
            warnings.push(`Motor ${i + 1} bei ${motor.position.toFixed(1)}m: Auslastung ${utilization.toFixed(0)}% – weniger als 20% Reserve!`);
        }

        if (result.reactions[i] < -1) {
            warnings.push(`Motor ${i + 1} bei ${motor.position.toFixed(1)}m: Negative Reaktion (${result.reactions[i].toFixed(1)} kg) – Traverse hebt ab!`);
        }

        return {
            motorId: motor.id,
            position: motor.position,
            force_kg: result.reactions[i],
            totalAtHook: totalAtHook,
            motorSelfWeight: motorType.selfWeight,
            chainWeight: chainWeight,
            utilization_pct: utilization,
            model: motor.model,
            capacity
        };
    });

    // Cantilever-Check
    if (supports[0] > 0) {
        const overhang = supports[0];
        const firstSpan = supports.length >= 2 ? supports[1] - supports[0] : totalLength;
        if (overhang > firstSpan / 3) {
            warnings.push(`Linker Überhang (${overhang.toFixed(1)}m) ist größer als 1/3 der ersten Spannweite (${(firstSpan / 3).toFixed(1)}m).`);
        }
    }
    if (supports[supports.length - 1] < totalLength) {
        const overhang = totalLength - supports[supports.length - 1];
        const lastSpan = supports.length >= 2 ? supports[supports.length - 1] - supports[supports.length - 2] : totalLength;
        if (overhang > lastSpan / 3) {
            warnings.push(`Rechter Überhang (${overhang.toFixed(1)}m) ist größer als 1/3 der letzten Spannweite (${(lastSpan / 3).toFixed(1)}m).`);
        }
    }

    const isSafe = warnings.filter(w => w.includes('ÜBERLASTET') || w.includes('hebt ab')).length === 0;

    return {
        motorReactions,
        totalLoadOnTruss,
        trussWeight,
        totalEquipmentWeight: totalEquipment,
        warnings,
        isSafe,
        maxMoment: result.maxMoment
    };
}

// ============================================
// SVG TRAVERSENDARSTELLUNG
// ============================================

function renderTrussSvg(plan, results) {
    const totalLength = plan.truss.totalLength || 12;
    const svgWidth = 800;
    const svgHeight = 200;
    const margin = { left: 40, right: 40, top: 50, bottom: 60 };
    const drawWidth = svgWidth - margin.left - margin.right;
    const scale = drawWidth / totalLength;
    const trussY = margin.top + 40;

    let svg = `<svg viewBox="0 0 ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Inter,sans-serif;">`;

    // Hintergrund
    svg += `<rect width="${svgWidth}" height="${svgHeight}" fill="#F8FAFC" rx="8"/>`;

    // Maßleiste
    for (let m = 0; m <= totalLength; m += Math.max(1, Math.floor(totalLength / 12))) {
        const x = margin.left + m * scale;
        svg += `<line x1="${x}" y1="${trussY + 20}" x2="${x}" y2="${trussY + 26}" stroke="#94A3B8" stroke-width="1"/>`;
        svg += `<text x="${x}" y="${trussY + 38}" text-anchor="middle" fill="#64748B" font-size="10">${m}m</text>`;
    }

    // Traverse (Balken)
    svg += `<rect x="${margin.left}" y="${trussY - 6}" width="${drawWidth}" height="12" fill="#1E293B" rx="3"/>`;
    svg += `<rect x="${margin.left}" y="${trussY - 6}" width="${drawWidth}" height="12" fill="url(#trussPattern)" rx="3" opacity="0.3"/>`;

    // Traverse-Pattern (Diagonalen)
    svg += `<defs><pattern id="trussPattern" x="0" y="0" width="20" height="12" patternUnits="userSpaceOnUse">`;
    svg += `<line x1="0" y1="12" x2="10" y2="0" stroke="#94A3B8" stroke-width="0.5"/>`;
    svg += `<line x1="10" y1="12" x2="20" y2="0" stroke="#94A3B8" stroke-width="0.5"/>`;
    svg += `</pattern></defs>`;

    // Motoren (Dreiecke nach oben)
    const motorResults = results?.motorReactions || [];
    plan.motors.forEach((motor, i) => {
        const x = margin.left + motor.position * scale;
        const mr = motorResults.find(r => r.motorId === motor.id);
        const util = mr?.utilization_pct || 0;
        const color = util > 100 ? '#EF4444' : util > 80 ? '#F59E0B' : '#10B981';

        // Dreieck (Auflager)
        svg += `<polygon points="${x - 10},${trussY + 16} ${x + 10},${trussY + 16} ${x},${trussY + 6}" fill="${color}" stroke="${color}" stroke-width="1.5"/>`;
        // Kette nach oben
        svg += `<line x1="${x}" y1="${trussY - 6}" x2="${x}" y2="${trussY - 30}" stroke="${color}" stroke-width="2" stroke-dasharray="3,2"/>`;
        // Motor-Label
        svg += `<text x="${x}" y="${trussY + 55}" text-anchor="middle" fill="#1E293B" font-size="9" font-weight="600">M${i + 1}</text>`;
        if (mr) {
            svg += `<text x="${x}" y="${trussY - 34}" text-anchor="middle" fill="${color}" font-size="9" font-weight="600">${mr.totalAtHook?.toFixed(0) || mr.force_kg?.toFixed(0)} kg</text>`;
            svg += `<text x="${x}" y="${trussY - 44}" text-anchor="middle" fill="${color}" font-size="8">${util.toFixed(0)}%</text>`;
        }
    });

    // Lasten (Punkte/Kreise unter der Traverse)
    plan.loads.forEach(load => {
        const x = margin.left + load.position * scale;
        const typeColor = { fixture: '#2563EB', speaker: '#7C3AED', video: '#0891B2', drape: '#94A3B8', other: '#64748B' };
        const col = typeColor[load.type] || '#64748B';
        svg += `<circle cx="${x}" cy="${trussY}" r="4" fill="${col}" stroke="white" stroke-width="1.5"/>`;
        svg += `<text x="${x}" y="${trussY + 55}" text-anchor="middle" fill="${col}" font-size="7">${load.weight}kg</text>`;
    });

    // Titel
    svg += `<text x="${svgWidth / 2}" y="18" text-anchor="middle" fill="#1E293B" font-size="12" font-weight="600">${plan.name} – ${TRUSS_TYPES[plan.truss.type]?.label || plan.truss.type}, ${totalLength}m</text>`;

    svg += '</svg>';
    return svg;
}

// ============================================
// CSV PARSER
// ============================================

function parseCSV(csvText) {
    const lines = csvText.trim().split('\n');
    if (lines.length < 2) return [];

    const loads = [];
    for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(';').map(p => p.trim());
        if (parts.length >= 3) {
            loads.push({
                id: generateItemId(),
                name: parts[0] || 'Unbenannt',
                position: parseFloat(parts[1]) || 0,
                weight: parseFloat(parts[2]) || 0,
                type: parts[3] || 'fixture',
                notes: parts[4] || ''
            });
        }
    }
    return loads;
}

// ============================================
// MODUL-EXPORT
// ============================================

export default {
    id: 'rigging',
    label: 'Rigging-Planer',

    render(container, event, level) {
        const rig = ensureRiggingModule(event);
        const plans = rig.plans || [];

        if (plans.length === 0) {
            container.innerHTML = `
                ${sectionHeader('Rigging-Planer', 'Traversenplanung mit Durchlaufträger-Berechnung',
                    '<button class="btn btn-primary" id="btn-new-plan">+ Neuer Rigging-Plan</button>')}

                <div class="card" style="border-left:4px solid var(--warning);margin-bottom:24px;">
                    <p class="text-sm"><strong>Wichtiger Hinweis:</strong> Dieses Tool berechnet Näherungswerte für die Vorplanung. Es ersetzt keine Berechnung durch einen qualifizierten Rigger oder Statiker. Vor jeder realen Umsetzung muss ein Fachmann die Berechnung prüfen und freigeben.</p>
                </div>

                ${emptyState('⛓️', 'Kein Rigging-Plan vorhanden', 'Erstelle deinen ersten Rigging-Plan mit Traverse, Motoren und Lasten.')}
            `;
            return;
        }

        // Render aktiven Plan (erster oder ausgewählter)
        const activePlanId = rig._activePlanId || plans[0].id;
        const plan = plans.find(p => p.id === activePlanId) || plans[0];
        const results = computeRiggingPlan(plan);

        const motorsHtml = plan.motors.sort((a, b) => a.position - b.position).map((m, i) => {
            const mt = MOTOR_TYPES[m.model] || {};
            const mr = results.motorReactions.find(r => r.motorId === m.id);
            return `
                <tr>
                    <td>M${i + 1}</td>
                    <td>${mt.label || m.model}</td>
                    <td>${m.position.toFixed(1)} m</td>
                    <td>${mt.capacity || '?'} kg</td>
                    <td class="${(mr?.utilization_pct || 0) > 100 ? 'text-red' : (mr?.utilization_pct || 0) > 80 ? 'text-orange' : 'text-green'}">
                        <strong>${mr?.totalAtHook?.toFixed(0) || '–'} kg</strong> (${mr?.utilization_pct?.toFixed(0) || '–'}%)
                    </td>
                    <td class="cell-actions">
                        <button class="btn btn-ghost btn-sm btn-delete-motor" data-motor-id="${m.id}">&times;</button>
                    </td>
                </tr>`;
        }).join('');

        const loadsHtml = plan.loads.sort((a, b) => a.position - b.position).map((l, i) => `
            <tr>
                <td>${l.name}</td>
                <td>${l.position.toFixed(1)} m</td>
                <td>${l.weight} kg</td>
                <td>${l.type}</td>
                <td class="text-sm">${l.notes || ''}</td>
                <td class="cell-actions">
                    <button class="btn btn-ghost btn-sm btn-delete-load" data-load-id="${l.id}">&times;</button>
                </td>
            </tr>
        `).join('');

        container.innerHTML = `
            ${sectionHeader('Rigging-Planer', '',
                `<div class="flex gap-2">
                    <select class="form-control" id="plan-selector" style="width:auto;">
                        ${plans.map(p => `<option value="${p.id}" ${p.id === plan.id ? 'selected' : ''}>${p.name}</option>`).join('')}
                    </select>
                    <button class="btn btn-primary btn-sm" id="btn-new-plan">+ Neuer Plan</button>
                    <button class="btn btn-danger btn-sm" id="btn-delete-plan">Plan löschen</button>
                </div>`)}

            <div class="card" style="border-left:4px solid var(--warning);margin-bottom:16px;">
                <p class="text-sm"><strong>Disclaimer:</strong> Vorplanung – ersetzt keine statische Berechnung durch einen qualifizierten Rigger/Statiker. Design Factor 5:1 für Entertainment-Rigging beachten.</p>
            </div>

            <!-- SVG Visualisierung -->
            <div class="card mb-6" id="truss-svg-container">
                ${renderTrussSvg(plan, results)}
            </div>

            <div class="grid-2 mb-6">
                <!-- Traverse Setup -->
                <div class="card">
                    <h3 class="mb-4">Traverse</h3>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Traversentyp</label>
                            <select class="form-control" id="truss-type">
                                ${Object.entries(TRUSS_TYPES).map(([k, t]) => `<option value="${k}" ${k === plan.truss.type ? 'selected' : ''}>${t.label} (${t.size}, ${t.weightPerMeter} kg/m)</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Gesamtlänge</label>
                            <div class="input-with-unit">
                                <input type="number" class="form-control" id="truss-length" value="${plan.truss.totalLength}" step="0.5" min="1" max="50">
                                <span class="unit-append">m</span>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Kettenlänge (für Gewichtsberechnung)</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="chain-length" value="${plan.chainLength || 10}" step="0.5" min="1">
                            <span class="unit-append">m</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Plan-Name</label>
                        <input type="text" class="form-control" id="plan-name" value="${plan.name}">
                    </div>
                </div>

                <!-- Ergebnis-Panel -->
                <div class="card ${results.isSafe ? '' : 'highlight-card'}" style="${!results.isSafe ? 'border-color:var(--danger)' : ''}">
                    <h3 class="mb-4">Ergebnis</h3>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                        <div><span class="text-sm text-muted">Traversengewicht</span><br><strong>${results.trussWeight.toFixed(1)} kg</strong></div>
                        <div><span class="text-sm text-muted">Equipment-Last</span><br><strong>${results.totalEquipmentWeight.toFixed(1)} kg</strong></div>
                        <div><span class="text-sm text-muted">Gesamtlast</span><br><strong>${results.totalLoadOnTruss.toFixed(1)} kg</strong></div>
                        <div><span class="text-sm text-muted">Status</span><br><strong class="${results.isSafe ? 'text-green' : 'text-red'}">${results.isSafe ? 'OK' : 'WARNUNG'}</strong></div>
                    </div>

                    ${results.warnings.length > 0 ? `
                    <div class="mt-4">
                        ${results.warnings.map(w => `
                            <div class="text-sm" style="padding:6px 8px;margin-bottom:4px;border-radius:6px;background:${w.includes('ÜBERLASTET') || w.includes('hebt ab') ? 'var(--danger-bg)' : 'var(--warning-bg)'};">
                                ${w.includes('ÜBERLASTET') || w.includes('hebt ab') ? '🚨' : '⚠️'} ${w}
                            </div>
                        `).join('')}
                    </div>` : '<div class="mt-4 text-sm text-green">Alle Motoren im grünen Bereich.</div>'}
                </div>
            </div>

            <!-- Motoren -->
            <div class="card mb-6">
                <div class="card-header">
                    <h3>Motoren (Aufhängepunkte)</h3>
                    <button class="btn btn-primary btn-sm" id="btn-add-motor">+ Motor hinzufügen</button>
                </div>
                ${plan.motors.length === 0
                    ? '<p class="text-sm text-muted">Noch keine Motoren platziert. Mindestens 2 Motoren erforderlich.</p>'
                    : `<table class="data-table">
                        <thead><tr><th>#</th><th>Modell</th><th>Position</th><th>Kapazität</th><th>Last (inkl. Motor+Kette)</th><th></th></tr></thead>
                        <tbody>${motorsHtml}</tbody>
                    </table>`}
            </div>

            <!-- Lasten -->
            <div class="card mb-6">
                <div class="card-header">
                    <h3>Lasten (Geräte)</h3>
                    <div class="flex gap-2">
                        <button class="btn btn-primary btn-sm" id="btn-add-load">+ Last hinzufügen</button>
                        <button class="btn btn-secondary btn-sm" id="btn-csv-import">CSV importieren</button>
                        ${level >= 3 ? '<button class="btn btn-secondary btn-sm" id="btn-import-technik">Aus Technik-Modul</button>' : ''}
                    </div>
                </div>
                ${plan.loads.length === 0
                    ? '<p class="text-sm text-muted">Noch keine Lasten platziert.</p>'
                    : `<table class="data-table">
                        <thead><tr><th>Gerät</th><th>Position</th><th>Gewicht</th><th>Typ</th><th>Notizen</th><th></th></tr></thead>
                        <tbody>${loadsHtml}</tbody>
                    </table>`}
            </div>

            <!-- Motor-Auslastungsdetails -->
            ${results.motorReactions.length >= 2 ? `
            <div class="card">
                <h3 class="mb-4">Detailberechnung pro Motor</h3>
                <p class="text-sm text-muted mb-4">Reaktionskräfte nach Durchlaufträger-Berechnung (Drei-Momenten-Satz / Clapeyron). Inklusive Motor-Eigengewicht und Kettengewicht am Anschlagpunkt.</p>
                <div class="grid-${Math.min(results.motorReactions.length, 4)}">
                    ${results.motorReactions.map((mr, i) => `
                        <div class="card" style="border-top:4px solid ${mr.utilization_pct > 100 ? 'var(--danger)' : mr.utilization_pct > 80 ? 'var(--warning)' : 'var(--success)'}">
                            <h4>Motor ${i + 1} (${mr.position.toFixed(1)}m)</h4>
                            <div class="text-sm mt-2">
                                <div class="flex justify-between"><span>Traverse-Reaktion:</span><strong>${mr.force_kg.toFixed(1)} kg</strong></div>
                                <div class="flex justify-between"><span>Motor-Eigengewicht:</span><strong>${mr.motorSelfWeight} kg</strong></div>
                                <div class="flex justify-between"><span>Kettengewicht:</span><strong>${mr.chainWeight.toFixed(1)} kg</strong></div>
                                <hr style="margin:8px 0;border:none;border-top:1px solid var(--border);">
                                <div class="flex justify-between"><span><strong>Am Anschlagpunkt:</strong></span><strong>${mr.totalAtHook.toFixed(0)} kg</strong></div>
                                <div class="flex justify-between"><span>Kapazität:</span><strong>${mr.capacity} kg</strong></div>
                            </div>
                            <div class="progress-wrapper mt-2">
                                <div class="progress-bar-container">
                                    <div class="progress-bar-fill" style="width:${Math.min(100, mr.utilization_pct)}%;background:${mr.utilization_pct > 100 ? 'var(--danger)' : mr.utilization_pct > 80 ? 'var(--warning)' : 'var(--success)'}"></div>
                                </div>
                            </div>
                            <div class="text-center text-sm mt-1 ${mr.utilization_pct > 100 ? 'text-red' : mr.utilization_pct > 80 ? 'text-orange' : 'text-green'}">
                                <strong>${mr.utilization_pct.toFixed(0)}% Auslastung</strong>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>` : ''}
        `;
    },

    init(container, event, level) {
        const rig = ensureRiggingModule(event);
        const self = this;

        const rerender = () => {
            AppState.save();
            self.render(container, event, level);
            self.init(container, event, level);
        };

        const getActivePlan = () => {
            const id = rig._activePlanId || rig.plans[0]?.id;
            return rig.plans.find(p => p.id === id) || rig.plans[0];
        };

        // Plan selector
        container.querySelector('#plan-selector')?.addEventListener('change', (e) => {
            rig._activePlanId = e.target.value;
            rerender();
        });

        // New plan
        container.querySelector('#btn-new-plan')?.addEventListener('click', () => {
            const newPlan = getDefaultRiggingPlan();
            rig.plans.push(newPlan);
            rig._activePlanId = newPlan.id;
            rerender();
            showToast('Neuer Rigging-Plan erstellt');
        });

        // Delete plan
        container.querySelector('#btn-delete-plan')?.addEventListener('click', () => {
            const plan = getActivePlan();
            if (!plan) return;
            if (!confirm(`"${plan.name}" wirklich löschen?`)) return;
            rig.plans = rig.plans.filter(p => p.id !== plan.id);
            rig._activePlanId = rig.plans[0]?.id || null;
            rerender();
            showToast('Plan gelöscht');
        });

        // Truss settings
        let saveTimer;
        const debounceRerender = () => {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(rerender, 400);
        };

        container.querySelector('#truss-type')?.addEventListener('change', (e) => {
            const plan = getActivePlan(); if (!plan) return;
            plan.truss.type = e.target.value;
            debounceRerender();
        });

        container.querySelector('#truss-length')?.addEventListener('input', (e) => {
            const plan = getActivePlan(); if (!plan) return;
            plan.truss.totalLength = parseFloat(e.target.value) || 12;
            debounceRerender();
        });

        container.querySelector('#chain-length')?.addEventListener('input', (e) => {
            const plan = getActivePlan(); if (!plan) return;
            plan.chainLength = parseFloat(e.target.value) || 10;
            debounceRerender();
        });

        container.querySelector('#plan-name')?.addEventListener('input', (e) => {
            const plan = getActivePlan(); if (!plan) return;
            plan.name = e.target.value;
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => AppState.save(), 500);
        });

        // Add motor
        container.querySelector('#btn-add-motor')?.addEventListener('click', () => {
            const plan = getActivePlan(); if (!plan) return;
            const totalLen = plan.truss.totalLength;
            const motorCount = plan.motors.length;
            // Auto-position: spread evenly
            let pos = totalLen / 2;
            if (motorCount === 0) pos = totalLen * 0.2;
            else if (motorCount === 1) pos = totalLen * 0.8;
            else pos = totalLen * (motorCount / (motorCount + 1));

            showModal('Motor hinzufügen', `
                <div class="form-group">
                    <label>Modell</label>
                    <select class="form-control" id="motor-model">
                        ${Object.entries(MOTOR_TYPES).map(([k, t]) => `<option value="${k}" ${k === 'D8+500' ? 'selected' : ''}>${t.label} (${t.capacity} kg)</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>Position auf der Traverse</label>
                    <div class="input-with-unit">
                        <input type="number" class="form-control" id="motor-pos" value="${pos.toFixed(1)}" step="0.1" min="0" max="${totalLen}">
                        <span class="unit-append">m</span>
                    </div>
                    <p class="form-hint">0m = linkes Ende, ${totalLen}m = rechtes Ende</p>
                </div>
            `, (modal) => {
                plan.motors.push({
                    id: generateItemId(),
                    model: modal.querySelector('#motor-model').value,
                    position: parseFloat(modal.querySelector('#motor-pos').value) || 0
                });
                rerender();
                showToast('Motor hinzugefügt');
            });
        });

        // Delete motors
        container.querySelectorAll('.btn-delete-motor').forEach(btn => {
            btn.addEventListener('click', () => {
                const plan = getActivePlan(); if (!plan) return;
                plan.motors = plan.motors.filter(m => m.id !== btn.dataset.motorId);
                rerender();
            });
        });

        // Add load
        container.querySelector('#btn-add-load')?.addEventListener('click', () => {
            const plan = getActivePlan(); if (!plan) return;
            showModal('Last hinzufügen', `
                <div class="form-group">
                    <label>Gerätename</label>
                    <input type="text" class="form-control" id="load-name" placeholder="z.B. Robe MegaPointe">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Position</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="load-pos" value="0" step="0.1" min="0" max="${plan.truss.totalLength}">
                            <span class="unit-append">m</span>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Gewicht (inkl. Clamp)</label>
                        <div class="input-with-unit">
                            <input type="number" class="form-control" id="load-weight" value="10" step="0.1" min="0">
                            <span class="unit-append">kg</span>
                        </div>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Typ</label>
                        <select class="form-control" id="load-type">
                            <option value="fixture">Scheinwerfer</option>
                            <option value="speaker">Lautsprecher</option>
                            <option value="video">Video/LED</option>
                            <option value="drape">Molton/Stoff</option>
                            <option value="other">Sonstiges</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Notizen</label>
                        <input type="text" class="form-control" id="load-notes" placeholder="optional">
                    </div>
                </div>
            `, (modal) => {
                plan.loads.push({
                    id: generateItemId(),
                    name: modal.querySelector('#load-name').value || 'Unbenannt',
                    position: parseFloat(modal.querySelector('#load-pos').value) || 0,
                    weight: parseFloat(modal.querySelector('#load-weight').value) || 0,
                    type: modal.querySelector('#load-type').value,
                    notes: modal.querySelector('#load-notes').value
                });
                rerender();
                showToast('Last hinzugefügt');
            });
        });

        // Delete loads
        container.querySelectorAll('.btn-delete-load').forEach(btn => {
            btn.addEventListener('click', () => {
                const plan = getActivePlan(); if (!plan) return;
                plan.loads = plan.loads.filter(l => l.id !== btn.dataset.loadId);
                rerender();
            });
        });

        // CSV import
        container.querySelector('#btn-csv-import')?.addEventListener('click', () => {
            showModal('CSV importieren', `
                <p class="text-sm text-muted mb-4">Format: <code>name;position_m;weight_kg;type</code><br>Erste Zeile = Header (wird ignoriert). Typ: fixture, speaker, video, drape, other</p>
                <div class="form-group">
                    <label>CSV einfügen</label>
                    <textarea class="form-control" id="csv-input" rows="8" placeholder="name;position_m;weight_kg;type
Robe MegaPointe;0.5;26;fixture
Robe MegaPointe;1.5;26;fixture
Martin Atomic;3.0;18;fixture"></textarea>
                </div>
            `, (modal) => {
                const csv = modal.querySelector('#csv-input').value;
                const parsed = parseCSV(csv);
                if (parsed.length === 0) {
                    showToast('Keine gültigen Zeilen gefunden', 'error');
                    return;
                }
                const plan = getActivePlan(); if (!plan) return;
                plan.loads.push(...parsed);
                rerender();
                showToast(`${parsed.length} Lasten importiert`);
            });
        });

        // Import from Technik module
        container.querySelector('#btn-import-technik')?.addEventListener('click', () => {
            const technik = event.modules?.technik?.gewerke || {};
            const allEquipment = [];
            for (const [gewerk, data] of Object.entries(technik)) {
                for (const eq of (data.equipment || [])) {
                    if (eq.weight > 0) {
                        for (let i = 0; i < (eq.quantity || 1); i++) {
                            allEquipment.push({
                                name: `${eq.name} (${gewerk})`,
                                weight: eq.weight,
                                type: gewerk === 'audio' ? 'speaker' : gewerk === 'video' ? 'video' : 'fixture'
                            });
                        }
                    }
                }
            }

            if (allEquipment.length === 0) {
                showToast('Keine Geräte mit Gewicht im Technik-Modul gefunden', 'warning');
                return;
            }

            showModal('Equipment aus Technik-Modul importieren', `
                <p class="text-sm text-muted mb-4">${allEquipment.length} Geräte gefunden. Positionen müssen nach dem Import manuell gesetzt werden.</p>
                <div style="max-height:300px;overflow-y:auto;">
                    ${allEquipment.map((eq, i) => `
                        <div class="checklist-item">
                            <input type="checkbox" id="tech-eq-${i}" checked>
                            <label for="tech-eq-${i}">${eq.name} – ${eq.weight} kg</label>
                        </div>
                    `).join('')}
                </div>
            `, (modal) => {
                const plan = getActivePlan(); if (!plan) return;
                const totalLen = plan.truss.totalLength;
                let imported = 0;

                allEquipment.forEach((eq, i) => {
                    const cb = modal.querySelector(`#tech-eq-${i}`);
                    if (cb && cb.checked) {
                        plan.loads.push({
                            id: generateItemId(),
                            name: eq.name,
                            position: (totalLen / (allEquipment.length + 1)) * (imported + 1),
                            weight: eq.weight,
                            type: eq.type,
                            notes: 'Aus Technik-Modul'
                        });
                        imported++;
                    }
                });

                rerender();
                showToast(`${imported} Geräte importiert – Positionen bitte anpassen`);
            });
        });
    }
};
