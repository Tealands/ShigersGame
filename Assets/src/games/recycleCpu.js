import {
  countActiveThreeThreats,
  countWinningMoves,
  evaluateGomokuBoard,
  hasFive,
} from './pointgomoku.js';

const boardKey = board => board.map(row => row.join('')).join('');

function countActiveThreeDirections(board, player) {
  const directions = new Set();
  for (let r = 0; r < board.length; r++) for (let c = 0; c < board[r].length; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const endR = r + dr * 5;
      const endC = c + dc * 5;
      if (endR < 0 || endR >= board.length || endC < 0 || endC >= board[r].length) continue;
      if (board[r][c] !== 0 || board[endR][endC] !== 0) continue;
      let stones = 0;
      let empty = 0;
      let blocked = false;
      for (let offset = 1; offset <= 4; offset++) {
        const cell = board[r + dr * offset][c + dc * offset];
        if (cell === 3 - player) blocked = true;
        else if (cell === player) stones++;
        else empty++;
      }
      if (!blocked && stones === 3 && empty === 1) directions.add(`${dr},${dc}`);
    }
  }
  return directions.size;
}

function createsOpponentFork(board, player, limit, counts, seen) {
  const opponent = 3 - player;
  const canPlace = counts[opponent] < limit;
  const isFork = () => {
    const threes = countActiveThreeDirections(board, opponent);
    return threes >= 2 || (threes > 0 && countWinningMoves(board, opponent) > 0);
  };

  if (canPlace) {
    for (let r = 0; r < board.length; r++) for (let c = 0; c < board[r].length; c++) {
      if (board[r][c]) continue;
      board[r][c] = opponent;
      const fork = !hasFive(board, r, c, opponent)
        && !seen.has(boardKey(board))
        && isFork();
      board[r][c] = 0;
      if (fork) return true;
    }
    return false;
  }

  for (let fromR = 0; fromR < board.length; fromR++) for (let fromC = 0; fromC < board[fromR].length; fromC++) {
    if (board[fromR][fromC] !== opponent) continue;
    board[fromR][fromC] = 0;
    for (let r = 0; r < board.length; r++) for (let c = 0; c < board[r].length; c++) {
      if (board[r][c]) continue;
      board[r][c] = opponent;
      const fork = !hasFive(board, r, c, opponent)
        && !seen.has(boardKey(board))
        && isFork();
      board[r][c] = 0;
      if (fork) {
        board[fromR][fromC] = opponent;
        return true;
      }
    }
    board[fromR][fromC] = opponent;
  }
  return false;
}

export function chooseRecycleAction(board, player, limit, counts, phase, seen = new Set()) {
  const opponent = 3 - player;
  const choices = [];
  const placing = phase === 'PLACE' && counts[player] < limit;
  const center = (board.length - 1) / 2;

  if (placing) {
    for (let r = 0; r < board.length; r++) for (let c = 0; c < board[r].length; c++) {
      if (board[r][c]) continue;
      board[r][c] = player;
      const winning = hasFive(board, r, c, player);
      if (winning) {
        board[r][c] = 0;
        return { type: 'PLACE', r, c };
      }
      choices.push({
        type: 'PLACE',
        r,
        c,
        opponentWins: countWinningMoves(board, opponent),
        opponentActiveThrees: countActiveThreeThreats(board, opponent),
        ownActiveThrees: countActiveThreeThreats(board, player),
        score: evaluateGomokuBoard(board, player) + board.length - Math.abs(r - center) - Math.abs(c - center),
      });
      board[r][c] = 0;
    }
  } else {
    for (let r = 0; r < board.length; r++) for (let c = 0; c < board[r].length; c++) if (board[r][c] === player) {
      board[r][c] = 0;
      for (let tr = 0; tr < board.length; tr++) for (let tc = 0; tc < board[tr].length; tc++) if (!board[tr][tc]) {
        board[tr][tc] = player;
        const serialized = boardKey(board);
        if (!seen.has(serialized)) {
          const winning = hasFive(board, tr, tc, player);
          if (winning) {
            board[tr][tc] = 0;
            board[r][c] = player;
            return { type: 'MOVE', fromR: r, fromC: c, r: tr, c: tc };
          }
          choices.push({
            type: 'MOVE',
            fromR: r,
            fromC: c,
            r: tr,
            c: tc,
            opponentWins: countWinningMoves(board, opponent),
            opponentActiveThrees: countActiveThreeThreats(board, opponent),
            ownActiveThrees: countActiveThreeThreats(board, player),
            score: evaluateGomokuBoard(board, player),
          });
        }
        board[tr][tc] = 0;
      }
      board[r][c] = player;
    }
  }

  choices.sort((a, b) => a.opponentWins - b.opponentWins
    || a.opponentActiveThrees - b.opponentActiveThrees
    || b.score - a.score);
  if (!choices.length) return null;

  let fallback = choices[0];
  for (const choice of choices) {
    if (choice.ownActiveThrees > 0) {
      const nextBoard = board.map(row => [...row]);
      if (choice.type === 'PLACE') nextBoard[choice.r][choice.c] = player;
      else {
        nextBoard[choice.fromR][choice.fromC] = 0;
        nextBoard[choice.r][choice.c] = player;
      }
      if (createsOpponentFork(nextBoard, player, limit, counts, seen)) continue;
    }
    fallback = choice;
    break;
  }
  const { opponentWins, opponentActiveThrees, ownActiveThrees, score, ...action } = fallback;
  return action;
}
