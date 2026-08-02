/**
 * Elite Tournament Portal - Core Logic
 */

const STATE_KEY = 'tournamentPortalState';

// Default state template
const defaultState = {
    teams: [
        { id: 't1', name: 'Alpha FC' },
        { id: 't2', name: 'Beta United' },
        { id: 't3', name: 'Gamma City' },
        { id: 't4', name: 'Delta Rovers' }
    ],
    settings: {
        theme: 'dark',
        rounds: 1,
        tieBreaker: 'gd'
    },
    matches: [],
    playoffs: {
        qualifier: null, // { homeId, awayId, homeScore, awayScore }
        final: null,
        championId: null
    }
};

let state = JSON.parse(localStorage.getItem(STATE_KEY));
if (!state || !state.teams) state = JSON.parse(JSON.stringify(defaultState));

// DOM Elements
const body = document.body;
const themeToggle = document.getElementById('themeToggle');
const exportBtn = document.getElementById('exportBtn');
const importFile = document.getElementById('importFile');
const roundsSelect = document.getElementById('roundsSelect');
const tieBreakerSelect = document.getElementById('tieBreakerSelect');
const generateBtn = document.getElementById('generateBtn');
const teamList = document.getElementById('teamList');
const addTeamForm = document.getElementById('addTeamForm');
const newTeamInput = document.getElementById('newTeamInput');
const teamCountEl = document.getElementById('teamCount');
const shuffleBtn = document.getElementById('shuffleBtn');
const scheduleContainer = document.getElementById('scheduleContainer');
const standingsBody = document.getElementById('standingsBody');
const completedMatchesEl = document.getElementById('completedMatches');
const totalMatchesEl = document.getElementById('totalMatches');
const playoffSection = document.getElementById('playoffSection');
const qualifierMatchEl = document.getElementById('qualifierMatch');
const finalMatchEl = document.getElementById('finalMatch');
const flowLine = document.querySelector('.flow-line');
const celebrationOverlay = document.getElementById('celebrationOverlay');
const closeCelebrationBtn = document.getElementById('closeCelebration');
const championNameEl = document.getElementById('championName');
const canvas = document.getElementById('confettiCanvas');
const ctx = canvas.getContext('2d');

// Persist State
function saveState() {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

// Generate unique ID
function uuid() {
    return Math.random().toString(36).substr(2, 9);
}

// -----------------------------------------------------------------------------
// Initialization & Theming
// -----------------------------------------------------------------------------
function init() {
    applyTheme(state.settings.theme);
    roundsSelect.value = state.settings.rounds;
    tieBreakerSelect.value = state.settings.tieBreaker;
    renderAll();
    setupEventListeners();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
}

function applyTheme(theme) {
    body.setAttribute('data-theme', theme);
    state.settings.theme = theme;
    saveState();
}

function renderAll() {
    renderTeams();
    renderSchedule();
    renderStandings();
    checkPlayoffs();
}

// -----------------------------------------------------------------------------
// Team Management
// -----------------------------------------------------------------------------
function renderTeams() {
    teamList.innerHTML = '';
    teamCountEl.textContent = state.teams.length;
    
    state.teams.forEach((team, index) => {
        const li = document.createElement('li');
        li.className = 'team-item';
        li.draggable = true;
        li.dataset.index = index;
        
        li.innerHTML = `
            <input type="text" class="team-name-edit" value="${team.name}" data-id="${team.id}">
            <button class="btn icon-btn danger remove-team" data-id="${team.id}" title="Remove Team">🗑</button>
        `;
        teamList.appendChild(li);
    });
}

function addTeam(name) {
    if (state.teams.length >= 20) return alert('Maximum 20 teams allowed.');
    state.teams.push({ id: uuid(), name: name.trim() });
    state.matches = []; // Reset schedule on team change
    state.playoffs = { qualifier: null, final: null, championId: null };
    saveState();
    renderAll();
}

function removeTeam(id) {
    if (state.teams.length <= 2) return alert('Minimum 2 teams required.');
    state.teams = state.teams.filter(t => t.id !== id);
    state.matches = [];
    state.playoffs = { qualifier: null, final: null, championId: null };
    saveState();
    renderAll();
}

function shuffleTeams() {
    for (let i = state.teams.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.teams[i], state.teams[j]] = [state.teams[j], state.teams[i]];
    }
    state.matches = [];
    state.playoffs = { qualifier: null, final: null, championId: null };
    saveState();
    renderAll();
}

// -----------------------------------------------------------------------------
// Schedule Generation (Circle Method)
// -----------------------------------------------------------------------------
function generateSchedule() {
    if (state.teams.length < 2) return;
    const roundsMultiplier = parseInt(state.settings.rounds);
    let teamsArr = [...state.teams];
    
    // Add BYE if odd
    if (teamsArr.length % 2 !== 0) {
        teamsArr.push({ id: 'BYE', name: 'BYE' });
    }
    
    const numTeams = teamsArr.length;
    const matchesPerRound = numTeams / 2;
    const totalRounds = numTeams - 1;
    let fixtures = [];
    
    // Round 1 to N-1
    for (let r = 0; r < totalRounds; r++) {
        for (let i = 0; i < matchesPerRound; i++) {
            let home = teamsArr[i];
            let away = teamsArr[numTeams - 1 - i];
            
            // Alternate home/away for the fixed team (index 0)
            if (i === 0 && r % 2 !== 0) {
                [home, away] = [away, home];
            }
            
            let isBye = home.id === 'BYE' || away.id === 'BYE';
            fixtures.push({
                id: uuid(),
                round: r + 1,
                homeId: home.id,
                awayId: away.id,
                homeScore: null,
                awayScore: null,
                isBye: isBye
            });
        }
        // Rotate array, keep index 0 fixed
        teamsArr.splice(1, 0, teamsArr.pop());
    }
    
    let allFixtures = [...fixtures];
    
    // Double Round Robin (Flip H/A)
    if (roundsMultiplier > 1) {
        let r2 = fixtures.map(m => ({
            id: uuid(), round: m.round + totalRounds,
            homeId: m.awayId, awayId: m.homeId,
            homeScore: null, awayScore: null, isBye: m.isBye
        }));
        allFixtures = allFixtures.concat(r2);
        
        // Triple Round Robin
        if (roundsMultiplier > 2) {
            let r3 = fixtures.map(m => ({
                id: uuid(), round: m.round + 2 * totalRounds,
                homeId: m.homeId, awayId: m.awayId,
                homeScore: null, awayScore: null, isBye: m.isBye
            }));
            allFixtures = allFixtures.concat(r3);
        }
    }
    
    state.matches = allFixtures;
    state.playoffs = { qualifier: null, final: null, championId: null };
    saveState();
    renderAll();
}

function renderSchedule() {
    scheduleContainer.innerHTML = '';
    if (!state.matches || state.matches.length === 0) {
        scheduleContainer.innerHTML = '<div class="placeholder-text">Generate a schedule to see matches.</div>';
        return;
    }

    const matchesByRound = state.matches.reduce((acc, match) => {
        if (!acc[match.round]) acc[match.round] = [];
        acc[match.round].push(match);
        return acc;
    }, {});

    Object.keys(matchesByRound).forEach(roundKey => {
        const group = document.createElement('div');
        group.className = 'round-group';
        group.innerHTML = `<div class="round-title">Round ${roundKey}</div>`;
        
        matchesByRound[roundKey].forEach(m => {
            const homeTeam = state.teams.find(t => t.id === m.homeId) || { name: 'BYE' };
            const awayTeam = state.teams.find(t => t.id === m.awayId) || { name: 'BYE' };
            const card = document.createElement('div');
            card.className = `match-card ${m.isBye ? 'bye-match' : ''}`;
            
            let inputsHtml = `<span class="match-divider">BYE</span>`;
            if (!m.isBye) {
                inputsHtml = `
                    <input type="number" min="0" data-matchid="${m.id}" data-type="home" value="${m.homeScore !== null ? m.homeScore : ''}">
                    <span class="match-divider">-</span>
                    <input type="number" min="0" data-matchid="${m.id}" data-type="away" value="${m.awayScore !== null ? m.awayScore : ''}">
                `;
            }

            card.innerHTML = `
                <div class="match-team">${homeTeam.name}</div>
                <div class="match-score-area">${inputsHtml}</div>
                <div class="match-team away">${awayTeam.name}</div>
            `;
            group.appendChild(card);
        });
        scheduleContainer.appendChild(group);
    });
}

// -----------------------------------------------------------------------------
// Standings Calculation
// -----------------------------------------------------------------------------
function calculateStandings() {
    let stats = {};
    state.teams.forEach(t => {
        stats[t.id] = { id: t.id, name: t.name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 };
    });

    state.matches.forEach(m => {
        if (m.isBye || m.homeScore === null || m.awayScore === null) return;
        const hScore = parseInt(m.homeScore);
        const aScore = parseInt(m.awayScore);
        const home = stats[m.homeId];
        const away = stats[m.awayId];
        
        home.p++; away.p++;
        home.gf += hScore; away.gf += aScore;
        home.ga += aScore; away.ga += hScore;
        
        if (hScore > aScore) { home.w++; home.pts += 3; away.l++; }
        else if (hScore < aScore) { away.w++; away.pts += 3; home.l++; }
        else { home.d++; away.d++; home.pts += 1; away.pts += 1; }
    });

    Object.values(stats).forEach(s => s.gd = s.gf - s.ga);
    let standingsArr = Object.values(stats);

    // Sorting Logic
    standingsArr.sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts; // 1. Points
        if (state.settings.tieBreaker === 'h2h') {
            const h2hDiff = getH2HDifference(a.id, b.id);
            if (h2hDiff !== 0) return h2hDiff; // 2. Head to Head Points
        }
        if (b.gd !== a.gd) return b.gd - a.gd; // 3. Goal Difference
        if (b.gf !== a.gf) return b.gf - a.gf; // 4. Goals For
        return a.name.localeCompare(b.name);   // 5. Alphabetical
    });

    return standingsArr;
}

function getH2HDifference(teamAId, teamBId) {
    let aPts = 0, bPts = 0;
    state.matches.forEach(m => {
        if (m.homeScore === null || m.awayScore === null) return;
        if (m.homeId === teamAId && m.awayId === teamBId) {
            if (m.homeScore > m.awayScore) aPts += 3;
            else if (m.homeScore < m.awayScore) bPts += 3;
            else { aPts += 1; bPts += 1; }
        } else if (m.homeId === teamBId && m.awayId === teamAId) {
            if (m.homeScore > m.awayScore) bPts += 3;
            else if (m.homeScore < m.awayScore) aPts += 3;
            else { aPts += 1; bPts += 1; }
        }
    });
    return bPts - aPts; // if negative, a is better
}

function renderStandings() {
    const standings = calculateStandings();
    standingsBody.innerHTML = '';
    
    // Progress Counters
    const activeMatches = state.matches.filter(m => !m.isBye);
    const completed = activeMatches.filter(m => m.homeScore !== null && m.awayScore !== null).length;
    completedMatchesEl.textContent = completed;
    totalMatchesEl.textContent = activeMatches.length;

    standings.forEach((s, idx) => {
        const tr = document.createElement('tr');
        tr.id = `row-${s.id}`;
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td class="text-left font-bold">${s.name}</td>
            <td>${s.p}</td>
            <td>${s.w}</td>
            <td>${s.d}</td>
            <td>${s.l}</td>
            <td>${s.gf}</td>
            <td>${s.ga}</td>
            <td>${s.gd > 0 ? '+'+s.gd : s.gd}</td>
            <td class="points">${s.pts}</td>
        `;
        standingsBody.appendChild(tr);
    });
}

// -----------------------------------------------------------------------------
// Playoff Logic
// -----------------------------------------------------------------------------
function checkPlayoffs() {
    const activeMatches = state.matches.filter(m => !m.isBye);
    const completed = activeMatches.filter(m => m.homeScore !== null && m.awayScore !== null).length;
    
    if (activeMatches.length > 0 && completed === activeMatches.length && state.teams.length >= 3) {
        playoffSection.classList.remove('hidden');
        initPlayoffs();
    } else {
        playoffSection.classList.add('hidden');
        state.playoffs = { qualifier: null, final: null, championId: null };
    }
}

function initPlayoffs() {
    const standings = calculateStandings();
    const t1 = standings[0];
    const t2 = standings[1];
    const t3 = standings[2];

    // Initialize Qualifier if missing
    if (!state.playoffs.qualifier || state.playoffs.qualifier.homeId !== t2.id || state.playoffs.qualifier.awayId !== t3.id) {
        state.playoffs.qualifier = { homeId: t2.id, awayId: t3.id, homeScore: null, awayScore: null };
    }

    renderPlayoffMatch('qualifier', state.playoffs.qualifier, qualifierMatchEl);

    // Determine Qualifier Winner
    let qWinnerId = null;
    let qHomeScore = state.playoffs.qualifier.homeScore;
    let qAwayScore = state.playoffs.qualifier.awayScore;
    
    if (qHomeScore !== null && qAwayScore !== null) {
        if (qHomeScore > qAwayScore) qWinnerId = t2.id;
        else if (qAwayScore > qHomeScore) qWinnerId = t3.id;
    }

    if (qWinnerId) {
        flowLine.classList.add('active');
        if (!state.playoffs.final || state.playoffs.final.homeId !== t1.id || state.playoffs.final.awayId !== qWinnerId) {
            state.playoffs.final = { homeId: t1.id, awayId: qWinnerId, homeScore: null, awayScore: null };
        }
        renderPlayoffMatch('final', state.playoffs.final, finalMatchEl);
        
        // Determine Final Winner
        let fHomeScore = state.playoffs.final.homeScore;
        let fAwayScore = state.playoffs.final.awayScore;
        if (fHomeScore !== null && fAwayScore !== null) {
            if (fHomeScore > fAwayScore) triggerCelebration(t1.name);
            else if (fAwayScore > fHomeScore) {
                const champObj = state.teams.find(t => t.id === qWinnerId);
                triggerCelebration(champObj.name);
            }
        }
    } else {
        flowLine.classList.remove('active');
        finalMatchEl.innerHTML = '<div style="text-align:center; color: var(--text-muted); font-size:0.9rem;">Awaiting Qualifier Winner</div>';
        finalMatchEl.className = 'bracket-match';
    }
}

function renderPlayoffMatch(type, matchData, container) {
    const hTeam = state.teams.find(t => t.id === matchData.homeId);
    const aTeam = state.teams.find(t => t.id === matchData.awayId);
    if (!hTeam || !aTeam) return;

    const isDraw = matchData.homeScore !== null && matchData.awayScore !== null && matchData.homeScore === matchData.awayScore;
    const isComplete = matchData.homeScore !== null && matchData.awayScore !== null && !isDraw;
    
    container.className = `bracket-match ${isComplete ? 'completed' : ''} ${isDraw ? 'error' : ''}`;
    
    container.innerHTML = `
        <div class="bracket-row">
            <span>${hTeam.name}</span>
            <input type="number" data-playoff="${type}" data-side="home" value="${matchData.homeScore !== null ? matchData.homeScore : ''}">
        </div>
        <div class="bracket-row">
            <span>${aTeam.name}</span>
            <input type="number" data-playoff="${type}" data-side="away" value="${matchData.awayScore !== null ? matchData.awayScore : ''}">
        </div>
        <div class="playoff-error">Draws not allowed in playoffs!</div>
    `;
}

function handlePlayoffInput(e) {
    if (e.target.tagName !== 'INPUT' || !e.target.dataset.playoff) return;
    const type = e.target.dataset.playoff;
    const side = e.target.dataset.side;
    const val = e.target.value;
    
    state.playoffs[type][`${side}Score`] = val === '' ? null : parseInt(val);
    
    // If qualifier changed, reset final
    if (type === 'qualifier') {
        state.playoffs.final = null;
    }
    
    saveState();
    checkPlayoffs();
}

// -----------------------------------------------------------------------------
// Celebration Overlay & Confetti
// -----------------------------------------------------------------------------
let confettiParticles = [];
let confettiAnimationId = null;

function triggerCelebration(championName) {
    if (celebrationOverlay.classList.contains('hidden')) {
        championNameEl.textContent = championName;
        celebrationOverlay.classList.remove('hidden');
        initConfetti();
    }
}

function initConfetti() {
    confettiParticles = [];
    for (let i = 0; i < 250; i++) {
        confettiParticles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            r: Math.random() * 6 + 4,
            dx: Math.random() * 4 - 2,
            dy: Math.random() * 5 + 3,
            color: `hsl(${Math.random() * 360}, 100%, 50%)`,
            tilt: Math.random() * 10,
            tiltAngleInc: (Math.random() * 0.07) + 0.05,
            tiltAngle: 0
        });
    }
    cancelAnimationFrame(confettiAnimationId);
    drawConfetti();
}

function drawConfetti() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confettiParticles.forEach(p => {
        p.tiltAngle += p.tiltAngleInc;
        p.y += (Math.cos(p.tiltAngle) + 1 + p.r / 2) / 2 + p.dy;
        p.x += Math.sin(p.tiltAngle) * 2;
        
        if (p.y > canvas.height) {
            p.x = Math.random() * canvas.width;
            p.y = -20;
        }

        ctx.beginPath();
        ctx.lineWidth = p.r;
        ctx.strokeStyle = p.color;
        ctx.moveTo(p.x + p.tilt + p.r, p.y);
        ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r);
        ctx.stroke();
    });
    confettiAnimationId = requestAnimationFrame(drawConfetti);
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function closeCelebration() {
    celebrationOverlay.classList.add('hidden');
    cancelAnimationFrame(confettiAnimationId);
}

// -----------------------------------------------------------------------------
// Event Listeners & Drag Drop
// -----------------------------------------------------------------------------
function setupEventListeners() {
    // Top Bar
    themeToggle.addEventListener('click', () => {
        applyTheme(state.settings.theme === 'dark' ? 'light' : 'dark');
    });

    exportBtn.addEventListener('click', () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
        const dlAnchorElem = document.createElement('a');
        dlAnchorElem.setAttribute("href", dataStr);
        dlAnchorElem.setAttribute("download", "tournament_state.json");
        dlAnchorElem.click();
    });

    importFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const imported = JSON.parse(e.target.result);
                if (imported.teams && imported.settings) {
                    state = imported;
                    saveState();
                    init(); // Reinitialize
                }
            } catch (err) {
                alert("Invalid JSON file.");
            }
        };
        reader.readAsText(file);
    });

    // Settings Panel
    roundsSelect.addEventListener('change', (e) => {
        state.settings.rounds = e.target.value;
        saveState();
    });
    tieBreakerSelect.addEventListener('change', (e) => {
        state.settings.tieBreaker = e.target.value;
        saveState();
        renderStandings(); // Re-sort live
    });
    generateBtn.addEventListener('click', generateSchedule);
    shuffleBtn.addEventListener('click', shuffleTeams);

    // Team Management
    addTeamForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (newTeamInput.value.trim() !== '') {
            addTeam(newTeamInput.value);
            newTeamInput.value = '';
        }
    });

    teamList.addEventListener('input', (e) => {
        if (e.target.classList.contains('team-name-edit')) {
            const id = e.target.dataset.id;
            const team = state.teams.find(t => t.id === id);
            if (team) {
                team.name = e.target.value.trim();
                saveState();
                renderSchedule();
                renderStandings();
                checkPlayoffs();
            }
        }
    });

    teamList.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-team')) {
            removeTeam(e.target.dataset.id);
        }
    });

    // Match Inputs
    scheduleContainer.addEventListener('input', (e) => {
        if (e.target.tagName === 'INPUT') {
            const matchId = e.target.dataset.matchid;
            const type = e.target.dataset.type; // home or away
            const val = e.target.value;
            const match = state.matches.find(m => m.id === matchId);
            
            if (match) {
                match[`${type}Score`] = val === '' ? null : parseInt(val);
                saveState();
                renderStandings();
                checkPlayoffs();

                // Ripple effect on standings row
                const hRow = document.getElementById(`row-${match.homeId}`);
                const aRow = document.getElementById(`row-${match.awayId}`);
                if (hRow) { hRow.classList.remove('highlight-ripple'); void hRow.offsetWidth; hRow.classList.add('highlight-ripple'); }
                if (aRow) { aRow.classList.remove('highlight-ripple'); void aRow.offsetWidth; aRow.classList.add('highlight-ripple'); }
            }
        }
    });

    // Playoff Inputs
    playoffSection.addEventListener('input', handlePlayoffInput);

    // Celebration
    closeCelebrationBtn.addEventListener('click', closeCelebration);

    // Drag and Drop (HTML5)
    let draggedIndex = null;
    
    teamList.addEventListener('dragstart', e => {
        const item = e.target.closest('.team-item');
        if (!item) return;
        draggedIndex = parseInt(item.dataset.index);
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedIndex);
    });

    teamList.addEventListener('dragover', e => {
        e.preventDefault();
        const item = e.target.closest('.team-item');
        if (!item || item.dataset.index == draggedIndex) return;
        item.classList.add('drag-over');
    });

    teamList.addEventListener('dragleave', e => {
        const item = e.target.closest('.team-item');
        if (item) item.classList.remove('drag-over');
    });

    teamList.addEventListener('drop', e => {
        e.preventDefault();
        const item = e.target.closest('.team-item');
        document.querySelectorAll('.team-item').forEach(el => el.classList.remove('drag-over'));
        if (!item) return;
        
        const dropIndex = parseInt(item.dataset.index);
        if (draggedIndex === dropIndex) return;

        // Reorder state array
        const draggedTeam = state.teams.splice(draggedIndex, 1)[0];
        state.teams.splice(dropIndex, 0, draggedTeam);
        
        // Invalidate schedule on manual reorder
        state.matches = [];
        state.playoffs = { qualifier: null, final: null, championId: null };
        saveState();
        renderAll();
    });

    teamList.addEventListener('dragend', e => {
        const item = e.target.closest('.team-item');
        if (item) item.classList.remove('dragging');
    });
}

// Start app
init();