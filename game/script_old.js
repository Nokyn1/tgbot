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

//mobile controls
let gyroEnabled = true; // Включаем гироскоп по умолчанию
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
    const scale = Math.min(window.innerWidth / boardWidth, window.innerHeight / boardHeight) * 0.95; // 0.95 for padding
    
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

    //doodler movement with gyro or touch
    if (gyroEnabled) {
        // Gyro controls are smoother
        doodler.x += velocityX * 0.8; // Slightly slower for better control
    } else {
        doodler.x += velocityX;
    }
    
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

// Toggle between gyro and touch controls
function toggleGyroMode() {
    if (typeof DeviceOrientationEvent !== 'undefined') {
        if (!gyroEnabled) {
            // Trying to enable gyro
            if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                DeviceOrientationEvent.requestPermission().then(response => {
                    if (response === 'granted') {
                        gyroEnabled = true;
                        enableGyroControls();
                        updateControlModeDisplay();
                        console.log('Gyro mode enabled');
                    } else {
                        alert('Разрешение на использование гироскопа отклонено');
                    }
                }).catch(() => {
                    alert('Ошибка запроса разрешения гироскопа');
                });
            } else {
                // Android or older iOS
                gyroEnabled = true;
                enableGyroControls();
                updateControlModeDisplay();
                console.log('Gyro mode enabled');
            }
        } else {
            // Disabling gyro
            gyroEnabled = false;
            updateControlModeDisplay();
            console.log('Gyro mode disabled');
        }
    } else {
        alert('Гироскоп не поддерживается на этом устройстве');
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

// Initialize mobile controls
function initMobileControls() {
    // Try to enable gyroscope controls
    requestGyroPermission();
    
    // Touch controls as fallback
    addTouchControls();
    
    // Show control info
    showControlInfo();
}

// Request permission for gyroscope (iOS 13+)
async function requestGyroPermission() {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try {
            const permission = await DeviceOrientationEvent.requestPermission();
            if (permission === 'granted') {
                enableGyroControls();
            } else {
                console.log('Gyroscope permission denied, using touch controls');
            }
        } catch (error) {
            console.log('Error requesting gyroscope permission:', error);
        }
    } else if (typeof DeviceOrientationEvent !== 'undefined') {
        // For Android and older iOS
        enableGyroControls();
    }
}

// Enable gyroscope controls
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
        const maxTilt = 30; // Уменьшили для более точного управления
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

// Enhanced touch controls
function addTouchControls() {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let isTouch = false;
    
    board.addEventListener("touchstart", function(e) {
        e.preventDefault();
        isTouch = true;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
    });
    
    board.addEventListener("touchmove", function(e) {
        e.preventDefault();
        if (!isTouch || gyroEnabled) return;
        
        const touchCurrentX = e.touches[0].clientX;
        const deltaX = touchCurrentX - touchStartX;
        const sensitivity = 0.1;
        
        // Real-time movement during touch drag
        velocityX = deltaX * sensitivity;
        
        // Update doodler image
        if (velocityX > 1) {
            doodler.img = doodlerRightImg;
        } else if (velocityX < -1) {
            doodler.img = doodlerLeftImg;
        }
    });
    
    board.addEventListener("touchend", function(e) {
        e.preventDefault();
        if (!isTouch) return;
        
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        const touchDuration = Date.now() - touchStartTime;
        
        const deltaX = touchEndX - touchStartX;
        const deltaY = touchEndY - touchStartY;
        
        // If game over and tap, restart
        if (gameOver && touchDuration < 500) {
            restartGame();
            isTouch = false;
            return;
        }
        
        if (!gyroEnabled) {
            // Movement based on swipe direction for non-gyro devices
            if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
                // Horizontal swipe
                if (deltaX > 0) {
                    velocityX = 4;
                    doodler.img = doodlerRightImg;
                } else {
                    velocityX = -4;
                    doodler.img = doodlerLeftImg;
                }
            } else if (touchDuration < 200 && Math.abs(deltaX) < 30 && Math.abs(deltaY) < 30) {
                // Quick tap - control based on tap position
                const rect = board.getBoundingClientRect();
                const tapX = touchStartX - rect.left;
                const boardCenter = rect.width / 2;
                
                if (tapX < boardCenter) {
                    velocityX = -4;
                    doodler.img = doodlerLeftImg;
                } else {
                    velocityX = 4;
                    doodler.img = doodlerRightImg;
                }
            }
        }
        
        isTouch = false;
    });
    
    board.addEventListener("touchcancel", function(e) {
        e.preventDefault();
        isTouch = false;
        if (!gyroEnabled) {
            velocityX *= 0.8; // Gradual stop
        }
    });
}

// Show control information
function showControlInfo() {
    const infoDiv = document.createElement('div');
    infoDiv.id = 'control-info';
    infoDiv.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0,0,0,0.9);
        color: white;
        padding: 20px;
        border-radius: 10px;
        text-align: center;
        font-family: 'Poppins', sans-serif;
        z-index: 10000;
        max-width: 320px;
        display: block;
    `;
    
    infoDiv.innerHTML = `
        <h3>Управление игрой</h3>
        <p>🎮 Наклоняй телефон влево/вправо</p>
        <p>👆 Или касайся экрана для движения</p>
        <p>🔄 Тап для перезапуска после поражения</p>
        
        <div style="margin: 15px 0;">
            <label style="display: block; margin-bottom: 8px;">Чувствительность наклона:</label>
            <input type="range" id="sensitivity-slider" min="1" max="8" value="3" step="0.5" 
                   style="width: 200px; margin-bottom: 5px;">
            <div id="sensitivity-value" style="font-size: 12px; color: #ccc;">3</div>
        </div>
        
        <div style="margin: 15px 0;">
            <label style="display: block; margin-bottom: 8px;">Мертвая зона (°):</label>
            <input type="range" id="deadzone-slider" min="0" max="15" value="5" step="1" 
                   style="width: 200px; margin-bottom: 5px;">
            <div id="deadzone-value" style="font-size: 12px; color: #ccc;">5°</div>
        </div>
        
        <div style="margin: 15px 0;">
            <label style="display: flex; align-items: center; justify-content: center; cursor: pointer;">
                <input type="checkbox" id="invert-checkbox" style="margin-right: 8px;">
                <span>Инвертировать направление</span>
            </label>
            <div style="font-size: 11px; color: #999; margin-top: 4px;">
                Наклон влево = движение вправо
            </div>
        </div>
        
        <button id="test-gyro" style="
            margin: 10px 5px;
            padding: 8px 15px;
            background: #2196F3;
            color: white;
            border: none;
            border-radius: 5px;
            font-size: 14px;
            cursor: pointer;
        ">Тест наклона</button>
        
        <button id="start-game" style="
            margin: 10px 5px;
            padding: 10px 20px;
            background: #4CAF50;
            color: white;
            border: none;
            border-radius: 5px;
            font-size: 16px;
            cursor: pointer;
        ">Начать игру</button>
    `;
    
    document.body.appendChild(infoDiv);
    
    // Обработчики для слайдеров
    const sensitivitySlider = document.getElementById('sensitivity-slider');
    const sensitivityValue = document.getElementById('sensitivity-value');
    const deadzoneSlider = document.getElementById('deadzone-slider');
    const deadzoneValue = document.getElementById('deadzone-value');
    const invertCheckbox = document.getElementById('invert-checkbox');
    
    sensitivitySlider.addEventListener('input', function() {
        gyroSensitivity = parseFloat(this.value);
        sensitivityValue.textContent = gyroSensitivity;
    });
    
    deadzoneSlider.addEventListener('input', function() {
        gyroDeadZone = parseInt(this.value);
        deadzoneValue.textContent = gyroDeadZone + '°';
    });
    
    invertCheckbox.addEventListener('change', function() {
        gyroInverted = this.checked;
        console.log('Gyro inverted:', gyroInverted);
    });
    
    // Тест наклона
    document.getElementById('test-gyro').onclick = function() {
        const testDiv = document.createElement('div');
        testDiv.id = 'gyro-test';
        testDiv.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 10px;
            border-radius: 5px;
            font-family: monospace;
            font-size: 12px;
            z-index: 10001;
        `;
        document.body.appendChild(testDiv);
        
        function updateTest(event) {
            const gamma = event.gamma || 0;
            const beta = event.beta || 0;
            const alpha = event.alpha || 0;
            testDiv.innerHTML = `
                Gamma (L/R): ${gamma.toFixed(1)}°<br>
                Beta (F/B): ${beta.toFixed(1)}°<br>
                Alpha (Z): ${alpha.toFixed(1)}°<br>
                <button onclick="this.parentNode.remove(); window.removeEventListener('deviceorientation', arguments.callee);">Закрыть</button>
            `;
        }
        
        window.addEventListener('deviceorientation', updateTest);
        
        setTimeout(() => {
            if (document.getElementById('gyro-test')) {
                testDiv.innerHTML += '<br><small>Наклони телефон для теста</small>';
            }
        }, 1000);
    };
    
    document.getElementById('start-game').onclick = function() {
        infoDiv.remove();
        // Request gyro permission if needed
        if (!gyroEnabled && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission().then(response => {
                if (response === 'granted') {
                    enableGyroControls();
                }
            }).catch(console.error);
        }
    };
}

// Initialize control toggle button
function initControlToggle() {
    const toggleBtn = document.getElementById('toggle-controls');
    const modeText = document.getElementById('control-mode');
    const invertBtn = document.getElementById('invert-controls');
    
    if (toggleBtn && modeText) {
        toggleBtn.addEventListener('click', function() {
            toggleGyroMode();
            updateControlModeDisplay();
        });
        
        // Initial display update
        updateControlModeDisplay();
    }
    
    if (invertBtn) {
        invertBtn.addEventListener('click', function() {
            gyroInverted = !gyroInverted;
            updateInvertDisplay();
            console.log('Gyro inverted:', gyroInverted);
        });
        
        // Initial invert display update
        updateInvertDisplay();
    }
}

// Update control mode display
function updateControlModeDisplay() {
    const modeText = document.getElementById('control-mode');
    const toggleBtn = document.getElementById('toggle-controls');
    
    if (modeText && toggleBtn) {
        modeText.textContent = gyroEnabled ? 'GYRO' : 'TOUCH';
        toggleBtn.style.background = gyroEnabled ? 
            'rgba(76, 175, 80, 0.3)' : 'rgba(255, 152, 0, 0.3)';
        toggleBtn.style.borderColor = gyroEnabled ? 
            'rgba(76, 175, 80, 0.6)' : 'rgba(255, 152, 0, 0.6)';
    }
}

// Update invert display
function updateInvertDisplay() {
    const invertBtn = document.getElementById('invert-controls');
    const invertIcon = document.getElementById('invert-icon');
    
    if (invertBtn && invertIcon) {
        if (gyroInverted) {
            invertBtn.classList.add('active');
            invertIcon.textContent = '🔄';
            invertBtn.title = 'Инверсия включена (наклон влево = движение вправо)';
        } else {
            invertBtn.classList.remove('active');
            invertIcon.textContent = '↔️';
            invertBtn.title = 'Обычное направление (наклон влево = движение влево)';
        }
    }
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
    
    // Remove any existing control info
    const existingInfo = document.getElementById('control-info');
    if (existingInfo) {
        existingInfo.remove();
    }
}