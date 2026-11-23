import { Person } from "@mui/icons-material";
import { Stack, Box, useTheme, Typography, Paper } from "@mui/material";

export default function AccountInfo () {
   const theme = useTheme();

   return (
      <Stack spacing={1}>
         <Box display={'flex'} alignItems={'center'}>
            <Person />
            <Typography variant="h6" color={theme.palette.mode === 'dark' ? 'white' : 'black'} ml={2}>
               {localStorage.getItem('userName')}
            </Typography>
         </Box>

         <Box component={Paper} boxShadow={3} height={'70vh'}>
            <Box sx={{ width: '100%', pt:7, pb:4 }}>
            </Box>
         </Box>
      </Stack>
   );
}