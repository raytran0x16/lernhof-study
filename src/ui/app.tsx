import type { ReactNode } from 'react';
import type { Filter } from '../engine/progress';
import { useI18n } from '../i18n';
import { useData } from '../store/app-data';
import { native } from '../sync/api';
import { match, usePath } from './router';
import { DeckHome, NoDeck } from './screens/deck';
import { ExamIntro, ExamList, ExamResult, ExamReview, ExamRun } from './screens/exam';
import { Home, ProjectScreen } from './screens/home';
import { InterviewList, ScenarioRun } from './screens/interview';
import { CorePage, Learn, ModulePage, OverviewPage } from './screens/learn';
import { LessonScreen } from './screens/lesson';
import { ImportScreen, SettingsScreen } from './screens/library';
import { Stats } from './screens/stats';
import { SignInScreen } from './screens/sync';
import { Study } from './screens/study';
import { Sidebar } from './sidebar';

// Every screen and its address, beside the sidebar of projects. Deck screens get their deck in the
// app's language (a plain Deck with the same ids, so progress is untouched), or "not found".
export function App() {
  const data = useData();
  const { t } = useI18n();
  const path = usePath();
  if (!data.ready || (!native && data.link === 'checking')) return <div className="splash">{t('app.name')}</div>;
  // The web app is the owner's library on the server: nothing without signing in.
  if (!native && data.link === 'unlinked') return <SignInScreen />;
  // The exam is a screen of its own: nothing beside it to tap away to by mistake.
  if (path.split('?')[0] === '/exam') return <ExamRun />;
  return (
    <div className="shell">
      <Sidebar path={path} />
      <div className="main">
        <Screen path={path} />
      </div>
    </div>
  );
}

const DECK_ROUTES = [
  '/d/:id',
  '/d/:id/topics',
  '/d/:id/overview',
  '/d/:id/core',
  '/d/:id/l/:topic',
  '/d/:id/t/:topic',
  '/d/:id/interview',
  '/d/:id/iv/:sid',
  '/d/:id/s/:scope/:filter',
  '/d/:id/exams',
  '/d/:id/x/:template/:set',
  '/d/:id/r/:attempt',
  '/d/:id/r/:attempt/:n',
  '/d/:id/stats',
];

function Screen({ path }: { path: string }): ReactNode {
  const data = useData();
  const { loc } = useI18n();
  const bare = path.split('?')[0];
  const query = new URLSearchParams(path.split('?')[1] ?? '');

  if (bare === '/import') return <ImportScreen key={path} project={query.has('p') ? query.get('p') || null : undefined} />;
  if (bare === '/settings') return <SettingsScreen />;
  if (bare === '/p') return <ProjectScreen key={path} name={query.get('n') || null} />;

  for (const pattern of DECK_ROUTES) {
    const m = match(pattern, path);
    if (!m) continue;
    const raw = data.deck(m.id);
    if (!raw) return <NoDeck />;
    const deck = loc(raw);
    switch (pattern) {
      case '/d/:id':
        return <DeckHome deck={deck} />;
      case '/d/:id/topics':
        return <Learn deck={deck} />;
      case '/d/:id/overview':
        return <OverviewPage deck={deck} />;
      case '/d/:id/core':
        return <CorePage deck={deck} />;
      case '/d/:id/l/:topic':
        // A lesson in steps; one without steps (a v2 reading, or a lesson still planned) opens as before.
        if (deck.topics.find((x) => x.id === m.topic)?.visual) return <LessonScreen key={m.topic} deck={deck} topic={m.topic} />;
        return <ModulePage key={m.topic} deck={deck} topic={m.topic} view={null} />;
      case '/d/:id/t/:topic':
        // "~critical" was the critical questions' page before 1.2: it is the core knowledge now.
        if (m.topic === '~critical') return <CorePage deck={deck} />;
        return <ModulePage key={m.topic} deck={deck} topic={m.topic} view={query.get('v')} />;
      case '/d/:id/interview':
        return <InterviewList key={path} deck={deck} topic={query.get('t')} filter={query.get('f')} />;
      case '/d/:id/iv/:sid':
        return <ScenarioRun key={path} deck={deck} sid={m.sid} />;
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
  return <Home key={path} create={query.get('new') === '1'} />;
}
