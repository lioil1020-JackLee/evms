import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { useEffect, useState } from 'react';
import { useKeyboard } from '../../../public_components/KeyBoardContext';
import { IconButton } from '@mui/material';
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';

interface TouPageNewNameDialogProps {
   open: boolean;
   handleSaveNewFile: (name: string) => void;
   handleClose: () => void;
}

export default function TouPageSaveNewFileDialog({
   handleSaveNewFile, open, handleClose }: TouPageNewNameDialogProps) {
   const [name, setName] = useState<string>('');
   const [error, setError] = useState<boolean>(false);
   const { toggleKeyboard, openKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      if (!open) {
         setName('')
      }
   }, [open])

   const handleChange = (value: string) => {
      setError(false);
      setName(value);
   };

   const handleSubmit = () => {
      if (name) {
         handleSaveNewFile(name);
         handleClose();
      } else {
         setError(true);
      }
   };

   return (
      <Dialog open={open} onClose={handleClose} >
         <DialogTitle>另存新檔</DialogTitle>
         <DialogContent>
            <DialogContentText>
               輸入檔案名稱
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
               onClick={() => {
                  if (openKeyboard) {
                     handleChange(inputValue)
                  }
               }}
               helperText={error && '名稱不能為空'}
            />
         </DialogContent>
         <DialogActions>
            <IconButton onClick={toggleKeyboard}><KeyboardAltOutlinedIcon /></IconButton>
            <Button onClick={() => handleSubmit()} >確認</Button>
            <Button onClick={handleClose} color="error" >取消</Button>
         </DialogActions>
      </Dialog>
  );
}
