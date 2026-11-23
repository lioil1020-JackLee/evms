import Stack from '@mui/material/Stack';
import TrapFocus from '@mui/material/Unstable_TrapFocus';
import Paper from '@mui/material/Paper';
import Fade from '@mui/material/Fade';
import CloseIcon from '@mui/icons-material/Close';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Container, Divider, IconButton, List, ListItem, ListItemText, useTheme } from '@mui/material';
import { useEffect, useState } from 'react';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { useMessage } from '../../public_components/MessageContext';

interface MainPageChargerAmountProps {
   open: boolean;
   handleClose: () => void;
}

export default function MainPagePublicMessage({ open, handleClose }: MainPageChargerAmountProps) {
   const [extend, setExtend] = useState<boolean>(false);
   const { messageList, deleteMessage } = useMessage();
   const theme = useTheme();

   useEffect(() => {
      if (!open) {
         setTimeout(() => setExtend(false), 1000);
         deleteMessage();
      }
   },[open]);

   const handleExtend = () => {
      setExtend(!extend);
   };

  return (
   <TrapFocus open disableAutoFocus disableEnforceFocus >
      <Fade appear={false} in={open}>
         <Paper
            role="dialog"
            aria-modal="false"
            aria-label="Cookie banner"
            square
            variant="outlined"
            tabIndex={-1}
            sx={{
               position: 'fixed',
               bottom: 0,
               left: 0,
               right: 0,
               m: 0,
               p: 2,
               borderWidth: 0,
               borderTopWidth: 2,
               zIndex: 1500,
               height: extend ? '40vh' : '7vh',
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(56,56,56,0.6)' : 'rgba(200,200,200,0.6)',
               backdropFilter: 'blur(2px)'
            }}
         >
            <Stack
               direction={'row'}
               justifyContent="space-between"
               gap={2}
            >
               <IconButton onClick={handleExtend} >
                  {extend ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
               </IconButton>
               <Box
                  sx={{
                     alignSelf: 'center'
                  }}
               >
                  {extend ?
                     <>
                        <Typography color="darkbutton.light" >{`有${messageList.length}則通知`}</Typography>
                     </>
                     :
                     <Typography fontWeight="bold" >{messageList[0] ? messageList[0] : '無通知'}</Typography>
                  }
                  {!extend && messageList.length > 1 &&
                     <Typography align="center" variant="subtitle2" >...</Typography>
                  }
               </Box>
               <Stack
                  gap={2}
                  direction={'row'}
                  sx={{
                     flexShrink: 0,
                     alignSelf: 'center',
                  }}
               >
                  <IconButton onClick={handleClose} >
                     <CloseIcon />
                  </IconButton>
               </Stack>
            </Stack>
            {extend &&
               <Container>
                  <Divider />
                  <List
                     disablePadding
                     sx={{
                        height: '30vh',
                        overflow: 'auto',
                     }}
                  >
                     {messageList.length > 0 ?
                        messageList.map((text, index) => (
                           <ListItem sx={{ borderBottom: 1, borderColor: 'divider' }} key={index} >
                              <ListItemText sx={{ textAlign: 'center' }} >
                                 {text}
                              </ListItemText>
                           </ListItem>
                        ))
                        :
                           <></>
                     }
                  </List>
               </Container>
            }
         </Paper>
      </Fade>
   </TrapFocus>
  );
}
