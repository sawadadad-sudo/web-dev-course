import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './style.css';
import { ProductsProvider } from './ProductsContext';
createRoot(document.getElementById('root')).render(<BrowserRouter><ProductsProvider><App /></ProductsProvider></BrowserRouter>);
