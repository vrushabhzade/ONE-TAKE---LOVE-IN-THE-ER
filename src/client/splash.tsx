import './index.css';

import { StrictMode, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from './components/GameApp.tsx';
import { PosterScreen } from './components/PosterScreen.tsx';
import { useGameSession } from './hooks/useGameSession.ts';
import { isDevvitRuntime, openExpandedGame } from './utils/devvitBridge.ts';

export function Splash() {
  const [localExpanded, setLocalExpanded] = useState(false);
  const session = useGameSession();
  const allowLocalSwitch = !session.serverBacked && !isDevvitRuntime();

  if (localExpanded) {
    return (
      <GameApp
        key={session.level.id}
        level={session.level}
        dateKey={session.dateKey}
        isArchivePost={session.isArchivePost}
        creatorName={session.username}
        isLoggedIn={session.isLoggedIn}
        streak={session.streak}
        stats={session.stats}
        progress={session.progress}
        submitting={session.submitting}
        commenting={session.commenting}
        onSubmitTake={session.submitTake}
        onSubmitComment={session.submitComment}
        {...(allowLocalSwitch
          ? { onLocalSceneChange: session.selectLocalScene }
          : {})}
        initialScreen="set"
      />
    );
  }

  const handlePlay = (event: MouseEvent<HTMLButtonElement>) => {
    openExpandedGame(event.nativeEvent, () => {
      setLocalExpanded(true);
    });
  };

  return (
    <PosterScreen
      level={session.level}
      dateKey={session.dateKey}
      isArchivePost={session.isArchivePost}
      creatorName={session.username}
      streak={session.streak}
      stats={session.stats}
      bestScore={session.progress.bestScore}
      takesUsed={session.progress.takesUsed}
      {...(allowLocalSwitch
        ? { onLocalSceneChange: session.selectLocalScene }
        : {})}
      onPlay={handlePlay}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
