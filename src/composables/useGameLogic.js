import { ref, computed } from 'vue'
import { useSound } from './useSound'

const COLS = 10
const ROWS = 20
const BLOCK_SIZE = 30

const COLORS = [
  { main: '#FF6B6B', light: '#FF8E8E', dark: '#CC5555' },
  { main: '#4ECDC4', light: '#7EDDD6', dark: '#3BA39C' },
  { main: '#45B7D1', light: '#72C9DE', dark: '#3692A7' },
  { main: '#FFA07A', light: '#FFB89E', dark: '#CC8062' },
  { main: '#98D8C8', light: '#B5E5D9', dark: '#7AAD9F' },
  { main: '#F7DC6F', light: '#F9E79F', dark: '#C5B059' },
  { main: '#BB8FCE', light: '#D2B4DE', dark: '#9672A5' }
]

const SHAPES = [
  [[1, 1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]]
]

export function useGameLogic() {
  const sound = useSound()
  
  const board = ref(Array.from({ length: ROWS }, () => Array(COLS).fill(0)))
  const currentPiece = ref(null)
  const nextPiece = ref(null)
  const score = ref(0)
  const level = ref(1)
  const lines = ref(0)
  const isPaused = ref(false)
  const isGameOver = ref(true)
  const combo = ref(0)
  const dropInterval = computed(() => Math.max(100, 1000 - (level.value - 1) * 100))

  let gameLoop = null

  function createPiece(shapeIndex) {
    if (shapeIndex === undefined) shapeIndex = Math.floor(Math.random() * SHAPES.length)
    const shape = SHAPES[shapeIndex]
    return {
      shape: shape.map(row => [...row]),
      color: COLORS[shapeIndex],
      x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
      y: 0
    }
  }

  function collision(piece, offsetX = 0, offsetY = 0) {
    for (let row = 0; row < piece.shape.length; row++) {
      for (let col = 0; col < piece.shape[row].length; col++) {
        if (piece.shape[row][col]) {
          const newX = piece.x + col + offsetX
          const newY = piece.y + row + offsetY
          if (newX < 0 || newX >= COLS || newY >= ROWS) return true
          if (newY >= 0 && board.value[newY][newX]) return true
        }
      }
    }
    return false
  }

  function mergePiece() {
    for (let row = 0; row < currentPiece.value.shape.length; row++) {
      for (let col = 0; col < currentPiece.value.shape[row].length; col++) {
        if (currentPiece.value.shape[row][col]) {
          if (currentPiece.value.y + row < 0) {
            gameOver()
            return
          }
          board.value[currentPiece.value.y + row][currentPiece.value.x + col] = currentPiece.value.color
        }
      }
    }
    sound.playLand()
    clearLines()
    spawnPiece()
  }

  function clearLines() {
    let clearedLines = 0
    for (let row = ROWS - 1; row >= 0; row--) {
      if (board.value[row].every(cell => cell !== 0)) {
        board.value.splice(row, 1)
        board.value.unshift(Array(COLS).fill(0))
        clearedLines++
        row++
      }
    }
    
    if (clearedLines > 0) {
      const points = [0, 100, 300, 500, 800]
      score.value += points[clearedLines] * level.value
      lines.value += clearedLines
      level.value = Math.floor(lines.value / 10) + 1
      
      if (clearedLines >= 4) {
        sound.playMultiClear(clearedLines)
      } else {
        sound.playClear()
      }
      
      if (combo.value > 1) {
        sound.playCombo(combo.value)
        score.value += combo.value * 50
      }
      combo.value++
    } else {
      combo.value = 0
    }
  }

  function spawnPiece() {
    currentPiece.value = nextPiece.value || createPiece()
    nextPiece.value = createPiece()
    
    if (collision(currentPiece.value)) {
      gameOver()
    }
  }

  function move(dir) {
    if (isGameOver.value || isPaused.value || !currentPiece.value) return false
    if (!collision(currentPiece.value, dir, 0)) {
      currentPiece.value.x += dir
      sound.playMove()
      return true
    }
    return false
  }

  function drop() {
    if (isGameOver.value || isPaused.value || !currentPiece.value) return false
    if (!collision(currentPiece.value, 0, 1)) {
      currentPiece.value.y++
      return true
    }
    mergePiece()
    return false
  }

  function hardDrop() {
    if (isGameOver.value || isPaused.value || !currentPiece.value) return
    while (!collision(currentPiece.value, 0, 1)) {
      currentPiece.value.y++
      score.value += 2
    }
    sound.playHardDrop()
    mergePiece()
  }

  function rotate() {
    if (isGameOver.value || isPaused.value || !currentPiece.value) return false
    
    const rotated = currentPiece.value.shape[0].map((_, i) =>
      currentPiece.value.shape.map(row => row[i]).reverse()
    )
    const oldShape = currentPiece.value.shape
    currentPiece.value.shape = rotated
    
    if (collision(currentPiece.value)) {
      // Wall kick attempts
      const kicks = [-1, 1, -2, 2]
      let kicked = false
      for (const kick of kicks) {
        if (!collision(currentPiece.value, kick, 0)) {
          currentPiece.value.x += kick
          kicked = true
          break
        }
      }
      if (!kicked) {
        currentPiece.value.shape = oldShape
        return false
      }
    }
    sound.playRotate()
    return true
  }

  function getGhostPosition() {
    if (!currentPiece.value) return null
    let ghostY = currentPiece.value.y
    while (!collision(currentPiece.value, 0, ghostY - currentPiece.value.y + 1)) ghostY++
    return ghostY
  }

  function startGame() {
    sound.init()
    sound.resume()
    board.value = Array.from({ length: ROWS }, () => Array(COLS).fill(0))
    score.value = 0
    level.value = 1
    lines.value = 0
    combo.value = 0
    isPaused.value = false
    isGameOver.value = false
    nextPiece.value = createPiece()
    spawnPiece()
    sound.playStart()
    
    if (gameLoop) clearInterval(gameLoop)
    gameLoop = setInterval(() => {
      if (!isPaused.value && !isGameOver.value) drop()
    }, dropInterval.value)
  }

  function togglePause() {
    if (isGameOver.value) return
    isPaused.value = !isPaused.value
  }

  function gameOver() {
    isGameOver.value = true
    if (gameLoop) {
      clearInterval(gameLoop)
      gameLoop = null
    }
    sound.playGameOver()
  }

  function restartGame() {
    startGame()
  }

  return {
    board,
    currentPiece,
    nextPiece,
    score,
    level,
    lines,
    isPaused,
    isGameOver,
    combo,
    dropInterval,
    COLS,
    ROWS,
    BLOCK_SIZE,
    move,
    drop,
    hardDrop,
    rotate,
    getGhostPosition,
    startGame,
    togglePause,
    restartGame,
    sound
  }
}
