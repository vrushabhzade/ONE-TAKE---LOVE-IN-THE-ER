import { context, requestExpandedMode, showToast } from '@devvit/web/client';

export type SafeClientContext = {
  readonly username: string | null;
  readonly postId: string | null;
  readonly sceneNumber: number | null;
  readonly dateKey: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isDevvitRuntime(): boolean {
  return (
    typeof globalThis === 'object' &&
    globalThis !== null &&
    'devvit' in globalThis &&
    typeof Reflect.get(globalThis, 'devvit') === 'object' &&
    Reflect.get(globalThis, 'devvit') !== null
  );
}

export function getSafeClientContext(): SafeClientContext {
  if (!isRecord(context)) {
    return {
      username: null,
      postId: null,
      sceneNumber: null,
      dateKey: null,
    };
  }

  const username =
    typeof context.username === 'string' && context.username.length > 0
      ? context.username
      : null;
  const postId =
    typeof context.postId === 'string' && context.postId.length > 0
      ? context.postId
      : null;

  let sceneNumber: number | null = null;
  let dateKey: string | null = null;

  if (isRecord(context.postData)) {
    const rawScene = context.postData['sceneNumber'];
    if (typeof rawScene === 'number' && Number.isInteger(rawScene)) {
      sceneNumber = rawScene;
    }
    const rawDate = context.postData['dateKey'];
    if (typeof rawDate === 'string' && rawDate.length > 0) {
      dateKey = rawDate;
    }
  }

  return { username, postId, sceneNumber, dateKey };
}

export function openExpandedGame(
  nativeEvent: MouseEvent,
  onFallbackLocal: () => void
): void {
  if (isDevvitRuntime()) {
    try {
      requestExpandedMode(nativeEvent, 'game');
      return;
    } catch {
      onFallbackLocal();
      return;
    }
  }
  onFallbackLocal();
}

export function notifyToast(
  text: string,
  appearance: 'success' | 'neutral' = 'neutral',
  localToastHandler?: (message: string) => void
): void {
  if (isDevvitRuntime()) {
    try {
      if (appearance === 'success') {
        showToast({ text, appearance: 'success' });
      } else {
        showToast(text);
      }
      return;
    } catch {
      // Fall through to local toast handler
    }
  }
  if (localToastHandler) {
    localToastHandler(text);
  }
}
