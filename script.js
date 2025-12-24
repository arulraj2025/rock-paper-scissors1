// ===== GAME STATE MANAGEMENT =====
class GameManager {
    constructor() {
        this.gameId = null;
        this.playerId = null;
        this.playerName = '';
        this.playerNumber = null; // 1 or 2
        this.gameData = null;
        this.checkInterval = null;
        this.pollingActive = false;
        this.currentRound = 1;
        this.scores = { player1: 0, player2: 0 };
        
        this.init();
    }
    
    init() {
        // Generate or load player ID
        this.playerId = localStorage.getItem('rps_player_id');
        if (!this.playerId) {
            this.playerId = 'P' + Math.random().toString(36).substr(2, 6).toUpperCase();
            localStorage.setItem('rps_player_id', this.playerId);
        }
        
        // Update display
        document.getElementById('playerId').textContent = this.playerId;
        document.getElementById('createPlayerId').textContent = this.playerId;
        document.getElementById('joinPlayerId').textContent = this.playerId;
        
        // Check for game in URL
        this.checkUrlForGame();
        
        // Load recent games
        this.loadRecentGames();
        
        // Setup event listeners
        this.setupEventListeners();
        
        console.log('Game Manager initialized. Player ID:', this.playerId);
    }
    
    setupEventListeners() {
        // Auto-save player name
        document.getElementById('playerName').addEventListener('input', (e) => {
            this.playerName = e.target.value;
            localStorage.setItem('rps_player_name', this.playerName);
        });
        
        document.getElementById('joinPlayerName').addEventListener('input', (e) => {
            this.playerName = e.target.value;
            localStorage.setItem('rps_player_name', this.playerName);
        });
        
        // Load saved name
        const savedName = localStorage.getItem('rps_player_name');
        if (savedName) {
            this.playerName = savedName;
            document.getElementById('playerName').value = savedName;
            document.getElementById('joinPlayerName').value = savedName;
        } else {
            this.playerName = 'Player';
        }
    }
    
    // ===== SCREEN NAVIGATION =====
    showScreen(screenId) {
        // Hide all screens
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        
        // Show requested screen
        const screen = document.getElementById(screenId);
        if (screen) {
            screen.classList.add('active');
            
            // Special handling for each screen
            switch(screenId) {
                case 'homeScreen':
                    this.stopPolling();
                    break;
                case 'gameScreen':
                    this.startPolling();
                    this.updateGameDisplay();
                    break;
            }
        }
    }
    
    // ===== GAME CREATION =====
    createGame() {
        const playerName = document.getElementById('playerName').value.trim() || 'Player 1';
        const rounds = parseInt(document.getElementById('roundsSelect').value);
        
        // Generate game ID
        const gameId = 'GAME_' + Math.random().toString(36).substr(2, 6).toUpperCase();
        
        // Create game data
        this.gameData = {
            id: gameId,
            player1: {
                id: this.playerId,
                name: playerName,
                choice: null,
                ready: false
            },
            player2: null,
            status: 'waiting', // waiting, active, completed
            rounds: rounds,
            currentRound: 1,
            scores: { player1: 0, player2: 0 },
            createdAt: Date.now(),
            lastUpdated: Date.now(),
            history: []
        };
        
        this.gameId = gameId;
        this.playerNumber = 1;
        
        // Save to localStorage
        this.saveGameData();
        
        // Save to recent games
        this.saveToRecentGames();
        
        // Generate share link
        const gameLink = window.location.origin + window.location.pathname + '?game=' + gameId;
        document.getElementById('gameLink').value = gameLink;
        document.getElementById('createdGameId').textContent = gameId;
        document.getElementById('createdTime').textContent = 'Just now';
        
        // Show success section
        document.getElementById('gameCreated').classList.remove('hidden');
        
        // Show notification
        this.showNotification('Game created successfully!', 'success');
        
        console.log('Game created:', this.gameData);
    }
    
    startCreatedGame() {
        if (!this.gameId) {
            this.showNotification('No game found. Please create a game first.', 'error');
            return;
        }
        
        // Update game display and go to game screen
        document.getElementById('displayGameId').textContent = this.gameId;
        document.getElementById('player1Name').textContent = this.gameData.player1.name;
        document.getElementById('player1Id').textContent = this.gameData.player1.id;
        
        // Generate invite link
        const inviteLink = window.location.origin + window.location.pathname + '?game=' + this.gameId;
        document.getElementById('inviteLink').value = inviteLink;
        
        this.showScreen('gameScreen');
    }
    
    // ===== GAME JOINING =====
    joinGame() {
        let gameId = document.getElementById('gameIdInput').value.trim().toUpperCase();
        const playerName = document.getElementById('joinPlayerName').value.trim() || 'Player 2';
        
        // Check if game ID is provided
        if (!gameId) {
            this.showNotification('Please enter a Game ID', 'error');
            return;
        }
        
        // If game ID doesn't start with GAME_, add it
        if (!gameId.startsWith('GAME_')) {
            gameId = 'GAME_' + gameId;
        }
        
        // Try to load game data
        const gameData = this.loadGameData(gameId);
        
        if (!gameData) {
            this.showNotification('Game not found. Please check the Game ID.', 'error');
            return;
        }
        
        if (gameData.status !== 'waiting') {
            this.showNotification('Game is no longer accepting players.', 'error');
            return;
        }
        
        if (gameData.player1.id === this.playerId) {
            this.showNotification('You cannot join your own game as Player 2.', 'error');
            return;
        }
        
        // Join the game
        this.gameData = gameData;
        this.gameId = gameId;
        this.playerNumber = 2;
        
        this.gameData.player2 = {
            id: this.playerId,
            name: playerName,
            choice: null,
            ready: false
        };
        
        this.gameData.status = 'active';
        this.gameData.lastUpdated = Date.now();
        
        // Save updated game
        this.saveGameData();
        
        // Save to recent games
        this.saveToRecentGames();
        
        // Update display
        document.getElementById('displayGameId').textContent = this.gameId;
        document.getElementById('player2Name').textContent = playerName;
        document.getElementById('player2Id').textContent = this.playerId;
        
        // Show success
        this.showNotification('Successfully joined the game!', 'success');
        this.showScreen('gameScreen');
        
        console.log('Joined game:', this.gameData);
    }
    
    handleJoinKeyPress(event) {
        if (event.key === 'Enter') {
            this.joinGame();
        }
    }
    
    // ===== GAME PLAY =====
    makeChoice(choice) {
        if (!this.gameData || this.gameData.status !== 'active') {
            this.showNotification('Game is not active.', 'error');
            return;
        }
        
        // Check if it's player's turn
        const playerKey = this.playerNumber === 1 ? 'player1' : 'player2';
        const player = this.gameData[playerKey];
        
        if (!player) {
            this.showNotification('Player not found in game.', 'error');
            return;
        }
        
        if (player.choice) {
            this.showNotification('You have already made your choice.', 'info');
            return;
        }
        
        // Record choice
        player.choice = choice;
        player.ready = true;
        this.gameData.lastUpdated = Date.now();
        
        // Update display immediately
        const choiceElement = document.getElementById(playerKey + 'Choice');
        choiceElement.textContent = this.getChoiceEmoji(choice);
        
        const statusElement = document.getElementById(playerKey + 'Status');
        statusElement.textContent = 'Ready!';
        statusElement.style.color = '#28a745';
        
        // Save game data
        this.saveGameData();
        
        // Check if both players have chosen
        this.checkRoundCompletion();
        
        // Show notification
        const choiceNames = {
            'rock': '✊ Rock',
            'paper': '✋ Paper',
            'scissors': '✌️ Scissors'
        };
        this.showNotification(`You chose ${choiceNames[choice]}!`, 'success');
    }
    
    checkRoundCompletion() {
        if (!this.gameData.player1.choice || !this.gameData.player2.choice) {
            return; // Not both players have chosen
        }
        
        // Both players have chosen - determine winner
        const result = this.determineWinner(
            this.gameData.player1.choice,
            this.gameData.player2.choice
        );
        
        // Update scores
        if (result === 'player1') {
            this.gameData.scores.player1++;
        } else if (result === 'player2') {
            this.gameData.scores.player2++;
        }
        
        // Add to history
        this.gameData.history.push({
            round: this.gameData.currentRound,
            player1Choice: this.gameData.player1.choice,
            player2Choice: this.gameData.player2.choice,
            winner: result,
            timestamp: Date.now()
        });
        
        // Check if game is complete
        const maxRounds = this.gameData.rounds;
        const winningScore = Math.ceil(maxRounds / 2);
        
        if (this.gameData.scores.player1 >= winningScore || 
            this.gameData.scores.player2 >= winningScore ||
            this.gameData.currentRound >= maxRounds) {
            
            this.gameData.status = 'completed';
        } else {
            this.gameData.currentRound++;
        }
        
        // Save updated game
        this.gameData.lastUpdated = Date.now();
        this.saveGameData();
        
        // Show results
        this.showResults(result);
    }
    
    determineWinner(p1Choice, p2Choice) {
        if (p1Choice === p2Choice) {
            return 'draw';
        }
        
        const winningCombinations = {
            'rock': 'scissors',
            'scissors': 'paper',
            'paper': 'rock'
        };
        
        if (winningCombinations[p1Choice] === p2Choice) {
            return 'player1';
        } else {
            return 'player2';
        }
    }
    
    showResults(result) {
        // Hide choice area, show result area
        document.getElementById('choiceArea').classList.add('hidden');
        document.getElementById('resultArea').classList.remove('hidden');
        
        // Reveal choices
        document.getElementById('revealedPlayer1Choice').textContent = 
            this.getChoiceEmoji(this.gameData.player1.choice);
        document.getElementById('revealedPlayer2Choice').textContent = 
            this.getChoiceEmoji(this.gameData.player2.choice);
        
        // Update scores
        document.getElementById('player1Score').textContent = this.gameData.scores.player1;
        document.getElementById('player2Score').textContent = this.gameData.scores.player2;
        
        // Update round info
        document.getElementById('currentRound').textContent = this.gameData.currentRound;
        document.getElementById('roundsPlayed').textContent = this.gameData.history.length;
        document.getElementById('bestOfRounds').textContent = this.gameData.rounds;
        
        // Show result message
        let resultText = '';
        let resultTitle = '';
        
        if (result === 'draw') {
            resultText = "It's a Draw!";
            resultTitle = "Round Draw";
        } else if (result === 'player1') {
            if (this.playerNumber === 1) {
                resultText = "You Win This Round! 🎉";
            } else {
                resultText = "Player 1 Wins This Round";
            }
            resultTitle = "Player 1 Wins";
        } else {
            if (this.playerNumber === 2) {
                resultText = "You Win This Round! 🎉";
            } else {
                resultText = "Player 2 Wins This Round";
            }
            resultTitle = "Player 2 Wins";
        }
        
        // Check if game is complete
        const maxRounds = this.gameData.rounds;
        const winningScore = Math.ceil(maxRounds / 2);
        
        if (this.gameData.status === 'completed') {
            let finalWinner = '';
            if (this.gameData.scores.player1 > this.gameData.scores.player2) {
                finalWinner = this.playerNumber === 1 ? 
                    "🎉 You Win the Game! 🎉" : 
                    "Player 1 Wins the Game!";
            } else if (this.gameData.scores.player2 > this.gameData.scores.player1) {
                finalWinner = this.playerNumber === 2 ? 
                    "🎉 You Win the Game! 🎉" : 
                    "Player 2 Wins the Game!";
            } else {
                finalWinner = "Game Ended in a Tie!";
            }
            
            resultText = finalWinner + `<br>Final Score: ${this.gameData.scores.player1} - ${this.gameData.scores.player2}`;
            resultTitle = "Game Over";
        }
        
        document.getElementById('resultText').innerHTML = resultText;
        document.getElementById('resultTitle').textContent = resultTitle;
    }
    
    nextRound() {
        if (!this.gameData || this.gameData.status !== 'active') {
            this.showNotification('Cannot start next round.', 'error');
            return;
        }
        
        // Reset choices for next round
        this.gameData.player1.choice = null;
        this.gameData.player1.ready = false;
        this.gameData.player2.choice = null;
        this.gameData.player2.ready = false;
        this.gameData.lastUpdated = Date.now();
        
        // Save game data
        this.saveGameData();
        
        // Hide result area, show choice area
        document.getElementById('resultArea').classList.add('hidden');
        document.getElementById('choiceArea').classList.remove('hidden');
        
        // Update display
        this.updateGameDisplay();
        
        this.showNotification('Next round started!', 'info');
    }
    
    endGame() {
        if (confirm('Are you sure you want to end this game?')) {
            // Clear game data
            localStorage.removeItem('rps_game_' + this.gameId);
            localStorage.removeItem('current_game_id');
            
            // Reset state
            this.gameId = null;
            this.gameData = null;
            this.playerNumber = null;
            
            // Stop polling
            this.stopPolling();
            
            // Go back to home
            this.showScreen('homeScreen');
            this.showNotification('Game ended.', 'info');
        }
    }
    
    leaveGame() {
        if (confirm('Are you sure you want to leave this game?')) {
            if (this.gameData && this.playerNumber === 1) {
                // If host leaves, delete the game
                localStorage.removeItem('rps_game_' + this.gameId);
            } else if (this.gameData && this.playerNumber === 2) {
                // If player 2 leaves, remove them from game
                this.gameData.player2 = null;
                this.gameData.status = 'waiting';
                this.gameData.lastUpdated = Date.now();
                this.saveGameData();
            }
            
            // Clear current game
            localStorage.removeItem('current_game_id');
            
            // Reset state
            this.gameId = null;
            this.gameData = null;
            this.playerNumber = null;
            
            // Stop polling
            this.stopPolling();
            
            // Go home
            this.showScreen('homeScreen');
            this.showNotification('Left the game.', 'info');
        }
    }
    
    // ===== POLLING & SYNC =====
    startPolling() {
        if (this.pollingActive) return;
        
        this.pollingActive = true;
        this.checkInterval = setInterval(() => {
            this.pollGameState();
        }, 2000); // Check every 2 seconds
        
        console.log('Polling started');
    }
    
    stopPolling() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        this.pollingActive = false;
        console.log('Polling stopped');
    }
    
    pollGameState() {
        if (!this.gameId) return;
        
        const gameData = this.loadGameData(this.gameId);
        if (!gameData) {
            this.showNotification('Game no longer exists.', 'error');
            this.stopPolling();
            this.showScreen('homeScreen');
            return;
        }
        
        // Check if game has been updated
        if (gameData.lastUpdated !== this.gameData?.lastUpdated) {
            this.gameData = gameData;
            this.updateGameDisplay();
            
            // If player joined/left
            if (this.playerNumber === 1 && gameData.player2 && !this.gameData.player2) {
                this.showNotification('Player 2 has joined!', 'success');
            } else if (this.playerNumber === 1 && !gameData.player2 && this.gameData.player2) {
                this.showNotification('Player 2 has left.', 'info');
            }
        }
    }
    
    // ===== DISPLAY UPDATES =====
    updateGameDisplay() {
        if (!this.gameData) return;
        
        const game = this.gameData;
        
        // Update game status
        document.getElementById('gameStatus').textContent = 
            game.status.charAt(0).toUpperCase() + game.status.slice(1);
        
        // Update player info
        if (game.player1) {
            document.getElementById('player1Name').textContent = game.player1.name;
            document.getElementById('player1Id').textContent = game.player1.id;
            
            // Update choice display
            const p1Choice = document.getElementById('player1Choice');
            const p1Status = document.getElementById('player1Status');
            
            if (game.player1.choice) {
                p1Choice.textContent = this.getChoiceEmoji(game.player1.choice);
                p1Status.textContent = 'Ready!';
                p1Status.style.color = '#28a745';
            } else {
                p1Choice.textContent = '❓';
                p1Status.textContent = 'Waiting...';
                p1Status.style.color = '#666';
            }
        }
        
        if (game.player2) {
            document.getElementById('player2Name').textContent = game.player2.name;
            document.getElementById('player2Id').textContent = game.player2.id;
            
            // Update choice display
            const p2Choice = document.getElementById('player2Choice');
            const p2Status = document.getElementById('player2Status');
            
            if (game.player2.choice) {
                p2Choice.textContent = this.getChoiceEmoji(game.player2.choice);
                p2Status.textContent = 'Ready!';
                p2Status.style.color = '#28a745';
            } else {
                p2Choice.textContent = '❓';
                p2Status.textContent = 'Waiting...';
                p2Status.style.color = '#666';
            }
        } else {
            document.getElementById('player2Name').textContent = 'Waiting...';
            document.getElementById('player2Id').textContent = '-';
            document.getElementById('player2Choice').textContent = '❓';
            document.getElementById('player2Status').textContent = 'Not connected';
            document.getElementById('player2Status').style.color = '#666';
        }
        
        // Show/hide appropriate sections
        const waitingArea = document.getElementById('waitingArea');
        const choiceArea = document.getElementById('choiceArea');
        const resultArea = document.getElementById('resultArea');
        
        if (game.status === 'waiting') {
            waitingArea.classList.remove('hidden');
            choiceArea.classList.add('hidden');
            resultArea.classList.add('hidden');
            
            // Update invite link
            if (this.playerNumber === 1) {
                const inviteLink = window.location.origin + window.location.pathname + '?game=' + this.gameId;
                document.getElementById('inviteLink').value = inviteLink;
            }
        } 
        else if (game.status === 'active') {
            waitingArea.classList.add('hidden');
            resultArea.classList.add('hidden');
            
            // Check if current player has already chosen
            const playerKey = this.playerNumber === 1 ? 'player1' : 'player2';
            const hasChosen = game[playerKey]?.choice;
            
            if (hasChosen) {
                // Player has already chosen
                choiceArea.classList.add('hidden');
                document.getElementById('choiceMessage').textContent = 
                    'Waiting for other player...';
            } else {
                // Player needs to choose
                choiceArea.classList.remove('hidden');
                
                // Check if other player has chosen
                const otherPlayerKey = this.playerNumber === 1 ? 'player2' : 'player1';
                const otherPlayerChosen = game[otherPlayerKey]?.choice;
                
                if (otherPlayerChosen) {
                    document.getElementById('choiceMessage').textContent = 
                        'Other player is ready! Your turn...';
                } else {
                    document.getElementById('choiceMessage').textContent = 
                        'Make your choice!';
                }
            }
        }
        
        // Update round info
        document.getElementById('currentRound').textContent = game.currentRound;
        document.getElementById('roundsPlayed').textContent = game.history.length;
        document.getElementById('bestOfRounds').textContent = game.rounds;
        document.getElementById('player1Score').textContent = game.scores.player1;
        document.getElementById('player2Score').textContent = game.scores.player2;
    }
    
    getChoiceEmoji(choice) {
        const emojis = {
            'rock': '✊',
            'paper': '✋',
            'scissors': '✌️'
        };
        return emojis[choice] || '❓';
    }
    
    // ===== URL HANDLING =====
    checkUrlForGame() {
        const urlParams = new URLSearchParams(window.location.search);
        const gameId = urlParams.get('game');
        
        if (gameId) {
            // Try to load the game
            const gameData = this.loadGameData(gameId);
            
            if (gameData) {
                // Check if player is already in this game
                if (gameData.player1.id === this.playerId) {
                    // Player is the host
                    this.gameId = gameId;
                    this.gameData = gameData;
                    this.playerNumber = 1;
                    
                    // Auto-go to game screen
                    this.showScreen('gameScreen');
                    this.showNotification('Welcome back to your game!', 'info');
                } 
                else if (gameData.status === 'waiting') {
                    // Auto-fill game ID in join screen
                    document.getElementById('gameIdInput').value = gameId.replace('GAME_', '');
                    
                    // Auto-go to join screen
                    this.showScreen('joinScreen');
                }
            }
        }
    }
    
    // ===== DATA MANAGEMENT =====
    saveGameData() {
        if (!this.gameData || !this.gameId) return;
        
        this.gameData.lastUpdated = Date.now();
        localStorage.setItem('rps_game_' + this.gameId, JSON.stringify(this.gameData));
        localStorage.setItem('current_game_id', this.gameId);
    }
    
    loadGameData(gameId) {
        try {
            const data = localStorage.getItem('rps_game_' + gameId);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('Error loading game data:', error);
            return null;
        }
    }
    
    saveToRecentGames() {
        if (!this.gameId) return;
        
        let recentGames = JSON.parse(localStorage.getItem('rps_recent_games') || '[]');
        
        // Remove if already exists
        recentGames = recentGames.filter(g => g.id !== this.gameId);
        
        // Add to beginning
        recentGames.unshift({
            id: this.gameId,
            name: `Game ${this.gameId.substr(5)}`,
            player1: this.gameData.player1.name,
            status: this.gameData.status,
            timestamp: Date.now()
        });
        
        // Keep only last 5 games
        recentGames = recentGames.slice(0, 5);
        
        localStorage.setItem('rps_recent_games', JSON.stringify(recentGames));
        
        // Update display
        this.loadRecentGames();
    }
    
    loadRecentGames() {
        const recentGames = JSON.parse(localStorage.getItem('rps_recent_games') || '[]');
        const container = document.getElementById('recentGamesList');
        
        if (recentGames.length === 0) {
            container.innerHTML = '<p class="empty-message">No recent games found</p>';
            return;
        }
        
        let html = '<ul>';
        recentGames.forEach(game => {
            const timeAgo = this.getTimeAgo(game.timestamp);
            html += `
                <li class="recent-game-item">
                    <div class="game-info-small">
                        <strong>${game.name}</strong>
                        <span>Host: ${game.player1}</span>
                        <span>Status: ${game.status}</span>
                        <span class="time-ago">${timeAgo}</span>
                    </div>
                    <button onclick="gameManager.joinRecentGame('${game.id}')" class="btn-icon-small">
                        <i class="fas fa-sign-in-alt"></i> Join
                    </button>
                </li>
            `;
        });
        html += '</ul>';
        
        container.innerHTML = html;
    }
    
    joinRecentGame(gameId) {
        document.getElementById('gameIdInput').value = gameId.replace('GAME_', '');
        this.showScreen('joinScreen');
    }
    
    getTimeAgo(timestamp) {
        const seconds = Math.floor((Date.now() - timestamp) / 1000);
        
        if (seconds < 60) return 'just now';
        if (seconds < 3600) return Math.floor(seconds / 60) + ' min ago';
        if (seconds < 86400) return Math.floor(seconds / 3600) + ' hour' + (seconds >= 7200 ? 's' : '') + ' ago';
        return Math.floor(seconds / 86400) + ' day' + (seconds >= 172800 ? 's' : '') + ' ago';
    }
    
    // ===== UTILITY FUNCTIONS =====
    copyGameLink() {
        const linkInput = document.getElementById('gameLink');
        linkInput.select();
        linkInput.setSelectionRange(0, 99999);
        
        try {
            navigator.clipboard.writeText(linkInput.value);
            this.showNotification('Game link copied to clipboard!', 'success');
        } catch (err) {
            document.execCommand('copy');
            this.showNotification('Link copied!', 'success');
        }
    }
    
    copyInviteLink() {
        const linkInput = document.getElementById('inviteLink');
        linkInput.select();
        linkInput.setSelectionRange(0, 99999);
        
        try {
            navigator.clipboard.writeText(linkInput.value);
            this.showNotification('Invite link copied!', 'success');
        } catch (err) {
            document.execCommand('copy');
            this.showNotification('Link copied!', 'success');
        }
    }
    
    copyPlayerId() {
        const playerId = this.playerId;
        
        try {
            navigator.clipboard.writeText(playerId);
            this.showNotification('Player ID copied!', 'success');
        } catch (err) {
            const tempInput = document.createElement('input');
            tempInput.value = playerId;
            document.body.appendChild(tempInput);
            tempInput.select();
            document.execCommand('copy');
            document.body.removeChild(tempInput);
            this.showNotification('Player ID copied!', 'success');
        }
    }
    
    showNotification(message, type = 'info') {
        const container = document.getElementById('notificationContainer');
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icons = {
            'success': 'fas fa-check-circle',
            'error': 'fas fa-exclamation-circle',
            'info': 'fas fa-info-circle'
        };
        
        notification.innerHTML = `
            <i class="${icons[type] || icons.info}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(notification);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }
}

// ===== INITIALIZE GAME MANAGER =====
const gameManager = new GameManager();

// ===== GLOBAL FUNCTIONS (for onclick handlers) =====
function showScreen(screenId) {
    gameManager.showScreen(screenId);
}

function createGame() {
    gameManager.createGame();
}

function startCreatedGame() {
    gameManager.startCreatedGame();
}

function joinGame() {
    gameManager.joinGame();
}

function handleJoinKeyPress(event) {
    gameManager.handleJoinKeyPress(event);
}

function makeChoice(choice) {
    gameManager.makeChoice(choice);
}

function nextRound() {
    gameManager.nextRound();
}

function endGame() {
    gameManager.endGame();
}

function leaveGame() {
    gameManager.leaveGame();
}

function copyGameLink() {
    gameManager.copyGameLink();
}

function copyInviteLink() {
    gameManager.copyInviteLink();
}

function copyPlayerId() {
    gameManager.copyPlayerId();
}

// Add CSS for recent games
const recentGamesStyle = document.createElement('style');
recentGamesStyle.textContent = `
    .recent-game-item {
        background: white;
        padding: 15px;
        margin: 10px 0;
        border-radius: 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border: 2px solid #e9ecef;
    }
    
    .game-info-small {
        flex: 1;
    }
    
    .game-info-small strong {
        display: block;
        color: #667eea;
        margin-bottom: 5px;
    }
    
    .game-info-small span {
        display: block;
        font-size: 0.9em;
        color: #666;
        margin: 3px 0;
    }
    
    .time-ago {
        font-style: italic;
        color: #999;
    }
    
    .recent-game-item button {
        margin-left: 15px;
    }
`;
document.head.appendChild(recentGamesStyle);

