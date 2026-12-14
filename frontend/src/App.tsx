import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { useAuth } from './auth';
import ActivateAccount from './pages/ActivateAccount';
import ChangePassword from './pages/ChangePassword';
import PublicHome from './pages/PublicHome';
import Modalidade from './pages/Modalidade';
import Login from './pages/Login';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import Competicoes from './pages/admin/Competicoes';
import Modalidades from './pages/admin/Modalidades';
import PaginaInicial from './pages/admin/PaginaInicial';
import Configuracoes from './pages/admin/Configuracoes';
import Placeholder from './pages/admin/Placeholder';
import Sumulas from './pages/admin/Sumulas';
import Resultados from './pages/admin/Resultados';
import Inscricoes from './pages/admin/Inscricoes';
import Pagamentos from './pages/admin/Pagamentos';
import Cadastro from './pages/Cadastro';
import Equipes from './pages/admin/Equipes';
import Atletas from './pages/admin/Atletas';
import Jogos from './pages/admin/Jogos';
import Arbitragem from './pages/admin/Arbitragem';
import RankingAdmin from './pages/admin/RankingAdmin';
import RankingPublico from './pages/RankingPublico';
import CompeticaoPublica from './pages/CompeticaoPublica';
import Inscricao from './pages/Inscricao';
import MinhaArea from './pages/MinhaArea';
import TeamArea from './pages/TeamArea';
import RefereeArea from './pages/referee/RefereeArea';

function Guard({ role, children }: { role: string; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/alterar-senha" replace />;
  if (user.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function ChangePasswordGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) {
    const path = user.role === 'admin' ? '/admin' : user.role === 'referee' ? '/arbitro' : user.role === 'team' ? '/equipe' : '/minha-area';
    return <Navigate to={path} replace />;
  }
  return <>{children}</>;
}

const ADMIN_PAGES = ['relatorios'];

export default function App() {
  const { user } = useAuth();
  const location = useLocation();
  if (user?.mustChangePassword && location.pathname !== '/alterar-senha') {
    return <Navigate to="/alterar-senha" replace />;
  }

  return (
    <Routes>
      <Route path="/" element={<PublicHome />} />
      <Route path="/competicoes/:modalidade" element={<Modalidade />} />
      <Route path="/login" element={<Login />} />
      <Route path="/ativar-conta" element={<ActivateAccount />} />
      <Route path="/alterar-senha" element={<ChangePasswordGuard><ChangePassword /></ChangePasswordGuard>} />
      <Route path="/ranking" element={<RankingPublico modo="plataforma" />} />
      <Route path="/maiores-vencedores" element={<RankingPublico modo="vencedores" />} />
      <Route path="/competicao/:id" element={<CompeticaoPublica />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route path="/inscricao/:id" element={<Guard role="athlete"><Inscricao /></Guard>} />
      <Route path="/minha-area" element={<Guard role="athlete"><MinhaArea /></Guard>} />
      <Route path="/equipe" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/equipe/categorias" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/equipe/elenco" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/equipe/comissao" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/equipe/campo" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/equipe/resultados" element={<Guard role="team"><TeamArea /></Guard>} />
      <Route path="/admin" element={<Guard role="admin"><AdminLayout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="pagina-inicial" element={<PaginaInicial />} />
        <Route path="competicoes" element={<Competicoes />} />
        <Route path="modalidades" element={<Modalidades />} />
        <Route path="sumulas" element={<Sumulas />} />
        <Route path="equipes" element={<Equipes />} />
        <Route path="atletas" element={<Atletas />} />
        <Route path="jogos" element={<Jogos />} />
        <Route path="arbitragem" element={<Arbitragem />} />
        <Route path="ranking" element={<RankingAdmin modo="plataforma" />} />
        <Route path="maiores-vencedores" element={<RankingAdmin modo="vencedores" />} />
        <Route path="inscricoes" element={<Inscricoes />} />
        <Route path="pagamentos" element={<Pagamentos />} />
        <Route path="resultados" element={<Resultados />} />
        <Route path="configuracoes" element={<Configuracoes />} />
        {ADMIN_PAGES.map((p) => <Route key={p} path={p} element={<Placeholder />} />)}
      </Route>
      <Route path="/arbitro" element={<Guard role="referee"><RefereeArea /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
