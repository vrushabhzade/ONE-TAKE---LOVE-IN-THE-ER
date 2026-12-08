import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameApp } from './components/GameApp.tsx';
import { useGameSession } from './hooks/useGameSession.ts';
import { isDevvitRuntime } from './utils/devvitBridge.ts';

export function App() {
  const session = useGameSession();
  const allowLocalSwitch = !session.serverBacked && !isDevvitRuntime();

  if (session.loading) {
    return (
      <div className="h-dvh w-full bg-[#181412] text-[#FAF2E4] flex flex-col items-center justify-center gap-3 p-4">
        <div className="w-40 h-3 clapper-stripes rounded" />
        <p className="text-sm font-bold tracking-wide text-[#FDE68A]">
          Preparing Set #{session.level.sceneNumber}...
        </p>
      </div>
    );
  }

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
