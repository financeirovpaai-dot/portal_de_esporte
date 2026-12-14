import { Typography } from '@mui/material';
import RankingView from '../../components/RankingView';

export default function RankingAdmin({ modo }: { modo: 'plataforma' | 'vencedores' }) {
  return (
    <>
      <Typography variant="h4" fontWeight={800} gutterBottom>
        {modo === 'plataforma' ? 'Ranking Plataforma' : 'Maiores Vencedores'}
      </Typography>
      <RankingView modo={modo} />
    </>
  );
}
