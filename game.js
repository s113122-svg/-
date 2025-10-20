const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Preview Canvas Setup ---
(function drawPreviews() {
    // Road Preview
    const roadCanvas = document.getElementById('scenePreviewRoad');
    const roadCtx = roadCanvas.getContext('2d');
    roadCtx.fillStyle = '#666';
    roadCtx.fillRect(0, 0, 60, 50);
    roadCtx.strokeStyle = 'white';
    roadCtx.lineWidth = 2;
    roadCtx.setLineDash([5, 5]);
    roadCtx.beginPath();
    roadCtx.moveTo(30, 0);
    roadCtx.lineTo(30, 50);
    roadCtx.stroke();

    // Boardwalk Preview
    const boardwalkCanvas = document.getElementById('scenePreviewBoardwalk');
    const boardwalkCtx = boardwalkCanvas.getContext('2d');
    boardwalkCtx.fillStyle = '#8B4513';
    boardwalkCtx.fillRect(0, 0, 60, 50);
    boardwalkCtx.strokeStyle = '#654321';
    boardwalkCtx.lineWidth = 2;
    for (let i = 5; i < 60; i += 10) {
        boardwalkCtx.beginPath();
        boardwalkCtx.moveTo(i, 0);
        boardwalkCtx.lineTo(i, 50);
        boardwalkCtx.stroke();
    }

    // Grass Preview
    const grassCanvas = document.getElementById('scenePreviewGrass');
    const grassCtx = grassCanvas.getContext('2d');
    grassCtx.fillStyle = '#228B22';
    grassCtx.fillRect(0, 0, 60, 50);
    ['#ffc0cb', '#fffacd', '#add8e6'].forEach((color, i) => {
        grassCtx.fillStyle = color;
        grassCtx.beginPath();
        grassCtx.arc(15 + i * 15, 15 + (i%2 * 10), 3, 0, Math.PI * 2);
        grassCtx.fill();
    });
})();

const startMenu = document.getElementById('startMenu');
const gameOverScreen = document.getElementById('gameOverScreen');
const startGameBtn = document.getElementById('startGameBtn');
const restartGameBtn = document.getElementById('restartGameBtn');
const carColorChoices = document.getElementById('carColorChoices');
const sceneChoices = document.getElementById('sceneChoices');
const finalScoreSpan = document.getElementById('finalScore');

// Game dimensions
canvas.width = 500;
canvas.height = 750;

let gameSpeed = 3;
let score = 0;
let gameOver = false;
let animationId;
let frameCount = 0;

let isTurbo = false;
let turboCharge = 100;
let baseGameSpeed = 3;

let userCarColor = 'yellow';
let userScene = 'road';

// --- Game Objects ---
const player = {
    x: canvas.width / 2 - 30,
    y: canvas.height - 70,
    width: 60,
    height: 50,
    speed: 8,
    dx: 0
};

let obstacles = [];
let coins = [];
let particles = [];
let sceneObjects = []; // For flowers/grass tufts
let roadsideObjects = [];
let sceneDecorations = [];

// --- Event Listeners ---
carColorChoices.addEventListener('click', (e) => {
    const choice = e.target.closest('.car-choice');
    if (choice) {
        userCarColor = choice.dataset.value;
        document.querySelectorAll('#carColorChoices .choice-card').forEach(c => c.classList.remove('selected'));
        choice.classList.add('selected');
    }
});

sceneChoices.addEventListener('click', (e) => {
    const choice = e.target.closest('.scene-choice');
    if (choice) {
        userScene = choice.dataset.value;
        document.querySelectorAll('#sceneChoices .choice-card').forEach(c => c.classList.remove('selected'));
        choice.classList.add('selected');
    }
});

startGameBtn.addEventListener('click', startGame);
restartGameBtn.addEventListener('click', () => {
    gameOverScreen.style.display = 'none';
    startMenu.style.display = 'flex';
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'd') player.dx = player.speed;
    else if (e.key === 'ArrowLeft' || e.key === 'a') player.dx = -player.speed;
    else if (e.key === 'Shift' && turboCharge > 0) isTurbo = true;
});

document.addEventListener('keyup', (e) => {
    if (['ArrowRight', 'd', 'ArrowLeft', 'a'].includes(e.key)) player.dx = 0;
    else if (e.key === 'Shift') isTurbo = false;
});

// --- Particle System ---
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 5 + 2;
        this.speedX = Math.random() * 3 - 1.5;
        this.speedY = Math.random() * 3 - 1.5;
        this.life = 100; // 100 frames
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= 2;
        if (this.size > 0.1) this.size -= 0.1;
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / 100;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

class TrailParticle extends Particle {
    constructor(x, y) {
        super(x, y, `rgba(255, 255, 255, ${Math.random() * 0.5 + 0.2})`);
        this.speedX = Math.random() * 2 - 1;
        this.speedY = Math.random() * 2 + 1; // Move downwards
        this.life = 30;
    }
}

function handleParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }
}

function createParticles(x, y, color) {
    for (let i = 0; i < 10; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function createTrailParticles() {
    const particleX = player.x + player.width / 2;
    const particleY = player.y + player.height;
    particles.push(new TrailParticle(particleX - 10, particleY));
    particles.push(new TrailParticle(particleX + 10, particleY));
}

function handleRoadsideObjects() {
    // Spawn new trees
    if (frameCount % 20 === 0) { // Spawn more frequently than obstacles
        // Spawn on the left or right side
        const side = Math.random() < 0.5 ? -1 : 1;
        roadsideObjects.push({ y: canvas.height * 0.4, width: 40, height: 100, side: side });
    }

    for (let i = roadsideObjects.length - 1; i >= 0; i--) {
        let obj = roadsideObjects[i];
        obj.y += gameSpeed;

        if (obj.y > canvas.height) {
            roadsideObjects.splice(i, 1);
            continue;
        }

        // Draw the tree
        const horizon = canvas.height * 0.4;
        let scale = (obj.y - horizon) / (canvas.height - horizon);
        if (scale < 0) scale = 0;

        const w = obj.width * scale;
        const h = obj.height * scale;
        const y = obj.y;
        
        let projX;

        if (userScene === 'boardwalk') {
            const boardwalkTopWidth = canvas.width * 0.4;
            const boardwalkBottomWidth = canvas.width * 0.8;
            if (obj.side === -1) { // Left side
                const edgeX = (1 - scale) * (canvas.width - boardwalkTopWidth) / 2 + scale * (canvas.width - boardwalkBottomWidth) / 2;
                projX = edgeX - w;
            } else { // Right side
                const edgeX = (1 - scale) * (canvas.width + boardwalkTopWidth) / 2 + scale * (canvas.width + boardwalkBottomWidth) / 2;
                projX = edgeX;
            }
            // Draw Fence Section
            const postWidth = w * 0.15;
            const postHeight = h * 0.6;
            const railHeight = h * 0.08;

            ctx.fillStyle = '#8B4513'; // Brown

            // Posts
            ctx.fillRect(projX, y, postWidth, postHeight);
            ctx.fillRect(projX + w - postWidth, y, postWidth, postHeight);

            // Rails
            ctx.fillRect(projX, y + postHeight * 0.2, w, railHeight);
            ctx.fillRect(projX, y + postHeight * 0.6, w, railHeight);

        } else { // road or grass
            const roadTopWidth = canvas.width * 0.2;
            if (obj.side === -1) { // Left side
                const roadEdgeX = ((canvas.width - roadTopWidth) / 2) * (1 - scale);
                projX = roadEdgeX - w; 
            } else { // Right side
                const roadEdgeX = (1 - scale) * ((canvas.width + roadTopWidth) / 2) + scale * canvas.width;
                projX = roadEdgeX;
            }

            // Trunk
            const trunkH = h;
            const trunkW = w * 0.2;
            ctx.fillStyle = '#8B4513'; // Brown
            ctx.fillRect(projX + (w - trunkW) / 2, y, trunkW, trunkH);

            // Leaves
            const leavesRadius = w / 2;
            ctx.fillStyle = '#228B22'; // Green
            ctx.beginPath();
            ctx.arc(projX + w / 2, y, leavesRadius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function handleSceneDecorations() {
    if (userScene !== 'grass') return;
    for (let i = 0; i < sceneDecorations.length; i++) {
        const deco = sceneDecorations[i];
        deco.y += gameSpeed;
        if (deco.y > canvas.height) {
            deco.y = canvas.height * 0.4;
            deco.x = Math.random(); // Reset x as a ratio
        }
    }
}

// --- Drawing Functions ---
function drawPlayer() {
    const x = player.x;
    const y = player.y;
    const w = player.width;
    const h = player.height;
    const depth = 15; // The 3D effect depth

    // Colors
    const mainColor = userCarColor;
    const darkColor = `color-mix(in srgb, ${mainColor}, #000 30%)`;
    const lightColor = `color-mix(in srgb, ${mainColor}, #fff 30%)`;
    const glassColor = '#b2ebf2';
    const glassDarkColor = 'rgba(0, 0, 0, 0.2)';
    const tireColor = '#222';
    const rimColor = '#ddd';
    const brakeLightColor = 'red';
    const shadowColor = 'rgba(0, 0, 0, 0.3)';

    // --- Shadow ---
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + depth / 2, y + h, w / 2, h / 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // --- Car Body (Bottom Part) ---
    const bodyH = h * 0.7;
    const bodyY = y + h * 0.3;
    // Main front face
    ctx.fillStyle = mainColor;
    ctx.fillRect(x, bodyY, w, bodyH);
    // Top face
    ctx.fillStyle = lightColor;
    ctx.beginPath();
    ctx.moveTo(x, bodyY);
    ctx.lineTo(x + depth, bodyY - depth);
    ctx.lineTo(x + w + depth, bodyY - depth);
    ctx.lineTo(x + w, bodyY);
    ctx.closePath();
    ctx.fill();
    // Side face
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(x + w, bodyY);
    ctx.lineTo(x + w + depth, bodyY - depth);
    ctx.lineTo(x + w + depth, bodyY + bodyH - depth);
    ctx.lineTo(x + w, bodyY + bodyH);
    ctx.closePath();
    ctx.fill();

    // --- Cabin (Top Part) ---
    const cabinH = h * 0.35;
    const cabinW = w * 0.8;
    const cabinX = x + (w - cabinW) / 2;
    const cabinY = y;
    // Front (windshield)
    ctx.fillStyle = glassColor;
    ctx.fillRect(cabinX, cabinY, cabinW, cabinH);
    // Top face
    ctx.fillStyle = lightColor;
    ctx.beginPath();
    ctx.moveTo(cabinX, cabinY);
    ctx.lineTo(cabinX + depth, cabinY - depth);
    ctx.lineTo(cabinX + cabinW + depth, cabinY - depth);
    ctx.lineTo(cabinX + cabinW, cabinY);
    ctx.closePath();
    ctx.fill();
    // Side face (side window)
    ctx.fillStyle = glassDarkColor;
    ctx.beginPath();
    ctx.moveTo(cabinX + cabinW, cabinY);
    ctx.lineTo(cabinX + cabinW + depth, cabinY - depth);
    ctx.lineTo(cabinX + cabinW + depth, cabinY + cabinH - depth);
    ctx.lineTo(cabinX + cabinW, cabinY + cabinH);
    ctx.closePath();
    ctx.fill();

    // --- Details ---
    // Brake lights
    ctx.fillStyle = brakeLightColor;
    ctx.fillRect(x + 4, y + h - 10, 10, 5); // Left
    ctx.fillRect(x + w - 14, y + h - 10, 10, 5); // Right

    // Spoiler
    const spoilerY = y + h * 0.3 - depth;
    const spoilerX = x + w + depth;
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(spoilerX, spoilerY);
    ctx.lineTo(spoilerX + 6, spoilerY - 4);
    ctx.lineTo(spoilerX + 6, spoilerY + 3);
    ctx.lineTo(spoilerX, spoilerY + 7);
    ctx.closePath();
    ctx.fill();

    // Side Mirrors
    ctx.fillStyle = darkColor;
    const mirrorY = y + cabinH;
    const mirrorX = x;
    ctx.beginPath(); // Left Mirror
    ctx.moveTo(mirrorX, mirrorY);
    ctx.lineTo(mirrorX - 10, mirrorY - 5);
    ctx.lineTo(mirrorX - 10, mirrorY + 5);
    ctx.closePath();
    ctx.fill();
    
    const rightMirrorX = x + w;
    ctx.beginPath(); // Right Mirror
    ctx.moveTo(rightMirrorX, mirrorY);
    ctx.lineTo(rightMirrorX + 10, mirrorY - 5);
    ctx.lineTo(rightMirrorX + 10, mirrorY + 5);
    ctx.closePath();
    ctx.fill();

    // Wheels (visible portions)
    ctx.fillStyle = tireColor;
    const wheelRadius = 8;
    const wheelY = y + h;
    // Back wheels
    ctx.beginPath();
    ctx.arc(x + 8, wheelY, wheelRadius, Math.PI, Math.PI * 2);
    ctx.arc(x + w - 8, wheelY, wheelRadius, Math.PI, Math.PI * 2);
    ctx.fill();
    // Rims
    ctx.fillStyle = rimColor;
    ctx.beginPath();
    ctx.arc(x + 8, wheelY, wheelRadius * 0.5, Math.PI, Math.PI * 2);
    ctx.arc(x + w - 8, wheelY, wheelRadius * 0.5, Math.PI, Math.PI * 2);
    ctx.fill();
}

function drawObstacle(obstacle) {
    const horizon = canvas.height * 0.4;
    let scale = (obstacle.y - horizon) / (canvas.height - horizon);
    if (scale < 0) scale = 0;

    const w = obstacle.width * scale;
    const h = obstacle.height * scale;
    const x = canvas.width / 2 + (obstacle.x - canvas.width / 2) * scale;
    const y = obstacle.y;

    const coneColor = '#ff6b00'; // Orange
    const stripeColor = 'white';
    const baseColor = '#333';
    const darkOrange = '#cc5600';

    // Base
    const baseHeight = h * 0.1;
    const baseWidth = w * 1.2;
    const baseY = y + h - baseHeight;
    ctx.fillStyle = baseColor;
    ctx.fillRect(x - (baseWidth - w) / 2, baseY, baseWidth, baseHeight);

    // Main cone body (as a triangle)
    ctx.fillStyle = coneColor;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y); // Tip
    ctx.lineTo(x, y + h - baseHeight); // Bottom-left
    ctx.lineTo(x + w, y + h - baseHeight); // Bottom-right
    ctx.closePath();
    ctx.fill();
    
    // Shading for 3D effect
    ctx.fillStyle = darkOrange;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y); // Tip
    ctx.lineTo(x + w, y + h - baseHeight); // Bottom-right
    ctx.lineTo(x + w / 2, y + h - baseHeight); // Middle-bottom
    ctx.closePath();
    ctx.fill();

    // Stripes
    const drawStripe = (y_offset, h_percent) => {
        const stripeY = y + h * y_offset;
        const stripeHeight = h * h_percent;
        const topY = stripeY;
        const bottomY = stripeY + stripeHeight;

        // Calculate width at top and bottom of stripe based on cone shape
        const topRatio = (topY - y) / (h - baseHeight);
        const bottomRatio = (bottomY - y) / (h - baseHeight);
        const topWidth = w * topRatio;
        const bottomWidth = w * bottomRatio;

        ctx.fillStyle = stripeColor;
        ctx.beginPath();
        ctx.moveTo(x + (w - topWidth) / 2, topY);
        ctx.lineTo(x + (w + topWidth) / 2, topY);
        ctx.lineTo(x + (w + bottomWidth) / 2, bottomY);
        ctx.lineTo(x + (w - bottomWidth) / 2, bottomY);
        ctx.closePath();
        ctx.fill();
    };

    drawStripe(0.3, 0.15);
    drawStripe(0.6, 0.15);
}

function drawCoin(coin) {
    const horizon = canvas.height * 0.4;
    let scale = (coin.y - horizon) / (canvas.height - horizon);
    if (scale < 0) scale = 0;

    const projRadius = coin.radius * scale;
    const projX = canvas.width / 2 + (coin.x - canvas.width / 2) * scale;
    const projY = coin.y;

    const spin = Math.abs(Math.sin(frameCount * 0.1 + projY * 0.01));
    const coinWidth = projRadius * spin;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.beginPath();
    ctx.ellipse(projX, projY + 5 * scale, coinWidth, 2 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    const coinGradient = ctx.createRadialGradient(projX, projY, 1, projX, projY, projRadius);
    coinGradient.addColorStop(0, '#ffff00');
    coinGradient.addColorStop(0.5, '#ffd700');
    coinGradient.addColorStop(1, '#daa520');
    ctx.fillStyle = coinGradient;

    ctx.beginPath();
    ctx.ellipse(projX, projY, coinWidth, projRadius, 0, 0, Math.PI * 2);
    ctx.fill();
}

function drawScene() {
    const horizon = canvas.height * 0.4;

    // Sky
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(0, 0, canvas.width, horizon);

    // Ground
    let groundColor;
    switch (userScene) {
        case 'boardwalk':
            // Water
            ctx.fillStyle = '#4682B4'; // SteelBlue for water
            ctx.fillRect(0, horizon, canvas.width, canvas.height - horizon);

            const boardwalkTopWidth = canvas.width * 0.4;
            const boardwalkBottomWidth = canvas.width * 0.8;

            // Boardwalk surface
            ctx.fillStyle = '#a06e5a'; // Boardwalk color
            ctx.beginPath();
            ctx.moveTo((canvas.width - boardwalkTopWidth) / 2, horizon);
            ctx.lineTo((canvas.width + boardwalkTopWidth) / 2, horizon);
            ctx.lineTo((canvas.width + boardwalkBottomWidth) / 2, canvas.height);
            ctx.lineTo((canvas.width - boardwalkBottomWidth) / 2, canvas.height);
            ctx.closePath();
            ctx.fill();

            // Vertical planks
            ctx.strokeStyle = '#654321'; // Darker wood color
            ctx.lineWidth = 2;
            const numPlanks = 20;
            for (let i = 0; i <= numPlanks; i++) {
                const t = i / numPlanks;
                const x_horizon = (canvas.width - boardwalkTopWidth) / 2 + boardwalkTopWidth * t;
                const x_bottom = (canvas.width - boardwalkBottomWidth) / 2 + boardwalkBottomWidth * t;
                ctx.beginPath();
                ctx.moveTo(x_horizon, horizon);
                ctx.lineTo(x_bottom, canvas.height);
                ctx.stroke();
            }
            break;
        case 'grass':
            // Dirt on the sides
            ctx.fillStyle = '#9b7653'; // Dirt color
            ctx.fillRect(0, horizon, canvas.width, canvas.height - horizon);

            // Grass area
            const grassTopWidth = canvas.width * 0.8; // Wide grass area
            const grassBottomWidth = canvas.width;
            ctx.fillStyle = '#77b877'; // Grass color
            ctx.beginPath();
            ctx.moveTo((canvas.width - grassTopWidth) / 2, horizon);
            ctx.lineTo((canvas.width + grassTopWidth) / 2, horizon);
            ctx.lineTo((canvas.width + grassBottomWidth) / 2, canvas.height);
            ctx.lineTo((canvas.width - grassBottomWidth) / 2, canvas.height);
            ctx.closePath();
            ctx.fill();

            // Draw flowers
            for (const deco of sceneDecorations) {
                const y = deco.y;
                if (y < horizon) continue;
                
                const scale = (y - horizon) / (canvas.height - horizon);
                
                // Project x to be on the grass
                const grassEdgeLeft = (1-scale) * (canvas.width - grassTopWidth)/2 + scale * (canvas.width - grassBottomWidth)/2;
                const grassWidth = ((1-scale)*grassTopWidth + scale*grassBottomWidth);
                const x = grassEdgeLeft + deco.x * grassWidth; // deco.x is 0 to 1

                const flowerSize = 2 + 3 * scale;

                ctx.fillStyle = deco.color;
                ctx.beginPath();
                ctx.arc(x, y, flowerSize, 0, Math.PI * 2);
                ctx.fill();
            }
            break;
        default: // road
            groundColor = '#5a8b5a'; // Green shoulder for road
            ctx.fillStyle = groundColor;
            ctx.fillRect(0, horizon, canvas.width, canvas.height - horizon);

            const roadTopWidth = canvas.width * 0.2;
            // Main road surface
            ctx.fillStyle = '#666';
            ctx.beginPath();
            ctx.moveTo((canvas.width - roadTopWidth) / 2, horizon);
            ctx.lineTo((canvas.width + roadTopWidth) / 2, horizon);
            ctx.lineTo(canvas.width, canvas.height);
            ctx.lineTo(0, canvas.height);
            ctx.closePath();
            ctx.fill();

            // Center line
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 5;
            ctx.setLineDash([30, 40]);
            ctx.beginPath();
            ctx.moveTo(canvas.width / 2, horizon);
            ctx.lineTo(canvas.width / 2, canvas.height);
            ctx.stroke();
            ctx.setLineDash([]);
            break;
    }
}

// --- Game Logic ---
function update() {
    if (gameOver) return;
    frameCount++;

    if (score > 0 && score % 10 === 0) baseGameSpeed += 0.005;

    if (isTurbo && turboCharge > 0) {
        gameSpeed = baseGameSpeed * 2;
        turboCharge -= 1;
        createTrailParticles();
    } else {
        isTurbo = false;
        gameSpeed = baseGameSpeed;
        if (turboCharge < 100) {
            turboCharge += 0.2;
        }
    }

    player.x += player.dx;
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawScene();
    handleSceneDecorations();
    handleRoadsideObjects();
    handleObstacles();
    handleCoins();
    handleParticles();
    drawPlayer();
    drawUI();

    animationId = requestAnimationFrame(update);
}

function handleObstacles() {
    if (frameCount % 60 === 0 && Math.random() < 0.5) {
        obstacles.push({ x: Math.random() * (canvas.width - 30), y: canvas.height * 0.4, width: 30, height: 40 });
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        obs.y += gameSpeed;
        if (obs.y > canvas.height) { obstacles.splice(i, 1); continue; }

        const horizon = canvas.height * 0.4;
        let scale = (obs.y - horizon) / (canvas.height - horizon);
        if (scale < 0) scale = 0;

        const projWidth = obs.width * scale;
        const projX = canvas.width / 2 + (obs.x - canvas.width / 2) * scale;

        // Collision detection
        if (obs.y > player.y && obs.y < player.y + player.height && player.x < projX + projWidth && player.x + player.width > projX) {
            endGame();
        }
        
        drawObstacle(obs);
    }
}

function handleCoins() {
    if (frameCount % 90 === 0 && Math.random() < 0.6) {
        coins.push({ x: Math.random() * (canvas.width - 20) + 10, y: canvas.height * 0.4, radius: 12 });
    }
    for (let i = coins.length - 1; i >= 0; i--) {
        let coin = coins[i];
        coin.y += gameSpeed;
        if (coin.y > canvas.height) { coins.splice(i, 1); continue; }

        const horizon = canvas.height * 0.4;
        let scale = (coin.y - horizon) / (canvas.height - horizon);
        if (scale < 0) scale = 0;

        const projRadius = coin.radius * scale;
        const projX = canvas.width / 2 + (coin.x - canvas.width / 2) * scale;

        const dist = Math.hypot(player.x + player.width / 2 - projX, player.y + player.height / 2 - coin.y);
        if (dist < player.width / 2 + projRadius) {
            createParticles(coin.x, coin.y, 'gold');
            coins.splice(i, 1);
            score++;
        }
        drawCoin(coin);
    }
}

function drawUI() {
    // Score
    ctx.font = 'bold 24px Poppins';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(`分數: ${score}`, 12, 32);
    ctx.fillStyle = 'white';
    ctx.fillText(`分數: ${score}`, 10, 30);

    // Turbo Gauge
    const gaugeX = 10;
    const gaugeY = 50;
    const gaugeWidth = 150;
    const gaugeHeight = 15;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(gaugeX, gaugeY, gaugeWidth, gaugeHeight);

    const chargeWidth = (turboCharge / 100) * gaugeWidth;
    ctx.fillStyle = '#00ffff'; // Cyan
    ctx.fillRect(gaugeX, gaugeY, chargeWidth, gaugeHeight);

    ctx.strokeStyle = 'white';
    ctx.strokeRect(gaugeX, gaugeY, gaugeWidth, gaugeHeight);
}



function startGame() {
    gameOver = false;
    score = 0;
    baseGameSpeed = 3;
    gameSpeed = 3;
    turboCharge = 100;
    isTurbo = false;
    frameCount = 0;
    player.x = canvas.width / 2 - 30;
    obstacles = [];
    coins = [];
    particles = [];
    roadsideObjects = [];
    sceneDecorations = [];

    if (userScene === 'grass') {
        const horizon = canvas.height * 0.4;
        for (let i = 0; i < 200; i++) { // More flowers
            sceneDecorations.push({
                x: Math.random(), // 0 to 1, position across the grass path
                y: horizon + Math.random() * (canvas.height - horizon),
                color: ['#ffc0cb', '#fffacd', '#add8e6'][Math.floor(Math.random() * 3)]
            });
        }
    }

    startMenu.style.display = 'none';
    gameOverScreen.style.display = 'none';
    canvas.style.display = 'block';

    if (animationId) cancelAnimationFrame(animationId);
    update();
}

function endGame() {
    gameOver = true;
    cancelAnimationFrame(animationId);
    // Add a slight delay before showing the game over screen for effect
    setTimeout(() => {
        canvas.style.display = 'none';
        finalScoreSpan.textContent = score;
        gameOverScreen.style.display = 'flex';
    }, 500);
}


