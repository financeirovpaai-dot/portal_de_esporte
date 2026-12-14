import { Box, Container, Typography, Button } from '@mui/material';
import { Link } from 'react-router-dom';
import RankingView from '../components/RankingView';
import { PublicBar } from './PublicHome';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';

export default function RankingPublico({ modo }: { modo: 'plataforma' | 'vencedores' }) {
  return (
    <>
      <PublicBar />
      <Container sx={{ py: 4 }}>
        <Button component={Link} to="/">← Voltar</Button>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, my: 2 }}>
          <EmojiEventsRounded color="secondary" sx={{ fontSize: 36 }} />
          <Typography variant="h4" fontWeight={800}>
            {modo === 'plataforma' ? 'Ranking Plataforma' : 'Maiores Vencedores'}
          </Typography>
        </Box>
        <RankingView modo={modo} />
      </Container>
    </>
  );
}
