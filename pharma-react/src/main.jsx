import {AdminSession} from './adminSession';
import '@fontsource-variable/manrope';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './style.css';
import { ProductsProvider } from './ProductsContext';
createRoot(document.getElementById('root')).render(<BrowserRouter><ProductsProvider><AdminSession><App /></AdminSession></ProductsProvider></BrowserRouter>);
