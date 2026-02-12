/**
 * main.js
 * Core game loop and initialization for Neon Roguelite Breaker
 */

// --- Game State ---
const state = {
    isRunning: false,
    isPaused: false,
    score: 0,
    wave: 1,
    hp: 3,
    lastTime: 0,
    width: 800,
    height: 1000,
    entities: {
        paddle: null,
        ball: null,
        blocks: [],
        particles: []
    }
};

// --- DOM Elements ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Input Handling ---
const input = {
    x: 0,
    isDown: false
};

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    input.x = (e.clientX - rect.left) * scaleX;
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault(); // Prevent scrolling
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    input.x = (e.touches[0].clientX - rect.left) * scaleX;
}, { passive: false });

// --- Entities ---

// --- Entities ---

class Paddle {
    constructor() {
        this.width = 150; 
        this.height = 20;
        this.x = state.width / 2 - this.width / 2;
        this.y = state.height - 100;
        this.color = '#00f3ff';
    }

    update() {
        const targetX = input.x - this.width / 2;
        this.x += (targetX - this.x) * 0.2;

        if (this.x < 0) this.x = 0;
        if (this.x + this.width > state.width) this.x = state.width - this.width;
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0; 
    }
}

class Block {
    constructor(x, y, width, height, type) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type || 1; 
        this.hp = this.type;
        this.maxHp = this.type;
        this.active = true;
        
        const colors = {
            1: '#00f3ff', // Cyan
            2: '#bc13fe', // Purple
            3: '#ffe600',  // Yellow
            4: '#ff003c'   // Red (Giant/Boss)
        };
        this.color = colors[this.type] || '#fff';
    }

    draw(ctx) {
        if (!this.active) return;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fillRect(this.x + 1, this.y + 1, this.width - 2, this.height - 2);
        ctx.shadowBlur = 0;

        if (this.hp > 1) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.fillRect(this.x + 5, this.y + 5, this.width - 10, this.height - 10);
        }
    }
}

class Item {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 20;
        this.speed = 3;
        
        // Weighted Random Generation
        // M (Multi): 40%, Others: 15% each (P, E, G, W)
        const rand = Math.random();
        if (rand < 0.40) {
            this.type = 'M'; // Multiball (Split) - Most common
        } else if (rand < 0.55) {
            this.type = 'P'; // Pierce
        } else if (rand < 0.70) {
            this.type = 'E'; // Explode
        } else if (rand < 0.85) {
            this.type = 'G'; // Giant
        } else {
            this.type = 'W'; // Wide
        }
        
        this.active = true;
    }

    update() {
        this.y += this.speed;
    }

    draw(ctx) {
        ctx.fillStyle = '#ffebd4';
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 10, 0, Math.PI*2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#000';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.type, this.x, this.y);
    }
}

class Particle {
    constructor(x, y, color, speed) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 3 + 2;
        const s = speed || 8;
        this.speedX = (Math.random() - 0.5) * s;
        this.speedY = (Math.random() - 0.5) * s;
        this.color = color;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= this.decay;
        this.size *= 0.95;
    }

    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Ball {
    constructor() {
        this.radius = 8;
        this.x = state.width / 2;
        this.y = state.height - 150;
        this.dx = 4;
        this.dy = -4; 
        this.baseSpeed = 8;
        this.speed = this.baseSpeed;
        this.active = false;
        this.color = '#ffffff';
        this.damage = 1;
        
        // Power-up flags
        this.pierce = false;
        this.explosive = false;
    }

    reset() {
        if (!state.entities.paddle) return; 
        this.x = state.entities.paddle.x + state.entities.paddle.width / 2;
        this.y = state.entities.paddle.y - this.radius - 2;
        this.dx = (Math.random() - 0.5) * 6;
        this.dy = -this.speed;
        this.active = false;
        this.pierce = false;
        this.explosive = false;
        this.radius = 8;
        this.color = '#ffffff';
    }

    update() {
        if (!this.active) {
            const paddle = state.entities.paddle;
            this.x = paddle.x + paddle.width / 2;
            this.y = paddle.y - this.radius - 5;
            return;
        }

        this.x += this.dx;
        this.y += this.dy;

        // Wall Collisions
        if (this.x - this.radius < 0) {
            this.x = this.radius;
            this.dx *= -1;
        }
        if (this.x + this.radius > state.width) {
            this.x = state.width - this.radius;
            this.dx *= -1;
        }
        if (this.y - this.radius < 0) {
            this.y = this.radius;
            this.dy *= -1;
        }

        // Paddle Collision
        const paddle = state.entities.paddle;
        if (
            this.y + this.radius >= paddle.y &&
            this.y - this.radius <= paddle.y + paddle.height &&
            this.x >= paddle.x &&
            this.x <= paddle.x + paddle.width
        ) {
            // Standard Reflection
            const hitPoint = this.x - (paddle.x + paddle.width / 2);
            this.dx = hitPoint * 0.15; 
            
            this.dy = -Math.abs(this.dy);
            
            // Re-normalize speed vector
            let currentSpeed = Math.sqrt(this.dx*this.dx + this.dy*this.dy);
            if (currentSpeed < 0.1 || isNaN(currentSpeed)) {
                this.dx = (Math.random() - 0.5) * 4;
                this.dy = -1;
                currentSpeed = 1;
            }
            this.dx = (this.dx / currentSpeed) * this.speed;
            this.dy = (this.dy / currentSpeed) * this.speed;

            // Enforce minimum vertical angle
            if (Math.abs(this.dy) < this.speed * 0.2) {
                this.dy = -this.speed * 0.2; 
                 const speed2 = Math.sqrt(this.dx*this.dx + this.dy*this.dy);
                 this.dx = (this.dx / speed2) * this.speed;
                 this.dy = (this.dy / speed2) * this.speed;
            }
            
            this.y = paddle.y - this.radius - 2;
            state.shake = 5;
            spawnParticles(this.x, this.y, '#00f3ff', 5);
            Sound.play('paddle');
        }

        // Block Collision
        for (let i = state.entities.blocks.length - 1; i >= 0; i--) {
            const b = state.entities.blocks[i];
            if (!b.active) continue;
            if (
                this.x + this.radius > b.x &&
                this.x - this.radius < b.x + b.width &&
                this.y + this.radius > b.y &&
                this.y - this.radius < b.y + b.height
            ) {
                const overlapX = (this.radius + b.width / 2) - Math.abs(this.x - (b.x + b.width / 2));
                const overlapY = (this.radius + b.height / 2) - Math.abs(this.y - (b.y + b.height / 2));

                if (!this.pierce) {
                    if (overlapX < overlapY) {
                        this.dx *= -1;
                    } else {
                        this.dy *= -1;
                    }
                }

                b.hp -= this.damage;
                state.shake = 2;
                Sound.play('hit');
                
                // Add to Overdrive Gauge
                state.overdrive = Math.min((state.overdrive || 0) + 5, 100);
                updateOverdriveHUD();
                
                // Explosive Logic
                if (this.explosive) {
                    triggerExplosion(b.x + b.width/2, b.y + b.height/2);
                }

                if (b.hp <= 0) {
                    destroyBlock(i);
                } else {
                    spawnParticles(this.x, this.y, '#fff', 3);
                }
                
                if (!this.pierce) break; 
            }
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.explosive ? '#ff4d00' : (this.pierce ? '#00ff00' : this.color);
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.closePath();
        ctx.shadowBlur = 0;
    }
}

// --- Utils ---

function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        state.entities.particles.push(new Particle(x, y, color));
    }
}

// --- Audio System ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const Sound = {
    play(type) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        const now = audioCtx.currentTime;
        
        switch (type) {
            case 'hit': // Block hit (high blip)
                osc.type = 'sine';
                osc.frequency.setValueAtTime(800, now);
                osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.linearRampToValueAtTime(0, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
                
            case 'paddle': // Paddle hit (lower thud)
                osc.type = 'square';
                osc.frequency.setValueAtTime(200, now);
                osc.frequency.exponentialRampToValueAtTime(50, now + 0.1);
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.linearRampToValueAtTime(0, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
                break;
                
            case 'item': // Item get (powerup chime)
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.linearRampToValueAtTime(1200, now + 0.1);
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.linearRampToValueAtTime(0, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
                
            case 'explosion': // Noise
                // Noise buffer logic is complex, simpler approximation
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(100, now);
                osc.frequency.linearRampToValueAtTime(10, now + 0.3);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.linearRampToValueAtTime(0, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
                break;
        }
    }
};

function spawnWave(waveNum) {
    state.entities.blocks = [];
    
    // Grid Setup: Smaller Blocks (approx 25% of original size -> 4x density?)
    // Original was 8 cols (~90px). 
    // New target: 1x1 square. Let's go for ~30px size. 800/25 = 32px.
    const cols = 25; 
    const padding = 5; // Reduced padding
    const blockWidth = (state.width - (cols + 1) * padding) / cols;
    const blockHeight = blockWidth; // SQUARE 1x1
    const startY = 80;
    
    // Denser rows
    const rows = 10 + Math.floor(waveNum); 
    
    // Grid Occupancy Map (false = empty)
    const grid = Array(rows).fill().map(() => Array(cols).fill(false));

    // Helper to check availability
    const canPlace = (r, c, w, h) => {
        if (r + h > rows || c + w > cols) return false;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (grid[r + y][c + x]) return false;
            }
        }
        return true;
    };

    // Helper to mark grid
    const place = (r, c, w, h) => {
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                grid[r + y][c + x] = true;
            }
        }
    };

    // 1. Try spawning Giant Blocks (Multiples of 1x1)
    if (waveNum >= 2) {
        // Boss 4x4 (Really big now, 4 units)
        // Or should we scale up giants to be same physical size? 
        // 4 units of 30px = 120px. Old 4 units of 90px = 360px.
        // Let's make "Giant" blocks larger in UNIT count to feel big.
        // 4x4 units is good standard "Big Block".
        
        let attempts = 10;
        while(attempts-- > 0) {
             let r = Math.floor(Math.random() * (rows - 4));
             let c = Math.floor(Math.random() * (cols - 4));
             if (canPlace(r, c, 4, 4)) {
                 place(r, c, 4, 4);
                 state.entities.blocks.push(new Block(
                     padding + c * (blockWidth + padding),
                     startY + r * (blockHeight + padding),
                     blockWidth * 4 + padding * 3,
                     blockHeight * 4 + padding * 3,
                     4 // Red / Boss
                 ));
             }
        }
    }

    // 2. Try spawning Medium Blocks (2x2)
    for (let i=0; i<20; i++) { // Random attempts instead of full scan for variety
         let r = Math.floor(Math.random() * (rows - 2));
         let c = Math.floor(Math.random() * (cols - 2));
         if (canPlace(r, c, 2, 2)) {
            place(r, c, 2, 2);
            state.entities.blocks.push(new Block(
                padding + c * (blockWidth + padding),
                startY + r * (blockHeight + padding),
                blockWidth * 2 + padding,
                blockHeight * 2 + padding,
                3 // Yellow/Hard
            ));
        }
    }

    // 3. Fill Rest with 1x1
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c]) continue;
            // Skip chance (higher density for invader feel)
            if (Math.random() > 0.6) continue;
            
            let hp = 1;
            // Gradient HP
            if (r < rows * 0.3) hp = 2; // Top rows harder
            
            state.entities.blocks.push(new Block(
                padding + c * (blockWidth + padding),
                startY + r * (blockHeight + padding),
                blockWidth,
                blockHeight,
                hp
            ));
        }
    }
}

// --- Upgrade System ---

const upgrades = [
    {
        id: 'wider_paddle',
        name: 'WIDER PADDLE',
        desc: 'Increases paddle width by 20%.',
        rarity: 1,
        apply: (state) => {
            state.entities.paddle.width *= 1.2;
        }
    },
    {
        id: 'multiball',
        name: 'MULTIBALL',
        desc: 'Spawns an extra ball.',
        rarity: 2,
        apply: (state) => {
            const paddle = state.entities.paddle;
            const newBall = new Ball();
            newBall.x = paddle.x + paddle.width / 2;
            newBall.y = paddle.y - 20;
            newBall.dx = (Math.random() - 0.5) * 4;
            newBall.dy = -newBall.speed;
            newBall.active = true;
            state.entities.extraBalls = state.entities.extraBalls || [];
            
            // Note: Current update() loop expects single ball state.entities.ball
            // We need to refactor to support multiple balls.
            // For this quick iteration, let's cheat and say "Multiball" just adds a ball to an array
            // and we check that array in update().
            state.entities.balls.push(newBall);
        }
    },
    {
        id: 'damage_up',
        name: 'POWER BALL',
        desc: 'Ball deals +1 damage to blocks.',
        rarity: 1,
        apply: (state) => {
            // Apply to all current and future balls
            // We'll store a global modifier
            state.modifiers = state.modifiers || { damage: 0 };
            state.modifiers.damage += 1;
            state.entities.balls.forEach(b => b.damage += 1);
        }
    },
    {
        id: 'safety_net',
        name: 'SHIELD',
        desc: 'Restores 1 HP.',
        rarity: 1,
        apply: (state) => {
            state.hp++;
            updateHUD();
        }
    }
];

function showUpgradeScreen() {
    state.isPaused = true;
    screens.upgrade.classList.remove('hidden');
    screens.upgrade.classList.add('active');

    const container = document.getElementById('upgrade-container');
    container.innerHTML = '';

    // Pick 3 random upgrades
    for (let i = 0; i < 3; i++) {
        const upgrade = upgrades[Math.floor(Math.random() * upgrades.length)];
        
        const card = document.createElement('div');
        card.className = 'upgrade-card';
        card.innerHTML = `
            <h3>${upgrade.name}</h3>
            <p>${upgrade.desc}</p>
        `;
        
        card.addEventListener('click', () => {
            selectUpgrade(upgrade);
        });
        
        container.appendChild(card);
    }
}

function selectUpgrade(upgrade) {
    // Apply effect
    upgrade.apply(state);
    
    // Ensure all balls have updated damage if needed refactor
    if (state.modifiers && state.modifiers.damage) {
       state.entities.balls.forEach(b => b.damage = 1 + state.modifiers.damage);
    }

    // Hide screen and advance
    screens.upgrade.classList.add('hidden');
    screens.upgrade.classList.remove('active');
    state.isPaused = false;
    
    nextWave();
}

// --- Refactored Ball Management ---
// Need to change how balls are stored to support MultiBall.
// Swapping state.entities.ball (single) to state.entities.balls (array)

// --- Helper Functions for collision ---

function triggerExplosion(x, y) {
    state.shake = 20;
    Sound.play('explosion');
    spawnParticles(x, y, '#ff4d00', 30);
    // Destroy neighboring blocks
    const range = 100;
    for (let i = state.entities.blocks.length - 1; i >= 0; i--) {
        const b = state.entities.blocks[i];
        if (!b.active) continue;
        const dist = Math.sqrt((b.x - x)**2 + (b.y - y)**2);
        if (dist < range) {
            destroyBlock(i);
        }
    }
}

function destroyBlock(index) {
    if (index >= state.entities.blocks.length) return;
    const b = state.entities.blocks[index];
    if (!b.active) return;
    
    // Spawn Item Chance (50%)
    if (Math.random() < 0.5) {
        state.entities.items.push(new Item(b.x + b.width/2, b.y + b.height/2));
    }

    b.active = false; // Soft delete
    state.score += b.maxHp * 100;
    spawnParticles(b.x + b.width/2, b.y + b.height/2, b.color, 10);
    state.shake = 5;
    updateHUD();
    
    // Level clear check moved to update()
}

function update(deltaTime) {
    if (state.isPaused) return;

    // Invader Pressure Logic
    const now = Date.now();
    if (!state.lastDropTime) state.lastDropTime = now;
    
    // Drop every 10 seconds
    if (now - state.lastDropTime > 10000) {
        state.lastDropTime = now;
        state.entities.blocks.forEach(b => {
             if (b.active) b.y += 30;
        });
        state.shake = 5;
    }

    // Check Game Over (Block Invasion)
    const deathY = state.height - 150; // Paddle area
    for (let b of state.entities.blocks) {
        if (b.active && b.y + b.height > deathY) {
            gameOver();
            return;
        }
    }

    // ... (rest of update) ...

    if (state.entities.paddle) state.entities.paddle.update();
    
    // Update Items... (unchanged)

    // ...

    // Cleanup Inactive Blocks
    state.entities.blocks = state.entities.blocks.filter(b => b.active);
    
    if (state.entities.blocks.length === 0 && state.active) {
         levelClear();
    }
    
    // Update Items
    if (state.entities.items) {
        for (let i = state.entities.items.length - 1; i >= 0; i--) {
            const item = state.entities.items[i];
            item.update();
            
            // Paddle Collection
            const p = state.entities.paddle;
            if (
                item.x > p.x && item.x < p.x + p.width &&
                item.y > p.y && item.y < p.y + p.height
            ) {
                applyItemEffect(item.type);
                state.entities.items.splice(i, 1);
                continue;
            }

            if (item.y > state.height) {
                state.entities.items.splice(i, 1);
            }
        }
    }

    // Update all balls
    let activeBalls = 0;
    if (state.entities.balls) {
        for (let i = state.entities.balls.length - 1; i >= 0; i--) {
            const b = state.entities.balls[i];
            b.update();
            if (b.y - b.radius > state.height) {
                state.entities.balls.splice(i, 1);
            } else {
                activeBalls++;
            }
        }
    }
    
    // Logic for HP Loss
    if (activeBalls === 0 && state.entities.balls && state.entities.balls.length === 0 && state.active) {
         loseLife();
    }

    // Update Particles
    for (let i = state.entities.particles.length - 1; i >= 0; i--) {
        const p = state.entities.particles[i];
        p.update();
        if (p.life <= 0) {
            state.entities.particles.splice(i, 1);
        }
    }
    
    // Launch ball on click
    if (state.entities.balls.length === 0 && !state.gameOverFlag) {
       resetBall();
    } else {
        // Check for launch
        const pendingBall = state.entities.balls.find(b => !b.active);
        if (pendingBall && (input.isDown || isMouseDown)) {
            pendingBall.active = true;
            state.active = true;
        }
    }
}

function render() {
    // Clear Screen with trail effect
    ctx.fillStyle = 'rgba(5, 5, 16, 0.3)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid(); 

    if (state.entities.paddle) state.entities.paddle.draw(ctx);
    
    // Draw Balls
    if (state.entities.balls) {
        state.entities.balls.forEach(b => b.draw(ctx));
    }

    // Draw Items
    if (state.entities.items) {
        state.entities.items.forEach(i => i.draw(ctx));
    }
    
    // Draw Blocks
    state.entities.blocks.forEach(b => b.draw(ctx));
    
    // Draw Particles
    state.entities.particles.forEach(p => p.draw(ctx));
}

// --- Helper updates ---
function resetBall() {
    const b = new Ball();
    b.reset();
    
    // Apply modifiers
     if (state.modifiers && state.modifiers.damage) {
       b.damage = 1 + state.modifiers.damage;
    }
    
    state.entities.balls = [b];
    state.active = false;
}

function loseLife() {
    if (state.hp > 0) {
        state.hp--;
        updateHUD();
        if (state.hp <= 0) {
             gameOver();
        } else {
            resetBall();
        }
    }
}

// Update initGame to use array
// --- Item Effects ---
function applyItemEffect(type) {
    Sound.play('item');
    const paddle = state.entities.paddle;
    const balls = state.entities.balls;

    switch(type) {
        case 'P': // Power/Pierce
            balls.forEach(b => {
                b.pierce = true;
                b.color = '#00ff00';
            });
            createFloatingText(paddle.x, paddle.y, 'PIERCE!');
            break;
        case 'E': // Explode
            balls.forEach(b => {
                b.explosive = true;
                b.color = '#ff4d00';
            });
            createFloatingText(paddle.x, paddle.y, 'EXPLOSIVE!');
            break;
        case 'G': // Giant
            balls.forEach(b => {
                b.radius = 20;
                b.damage = 5;
            });
            createFloatingText(paddle.x, paddle.y, 'GIANT!');
            break;
        case 'M': // Multiball
            const baseBall = balls[0] || new Ball();
            for(let i=0; i<2; i++) {
                const nb = new Ball();
                nb.x = baseBall.x;
                nb.y = baseBall.y;
                nb.dx = (Math.random() - 0.5) * 8;
                nb.dy = -nb.speed;
                nb.active = true;
                nb.pierce = baseBall.pierce;
                nb.explosive = baseBall.explosive;
                balls.push(nb);
            }
            createFloatingText(paddle.x, paddle.y, 'X3 FLIGHT!');
            break;
        case 'W': // Wide
            paddle.width = Math.min(paddle.width + 40, 300);
            createFloatingText(paddle.x, paddle.y, 'WIDE!');
            break;
    }
}

function createFloatingText(x, y, text) {
    // Simple particle that draws text? Or just DOM overlay?
    // Let's use particles array but with text mode or just standard particle
    // Simplifying: Just standard particles for now for feedback.
    spawnParticles(x, y + 20, '#fff', 10);
}

function initGame() {
    state.entities = {
        paddle: new Paddle(),
        balls: [],
        blocks: [],
        particles: [],
        items: []
    };
    state.modifiers = { damage: 0 };
    state.active = false;
    state.gameOverFlag = false;
    
    input.x = state.width / 2;
    
    resetBall();
    spawnWave(1);
}

function levelClear() {
    state.active = false;
    state.entities.balls.forEach(b => b.active = false);
    showUpgradeScreen();
}

function nextWave() {
    state.wave++;
    updateHUD();
    spawnWave(state.wave);
    
    // Reset ball position for new wave? Or keep playing?
    // Usually standard to reset to paddle for a breath.
    resetBall();
}

function gameOver() {
    state.isRunning = false;
    state.gameOverFlag = true;
    screens.gameOver.classList.remove('hidden');
    screens.gameOver.classList.add('active');
    document.getElementById('final-score').textContent = `SCORE: ${state.score}`;
}

// Resizing logic kept same...
function resize() {
    const container = document.getElementById('game-container');
    // canvas.width/height set to internal resolution 800x1000
    canvas.width = state.width;
    canvas.height = state.height;
}
window.addEventListener('resize', resize);
resize();

// --- Game Loop ---

function gameLoop(timestamp) {
    if (!state.isRunning) return;

    // Calculate delta time if needed for smooth movement
    const deltaTime = timestamp - state.lastTime;
    state.lastTime = timestamp;

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);
}


// Grid drawing from previous step... (Assuming it persists or needs re-adding if I wiped it. 
// Note: REPLACE_FILE_CONTENT replaces a chunk. I need to make sure I don't delete helper functions if I selected them.)

function drawGrid() {
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    const offset = (Date.now() / 50) % gridSize;

    // Vertical lines
    for (let x = 0; x <= state.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, state.height);
        ctx.stroke();
    }
    
    // Horizontal lines (moving down)
    for (let y = offset; y <= state.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(state.width, y);
        ctx.stroke();
    }
}

// --- Event Listeners and input helpers ---
let isMouseDown = false;
canvas.addEventListener('mousedown', () => isMouseDown = true);
canvas.addEventListener('mouseup', () => isMouseDown = false);
canvas.addEventListener('touchstart', () => isMouseDown = true);
canvas.addEventListener('touchend', () => isMouseDown = false);



// Right Click for Overdrive
canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (state.overdrive >= 100) {
        activateOverdrive();
    }
});

function activateOverdrive() {
    state.overdrive = 0;
    updateOverdriveHUD();
    
    // Effect: Slow Motion for 5 seconds
    // We achieve this by reducing deltaTime or damping updates?
    // Let's use a `timeScale` modifier in state.
    state.timeScale = 0.2;
    setTimeout(() => {
        state.timeScale = 1.0;
    }, 3000); // 3 seconds true time
    
    state.shake = 20;
    // Visual Flash
    const flash = document.createElement('div');
    flash.style.position = 'absolute';
    flash.style.top = '0'; flash.style.left = '0';
    flash.style.width = '100%'; flash.style.height = '100%';
    flash.style.background = 'white';
    flash.style.opacity = '0.5';
    flash.style.pointerEvents = 'none';
    flash.style.transition = 'opacity 0.5s';
    document.body.appendChild(flash);
    requestAnimationFrame(() => flash.style.opacity = '0');
    setTimeout(() => flash.remove(), 500);
}

const screens = {
    start: document.getElementById('start-screen'),
    gameOver: document.getElementById('game-over-screen'),
    upgrade: document.getElementById('upgrade-screen')
};

const hud = {
    wave: document.getElementById('wave-display'),
    score: document.getElementById('score-display'),
    hp: document.getElementById('hp-display')
};

// Create Overdrive Display dynamically
const odEl = document.createElement('div');
odEl.id = 'overdrive-display';
odEl.style.color = '#ff00c1';
odEl.style.fontWeight = 'bold';
odEl.style.marginTop = '10px';
document.getElementById('hud').appendChild(odEl);
hud.overdrive = odEl;

function updateOverdriveHUD() {
    if (hud.overdrive) {
        hud.overdrive.textContent = `OD: ${state.overdrive || 0}%`;
    }
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

function startGame() {
    state.isRunning = true;
    state.isPaused = false;
    state.score = 0;
    state.wave = 1;
    state.hp = 3;
    state.lastTime = performance.now();
    state.hitstop = 0;
    state.overdrive = 0;
    state.timeScale = 1.0;

    initGame(); // Create entities

    // Hide all screens
    Object.values(screens).forEach(s => s.classList.add('hidden'));
    Object.values(screens).forEach(s => s.classList.remove('active'));

    updateHUD();
    updateOverdriveHUD();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    state.isRunning = false;
    screens.gameOver.classList.remove('hidden');
    screens.gameOver.classList.add('active');
    document.getElementById('final-score').textContent = `SCORE: ${state.score}`;
}

function updateHUD() {
    hud.wave.textContent = state.wave;
    hud.score.textContent = state.score;
    hud.hp.textContent = state.hp;
    updateOverdriveHUD();
}

// Initial Render
requestAnimationFrame(() => {
    resize();
    render();
});
