import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { useData } from '../../../public_components/ChargerContext';
import { List, ListItem, ListItemText, Paper, useTheme } from '@mui/material';
import { useEffect, useState } from 'react';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';

interface SinglePlugDialogProps {
   open: boolean;
   handleClose: () => void;
   changeMode: (mode: string) => void;
   handleChangeSeletedCI: (id: string) => void;
}

export default function SinglePlugDialog({
open, handleClose, changeMode, handleChangeSeletedCI }: SinglePlugDialogProps) {
   const { data } = useData();
   const [selected, setSelected] = useState<{id: string, connector: number}>({id: '', connector: 0});
   const theme = useTheme();

   useEffect(() => {
      if (!open) {
         setSelected({id: '', connector: 0});
      }
   },[open]);

   const handleSubmit = () => {
      if (selected.connector === 1) {
         changeMode('addSingle');
      }
      if (selected.connector === 2) {
         changeMode('addTwo');
      }
      handleClose();
   };

   const handleSelect = (id: string, connector: number) => {
      setSelected({id: id, connector: connector});
      handleChangeSeletedCI(id);
   };

   const showingData = data ? data.filter(item => item.IsConnected === 0) : [];

   return (
      <Dialog open={open} onClose={handleClose} maxWidth={'sm'} fullWidth >
         <DialogTitle>新增充電樁點位</DialogTitle>
         <DialogContent>
            <List
               sx={{
                  overflow: 'auto',
                  height: '60vh'
               }}
            >
               <ListItem>
                  <ListItemText sx={{ color: 'primary.main' }} >請選擇下方尚未連接點位的充電樁</ListItemText>
               </ListItem>
               {showingData.length > 0 ?
                  showingData.map((item) => {
                     return (
                        <ListItem
                           key={item.ChargerId}
                           onClick={() => handleSelect(item.ChargerId, item.Connectors)}
                           sx={{
                              bgcolor: item.ChargerId === selected.id ?
                                 theme.palette.mode === 'dark' ? 'primary.dark' : 'primary.light' :
                                 'inherit',
                              ':hover': {
                                 cursor: 'pointer'
                              }
                           }}
                        >
                           <ListItemText>
                              {item.Connectors === 1 ? '單槍' : '雙槍' }
                           </ListItemText>
                           <ListItemText
                              primary={item.Alias ? item.Alias : '未命名'}
                              secondary={item.ChargerId}
                              sx={{ width: '80%' }}
                           />
                        </ListItem>
                     );
                  })
                  :
                  <ListItem>
                     <ListItemText>無充電樁</ListItemText>
                  </ListItem>
               }
            </List>
         </DialogContent>
         <DialogActions>
            <Button
               onClick={() => handleSubmit()} startIcon={<AddOutlinedIcon />}
               disabled={selected.id ? false : true}
            >
               新增
            </Button>
            <Button onClick={handleClose} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
  );
}
