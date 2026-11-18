import type { Filter } from '../engine/progress';
import { useData } from '../store/app-data';
import { native } from '../sync/api';
import { match, usePath } from './router';
import { DeckHome, NoDeck, TopicDetail, Topics } from './screens/deck';
import { ExamIntro, ExamList, ExamResult, ExamReview, ExamRun } from './screens/exam';
import { ImportScreen, Library, SettingsScreen } from './screens/library';
import { Stats } from './screens/stats';
import { SignInScreen } from './screens/sync';
import { Study } from './screens/study';

// Every screen and its address. Deck screens get their deck, or "not found" when it is gone.
export function App() {
  const data = useData();
  const path = usePath();
  if (!data.ready || (!native && data.link === 'checking')) return <div className="splash">Lernhof</div>;
  // The web app is the owner's library on the server: nothing without signing in.
  if (!native && data.link === 'unlinked') return <SignInScreen />;

  if (path === '/import') return <ImportScreen />;
  if (path === '/settings') return <SettingsScreen />;
  if (path === '/exam') return <ExamRun />;

  const deckRoutes = [
    '/d/:id',
    '/d/:id/topics',
    '/d/:id/t/:topic',
    '/d/:id/s/:scope/:filter',
    '/d/:id/exams',
    '/d/:id/x/:template/:set',
    '/d/:id/r/:attempt',
    '/d/:id/r/:attempt/:n',
    '/d/:id/stats',
  ];
  for (const pattern of deckRoutes) {
    const m = match(pattern, path);
    if (!m) continue;
    const deck = data.deck(m.id);
    if (!deck) return <NoDeck />;
    const query = new URLSearchParams(path.split('?')[1] ?? '');
    switch (pattern) {
      case '/d/:id':
        return <DeckHome deck={deck} />;
      case '/d/:id/topics':
        return <Topics deck={deck} />;
      case '/d/:id/t/:topic':
        return <TopicDetail key={m.topic} deck={deck} topic={m.topic} />;
      case '/d/:id/s/:scope/:filter':
        return <Study key={path} deck={deck} scopeToken={m.scope} filter={m.filter as Filter} start={Number(query.get('i') ?? 0) || 0} />;
      case '/d/:id/exams':
        return <ExamList deck={deck} />;
      case '/d/:id/x/:template/:set':
        return <ExamIntro key={path} deck={deck} templateId={m.template} set={m.set === 'r' ? null : Number(m.set)} />;
      case '/d/:id/r/:attempt':
        return <ExamResult key={m.attempt} deck={deck} attemptId={m.attempt} />;
      case '/d/:id/r/:attempt/:n':
        return <ExamReview deck={deck} attemptId={m.attempt} index={Number(m.n) || 0} />;
      case '/d/:id/stats':
        return <Stats deck={deck} />;
    }
  }
  return <Library />;
}
