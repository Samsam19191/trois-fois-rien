import { render } from 'preact';
import { registerServiceWorker } from './platform/pwa';
import { App } from './ui/App';
import { initStore } from './ui/store';
import './styles.css';

initStore();
render(<App />, document.getElementById('app')!);
registerServiceWorker();
