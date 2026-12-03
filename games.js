
// =====================================
// SUPABASE GROUP GAMES APPLICATION
// =====================================

let groups = [];

let selectedGroupId = null;
let selectedGameId = null;


// =====================================
// LOAD ALL DATA FROM SUPABASE
// =====================================

async function loadGroups() {
    try {
        const { data: groupData, error: groupError } =
            await db.from("groups")
                .select("*")
                .order("id", { ascending: false });

        if (groupError) throw groupError;

        const { data: gameData, error: gameError } =
            await db.from("games").select("*");

        if (gameError) throw gameError;

        const { data: playerData, error: playerError } =
            await db.from("players").select("*");

        if (playerError) throw playerError;

        groups = groupData.map(group => {

            const groupGames = gameData
                .filter(game => game.group_id === group.id)
                .map(game => {

                    const gamePlayers = playerData
                        .filter(player => player.game_id === game.id)
                        .map(player => ({
                            id: player.id,
                            name: player.name
                        }));

                    return {
                        id: game.id,
                        name: game.name,
                        date: game.date || "",
                        location: game.location || "",
                         points: game.points || 0,
                        players: gamePlayers






                    };
                });

            return {
                id: group.id,
                name: group.name,
                description: group.description || "",
                games: groupGames
            };
        });

        updateDashboard();
        displayWinners(groups);

        console.log("Supabase data loaded successfully");

    } catch (error) {
        console.error(error);
        alert("Unable to load data: " + error.message);
    }
}


// =====================================
// DASHBOARD
// =====================================

function updateDashboard() {

    document.getElementById("groupCount").innerText =
        groups.length;

    let gameCount = 0;
    let playerCount = 0;

    groups.forEach(group => {

        gameCount += group.games.length;

        group.games.forEach(game => {
            playerCount += game.players.length;
        });

    });

    document.getElementById("gameCount").innerText =
        gameCount;

    document.getElementById("playerCount").innerText =
        playerCount;

    renderGroups();
}


// =====================================
// CREATE GROUP
// =====================================

async function createGroup() {

    const name =
        document.getElementById("groupName").value.trim();

    const description =
        document.getElementById("groupDescription").value.trim();

    if (!name) {
        alert("Please enter group name");
        return;
    }

    try {

        const { data, error } = await db
            .from("groups")
            .insert([{
                name: name,
                description: description
            }])
            .select()
            .single();

        if (error) throw error;

        groups.unshift({
            id: data.id,
            name: data.name,
            description: data.description || "",
            games: []
        });

        updateDashboard();

        document.getElementById("groupName").value = "";
        document.getElementById("groupDescription").value = "";

        bootstrap.Modal.getOrCreateInstance(
            document.getElementById("groupModal")
        ).hide();

        alert("Group created successfully!");

    } catch (error) {
        console.error(error);
        alert("Group creation failed: " + error.message);
    }
}


// =====================================
// DISPLAY GROUPS
// =====================================

function renderGroups() {

    const container =
        document.getElementById("groupsList");

    container.innerHTML = "";

    groups.forEach(group => {

        container.innerHTML += `
            <div class="col-md-6 col-lg-4">

                <div class="group-card">

                    <div class="group-icon">
                        <i class="bi bi-people-fill"></i>
                    </div>

                    <h5>${escapeHTML(group.name)}</h5>

                    <p>
                        ${escapeHTML(
                            group.description || "Gaming Community"
                        )}
                    </p>

                    <div class="d-flex justify-content-between mb-3">
                        <small>${group.games.length} Games</small>
                        <small>Group</small>
                    </div>

                    <button class="btn btn-primary w-100"
                        onclick="openGroup(${group.id})">
                        View Group
                    </button>

                    <button class="btn btn-sm btn-outline-danger w-100 mt-2"
                        onclick="deleteGroup(${group.id})">
                        Delete Group
                    </button>

                </div>

            </div>
        `;

    });
}


// =====================================
// OPEN GROUP
// =====================================

function openGroup(id) {

    selectedGroupId = id;

    const group = groups.find(g => g.id === id);

    if (!group) return;

    document.getElementById("selectedGroupName").innerText =
        group.name;

    renderGames();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("gamesModal")
    ).show();
}


// =====================================
// DISPLAY GAMES
// =====================================

function renderGames() {

    const group =
        groups.find(g => g.id === selectedGroupId);

    if (!group) return;

    const container =
        document.getElementById("gamesList");

    container.innerHTML = "";

    if (!group.games.length) {
        container.innerHTML =
            "<p class='text-muted'>No games added yet.</p>";
    }

    group.games.forEach(game => {

        container.innerHTML += `
            <div class="game-item">

                <div class="d-flex justify-content-between align-items-center">

                    <div>

                        <h6>${escapeHTML(game.name)}</h6>

                        <small class="text-muted">
                            ${escapeHTML(game.date || "Date not set")}
                            ·
                            ${escapeHTML(game.location || "Location not set")}
                            
 




                        </small>

                        <p class="mb-0 mt-2 small">
                            ${game.players.length} Players
                        </p>

                        <div class="mb-0 mt-2 small">
                        <label class="form-label">Points</label>
                        <input
                            type="number"
                            class="form-control"
                            id="points-${game.id}"
                            min="0"
                            step="1"
                            value="${Number(game.points) || 0}"
                           >
                           </div>

                            <button
                            class="btn btn-success w-100"
                            id="save-points-${game.id}"
                            onclick="updateGamePoints(${game.id})">
                            Save
                            </button>

                 

                    </div>

                    <button class="btn btn-sm btn-outline-primary"
                        onclick="openPlayers(${game.id})">

                        Players
                        <i class="bi bi-arrow-right"></i>

                    </button>
                    
                       
                  

                </div>

            </div>
        `;

    });
}


// =====================================
// SHOW ADD GAME MODAL
// =====================================

function showAddGame() {

    document.getElementById("gameName").value = "";
    document.getElementById("gameDate").value = "";
    document.getElementById("gameLocation").value = "";
    document.getElementById("gamePoints").value = "";


    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("gameModal")
    ).show();
}


// =====================================
// CREATE GAME IN SUPABASE
// =====================================

async function createGame() {

    const name = document.getElementById("gameName").value.trim();
    const date = document.getElementById("gameDate").value;
    const location = document.getElementById("gameLocation").value.trim();
    const points = Number(document.getElementById("gamePoints").value);

    if (!name) {
        alert("Please enter game name");
        return;
    }

    if (!Number.isInteger(points) || points < 0) {
        alert("Enter valid game points");
        return;
    }

    try {

        const { data, error } = await db
            .from("games")
            .insert([{
                group_id: selectedGroupId,
                name,
                date: date || null,
                location,
                points
            }])
            .select()
            .single();

        if (error) throw error;

        const group = groups.find(g => g.id === selectedGroupId);

        group.games.push({
            id: data.id,
            name: data.name,
            date: data.date || "",
            location: data.location || "",
            points: data.points,
            players: []
        });

        updateDashboard();
        renderGames();

        bootstrap.Modal.getOrCreateInstance(
            document.getElementById("gameModal")
        ).hide();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// OPEN PLAYERS
// =====================================

function openPlayers(gameId) {

    selectedGameId = gameId;

    const group =
        groups.find(g => g.id === selectedGroupId);

    if (!group) return;

    const game =
        group.games.find(g => g.id === gameId);

    if (!game) return;

    document.getElementById("selectedGameName").innerText =
        game.name;

    renderPlayers();

    bootstrap.Modal.getOrCreateInstance(
        document.getElementById("playersModal")
    ).show();
}


// =====================================
// ADD PLAYER TO SUPABASE
// =====================================

async function addPlayer() {

    const name =
        document.getElementById("playerName").value.trim();

    if (!name) {
        alert("Please enter player name");
        return;
    }

    try {

        const { data, error } = await db
            .from("players")
            .insert([{
                game_id: selectedGameId,
                name: name
            }])
            .select()
            .single();

        if (error) throw error;

        const group =
            groups.find(g => g.id === selectedGroupId);

        const game =
            group.games.find(g => g.id === selectedGameId);

        game.players.push({
            id: data.id,
            name: data.name
        });

        document.getElementById("playerName").value = "";

        updateDashboard();
        renderPlayers();

        console.log("Player added successfully");

    } catch (error) {
        console.error(error);
        alert("Player addition failed: " + error.message);
    }
}


// =====================================
// DISPLAY PLAYERS
// =====================================

function renderPlayers() {

    const group =
        groups.find(g => g.id === selectedGroupId);

    if (!group) return;

    const game =
        group.games.find(g => g.id === selectedGameId);

    if (!game) return;

    const container =
        document.getElementById("playersList");

    container.innerHTML = "";

    if (!game.players.length) {
        container.innerHTML =
            "<p class='text-muted'>No players added.</p>";
    }

    game.players.forEach(player => {

        container.innerHTML += `
            <div class="player-item">

                <div>

                    <span class="player-avatar">
                        ${escapeHTML(
                            player.name.charAt(0).toUpperCase()
                        )}
                    </span>

                    ${escapeHTML(player.name)}

                </div>

                <button class="btn btn-sm btn-outline-danger"
                    onclick="deletePlayer(${player.id})">

                    <i class="bi bi-trash"></i>

                </button>

            </div>
        `;

    });
}


// =====================================
// DELETE PLAYER FROM SUPABASE
// =====================================

async function deletePlayer(id) {

    if (!confirm("Delete this player?")) return;

    try {

        const { error } = await db
            .from("players")
            .delete()
            .eq("id", id);

        if (error) throw error;

        const group =
            groups.find(g => g.id === selectedGroupId);

        const game =
            group.games.find(g => g.id === selectedGameId);

        game.players =
            game.players.filter(p => p.id !== id);

        updateDashboard();
        renderPlayers();

    } catch (error) {
        console.error(error);
        alert("Player deletion failed: " + error.message);
    }
}


// =====================================
// DELETE GROUP FROM SUPABASE
// =====================================

async function deleteGroup(id) {

    if (!confirm(
        "Delete this group and all its games and players?"
    )) return;

    try {

        const { error } = await db
            .from("groups")
            .delete()
            .eq("id", id);

        if (error) throw error;

        groups = groups.filter(g => g.id !== id);

        updateDashboard();

        if (selectedGroupId === id) {
            selectedGroupId = null;
            selectedGameId = null;
        }

        alert("Group and related data deleted successfully!");

    } catch (error) {
        console.error(error);
        alert("Group deletion failed: " + error.message);
    }
}


// =====================================
// HTML SECURITY
// =====================================

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}

async function updateGamePoints(gameId) {
    const input = document.getElementById(`points-${gameId}`);
    const button = document.getElementById(`save-points-${gameId}`);

    const points = Number(input.value);

    if (!Number.isInteger(points) || points < 0) {
        alert("Please enter valid points.");
        return;
    }

    button.disabled = true;
    button.textContent = "Saving...";

    const { error } = await db
        .from("games")
        .update({ points: points })
        .eq("id", gameId);

    button.disabled = false;
    button.textContent = "Save";

    if (error) {
        console.error(error);
        alert("Failed to save points: " + error.message);
        return;
    }

    alert("Points updated successfully!");

    await loadGroups();
}


function displayWinners(groups) {

    const gameResults = {};

    groups.forEach(group => {

        (group.games || []).forEach(game => {

            const gameName = (game.name || "").trim();

            if (!gameName) return;

            const key = gameName.toLowerCase();

            if (!gameResults[key]) {
                gameResults[key] = {
                    name: gameName,
                    scores: []
                };
            }

            gameResults[key].scores.push({
                groupName: group.name,
                points: Number(game.points) || 0
            });

        });

    });

    let html = "";

    Object.values(gameResults).forEach(game => {

        const highestPoints = Math.max(
            ...game.scores.map(s => s.points)
        );

        const winners = game.scores.filter(
            s => s.points === highestPoints
        );

       
html += `
    <div class="winner-card">

        <div class="winner-trophy">🏆</div>

        <h5>${escapeHTML(game.name)}</h5>

        ${winners.map(winner => `
            <div class="winner-item ${winners.length > 1 ? 'joint-winner' : ''}">

                <strong>🥇 ${escapeHTML(winner.groupName)}</strong>

                <span class="winner-points">
                    ${winner.points} Points
                </span>

                <div>
                    <span class="winner-label">
                        ${winners.length > 1
                            ? '⭐ JOINT WINNER'
                            : '🏆 WINNER'}
                    </span>
                </div>

            </div>
        `).join("")}

    </div>


        `;
    });

    const container = document.getElementById("winnersContainer");

    if (container) {
        container.innerHTML =
            html || "<p class='text-muted'>No game results available.</p>";
    }
}

// =====================================
// APPLICATION START
// =====================================

loadGroups();


