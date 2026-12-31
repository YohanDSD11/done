import { StoreProvider } from './state/StoreContext.jsx';
import { SyncProvider } from './sync/SyncContext.jsx';
import { NavProvider, useNav } from './state/NavContext.jsx';
import { UpdateManager } from './components/UpdateManager.jsx';
import Shell from './components/layout/Shell.jsx';
import TodayScreen from './features/today/TodayScreen.jsx';
import TodoScreen from './features/todo/TodoScreen.jsx';
import KillListScreen from './features/killlist/KillListScreen.jsx';
import SleepScreen from './features/sleep/SleepScreen.jsx';
import HistoryScreen from './features/history/HistoryScreen.jsx';
import ReviewsScreen from './features/reviews/ReviewsScreen.jsx';
import SettingsScreen from './features/settings/SettingsScreen.jsx';

const SCREENS = {
  today: TodayScreen,
  todo: TodoScreen,
  killlist: KillListScreen,
  sleep: SleepScreen,
  history: HistoryScreen,
  reviews: ReviewsScreen,
  settings: SettingsScreen,
};

function Screen() {
  const { tab } = useNav();
  const Current = SCREENS[tab] ?? TodayScreen;
  return <Current key={tab} />;
}

export default function App() {
  return (
    <StoreProvider>
      <UpdateManager>
        <SyncProvider>
          <NavProvider>
            <Shell>
              <Screen />
            </Shell>
          </NavProvider>
        </SyncProvider>
      </UpdateManager>
    </StoreProvider>
  );
}
