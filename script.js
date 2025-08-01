// Game variables
let baseSize = 21;
let difficultyLevel = 0;
let playCount = 0;
let size = baseSize;
let currentDifficulty = "normal";
let currentGoalDifficulty = "normal"; // Độ khó của điểm đến
let maze = [];
let player = { x: 1, y: 1 };
let goal = { x: size - 2, y: size - 2 };
let randomizePositions = true; // Biến để kiểm soát việc ngẫu nhiên hóa vị trí bắt đầu và kết thúc
const container = document.getElementById("maze");
const deadEndsDisplay = document.getElementById("deadEnds");
const startTimeDisplay = document.getElementById("startTime");
const finalTimeDisplay = document.getElementById("finalTime");
const rankingsList = document.getElementById("rankings");
const playerNameDisplay = document.getElementById("playerNameDisplay");

const shortestPathDisplay = document.getElementById("shortestPath");
const stepCountDisplay = document.getElementById("stepCount");

let deadEndCount = 0;
let stepCount = 0;
let startTime = 0;
let playerName = "";
let autoPath = [];
let wrongPaths = [];
let hintPaths = [];
let visitedCells = [];
let timerInterval;
let shortestPathLength = 0;

// Icon customization
let currentPlayerIcon = "🚀";
let currentWallIcon = "🧱";
let currentGoalIcon = "🏆";
let aiAnalysisActive = false;

// Initialize maze array
function initMazeArray() {
  maze = Array(size)
    .fill()
    .map(() => Array(size).fill(0));
}

// Get player name from localStorage
function askPlayerName() {
  const profile = JSON.parse(localStorage.getItem("playerProfile") || "{}");
  playerName = profile.name || "Người chơi";
  if (playerNameDisplay) {
    playerNameDisplay.textContent = playerName;
  }
  loadPlayerAvatar();
}

// Load player avatar from localStorage
function loadPlayerAvatar() {
  const savedAvatar = localStorage.getItem(`avatar_${playerName}`);
  const avatarElement = document.getElementById("playerAvatar");

  if (avatarElement) {
    if (savedAvatar) {
      avatarElement.innerHTML = `<img src="${savedAvatar}" alt="Avatar">`;
    } else {
      avatarElement.innerHTML = "👤";
    }
  }
}

// Change avatar function
function changeAvatar() {
  document.getElementById("avatarInput").click();
}

// Upload avatar function
function uploadAvatar(event) {
  const file = event.target.files[0];
  if (file && file.type.startsWith("image/")) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const avatarData = e.target.result;
      localStorage.setItem(`avatar_${playerName}`, avatarData);
      loadPlayerAvatar();
    };
    reader.readAsDataURL(file);
  }
}

// Format time in seconds
function formatTime(ms) {
  return (ms / 1000).toFixed(2);
}

// Start timer
function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    startTimeDisplay.textContent = formatTime(elapsed) + " giây";
  }, 100);
}

// Update leaderboard with new score
function updateLeaderboard(newTime) {
  const key = "maze_highscores";
  let scores = JSON.parse(localStorage.getItem(key) || "[]");

  let cleanPlayerName = playerName;
  if (typeof playerName === "string" && playerName.startsWith("{")) {
    try {
      const userObj = JSON.parse(playerName);
      cleanPlayerName = userObj.fullName || userObj.username || "Người chơi";
    } catch (e) {
      cleanPlayerName = "Người chơi";
    }
  }

  scores.push({ name: cleanPlayerName, time: newTime });
  scores.sort((a, b) => a.time - b.time);
  scores = scores.slice(0, 5);
  localStorage.setItem(key, JSON.stringify(scores));
  renderLeaderboard(scores);
}

// Render leaderboard
function renderLeaderboard(scores) {
  const emojis = ["🥇 😂", "🥈 ❤️", "🥉 😂", "🏅 ❤️", "🏅 😂"];
  rankingsList.innerHTML = scores
    .map((s, i) => {
      let displayName = s.name;
      if (typeof s.name === "string" && s.name.startsWith("{")) {
        try {
          const userObj = JSON.parse(s.name);
          displayName = userObj.fullName || userObj.username || "Người chơi";
        } catch (e) {
          displayName = "Người chơi";
        }
      }
      return `<li>${emojis[i] || "🏅"} Hạng ${
        i + 1
      }: ${displayName} - ${formatTime(s.time)} giây</li>`;
    })
    .join("");
}

// Load leaderboard from localStorage
function loadLeaderboard() {
  const scores = JSON.parse(localStorage.getItem("maze_highscores") || "[]");
  renderLeaderboard(scores);
}

// Reset leaderboard
function resetLeaderboard() {
  if (confirm("Bạn có chắc muốn xóa bảng xếp hạng không?")) {
    localStorage.removeItem("maze_highscores");
    loadLeaderboard();
  }
}

// ========== BFS #1: Tính đường đi ngắn nhất ==========
function calculateShortestPath() {
  // Tạo hàng đợi BFS, mảng đánh dấu đã thăm, và mảng lưu cha của từng ô
  const queue = [];
  const visited = Array(size)
    .fill()
    .map(() => Array(size).fill(false)); // visited[y][x] = true nếu ô (x,y) đã thăm
  const parent = Array(size)
    .fill()
    .map(() => Array(size).fill(null)); // Lưu lại cha của mỗi ô để truy vết đường đi

  // Bắt đầu BFS từ vị trí người chơi
  queue.push({ x: player.x, y: player.y }); // Thêm ô bắt đầu vào hàng đợi
  visited[player.y][player.x] = true; // Đánh dấu ô bắt đầu là đã thăm

  // Khai báo 4 hướng di chuyển: lên, phải, xuống, trái
  const dirs = [
    { dx: 0, dy: -1 }, // lên
    { dx: 1, dy: 0 }, // phải
    { dx: 0, dy: 1 }, // xuống
    { dx: -1, dy: 0 }, // trái
  ];

  // Vòng lặp chính BFS: chạy cho đến khi hàng đợi rỗng
  while (queue.length) {
    const current = queue.shift(); // Lấy phần tử đầu hàng đợi

    // Nếu đến được đích, bắt đầu truy vết ngược đường đi từ đích về đầu
    if (current.x === goal.x && current.y === goal.y) {
      let pathCells = []; // Mảng chứa các ô thuộc đường đi ngắn nhất
      let cur = goal;
      while (cur) {
        pathCells.push(cur); // Thêm ô hiện tại vào danh sách đường đi
        cur = parent[cur.y][cur.x]; // Quay lại ô cha
      }

      shortestPathLength = pathCells.length; // Lưu độ dài đường đi ngắn nhất
      shortestPathDisplay.textContent = shortestPathLength; // Hiển thị độ dài đường đi
      return;
    }

    // Duyệt các ô lân cận theo 4 hướng
    for (let d of dirs) {
      const nx = current.x + d.dx; // Tọa độ x mới
      const ny = current.y + d.dy; // Tọa độ y mới

      // Kiểm tra nếu là ô hợp lệ (là đường đi) và chưa thăm
      if (maze[ny]?.[nx] === 1 && !visited[ny][nx]) {
        visited[ny][nx] = true; // Đánh dấu đã thăm
        parent[ny][nx] = current; // Ghi nhớ ô cha
        queue.push({ x: nx, y: ny }); // Thêm vào hàng đợi để duyệt tiếp
      }
    }
  }
}

// ========== END BFS #1 ==========

// Hàm tạo vị trí ngẫu nhiên cho điểm bắt đầu và điểm kết thúc
function setRandomPositions() {
  if (!randomizePositions) {
    // Nếu không sử dụng vị trí ngẫu nhiên, dùng vị trí mặc định
    player = { x: 1, y: 1 };
    goal = { x: size - 2, y: size - 2 };
    return;
  }

  // Tìm tất cả các ô đường đi hợp lệ
  const validCells = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (maze[y][x] === 1) {
        validCells.push({ x, y });
      }
    }
  }

  // Nếu không có đủ ô hợp lệ, dùng vị trí mặc định
  if (validCells.length < 2) {
    player = { x: 1, y: 1 };
    goal = { x: size - 2, y: size - 2 };
    return;
  }

  // Chọn ngẫu nhiên vị trí bắt đầu
  const startIndex = Math.floor(Math.random() * validCells.length);
  player = { x: validCells[startIndex].x, y: validCells[startIndex].y };

  // Loại bỏ vị trí bắt đầu khỏi danh sách để tránh trùng lặp
  validCells.splice(startIndex, 1);

  // Chọn điểm đến dựa trên độ khó
  if (currentGoalDifficulty === "normal") {
    // Chế độ bình thường: chọn ngẫu nhiên
    const endIndex = Math.floor(Math.random() * validCells.length);
    goal = { x: validCells[endIndex].x, y: validCells[endIndex].y };
  } else if (currentGoalDifficulty === "hard") {
    // Chế độ khó: chọn điểm xa nhất có thể từ điểm bắt đầu
    let maxDistance = 0;
    let farthestCell = validCells[0];

    for (const cell of validCells) {
      const distance =
        Math.abs(cell.x - player.x) + Math.abs(cell.y - player.y);
      if (distance > maxDistance) {
        maxDistance = distance;
        farthestCell = cell;
      }
    }

    goal = { x: farthestCell.x, y: farthestCell.y };
  } else if (currentGoalDifficulty === "extreme") {
    // Chế độ cực khó: chọn điểm khó tiếp cận (có ít đường đi đến)
    // Tính số đường đi đến mỗi ô
    const accessScores = validCells.map((cell) => {
      let accessCount = 0;
      const dirs = [
        { dx: 0, dy: -1 },
        { dx: 1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 0 },
      ];

      for (const dir of dirs) {
        const nx = cell.x + dir.dx;
        const ny = cell.y + dir.dy;
        if (maze[ny]?.[nx] === 1) {
          accessCount++;
        }
      }

      return { cell, accessCount };
    });

    // Sắp xếp theo số đường đi tăng dần (càng ít đường đi càng khó tiếp cận)
    accessScores.sort((a, b) => a.accessCount - b.accessCount);

    // Chọn một trong số các ô khó tiếp cận nhất (20% đầu tiên)
    const hardestCellsCount = Math.max(
      1,
      Math.floor(accessScores.length * 0.2)
    );
    const randomIndex = Math.floor(Math.random() * hardestCellsCount);
    goal = {
      x: accessScores[randomIndex].cell.x,
      y: accessScores[randomIndex].cell.y,
    };
  }
}

// Generate maze with multiple branches
function generateMaze() {
  initMazeArray();
  const stack = [{ x: 1, y: 1 }];
  maze[1][1] = 1;

  const dirs = [
    { dx: 0, dy: -2 },
    { dx: 2, dy: 0 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 },
  ];

  // First pass: Create main paths
  while (stack.length) {
    const current = stack.at(-1);
    const neighbors = dirs
      .map((d) => ({
        x: current.x + d.dx,
        y: current.y + d.dy,
        betweenX: current.x + d.dx / 2,
        betweenY: current.y + d.dy / 2,
      }))
      .filter(
        (n) =>
          n.x > 0 &&
          n.y > 0 &&
          n.x < size - 1 &&
          n.y < size - 1 &&
          maze[n.y][n.x] === 0
      );

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      neighbors.sort(() => Math.random() - 0.5);
      const next = neighbors[0];
      maze[next.betweenY][next.betweenX] = 1;
      maze[next.y][next.x] = 1;
      stack.push({ x: next.x, y: next.y });
    }
  }

  // Second pass: Add extra branches and loops
  for (let attempts = 0; attempts < size * 2; attempts++) {
    const x = 1 + Math.floor((Math.random() * (size - 2)) / 2) * 2;
    const y = 1 + Math.floor((Math.random() * (size - 2)) / 2) * 2;

    if (maze[y][x] === 1) {
      const validDirs = dirs.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        const bx = x + d.dx / 2;
        const by = y + d.dy / 2;
        return (
          nx > 0 &&
          ny > 0 &&
          nx < size - 1 &&
          ny < size - 1 &&
          maze[ny][nx] === 1 &&
          maze[by][bx] === 0
        );
      });

      if (validDirs.length > 0 && Math.random() < 0.3) {
        const dir = validDirs[Math.floor(Math.random() * validDirs.length)];
        maze[y + dir.dy / 2][x + dir.dx / 2] = 1;
      }
    }
  }

  // Đặt vị trí ngẫu nhiên cho điểm bắt đầu và kết thúc
  setRandomPositions();

  calculateShortestPath();
}

// Draw maze on screen
function drawMaze() {
  const cellSize = Math.max(12, Math.min(20, Math.floor(600 / size)));
  container.style.gridTemplateColumns = `repeat(${size}, ${cellSize}px)`;
  container.innerHTML = "";

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const div = document.createElement("div");
      div.classList.add("cell");
      div.style.width = cellSize + "px";
      div.style.height = cellSize + "px";

      if (x === player.x && y === player.y) {
        div.classList.add("player");
        div.setAttribute("data-icon", currentPlayerIcon);
      } else if (x === goal.x && y === goal.y) {
        div.classList.add("goal");
        div.setAttribute("data-icon", currentGoalIcon);
      } else if (autoPath.some((p) => p.x === x && p.y === y)) {
        div.classList.add("auto-path");
      } else if (hintPaths.some((p) => p.x === x && p.y === y)) {
        div.classList.add("hint-path");
      } else if (wrongPaths.some((p) => p.x === x && p.y === y)) {
        div.classList.add("wrong-path");
      } else if (visitedCells.some((p) => p.x === x && p.y === y)) {
        div.classList.add("visited");
      } else {
        if (maze[y][x] === 1) {
          div.classList.add("path");
        } else {
          div.classList.add("wall");
          div.setAttribute("data-icon", currentWallIcon);
        }
      }

      container.appendChild(div);
    }
  }
}

// Di chuyển người chơi với hoạt ảnh mượt
function move(dx, dy) {
  const nx = player.x + dx;
  const ny = player.y + dy;

  if (maze[ny]?.[nx] === 1 || (nx === goal.x && ny === goal.y)) {
    // Thêm vị trí hiện tại vào danh sách đã đi qua
    if (!visitedCells.some((p) => p.x === player.x && p.y === player.y)) {
      visitedCells.push({ x: player.x, y: player.y });
    }

    // Kiểm tra nếu vị trí hiện tại là đường cụt
    if (
      isDeadEnd(player.x, player.y) &&
      !wrongPaths.some((p) => p.x === player.x && p.y === player.y)
    ) {
      wrongPaths.push({ x: player.x, y: player.y });
      updateAIAnalysis("Phát hiện đường cụt! Đã đánh dấu.");
    }

    // Hoạt ảnh di chuyển mượt
    const oldPlayer = { x: player.x, y: player.y };
    player.x = nx;
    player.y = ny;
    stepCount++;
    stepCountDisplay.textContent = stepCount;

    // Xóa gợi ý khi người chơi di chuyển
    if (hintPaths.length > 0) {
      hintPaths = [];
    }

    // Thực hiện hoạt ảnh di chuyển
    animatePlayerMove(oldPlayer, player);

    if (player.x === goal.x && player.y === goal.y) {
      clearInterval(timerInterval);
      const timeTaken = Date.now() - startTime;
      finalTimeDisplay.textContent = formatTime(timeTaken);
      updateLeaderboard(timeTaken);
      updateAIAnalysis("🎉 Chúc mừng! Bạn đã hoàn thành mê cung!");
      setTimeout(
        () => (document.getElementById("winOverlay").style.display = "flex"),
        300
      );
    }
  } else {
    deadEndCount++;
    deadEndsDisplay.textContent = deadEndCount;
    updateAIAnalysis("Va vào tường! Hãy thử hướng khác.");
    // Hoạt ảnh rung khi va vào tường
    shakePlayer();
  }
}

// Hoạt ảnh di chuyển người chơi
function animatePlayerMove(from, to) {
  drawMaze();
  analyzePlayerMovement();
}

// Hoạt ảnh rung khi va vào tường
function shakePlayer() {
  const playerCell = container.children[player.y * size + player.x];
  if (playerCell) {
    playerCell.style.animation = "shake 0.3s ease-in-out";
    setTimeout(() => {
      playerCell.style.animation = "";
    }, 300);
  }
}

// Check if current position is a dead end
function isDeadEnd(x, y) {
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  let validMoves = 0;
  for (let d of dirs) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (maze[ny]?.[nx] === 1 || (nx === goal.x && ny === goal.y)) {
      validMoves++;
    }
  }

  return validMoves === 1; // Dead end if only one valid move (the way we came from)
}

// Change difficulty
function changeDifficulty() {
  currentDifficulty = document.getElementById("difficultySelect").value;
  switch (currentDifficulty) {
    case "easy":
      baseSize = 15;
      break;
    case "normal":
      baseSize = 21;
      break;
    case "hard":
      baseSize = 25;
      break;
  }
  restartGame();
}

// Change position mode (random or fixed)
function changePositionMode() {
  const positionMode = document.getElementById("positionSelect").value;
  randomizePositions = positionMode === "random";
  savePositionMode(); // Lưu tùy chọn vào localStorage
  updateAIAnalysis(
    randomizePositions
      ? "Đã chuyển sang chế độ vị trí ngẫu nhiên"
      : "Đã chuyển sang chế độ vị trí cố định"
  );
  restartGame();
}

// Change goal difficulty
function changeGoalDifficulty() {
  currentGoalDifficulty = document.getElementById("goalDifficultySelect").value;
  saveGoalDifficulty(); // Lưu tùy chọn vào localStorage

  let message = "";
  switch (currentGoalDifficulty) {
    case "normal":
      message = "Đã chuyển sang chế độ đích đến bình thường";
      break;
    case "hard":
      message = "Đã chuyển sang chế độ đích đến khó (xa hơn)";
      break;
    case "extreme":
      message = "Đã chuyển sang chế độ đích đến cực khó (khó tiếp cận)";
      break;
  }

  updateAIAnalysis(message);
  restartGame();
}

// Icon customization functions
function changePlayerIcon() {
  currentPlayerIcon = document.getElementById("playerIcon").value;
  saveIconPreferences();
  drawMaze();
  updateAIAnalysis("Đã thay đổi icon người chơi thành " + currentPlayerIcon);
}

function changeWallIcon() {
  currentWallIcon = document.getElementById("wallIcon").value;
  saveIconPreferences();
  drawMaze();
  updateAIAnalysis("Đã thay đổi icon tường thành " + currentWallIcon);
}

function changeGoalIcon() {
  currentGoalIcon = document.getElementById("goalIcon").value;
  saveIconPreferences();
  drawMaze();
  updateAIAnalysis("Đã thay đổi icon đích đến thành " + currentGoalIcon);
}

// AI Analysis functions
function updateAIAnalysis(message) {
  const aiThinking = document.getElementById("aiThinking");
  const thinkingIndicator = document.getElementById("thinkingIndicator");

  aiThinking.textContent = message;
  thinkingIndicator.style.animation = "thinking 0.5s ease-in-out 3";

  setTimeout(() => {
    thinkingIndicator.style.animation = "thinking 2s ease-in-out infinite";
  }, 1500);
}

function analyzePlayerMovement() {
  if (!aiAnalysisActive) return;

  const messages = [
    "Phân tích đường đi của bạn...",
    "Tìm thấy " + wrongPaths.length + " đường cụt",
    "Đề xuất hướng tối ưu...",
    "Hiệu suất: " + Math.max(0, 100 - wrongPaths.length * 5) + "%",
  ];

  const randomMessage = messages[Math.floor(Math.random() * messages.length)];
  updateAIAnalysis(randomMessage);
}

// ========== BFS #2: Gợi í ==========
function showHint() {
  if (hintPaths.length > 0) {
    hintPaths = [];
    drawMaze();
    updateAIAnalysis("Đã ẩn gợi ý");
    return;
  }

  updateAIAnalysis("Đang tính toán gợi ý tối ưu...");
  aiAnalysisActive = true;

  // BFS Setup: Calculate next best moves (3-5 steps)
  const queue = [];
  const visited = Array(size)
    .fill()
    .map(() => Array(size).fill(false));
  const parent = Array(size)
    .fill()
    .map(() => Array(size).fill(null));

  // BFS Start: Add current player position
  queue.push({ x: player.x, y: player.y });
  visited[player.y][player.x] = true;

  // BFS Directions: 4-way movement
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  // BFS Main Loop: Find path to goal
  while (queue.length) {
    const current = queue.shift(); // BFS: FIFO processing
    if (current.x === goal.x && current.y === goal.y) break;
    // BFS Expansion: Check all neighbors
    for (let d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (maze[ny]?.[nx] === 1 && !visited[ny][nx]) {
        visited[ny][nx] = true;
        parent[ny][nx] = current; // BFS: Track parent
        queue.push({ x: nx, y: ny }); // BFS: Add to queue
      }
    }
  }

  // BFS Path Reconstruction: Get hint path (next 3-5 steps)
  let cur = goal;
  let hintPath = [];
  while (cur && !(cur.x === player.x && cur.y === player.y)) {
    hintPath.push(cur);
    cur = parent[cur.y][cur.x]; // BFS: Follow parent chain
  }

  hintPath.reverse();
  hintPaths = hintPath.slice(0, Math.min(5, hintPath.length));

  drawMaze();
  updateAIAnalysis(`Gợi ý: ${hintPaths.length} bước tiếp theo được đánh dấu`);

  // Auto hide hint after 10 seconds
  setTimeout(() => {
    if (hintPaths.length > 0) {
      hintPaths = [];
      drawMaze();
      updateAIAnalysis("Gợi ý đã tự động ẩn");
    }
  }, 10000);
}
// ========== END BFS #2 ==========

// Restart game
function restartGame() {
  playerName = "";
  askPlayerName();

  size = baseSize;
  // Không cần đặt vị trí player và goal ở đây nữa
  // vì chúng sẽ được đặt trong hàm setRandomPositions()
  autoPath = [];
  wrongPaths = [];
  hintPaths = [];
  visitedCells = [];
  deadEndCount = 0;
  stepCount = 0;
  aiAnalysisActive = true;
  deadEndsDisplay.textContent = 0;
  stepCountDisplay.textContent = 0;
  startTime = Date.now();
  startTimer();

  generateMaze();
  drawMaze();

  // Hiển thị số ô đường đi hiện tại khi bắt đầu game
  const currentPath = calculateCurrentPath();
  shortestPathDisplay.textContent = currentPath.length;

  // Hiển thị vị trí hiện tại khi bắt đầu game
  document.getElementById("currentCell").textContent = 0;

  // Hiển thị thông báo phù hợp với chế độ đã chọn
  let message = "Mê cung mới đã được tạo!";

  if (randomizePositions) {
    message +=
      " Vị trí " +
      (currentGoalDifficulty !== "normal"
        ? "đã được đặt ngẫu nhiên"
        : "ngẫu nhiên");

    if (currentGoalDifficulty === "hard") {
      message += " với đích đến ở xa!";
    } else if (currentGoalDifficulty === "extreme") {
      message += " với đích đến rất khó tiếp cận!";
    } else {
      message += "!";
    }
  } else {
    message += " Vị trí cố định!";
  }

  updateAIAnalysis(message);

  document.getElementById("winOverlay").style.display = "none";
}

// Close win overlay
function closeWinOverlay() {
  document.getElementById("winOverlay").style.display = "none";
}

// ========== BFS #3: Giải tự động ==========
function autoSolve() {
  const queue = []; // Hàng đợi dùng trong BFS
  const visited = Array(size)
    .fill()
    .map(() => Array(size).fill(false)); // Đánh dấu ô đã đi
  const parent = Array(size)
    .fill()
    .map(() => Array(size).fill(null)); // Lưu đường đi ngược
  const allExplored = []; // Lưu toàn bộ ô đã duyệt
  autoPath = []; // Đường đi đúng từ người chơi đến đích
  wrongPaths = []; // Các ô duyệt sai, không thuộc đường đúng

  queue.push({ x: player.x, y: player.y }); // Thêm vị trí bắt đầu vào hàng đợi
  visited[player.y][player.x] = true; // Đánh dấu vị trí bắt đầu đã duyệt

  const dirs = [
    // 4 hướng di chuyển: trên, phải, dưới, trái
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  while (queue.length) {
    // Lặp đến khi hàng đợi rỗng
    const current = queue.shift(); // Lấy ô đầu tiên từ hàng đợi
    allExplored.push(current); // Lưu lại ô đã duyệt

    if (current.x === goal.x && current.y === goal.y) break; // Gặp đích thì thoát vòng lặp

    for (let d of dirs) {
      // Kiểm tra 4 hướng di chuyển
      const nx = current.x + d.dx; // Tính tọa độ x mới
      const ny = current.y + d.dy; // Tính tọa độ y mới

      if (maze[ny]?.[nx] === 1 && !visited[ny][nx]) {
        // Nếu là đường đi và chưa duyệt
        visited[ny][nx] = true; // Đánh dấu đã duyệt
        parent[ny][nx] = current; // Lưu ô cha để truy ngược đường
        queue.push({ x: nx, y: ny }); // Thêm vào hàng đợi
      }
    }
  }

  let cur = goal; // Bắt đầu truy ngược từ ô đích
  while (cur && !(cur.x === player.x && cur.y === player.y)) {
    autoPath.push(cur); // Thêm ô hiện tại vào đường đi đúng
    cur = parent[cur.y][cur.x]; // Lùi về ô cha
  }

  autoPath.reverse(); // Đảo ngược đường đi từ đầu đến đích

  wrongPaths = allExplored.filter(
    (
      cell // Tìm các ô sai (không nằm trong đường đúng)
    ) =>
      !autoPath.some((p) => p.x === cell.x && p.y === cell.y) &&
      !(cell.x === player.x && cell.y === player.y)
  );

  updateAIAnalysis(
    `AI giải: ${wrongPaths.length} sai, ${autoPath.length} đúng`
  ); // Thông báo kết quả

  drawMaze(); // Vẽ lại mê cung với đường đi đúng và sai

  let i = 0; // Biến đếm để di chuyển từng bước
  const interval = setInterval(() => {
    if (i >= autoPath.length) {
      // Nếu đi hết đường thì kết thúc
      clearInterval(interval); // Dừng chạy tự động
      clearInterval(timerInterval); // Dừng đồng hồ thời gian
      const timeTaken = Date.now() - startTime; // Tính thời gian đã chơi
      finalTimeDisplay.textContent = formatTime(timeTaken); // Hiển thị thời gian
      updateLeaderboard(timeTaken); // Cập nhật bảng xếp hạng
      updateAIAnalysis("AI hoàn thành!"); // Thông báo đã xong
      setTimeout(
        () => (document.getElementById("winOverlay").style.display = "flex"),
        300
      ); // Hiện hộp chúc mừng
      return;
    }

    player = autoPath[i++]; // Di chuyển người chơi theo đường đúng
    drawMaze(); // Vẽ lại mê cung tại mỗi bước đi
  }, 100); // Cách mỗi 100ms thì đi 1 bước

  // Sau khi tính đường đi tự động:
  const currentPath = calculateCurrentPath();
  document.getElementById("currentCell").textContent = currentPath.length;
}

// ========== END BFS #3 ==========

// Event listeners
document.addEventListener("keydown", (e) => {
  switch (e.key.toLowerCase()) {
    case "w":
      move(0, -1);
      break;
    case "s":
      move(0, 1);
      break;
    case "a":
      move(-1, 0);
      break;
    case "d":
      move(1, 0);
      break;
  }
});

// Initialize game
askPlayerName();
startTime = Date.now();
startTimer();
generateMaze();
drawMaze();
loadLeaderboard();
aiAnalysisActive = true;
updateAIAnalysis("Chào mừng đến với Mê Cung Neon! Sử dụng WASD để di chuyển.");

// Initialize icon selectors with default values
function initializeIconSelectors() {
  setTimeout(() => {
    const playerSelect = document.getElementById("playerIcon");
    const wallSelect = document.getElementById("wallIcon");
    const goalSelect = document.getElementById("goalIcon");

    if (playerSelect) playerSelect.value = currentPlayerIcon;
    if (wallSelect) wallSelect.value = currentWallIcon;
    if (goalSelect) goalSelect.value = currentGoalIcon;
  }, 100);
}

// Initialize position selector with current value
function initializePositionSelector() {
  setTimeout(() => {
    const positionSelect = document.getElementById("positionSelect");
    if (positionSelect) {
      positionSelect.value = randomizePositions ? "random" : "fixed";
    }
  }, 100);
}

// Initialize goal difficulty selector with current value
function initializeGoalDifficultySelector() {
  setTimeout(() => {
    const goalDifficultySelect = document.getElementById(
      "goalDifficultySelect"
    );
    if (goalDifficultySelect) {
      goalDifficultySelect.value = currentGoalDifficulty;
    }
  }, 100);
}

// Load saved icon preferences
function loadIconPreferences() {
  const savedPlayerIcon = localStorage.getItem("playerIcon");
  const savedWallIcon = localStorage.getItem("wallIcon");
  const savedGoalIcon = localStorage.getItem("goalIcon");
  const savedPositionMode = localStorage.getItem("positionMode");
  const savedGoalDifficulty = localStorage.getItem("goalDifficulty");

  if (savedPlayerIcon) currentPlayerIcon = savedPlayerIcon;
  if (savedWallIcon) currentWallIcon = savedWallIcon;
  if (savedGoalIcon) currentGoalIcon = savedGoalIcon;
  if (savedPositionMode) randomizePositions = savedPositionMode === "random";
  if (savedGoalDifficulty) currentGoalDifficulty = savedGoalDifficulty;

  initializeIconSelectors();
  initializePositionSelector();
  initializeGoalDifficultySelector();
}

// Save icon preferences
function saveIconPreferences() {
  localStorage.setItem("playerIcon", currentPlayerIcon);
  localStorage.setItem("wallIcon", currentWallIcon);
  localStorage.setItem("goalIcon", currentGoalIcon);
}

// Save position mode preference
function savePositionMode() {
  localStorage.setItem("positionMode", randomizePositions ? "random" : "fixed");
}

// Save goal difficulty preference
function saveGoalDifficulty() {
  localStorage.setItem("goalDifficulty", currentGoalDifficulty);
}

// Tính đường đi ngắn nhất từ vị trí hiện tại của player đến goal
function calculateCurrentPath() {
  const queue = [];
  const visited = Array(size)
    .fill()
    .map(() => Array(size).fill(false));
  const parent = Array(size)
    .fill()
    .map(() => Array(size).fill(null));

  queue.push({ x: player.x, y: player.y });
  visited[player.y][player.x] = true;

  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
  ];

  while (queue.length) {
    const current = queue.shift();
    if (current.x === goal.x && current.y === goal.y) {
      // Truy vết đường đi
      let path = [];
      let cur = goal;
      while (cur) {
        path.push(cur);
        cur = parent[cur.y][cur.x];
      }
      path.reverse();
      return path; // Trả về mảng các ô thuộc đường đi hiện tại
    }
    for (let d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (maze[ny]?.[nx] === 1 && !visited[ny][nx]) {
        visited[ny][nx] = true;
        parent[ny][nx] = current;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return []; // Không tìm thấy đường đi
}
