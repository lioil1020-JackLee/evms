import * as React from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText,
   DialogTitle, Slide, TableContainer, Table, TableHead, TableBody, TableRow,
   TableCell, Box, IconButton } from '@mui/material';
import { TransitionProps } from '@mui/material/transitions';
import { apiGetNoAuth } from '../../../public_functions/ApiFunctions';
import { LineEvent, UserDetailData } from '../../../interfaces';
import { formatToTaiwanTime } from '../../../public_functions/FormatToTaiwanTime';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import CachedIcon from '@mui/icons-material/Cached';


const Transition = React.forwardRef(function Transition(
   props: TransitionProps & {
      children: React.ReactElement<any, any>;
   },
   ref: React.Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

interface UserPageLineDialogProps {
   open: boolean;
   userData: UserDetailData;
   handleClose: () => void;
   handleChangeUid: (value: string, key: string) => void;
   handleEditSave: () => void;
   handleDetailRefresh: () => void;
}

function lineUidFormat (value: string) {
   return value.slice(0,5) + '*'.repeat(5) + value.slice(-5);
};

export default function UserPageLineDialog({
   open, handleClose, userData, handleChangeUid, handleEditSave, handleDetailRefresh
}: UserPageLineDialogProps) {
   const [lineEvent, setLineEvent] = React.useState<LineEvent[] | null>(null);
   const [editLineUid, setEditLineUid] = React.useState<string>('');
   const [twigger, setTwigger] = React.useState<number>(0);

   React.useEffect(() => {
      const getLineEvent = async () => {
         const url = 'lineBot/event';
         const json = await apiGetNoAuth(url);
         setLineEvent(json);
      };

      if(open) {
         getLineEvent();
         setEditLineUid('');
         handleDetailRefresh();
      } else return

   },[open, twigger]);

   const handleUidClick = (uid: string) => {
      setEditLineUid(uid);
      handleChangeUid(uid, 'LineUid');
   };

   const handleRemoveUid = () => {
      setEditLineUid('');
      handleChangeUid('', 'LineUid');
   };

   const handleConnect = () => {
      handleEditSave()
      handleClose();
   };

   const handleEventRefresh = () => {
      setTwigger(prev => prev + 1);
   };

   const sortLineEvent = lineEvent ? lineEvent.sort((a , b) => b.UpdateTime - a.UpdateTime) : null;

   return (
      <Dialog
         open={open}
         maxWidth={'sm'}
         fullWidth
         TransitionComponent={Transition}
         keepMounted
         onClose={handleClose}
      >
         <DialogTitle>{"LineUid綁定介面"}</DialogTitle>
         <Button
            sx={{ position: 'absolute', top: '13px', right: '10px' }}
            startIcon={<CachedIcon />}
            onClick={handleEventRefresh}
         >
            更新事件
         </Button>
         <DialogContent>
            {sortLineEvent ?
               <TableContainer sx={{ maxHeight: 300}} >
                  <Table>
                     <TableHead>
                        <TableRow>
                           <TableCell>事件類別</TableCell>
                           <TableCell>事件內容</TableCell>
                           <TableCell>傳送者UID</TableCell>
                           <TableCell>更新時間</TableCell>
                        </TableRow>
                     </TableHead>
                     <TableBody>
                        {sortLineEvent.map((item) => (
                           <TableRow key={item.EventId} hover >
                              <TableCell>{item.EventType}</TableCell>
                              <TableCell>{item.EventContent}</TableCell>
                              <TableCell
                                 sx={{
                                    ':hover':{
                                       cursor: 'pointer',
                                       color: 'error.light'
                                    }
                                 }}
                                 onClick={() => handleUidClick(item.SenderUid)}
                              >
                                 {lineUidFormat(item.SenderUid)}
                              </TableCell>
                              <TableCell>{formatToTaiwanTime(item.UpdateTime)}</TableCell>
                           </TableRow>
                        ))}

                     </TableBody>
                  </Table>
               </TableContainer>
               :
               <></>
            }
         </DialogContent>
         <DialogTitle>{userData.Account}</DialogTitle>
         <DialogContent>
            <DialogContentText color={'primary'} >LineUid:</DialogContentText>
            {editLineUid ?
               <Box display={'flex'} alignItems={'center'} >
                  <DialogContentText color="success.light" >
                     {lineUidFormat(editLineUid)}
                  </DialogContentText>
                  <Button sx={{ ml: 2 }} color="error" startIcon={<DeleteOutlineOutlinedIcon fontSize="small" />} onClick={handleRemoveUid} >
                     解除綁定
                  </Button>
               </Box>
               : userData.LineUid ?
                  <Box display={'flex'} alignItems={'center'} >
                     <DialogContentText>{lineUidFormat(userData.LineUid)}</DialogContentText>
                     <Button sx={{ ml: 2 }} color="error" startIcon={<DeleteOutlineOutlinedIcon fontSize="small" />} onClick={handleRemoveUid} >
                        解除綁定
                     </Button>
                  </Box>
                  :
                  <DialogContentText>未綁定</DialogContentText>
            }
         </DialogContent>
         <DialogActions>
            <Button onClick={handleConnect} startIcon={<SaveOutlinedIcon />} >儲存</Button>
            <Button onClick={handleClose} startIcon={<CloseIcon />} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
   );
}
