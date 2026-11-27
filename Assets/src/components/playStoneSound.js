import stoneSound from '../../Sounds/PutStone.mp3';

export function playStoneSound() {
  const sound = new Audio(stoneSound);
  sound.play().catch((error) => {
    console.warn('PutStone音を再生できませんでした。', error);
  });
}
