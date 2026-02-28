<template>
  <div class="particles">
    <div v-for="i in 30" :key="i" class="particle" :style="particleStyle(i)"></div>
  </div>
  
  <div class="game-container">
    <div class="game-header">
      <h1>✨ 俄罗斯方块 ✨</h1>
    </div>
    
    <div class="game-stats">
      <div class="stat">
        <div class="stat-label">分数</div>
        <div class="stat-value">{{ score }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">等级</div>
        <div class="stat-value">{{ level }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">行数</div>
        <div class="stat-value">{{ lines }}</div>
      </div>
    </div>
    
    <div class="game-wrapper">
      <div class="game-area">
        <canvas ref="canvasRef" :width="COLS * BLOCK_SIZE" :height="ROWS * BLOCK_SIZE"></canvas>
        <div class="controls">
          <p>⬅️ ➡️ 移动 | ⬆️ 旋转 | ⬇️ 加速 | 空格 落下</p>
          <button class="btn" @click="startGame">▶ 开始</button>
          <button class="btn" @click="togglePause">{{ isPaused ? '▶ 继续' : '⏸ 暂停' }}</button>
          <button class="btn btn-icon" @click="toggleSound">{{ sound.enabled.value ? '🔊' : '🔇' }}</button>
        </div>
      </div>
      
      <div class="side-panel">
        <div class="next-piece">
          <h3>下一个</h3>
          <canvas ref="nextCanvasRef" width="120" height="120"></canvas>
        </div>
      </div>
    </div>
    
    <div v-if="isGameOver && score > 0" class="game-over">
      <div class="game-over-content">
        <h2>🎮 游戏结束</h2>
        <p>最终分数</p>
        <div class="final-score">{{ score }}</div>
        <br>
        <button class="btn" @click="restartGame">🔄 再来一局</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useGameLogic } from './composables/useGameLogic'

const {
  board, currentPiece, nextPiece, score, level, lines,
  isPaused, isGameOver, combo, dropInterval,
  COLS, ROWS, BLOCK_SIZE,
  move, drop, hardDrop, rotate, getGhostPosition,
  startGame, togglePause, restartGame, sound
} = useGameLogic()

const canvasRef = ref(null)
const nextCanvasRef = ref(null)
let ctx = null
let nextCtx = null

function particleStyle(i) {
  return {
    left: Math.random() * 100 + '%',
    animationDelay: Math.random() * 15 + 's',
    animationDuration: 15 + Math.random() * 10 + 's'
  }
}

function drawBlock(context, x, y, color, size = BLOCK_SIZE, isGhost = false) {
  if (isGhost) {
    context.strokeStyle = color.main
    context.lineWidth = 2
    context.setLineDash([4, 4])
    context.strokeRect(x * size + 2, y * size + 2, size - 4, size - 4)
    context.setLineDash([])
    context.globalAlpha = 0.2
    context.fillStyle = color.main
    context.fillRect(x * size + 2, y * size + 2, size - 4, size - 4)
    context.globalAlpha = 1.0
  } else {
    const gradient = context.createLinearGradient(x * size, y * size, x * size + size, y * size + size)
    gradient.addColorStop(0, color.light)
    gradient.addColorStop(1, color.main)
    context.fillStyle = gradient
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2)
    context.fillStyle = 'rgba(255, 255, 255, 0.4)'
    context.fillRect(x * size + 2, y * size + 2, size - 4, size / 3)
    context.strokeStyle = color.dark
    context.lineWidth = 1
    context.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2)
  }
}

function draw() {
  if (!ctx) return
  
  // Clear and draw background
  ctx.fillStyle = 'rgba(10, 10, 20, 0.95)'
  ctx.fillRect(0, 0, COLS * BLOCK_SIZE, ROWS * BLOCK_SIZE)
  
  // Draw grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
  ctx.lineWidth = 1
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath()
    ctx.moveTo(i * BLOCK_SIZE, 0)
    ctx.lineTo(i * BLOCK_SIZE, ROWS * BLOCK_SIZE)
    ctx.stroke()
  }
  for (let i = 0; i <= ROWS; i++) {
    ctx.beginPath()
    ctx.moveTo(0, i * BLOCK_SIZE)
    ctx.lineTo(COLS * BLOCK_SIZE, i * BLOCK_SIZE)
    ctx.stroke()
  }
  
  // Draw board
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (board.value[row][col]) {
        drawBlock(ctx, col, row, board.value[row][col])
      }
    }
  }
  
  // Draw ghost and current piece
  if (currentPiece.value) {
    const ghostY = getGhostPosition()
    if (ghostY !== null && ghostY !== currentPiece.value.y) {
      for (let row = 0; row < currentPiece.value.shape.length; row++) {
        for (let col = 0; col < currentPiece.value.shape[row].length; col++) {
          if (currentPiece.value.shape[row][col]) {
            drawBlock(ctx, currentPiece.value.x + col, ghostY + row, currentPiece.value.color, BLOCK_SIZE, true)
          }
        }
      }
    }
    
    for (let row = 0; row < currentPiece.value.shape.length; row++) {
      for (let col = 0; col < currentPiece.value.shape[row].length; col++) {
        if (currentPiece.value.shape[row][col]) {
          drawBlock(ctx, currentPiece.value.x + col, currentPiece.value.y + row, currentPiece.value.color)
        }
      }
    }
  }
  
  // Draw next piece
  drawNextPiece()
  
  requestAnimationFrame(draw)
}

function drawNextPiece() {
  if (!nextCtx || !nextPiece.value) return
  
  nextCtx.fillStyle = 'rgba(10, 10, 20, 0.8)'
  nextCtx.fillRect(0, 0, 120, 120)
  
  const size = 20
  const offsetX = (120 - nextPiece.value.shape[0].length * size) / 2
  const offsetY = (120 - nextPiece.value.shape.length * size) / 2
  
  for (let row = 0; row < nextPiece.value.shape.length; row++) {
    for (let col = 0; col < nextPiece.value.shape[row].length; col++) {
      if (nextPiece.value.shape[row][col]) {
        drawBlock(nextCtx, (offsetX + col * size) / size, (offsetY + row * size) / size, nextPiece.value.color, size)
      }
    }
  }
}

function handleKeyPress(e) {
  if (isGameOver.value) return
  
  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault()
      move(-1)
      break
    case 'ArrowRight':
      e.preventDefault()
      move(1)
      break
    case 'ArrowDown':
      e.preventDefault()
      drop()
      break
    case 'ArrowUp':
      e.preventDefault()
      rotate()
      break
    case ' ':
      e.preventDefault()
      hardDrop()
      break
    case 'p':
    case 'P':
      togglePause()
      break
  }
}

function toggleSound() {
  sound.init()
  sound.resume()
  sound.toggle()
}

onMounted(() => {
  ctx = canvasRef.value.getContext('2d')
  nextCtx = nextCanvasRef.value.getContext('2d')
  draw()
  document.addEventListener('keydown', handleKeyPress)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyPress)
})

watch(dropInterval, (newInterval) => {
  if (!isGameOver.value) {
    // Restart game loop with new interval
  }
})
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  overflow: hidden;
}

body {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  font-family: 'Arial', sans-serif;
}

.particles {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.particle {
  position: absolute;
  width: 4px;
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  animation: float 15s infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(100vh) rotate(0deg); opacity: 0; }
  10% { opacity: 1; }
  90% { opacity: 1; }
  100% { transform: translateY(-100vh) rotate(720deg); opacity: 0; }
}

.game-container {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 25px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  position: relative;
  z-index: 1;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.game-header {
  text-align: center;
  margin-bottom: 10px;
}

.game-header h1 {
  font-size: 28px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  color: white;
}

.game-stats {
  display: flex;
  justify-content: center;
  gap: 15px;
  margin-bottom: 15px;
}

.stat {
  background: rgba(255, 255, 255, 0.1);
  padding: 10px 20px;
  border-radius: 12px;
  text-align: center;
  min-width: 80px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.stat-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  margin-bottom: 4px;
}

.stat-value {
  font-weight: bold;
  font-size: 22px;
  color: white;
}

.game-wrapper {
  display: flex;
  gap: 15px;
  justify-content: center;
}

canvas {
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.9);
}

.controls {
  margin-top: 15px;
  text-align: center;
  color: rgba(255, 255, 255, 0.7);
  font-size: 14px;
}

.controls p {
  margin-bottom: 10px;
}

.btn {
  padding: 10px 20px;
  margin: 5px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  font-size: 14px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn:hover {
  transform: scale(1.05);
  box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
}

.btn-icon {
  padding: 10px 15px;
  font-size: 18px;
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.next-piece {
  background: rgba(255, 255, 255, 0.08);
  padding: 15px;
  border-radius: 12px;
  text-align: center;
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.next-piece h3 {
  margin-bottom: 10px;
  font-size: 14px;
  opacity: 0.7;
}

.next-piece canvas {
  border: none;
  background: rgba(0, 0, 0, 0.5);
}

.game-over {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 100;
  backdrop-filter: blur(5px);
}

.game-over-content {
  text-align: center;
  color: white;
  padding: 30px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.game-over h2 {
  font-size: 28px;
  margin-bottom: 15px;
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.final-score {
  font-size: 36px;
  font-weight: bold;
  color: #ffd700;
  text-shadow: 0 0 20px rgba(255, 215, 0, 0.5);
}
</style>
