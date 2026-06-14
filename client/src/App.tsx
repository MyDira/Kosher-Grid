import { Route, Routes } from 'react-router-dom';
import Browse from './pages/Browse';
import Detail from './pages/Detail';
import AdminLayout from './admin/AdminLayout';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Browse />} />
      <Route path="/restaurant/:slug" element={<Detail />} />
      <Route path="/admin/*" element={<AdminLayout />} />
    </Routes>
  );
}
