import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS } from '../../shared/levels/index.ts';
import {
  emptySceneState,
  prepareScoreComment,
  sanitizeMovieTitle,
} from '../core/gameStore.ts';

void test('prepareScoreComment enforces finished take and routes title vs score-only properly', () => {
  const level = LEVELS[0];
  assert.ok(level);

  const postId = 't3_post123';
  const meta = {
    sceneNumber: 1,
    dateKey: '2026-12-08',
    promptCommentId: 't1_pinned999',
  };

  // Before finishing any take, commenting is not allowed
  const unfinished = emptySceneState(1, '2026-12-08');
  assert.equal(
    prepareScoreComment(postId, level, meta, unfinished, 'Pulse Fiction'),
    null
  );

  const bestScore: { readonly stars: 0 | 1 | 2 | 3; readonly takesUsed: number } =
    { stars: 3, takesUsed: 2 };
  const finished = {
    ...unfinished,
    takesUsed: 2,
    bestScore,
  };

  // With movie title -> top-level comment on postId
  const withTitle = prepareScoreComment(
    postId,
    level,
    meta,
    finished,
    '  Two Hearts,\nOne   Gurney  '
  );
  assert.ok(withTitle);
  assert.equal(withTitle.targetId, postId);
  assert.equal(withTitle.placedAt, 'top-level');
  assert.ok(withTitle.text.includes('**"Two Hearts, One Gurney"**'));
  assert.ok(withTitle.text.includes('★★★ (3/3) in 2/5 takes'));

  // Blank title (score-only) -> reply to pinned promptCommentId per Reddit game-score-comments policy
  const blankTitle = prepareScoreComment(postId, level, meta, finished, '   ');
  assert.ok(blankTitle);
  assert.equal(blankTitle.targetId, 't1_pinned999');
  assert.equal(blankTitle.placedAt, 'pinned-thread');
  assert.ok(blankTitle.text.includes('Scene #1 (2026-12-08)'));
});

void test('sanitizeMovieTitle strips newlines and clamps to 80 chars', () => {
  const longInput = `Line1\nLine2\t${'A'.repeat(100)}`;
  const clean = sanitizeMovieTitle(longInput);
  assert.equal(clean.length, 80);
  assert.equal(clean.includes('\n'), false);
  assert.equal(clean.includes('\t'), false);
});
