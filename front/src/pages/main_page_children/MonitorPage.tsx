import { Paper, Stack, Box, useTheme, useMediaQuery, IconButton } from "@mui/material";
import MonitorPageGeneralSetting from "./monitor_page_components/MonitorPageGeneralSetting";
import MonitorPageChargerList from "./monitor_page_components/MonitorPageChargerList";
import MonitorPageSvgBox from "./monitor_page_components/MonitorPageSvgBox";
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import { useState } from "react";
import CloseFullscreenIcon from '@mui/icons-material/CloseFullscreen';

const paperHeight: string = '78vh';

export default function MonitorPage() {
   const theme = useTheme();
   const [isMapExpand, setIsMapExpand] = useState<boolean>(false);

   // function---------------------------------------------------->

   const handleMapExpand = () => {
      setIsMapExpand(!isMapExpand)
   }

   return (
      <>
         {!isMapExpand ?
            <Stack direction={'row'} spacing={3} sx={{ height: paperHeight }}>
               <Stack spacing={3} sx={{ width: '40%', height: '100%' }}>
                  <Box sx={{ width: '100%', height: '70%', position: 'relative' }}>
                     <MonitorPageSvgBox />
                     <IconButton onClick={handleMapExpand} sx={{ position: 'absolute', right: 5, bottom: 5 }}>
                        <OpenInFullIcon sx={{ transform: 'rotate(90deg)' }} fontSize="small" />
                     </IconButton>
                  </Box>
                  <Box sx={{ width: '100%', height: '30%' }}>
                     <Box sx={{ width: '100%', height: '100%' }}>
                        <MonitorPageGeneralSetting />
                     </Box>
                  </Box>
               </Stack>
               <Box sx={{ width: '60%', height: '100%' }}>
                  <Paper
                     sx={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '10px',
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)',
                        backdropFilter: 'blur(10px)',
                        boxShadow: theme.palette.mode === 'dark' ? '15px 3px 5px 2px rgba(0, 0, 0, .3)': '15px 3px 5px 2px rgba(155, 155, 155, .3)',
                     }}
                  >
                     <MonitorPageChargerList contentHeight='60vh' />
                  </Paper>
               </Box>
            </Stack>
            :
            <Stack direction={'column'} spacing={2}>
               <Box sx={{ width: '100%', height: paperHeight, position: 'relative' }}>
                  <MonitorPageSvgBox />
                  <IconButton onClick={handleMapExpand} sx={{ position: 'absolute', right: 5, bottom: 5 }}>
                     <CloseFullscreenIcon sx={{ transform: 'rotate(90deg)' }} fontSize="small" />
                  </IconButton>
               </Box>
               <Box sx={{ width: '100%', height: '55vh' }}>
                  <Paper
                     sx={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '10px',
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)',
                        backdropFilter: 'blur(10px)',
                        boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)': '0 3px 5px 2px rgba(155, 155, 155, .3)',
                     }}
                  >
                     <MonitorPageChargerList contentHeight='37vh' />
                  </Paper>
               </Box>
               <Box sx={{ width: '100%', height: '19vh' }}>
                  <Box sx={{ width: '100%', height: '100%' }}>
                     <MonitorPageGeneralSetting />
                  </Box>
               </Box>
               <span style={{ height: '5px' }}></span>
            </Stack>
         }
      </>
   );
};