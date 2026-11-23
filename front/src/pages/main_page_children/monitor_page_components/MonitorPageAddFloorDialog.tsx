import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { useEffect, useState } from 'react';
import { useFloorList } from '../../../public_components/FloorListContext';
import { apiPost } from '../../../public_functions/ApiFunctions';
import { useAlert } from '../../../public_components/AlertContext';
import { IconButton } from '@mui/material';
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined';
import { useKeyboard } from '../../../public_components/KeyBoardContext';

interface MonitorPageAddFloorDialogProps {
   open: boolean;
   handleClose: () => void;
   handleSetSelectedFloor: (name: string) => void;
}

export default function MonitorPageAddFloorDialog({
   open, handleClose, handleSetSelectedFloor }: MonitorPageAddFloorDialogProps) {
   const [name, setName] = useState<string>('');
   const [error, setError] = useState<boolean>(false);
   const { refreshFloorList } = useFloorList();
   const { showAlert, showError } = useAlert();
   const { toggleKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      if (!open) {
         setName('');
         setError(false);
      }
   },[open]);

   const handleChange = (value: string) => {
      setError(false);
      setName(value);
   };

   const handleSubmit = () => {
      const postFloorList = async () => {
         const body = {
            Name: name,
            Svg: {text: [], singlePlugEV: [], twoPlugEV: []},
            BgPicture: ''
         };
         const url = 'administration/floor';
         const token = localStorage.getItem('token');
         const json = await apiPost(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               showAlert('區域新增成功');
               refreshFloorList();
               handleClose();
               handleSetSelectedFloor(name);
            } else {
               showError('名稱無法使用!');
            }
         }
      };
      if (name) {
         postFloorList();
      } else {
         setError(true);
      }
   };

   return (
      <Dialog
         open={open}
         onClose={handleClose}
      >
         <DialogTitle>新增區域</DialogTitle>
         <DialogContent>
            <DialogContentText>
               輸入區域名稱
            </DialogContentText>
            <TextField
               value={name}
               autoComplete="off"
               autoFocus
               margin="dense"
               type="text"
               fullWidth
               variant="standard"
               onChange={(e) => handleChange(e.target.value)}
               helperText={error && '名稱不能為空'}
               onClick={() => handleChange(inputValue)}
            />
         </DialogContent>
         <DialogActions>
            <IconButton onClick={toggleKeyboard}><KeyboardOutlinedIcon /></IconButton>
            <Button onClick={() => handleSubmit()} >確認</Button>
            <Button onClick={handleClose} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
  );
}
