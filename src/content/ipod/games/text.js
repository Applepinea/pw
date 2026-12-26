/** What the games say on the LCD. How to play depends on the hand: the iPod's own controls, a finger, or a keyboard. */
export default {
  zh: {
    start: '开始', paused: '已暂停', resume: '继续', over: '游戏结束', again: '再来一次',
    score: '得分', best: '最高', lines: '消行', level: '级别', next: '下一个',
    help: {
      brick: {
        wheel: [['转盘', '移动挡板'], ['中键', '发球'], ['⏯', '暂停']],
        touch: [['左右拖动', '移动挡板'], ['点一下', '发球']],
        keys: [['← →', '移动挡板'], ['空格', '发球']],
      },
      twenty: {
        wheel: [['⏮ ⏭', '左右移动'], ['转盘', '上下移动']],
        touch: [['滑动', '移动方块']],
        keys: [['← → ↑ ↓', '移动方块']],
      },
      blocks: {
        wheel: [['转盘', '移动'], ['中键', '旋转'], ['⏭', '落下'], ['⏯', '暂停']],
        touch: [['左右拖动', '移动'], ['点一下', '旋转'], ['向下轻扫', '落下']],
        keys: [['← →', '移动'], ['↑', '旋转'], ['↓', '加速'], ['空格', '落下']],
      },
    },
  },
  en: {
    start: 'Start', paused: 'Paused', resume: 'Resume', over: 'Game over', again: 'Play again',
    score: 'Score', best: 'Best', lines: 'Lines', level: 'Level', next: 'Next',
    help: {
      brick: {
        wheel: [['Wheel', 'Move'], ['Select', 'Serve'], ['⏯', 'Pause']],
        touch: [['Drag', 'Move'], ['Tap', 'Serve']],
        keys: [['← →', 'Move'], ['Space', 'Serve']],
      },
      twenty: {
        wheel: [['⏮ ⏭', 'Left, right'], ['Wheel', 'Up, down']],
        touch: [['Swipe', 'Move tiles']],
        keys: [['← → ↑ ↓', 'Move tiles']],
      },
      blocks: {
        wheel: [['Wheel', 'Move'], ['Select', 'Rotate'], ['⏭', 'Drop'], ['⏯', 'Pause']],
        touch: [['Drag', 'Move'], ['Tap', 'Rotate'], ['Flick down', 'Drop']],
        keys: [['← →', 'Move'], ['↑', 'Rotate'], ['↓', 'Faster'], ['Space', 'Drop']],
      },
    },
  },
};
