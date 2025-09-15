//board
let board;
let boardWidth = window.innerWidth;
let boardHeight = window.innerHeight;
let context;

// Определяем тип устройства
let isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;

//doodler
let doodlerWidth = isMobile ? Math.max(46, window.innerWidth * 0.12) : 46; // Фиксированный размер для ПК
let doodlerHeight = isMobile ? Math.max(46, window.innerWidth * 0.12) : 46;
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
let initialVelocityY = isMobile ? Math.max(-8, -window.innerHeight * 0.015) : -8; //фиксированная сила прыжка для ПК
let gravity = 0.4;

//device orientation
let deviceOrientationSupported = false;
let tiltThreshold = 2; // градусы наклона для активации движения (уменьшили с 5 до 2)
let tiltSensitivity = 0.5; // чувствительность к наклону (увеличили с 0.3 до 0.5)

//platforms
let platformArray = [];
let platformWidth = isMobile ? Math.max(80, window.innerWidth * 0.2) : 60; // Фиксированный размер для ПК
let platformHeight = isMobile ? Math.max(20, window.innerWidth * 0.05) : 18;
let platformImg;

let score = 0;
let maxScore = 0;
let gameOver = false;

window.onload = function() {
    // Определяем тип устройства
    isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;
    
    // Устанавливаем размеры canvas
    if (isMobile) {
        // На мобильных - весь экран
        boardWidth = window.innerWidth;
        boardHeight = window.innerHeight;
    } else {
        // На ПК - фиксированный размер
        boardWidth = Math.min(400, window.innerWidth * 0.8);
        boardHeight = Math.min(600, window.innerHeight * 0.9);
    }
    
    // Обновляем размеры элементов после получения размеров экрана
    if (isMobile) {
        doodlerWidth = Math.max(46, window.innerWidth * 0.12);
        doodlerHeight = Math.max(46, window.innerWidth * 0.12);
        platformWidth = Math.max(80, window.innerWidth * 0.2);
        platformHeight = Math.max(20, window.innerWidth * 0.05);
        initialVelocityY = Math.max(-8, -window.innerHeight * 0.015);
    } else {
        doodlerWidth = 46;
        doodlerHeight = 46;
        platformWidth = 60;
        platformHeight = 18;
        initialVelocityY = -8;
    }
    
    board = document.getElementById("board");
    board.height = boardHeight;
    board.width = boardWidth;
    context = board.getContext("2d"); //used for drawing on the board

    // Обновляем позицию персонажа для нового размера экрана
    doodlerX = boardWidth/2 - doodlerWidth/2;
    doodlerY = boardHeight*7/8 - doodlerHeight;
    doodler.x = doodlerX;
    doodler.y = doodlerY;
    doodler.width = doodlerWidth;
    doodler.height = doodlerHeight;

    //draw doodler
    // context.fillStyle = "green";
    // context.fillRect(doodler.x, doodler.y, doodler.width, doodler.height);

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
    document.addEventListener("keydown", moveDoodler);
    
    // Добавляем тач-контроль для мобильных устройств
    addTouchControls();
    
    // Инициализируем управление наклоном
    initOrientationControl();
    
    // Запускаем тест гироскопа
    setTimeout(testOrientation, 1000);
    
    // Добавляем обработчик изменения размера окна
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
}

function update() {
    requestAnimationFrame(update);
    if (gameOver) {
        return;
    }
    context.clearRect(0, 0, board.width, board.height);

    //doodler
    doodler.x += velocityX;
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
        // Отправляем результат когда игра заканчивается
        if (typeof window.reportScore === 'function') {
            window.reportScore(score).then(result => {
                console.log('Score reported:', result);
            }).catch(err => {
                console.error('Failed to report score:', err);
            });
        }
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
    context.font = isMobile ? `${Math.max(16, window.innerWidth * 0.04)}px sans-serif` : "16px sans-serif";
    context.textAlign = "left";
    context.fillText(score, 10, 30);
    
    // Показываем индикатор наклона если гироскоп активен
    if (deviceOrientationSupported && !gameOver) {
        drawTiltIndicator();
    }

    if (gameOver) {
        context.fillStyle = "red";
        context.font = isMobile ? `${Math.max(14, window.innerWidth * 0.035)}px sans-serif` : "14px sans-serif";
        context.textAlign = "center";
        context.fillText("Game Over: Press 'Space' or Touch to Restart", boardWidth/2, boardHeight*7/8);
        context.textAlign = "left"; // Возвращаем выравнивание обратно
    }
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

function handleOrientation(event) {
    console.log('Orientation event triggered:', event.gamma, event.beta, event.alpha);
    
    if (!deviceOrientationSupported || gameOver) {
        console.log('Orientation not supported or game over');
        return;
    }
    
    // gamma - наклон влево/вправо (-90 до 90)
    let tilt = event.gamma;
    
    if (tilt === null || tilt === undefined) {
        console.log('Tilt is null or undefined');
        return;
    }
    
    console.log('Current tilt:', tilt, 'Threshold:', tiltThreshold);
    
    // Применяем мертвую зону и чувствительность
    if (Math.abs(tilt) > tiltThreshold) {
        velocityX = tilt * tiltSensitivity;
        
        // Ограничиваем скорость
        if (velocityX > 6) velocityX = 6;
        if (velocityX < -6) velocityX = -6;
        
        console.log('Setting velocityX to:', velocityX);
        
        // Меняем спрайт в зависимости от направления
        if (velocityX > 0) {
            doodler.img = doodlerRightImg;
        } else {
            doodler.img = doodlerLeftImg;
        }
    } else {
        // В мертвой зоне - замедляем движение
        velocityX *= 0.8;
        console.log('In dead zone, slowing down velocityX to:', velocityX);
    }
}

function initOrientationControl() {
    console.log('Initializing orientation control...');
    
    // Проверяем, является ли устройство iOS Safari
    const isIOSSafari = /iPad|iPhone|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
    
    console.log('User Agent:', navigator.userAgent);
    console.log('Is iOS Safari:', isIOSSafari);
    console.log('DeviceOrientationEvent type:', typeof DeviceOrientationEvent);
    
    if (typeof DeviceOrientationEvent === 'undefined') {
        console.log('DeviceOrientationEvent not supported');
        return;
    }
    
    // Для iOS 13+ в Safari нужно запросить разрешение
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        console.log('Permission required for DeviceOrientation');
        
        // Добавляем обработчик клика для запроса разрешения
        document.addEventListener('click', requestOrientationPermission, { once: true });
        document.addEventListener('touchstart', requestOrientationPermission, { once: true });
        
    } else {
        // Для Android и старых iOS
        console.log('No permission required, setting up orientation listener');
        deviceOrientationSupported = true;
        window.addEventListener('deviceorientation', handleOrientation);
        
        // Также пробуем DeviceMotionEvent как альтернативу
        if (typeof DeviceMotionEvent !== 'undefined') {
            console.log('Also setting up DeviceMotionEvent as backup');
            window.addEventListener('devicemotion', handleMotion);
        }
    }
}

function requestOrientationPermission() {
    console.log('Requesting orientation permission...');
    
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission()
            .then(response => {
                console.log('DeviceOrientation permission response:', response);
                if (response === 'granted') {
                    deviceOrientationSupported = true;
                    window.addEventListener('deviceorientation', handleOrientation);
                    console.log('Orientation permission granted, listener added');
                    
                    // Также запрашиваем разрешение для DeviceMotionEvent
                    if (typeof DeviceMotionEvent.requestPermission === 'function') {
                        DeviceMotionEvent.requestPermission()
                            .then(motionResponse => {
                                console.log('DeviceMotion permission response:', motionResponse);
                                if (motionResponse === 'granted') {
                                    window.addEventListener('devicemotion', handleMotion);
                                    console.log('Motion permission granted, listener added');
                                }
                            })
                            .catch(error => console.error('DeviceMotion permission error:', error));
                    }
                } else {
                    console.log('Orientation permission denied');
                }
            })
            .catch(error => {
                console.error('Ошибка при запросе разрешения:', error);
            });
    }
}

// Тестовая функция для проверки гироскопа
function testOrientation() {
    console.log('Testing orientation support...');
    
    if (typeof DeviceOrientationEvent !== 'undefined') {
        console.log('DeviceOrientationEvent is available');
        
        // Простой тест слушателя
        const testHandler = function(event) {
            console.log('TEST: Orientation event received:', {
                alpha: event.alpha,
                beta: event.beta,
                gamma: event.gamma
            });
            // Удаляем тестовый слушатель после первого события
            window.removeEventListener('deviceorientation', testHandler);
        };
        
        window.addEventListener('deviceorientation', testHandler);
        
        // Если через 3 секунды событие не пришло, выводим сообщение
        setTimeout(() => {
            window.removeEventListener('deviceorientation', testHandler);
            console.log('TEST: No orientation events received within 3 seconds');
        }, 3000);
    } else {
        console.log('DeviceOrientationEvent is not available');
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

    for (let i = 0; i < (isMobile ? 8 : 6); i++) { // Меньше платформ для ПК
        let randomX = Math.floor(Math.random() * (boardWidth - platformWidth));
        let platformSpacing = isMobile ? Math.min(75, boardHeight * 0.12) : 75; // Фиксированное расстояние для ПК
        let platform = {
            img : platformImg,
            x : randomX,
            y : boardHeight - platformSpacing*i - 150,
            width : platformWidth,
            height : platformHeight
        }
    
        platformArray.push(platform);
    }
}

function newPlatform() {
    let randomX = Math.floor(Math.random() * (boardWidth - platformWidth)); // Используем полную ширину экрана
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

function addTouchControls() {
    let touchStartX = 0;
    let touchStartY = 0;
    let isTouching = false;
    
    board.addEventListener('touchstart', function(e) {
        e.preventDefault();
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        isTouching = true;
        
        // Если игра окончена и пользователь коснулся экрана - перезапускаем
        if (gameOver) {
            restartGame();
        }
    });
    
    board.addEventListener('touchmove', function(e) {
        e.preventDefault();
        if (!isTouching || gameOver) return;
        
        let touchX = e.touches[0].clientX;
        let deltaX = touchX - touchStartX;
        
        // Конвертируем движение пальца в скорость
        velocityX = deltaX * 0.1;
        
        // Ограничиваем скорость
        if (velocityX > 6) velocityX = 6;
        if (velocityX < -6) velocityX = -6;
        
        // Меняем спрайт в зависимости от направления
        if (velocityX > 1) {
            doodler.img = doodlerRightImg;
        } else if (velocityX < -1) {
            doodler.img = doodlerLeftImg;
        }
    });
    
    board.addEventListener('touchend', function(e) {
        e.preventDefault();
        isTouching = false;
        velocityX *= 0.8; // Замедляем при отпускании
    });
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
    placePlatforms();
}

function drawTiltIndicator() {
    const indicatorY = 50;
    const indicatorCenterX = boardWidth / 2;
    const indicatorWidth = 100;
    const indicatorHeight = 8;
    
    // Рисуем фон индикатора
    context.fillStyle = "rgba(0, 0, 0, 0.3)";
    context.fillRect(indicatorCenterX - indicatorWidth/2, indicatorY, indicatorWidth, indicatorHeight);
    
    // Рисуем индикатор наклона
    const tiltPosition = (velocityX / 6) * (indicatorWidth / 2); // Нормализуем к ширине индикатора
    context.fillStyle = velocityX > 0 ? "#4caf50" : velocityX < 0 ? "#f44336" : "#9e9e9e";
    context.fillRect(indicatorCenterX + tiltPosition - 2, indicatorY - 2, 4, indicatorHeight + 4);
}

function handleMotion(event) {
    if (!deviceOrientationSupported || gameOver) {
        return;
    }
    
    // Используем acceleration или accelerationIncludingGravity
    const acceleration = event.acceleration || event.accelerationIncludingGravity;
    
    if (acceleration && acceleration.x !== null) {
        console.log('Motion event - acceleration.x:', acceleration.x);
        
        // Конвертируем ускорение в движение (инвертируем для правильного направления)
        let motionVelocity = -acceleration.x * 2;
        
        // Применяем фильтр для устранения шума
        if (Math.abs(motionVelocity) > 0.5) {
            velocityX = motionVelocity;
            
            // Ограничиваем скорость
            if (velocityX > 6) velocityX = 6;
            if (velocityX < -6) velocityX = -6;
            
            // Меняем спрайт в зависимости от направления
            if (velocityX > 0) {
                doodler.img = doodlerRightImg;
            } else {
                doodler.img = doodlerLeftImg;
            }
        }
    }
}

function handleResize() {
    // Определяем тип устройства заново
    isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;
    
    // Обновляем размеры canvas
    if (isMobile) {
        boardWidth = window.innerWidth;
        boardHeight = window.innerHeight;
    } else {
        boardWidth = Math.min(400, window.innerWidth * 0.8);
        boardHeight = Math.min(600, window.innerHeight * 0.9);
    }
    
    board.width = boardWidth;
    board.height = boardHeight;
    
    // Обновляем размеры элементов
    if (isMobile) {
        doodlerWidth = Math.max(46, window.innerWidth * 0.12);
        doodlerHeight = Math.max(46, window.innerWidth * 0.12);
        platformWidth = Math.max(80, window.innerWidth * 0.2);
        platformHeight = Math.max(20, window.innerWidth * 0.05);
        initialVelocityY = Math.max(-8, -window.innerHeight * 0.015);
    } else {
        doodlerWidth = 46;
        doodlerHeight = 46;
        platformWidth = 60;
        platformHeight = 18;
        initialVelocityY = -8;
    }
    
    // Обновляем позицию персонажа пропорционально
    doodlerX = boardWidth/2 - doodlerWidth/2;
    if (!gameOver) {
        doodler.x = doodlerX;
        doodler.width = doodlerWidth;
        doodler.height = doodlerHeight;
    }
}