//board
let board;
let boardWidth = 360;
let boardHeight = 576;
let context;

//doodler
let doodlerWidth = 46;
let doodlerHeight = 46;
let doodlerX = boardWidth/2 - doodlerWidth/2;
let doodlerY = boardHeight*7/8 - doodlerHeight;
let doodlerRightImg;
let doodlerLeftImg;

let doodler = {
    img : null,
    x : doodlerX,
    y : doodlerY,
    width : doodlerWidth,
    height : doodlerHeight
}

//physics
let velocityX = 0; 
let velocityY = 0; //doodler jump speed
let initialVelocityY = -8; //starting velocity Y
let gravity = 0.4;

//mobile controls - simplified with optimal settings
let gyroSensitivity = 9; // Высокая чувствительность
let gyroDeadZone = 3; // Уменьшенная мертвая зона для лучшей отзывчивости
let gyroInverted = true; // Инвертированное управление

//platforms
let platformArray = [];
let platformWidth = 60;
let platformHeight = 18;
let platformImg;

let score = 0;
let maxScore = 0;
let gameOver = false;
let reported = false; // ensure single report

window.onload = function() {
    board = document.getElementById("board");
    board.height = boardHeight;
    board.width = boardWidth;
    
    // Better mobile scaling with device pixel ratio
    const devicePixelRatio = window.devicePixelRatio || 1;
    const scale = Math.min(window.innerWidth / boardWidth, window.innerHeight / boardHeight) * 0.95;
    
    board.style.width = (boardWidth * scale) + 'px';
    board.style.height = (boardHeight * scale) + 'px';
    
    // Scale canvas for crisp graphics on high-DPI displays
    board.width = boardWidth * devicePixelRatio;
    board.height = boardHeight * devicePixelRatio;
    
    context = board.getContext("2d");
    context.scale(devicePixelRatio, devicePixelRatio);

    //load images
    doodlerRightImg = new Image();
    doodlerRightImg.src = "./images/doodler-right.png";
    doodler.img = doodlerRightImg;
    doodlerRightImg.onload = function() {
        context.drawImage(doodler.img, doodler.x, doodler.y, doodler.width, doodler.height);
    }

    doodlerLeftImg = new Image();
    doodlerLeftImg.src = "./images/doodler-left.png";

    platformImg = new Image();
    platformImg.src = "./images/platform.png";

    velocityY = initialVelocityY;
    placePlatforms();
    requestAnimationFrame(update);
    
    // Desktop controls (для тестирования на компьютере)
    document.addEventListener("keydown", moveDoodler);
    
    // Автоматически включаем гироскоп
    enableGyroControls();
    
    // Simple touch controls for restart
    addSimpleTouchControls();
    
    // Resize handler for orientation changes
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
}

function update() {
    requestAnimationFrame(update);
    if (gameOver) {
        // show game over text
        context.fillStyle = "white";
        context.font = "16px sans-serif";
        context.fillText("Game Over: Tap to Restart", boardWidth/6, boardHeight*7/8);
        if (!reported) {
            reported = true;
            // report score to backend if wrapper available
            if (window.reportScore) {
                window.reportScore(score).then(res => {
                    console.log('Reported score', res);
                }).catch(e => console.warn('Report failed', e));
            }
        }
        return;
    }
    context.clearRect(0, 0, board.width, board.height);

    //doodler movement with gyro
    doodler.x += velocityX * 0.8; // Slightly slower for better control
    
    // Wrap around screen edges
    if (doodler.x > boardWidth) {
        doodler.x = 0;
    }
    else if (doodler.x + doodler.width < 0) {
        doodler.x = boardWidth;
    }

    velocityY += gravity;
    doodler.y += velocityY;
    if (doodler.y > board.height) {
        gameOver = true;
    }
    context.drawImage(doodler.img, doodler.x, doodler.y, doodler.width, doodler.height);

    //platforms
    for (let i = 0; i < platformArray.length; i++) {
        let platform = platformArray[i];
        if (velocityY < 0 && doodler.y < boardHeight*3/4) {
            platform.y -= initialVelocityY; //slide platform down
        }
        if (detectCollision(doodler, platform) && velocityY >= 0) {
            velocityY = initialVelocityY; //jump
        }
        context.drawImage(platform.img, platform.x, platform.y, platform.width, platform.height);
    }

    // clear platforms and add new platform
    while (platformArray.length > 0 && platformArray[0].y >= boardHeight) {
        platformArray.shift(); //removes first element from the array
        newPlatform(); //replace with new platform on top
    }

    //score
    updateScore();
    context.fillStyle = "black";
    context.font = "16px sans-serif";
    context.fillText(score, 5, 20);

    // update HUD
    const hud = document.getElementById('score');
    if (hud) hud.textContent = score;
}

function moveDoodler(e) {
    if (e.code == "ArrowRight" || e.code == "KeyD") { //move right
        velocityX = 4;
        doodler.img = doodlerRightImg;
    }
    else if (e.code == "ArrowLeft" || e.code == "KeyA") { //move left
        velocityX = -4;
        doodler.img = doodlerLeftImg;
    }
    else if (e.code == "Space" && gameOver) {
        restartGame();
    }
}

function placePlatforms() {
    platformArray = [];

    //starting platforms
    let platform = {
        img : platformImg,
        x : boardWidth/2,
        y : boardHeight - 50,
        width : platformWidth,
        height : platformHeight
    }

    platformArray.push(platform);

    for (let i = 0; i < 6; i++) {
        let randomX = Math.floor(Math.random() * boardWidth*3/4); //(0-1) * boardWidth*3/4
        let platform = {
            img : platformImg,
            x : randomX,
            y : boardHeight - 75*i - 150,
            width : platformWidth,
            height : platformHeight
        }
    
        platformArray.push(platform);
    }
}

function newPlatform() {
    let randomX = Math.floor(Math.random() * boardWidth*3/4); //(0-1) * boardWidth*3/4
    let platform = {
        img : platformImg,
        x : randomX,
        y : -platformHeight,
        width : platformWidth,
        height : platformHeight
    }

    platformArray.push(platform);
}

function detectCollision(a, b) {
    return a.x < b.x + b.width &&   //a's top left corner doesn't reach b's top right corner
        a.x + a.width > b.x &&   //a's top right corner passes b's top left corner
        a.y < b.y + b.height &&  //a's top left corner doesn't reach b's bottom left corner
        a.y + a.height > b.y;    //a's bottom left corner passes b's top left corner
}

function updateScore() {
    let points = Math.floor(50*Math.random()); //(0-1) *50 --> (0-50)
    if (velocityY < 0) { //negative going up
        maxScore += points;
        if (score < maxScore) {
            score = maxScore;
        }
    }
    else if (velocityY >= 0) {
        maxScore -= points;
    }
}

// Enable gyroscope controls with optimal settings
function enableGyroControls() {
    // Request permission for iOS 13+
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(response => {
            if (response === 'granted') {
                startGyroListening();
            }
        }).catch(console.error);
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
        // For Android and older iOS
        startGyroListening();
    }
}

// Start listening to gyroscope
function startGyroListening() {
    window.addEventListener('deviceorientation', function(event) {
        if (gameOver) return;
        
        // Используем gamma (наклон влево/вправо)
        let tilt = event.gamma || 0;
        
        // Для iOS может потребоваться инвертировать значение
        if (navigator.userAgent.includes('iPhone') || navigator.userAgent.includes('iPad')) {
            tilt = -tilt;
        }
        
        // Применяем пользовательскую инверсию
        if (gyroInverted) {
            tilt = -tilt;
        }
        
        // Применяем мертвую зону
        if (Math.abs(tilt) < gyroDeadZone) {
            tilt = 0;
        }
        
        // Ограничиваем диапазон наклона
        const maxTilt = 30; // Оптимальный угол для точного управления
        tilt = Math.max(-maxTilt, Math.min(maxTilt, tilt));
        
        // Преобразуем наклон в скорость движения
        const normalizedTilt = tilt / maxTilt;
        velocityX = normalizedTilt * gyroSensitivity;
        
        // Обновляем изображение персонажа
        if (Math.abs(velocityX) > 0.5) {
            if (velocityX > 0) {
                doodler.img = doodlerRightImg;
            } else {
                doodler.img = doodlerLeftImg;
            }
        }
    });
}

// Simple touch controls for restart only
function addSimpleTouchControls() {
    board.addEventListener("touchend", function(e) {
        e.preventDefault();
        // Only for restart when game over
        if (gameOver) {
            restartGame();
        }
    });
}

// Handle screen resize and orientation changes
function handleResize() {
    setTimeout(() => {
        const devicePixelRatio = window.devicePixelRatio || 1;
        const scale = Math.min(window.innerWidth / boardWidth, window.innerHeight / boardHeight) * 0.95;
        
        board.style.width = (boardWidth * scale) + 'px';
        board.style.height = (boardHeight * scale) + 'px';
    }, 100); // Small delay to ensure proper orientation change
}

function restartGame() {
    doodler = {
        img : doodlerRightImg,
        x : doodlerX,
        y : doodlerY,
        width : doodlerWidth,
        height : doodlerHeight
    }

    velocityX = 0;
    velocityY = initialVelocityY;
    score = 0;
    maxScore = 0;
    gameOver = false;
    reported = false;
    placePlatforms();
}
