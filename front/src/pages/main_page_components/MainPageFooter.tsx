import { Box, Typography, Container, useTheme } from '@mui/material';

export default function Footer() {
const theme = useTheme();
  return (
    <Box component="footer" sx={{ color: 'white', pt: 2 }}>
      <Container maxWidth="lg">
        <Box>
          <Typography variant="body2" align="center" color={theme.palette.mode === 'dark' ? 'darkbutton.light': 'lightbutton.main' } >
            © 2023 Everdura. All Rights Reserved.
         </Typography>
        </Box>
      </Container>
    </Box>
  );
}
